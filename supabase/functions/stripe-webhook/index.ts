import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import Stripe from "npm:stripe@17.7.0";

const MODULES = new Set(["obras", "inspect", "perito", "juridico", "canil"]);
function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
function metadataFor(value: Record<string, unknown>) {
  const metadata = value.metadata as Record<string, string> | undefined;
  const workspaceId = metadata?.fkt_workspace_id;
  const moduleSlug = metadata?.fkt_module_slug;
  if (typeof workspaceId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(workspaceId) ||
      typeof moduleSlug !== "string" || !MODULES.has(moduleSlug)) return null;
  return { workspaceId, moduleSlug };
}
function asIso(seconds: number | null | undefined) {
  return typeof seconds === "number" ? new Date(seconds * 1000).toISOString() : null;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return response({ error: "Método não permitido." }, 405);
  const signature = req.headers.get("stripe-signature");
  const stripeSecret = Deno.env.get("STRIPE_SECRET_KEY");
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!signature || !stripeSecret || !webhookSecret || !supabaseUrl || !serviceRoleKey) {
    return response({ error: "Configuração do webhook incompleta." }, 503);
  }

  const rawBody = await req.text();
  const stripe = new Stripe(stripeSecret, { httpClient: Stripe.createFetchHttpClient() });
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      rawBody,
      signature,
      webhookSecret,
      undefined,
      Stripe.createSubtleCryptoProvider(),
    );
  } catch (error) {
    console.error("stripe_webhook_signature_invalid");
    return response({ error: "Assinatura inválida." }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: claimed, error: claimError } = await admin.rpc("fkt_stripe_claim_event", {
    _event_id: event.id,
    _event_type: event.type,
  });
  if (claimError) return response({ error: "Não foi possível registar o evento." }, 500);
  if (claimed !== true) {
    const { data: existing, error: existingError } = await admin
      .from("fkt_stripe_webhook_events").select("processing_status")
      .eq("event_id", event.id).maybeSingle();
    if (existingError) return response({ error: "Não foi possível verificar o evento." }, 500);
    if (existing?.processing_status === "processed") {
      return response({ received: true, duplicate: true });
    }
    return response({ error: "Este evento já está a ser processado." }, 409);
  }

  try {
    let subscription: Stripe.Subscription | null = null;
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      if (typeof session.subscription === "string") {
        subscription = await stripe.subscriptions.retrieve(session.subscription);
      }
    } else if (event.type.startsWith("customer.subscription.")) {
      subscription = event.data.object as Stripe.Subscription;
    }

    if (subscription) {
      const metadata = metadataFor(subscription as unknown as Record<string, unknown>);
      if (!metadata) throw new Error("Metadados de workspace/módulo ausentes ou inválidos.");
      const active = subscription.status === "active" || subscription.status === "trialing";
      const customerId = typeof subscription.customer === "string"
        ? subscription.customer
        : subscription.customer.id;
      const priceId = subscription.items.data[0]?.price.id;
      if (!priceId) throw new Error("Subscrição sem preço associado.");

      const { error: subscriptionError } = await admin.from("fkt_module_subscriptions").upsert({
        workspace_id: metadata.workspaceId,
        module_slug: metadata.moduleSlug,
        status: subscription.status,
        stripe_customer_id: customerId,
        stripe_subscription_id: subscription.id,
        stripe_price_id: priceId,
        current_period_start: asIso(subscription.current_period_start),
        current_period_end: asIso(subscription.current_period_end),
        cancel_at_period_end: subscription.cancel_at_period_end,
        updated_at: new Date().toISOString(),
      }, { onConflict: "workspace_id,module_slug" });
      if (subscriptionError) throw subscriptionError;

      if (active) {
        const { error: activateError } = await admin.from("workspace_modules").upsert({
          workspace_id: metadata.workspaceId,
          module_slug: metadata.moduleSlug,
          is_active: true,
          activated_at: new Date().toISOString(),
          activated_by: null,
        }, { onConflict: "workspace_id,module_slug" });
        if (activateError) throw activateError;
      } else {
        const { error: deactivateError } = await admin.from("workspace_modules")
          .update({ is_active: false, updated_at: new Date().toISOString() })
          .eq("workspace_id", metadata.workspaceId)
          .eq("module_slug", metadata.moduleSlug);
        if (deactivateError) throw deactivateError;
      }
    }

    const { error: markError } = await admin.from("fkt_stripe_webhook_events").update({
      processing_status: "processed",
      processed_at: new Date().toISOString(),
      last_error: null,
    }).eq("event_id", event.id);
    if (markError) throw markError;
    return response({ received: true });
  } catch (error) {
    const errorCode = error && typeof error === "object" &&
      "code" in error && typeof error.code === "string" &&
      /^[0-9A-Z]{5}$/.test(error.code)
      ? error.code
      : null;
    await admin.from("fkt_stripe_webhook_events").update({
      processing_status: "failed",
      last_error: errorCode ? `database_error:${errorCode}` : "processing_error",
    }).eq("event_id", event.id);
    console.error("stripe_webhook_processing_failed");
    return response({ error: "Não foi possível processar o evento." }, 500);
  }
});

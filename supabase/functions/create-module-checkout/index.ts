import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasApprovedFktAccount } from "../_shared/account-approval.ts";
import Stripe from "npm:stripe@17.7.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const PRICE_ENV: Record<string, string> = {
  obras: "STRIPE_PRICE_WORKS",
  inspect: "STRIPE_PRICE_INSPECT",
  perito: "STRIPE_PRICE_PERITO",
  juridico: "STRIPE_PRICE_LEX",
  canil: "STRIPE_PRICE_VET",
};
function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "Método não permitido." }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return response({ error: "Sessão inválida." }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const stripeSecret = Deno.env.get("STRIPE_SECRET_KEY");
    const appUrl = Deno.env.get("FKT_APP_URL");
    if (!supabaseUrl || !anonKey || !serviceRoleKey || !stripeSecret || !appUrl) {
      return response({ error: "A configuração segura de pagamentos ainda não está concluída." }, 503);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const token = authorization.slice("Bearer ".length);
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !authData.user) return response({ error: "Sessão inválida ou expirada." }, 401);
    if (!await hasApprovedFktAccount(() => userClient.rpc("fkt_account_access_status"))) return response({ error: "A conta aguarda aprovação do Administrador Global." }, 403);

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).some((key) => !["workspace_id", "module_slug"].includes(key))) {
      return response({ error: "Pedido inválido." }, 400);
    }
    const workspaceId = body.workspace_id;
    const moduleSlug = body.module_slug;
    if (typeof workspaceId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(workspaceId) ||
        typeof moduleSlug !== "string" || !Object.hasOwn(PRICE_ENV, moduleSlug)) {
      return response({ error: "Workspace ou módulo inválido." }, 400);
    }

    const { data: workspace, error: workspaceError } = await userClient
      .from("workspaces").select("id, user_id, name").eq("id", workspaceId).maybeSingle();
    if (workspaceError) throw workspaceError;
    if (!workspace || workspace.user_id !== authData.user.id) {
      return response({ error: "Apenas o proprietário do workspace pode gerir a subscrição." }, 403);
    }

    const { data: activeModule, error: moduleError } = await userClient
      .from("workspace_modules").select("is_active")
      .eq("workspace_id", workspaceId).eq("module_slug", moduleSlug).maybeSingle();
    if (moduleError) throw moduleError;
    if (activeModule?.is_active) return response({ error: "Este módulo já está activo no workspace." }, 409);

    const priceId = Deno.env.get(PRICE_ENV[moduleSlug]);
    if (!priceId) return response({ error: "O preço deste módulo ainda não está configurado." }, 503);

    const stripe = new Stripe(stripeSecret, { httpClient: Stripe.createFetchHttpClient() });
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: existing, error: existingError } = await admin
      .from("fkt_module_subscriptions").select("stripe_customer_id, status")
      .eq("workspace_id", workspaceId).eq("module_slug", moduleSlug).maybeSingle();
    if (existingError) throw existingError;
    if (existing && ["active", "trialing", "past_due"].includes(existing.status)) {
      return response({ error: "Já existe uma subscrição registada para este módulo." }, 409);
    }

    const customer = existing?.stripe_customer_id
      ? await stripe.customers.retrieve(existing.stripe_customer_id)
      : await stripe.customers.create({
          email: authData.user.email,
          name: workspace.name ?? undefined,
          metadata: { fkt_workspace_id: workspaceId },
        }, { idempotencyKey: `fkt-customer-${workspaceId}-${moduleSlug}` });
    if (customer.deleted) return response({ error: "O cliente de facturação não está disponível." }, 409);

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customer.id,
      line_items: [{ price: priceId, quantity: 1 }],
      client_reference_id: authData.user.id,
      success_url: `${appUrl.replace(/\/$/, "")}/dashboard?checkout=success`,
      cancel_url: `${appUrl.replace(/\/$/, "")}/precos?checkout=cancelled`,
      metadata: { fkt_workspace_id: workspaceId, fkt_module_slug: moduleSlug },
      subscription_data: { metadata: { fkt_workspace_id: workspaceId, fkt_module_slug: moduleSlug } },
      allow_promotion_codes: false,
    });

    const { error: saveError } = await admin.from("fkt_module_subscriptions").upsert({
      workspace_id: workspaceId,
      module_slug: moduleSlug,
      status: "checkout_pending",
      stripe_customer_id: customer.id,
      stripe_checkout_session_id: session.id,
      stripe_price_id: priceId,
      updated_at: new Date().toISOString(),
    }, { onConflict: "workspace_id,module_slug" });
    if (saveError) throw saveError;
    if (!session.url) throw new Error("O Stripe não devolveu um URL de checkout.");
    return response({ url: session.url });
  } catch (error) {
    console.error("create_module_checkout_failed");
    return response({ error: "Não foi possível iniciar o pagamento. Tente novamente." }, 500);
  }
});

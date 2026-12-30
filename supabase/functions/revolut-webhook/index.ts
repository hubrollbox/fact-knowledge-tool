import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import {
  retrieveRevolutSubscription,
  verifyRevolutWebhookSignature,
} from "../_shared/revolut.ts";

const SUBSCRIPTION_EVENTS = new Set([
  "SUBSCRIPTION_INITIATED",
  "SUBSCRIPTION_FINISHED",
  "SUBSCRIPTION_CANCELLED",
  "SUBSCRIPTION_OVERDUE",
]);

type RevolutWebhookEvent = {
  event?: unknown;
  subscription_id?: unknown;
  external_reference?: unknown;
};

function response(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
  });
}

function internalStatus(state: string): string {
  switch (state) {
    case "pending":
    case "active":
    case "overdue":
    case "paused":
    case "cancelled":
    case "finished":
      return state;
    default:
      throw new Error("REVOLUT_SUBSCRIPTION_STATE_UNSUPPORTED");
  }
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return response(405, { error: "Método não permitido." });

  const timestamp = req.headers.get("Revolut-Request-Timestamp");
  const signature = req.headers.get("Revolut-Signature");
  const signingSecrets = (Deno.env.get("REVOLUT_WEBHOOK_SIGNING_SECRETS") ??
    Deno.env.get("REVOLUT_WEBHOOK_SIGNING_SECRET") ?? "")
    .split(",").map((secret) => secret.trim()).filter(Boolean);
  if (!timestamp || !signature || signingSecrets.length === 0) {
    return response(503, { error: "Configuração do webhook incompleta." });
  }

  const rawBody = await req.text();
  if (rawBody.length === 0 || rawBody.length > 64 * 1024) {
    return response(400, { error: "Payload inválido." });
  }

  let validSignature = false;
  for (const secret of signingSecrets) {
    if (await verifyRevolutWebhookSignature(rawBody, timestamp, signature, secret)) {
      validSignature = true;
      break;
    }
  }
  if (!validSignature) return response(401, { error: "Assinatura inválida." });

  let event: RevolutWebhookEvent;
  try {
    event = JSON.parse(rawBody) as RevolutWebhookEvent;
  } catch {
    return response(400, { error: "Payload inválido." });
  }

  if (typeof event.event !== "string" || !SUBSCRIPTION_EVENTS.has(event.event) ||
      typeof event.subscription_id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
        .test(event.subscription_id) ||
      (event.external_reference !== undefined &&
        (typeof event.external_reference !== "string" ||
          event.external_reference.length > 512))) {
    return response(400, { error: "Evento de subscrição inválido." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const apiKey = Deno.env.get("REVOLUT_API_KEY");
  const environment = Deno.env.get("REVOLUT_ENVIRONMENT") === "production"
    ? "production"
    : "sandbox";
  if (!supabaseUrl || !serviceRoleKey || !apiKey) {
    return response(503, { error: "Configuração do serviço incompleta." });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const payloadHash = await sha256(rawBody);
  // Revolut's subscription event payload has no event ID. The raw payload
  // digest is a stable best-effort delivery key; current state is always fetched
  // from Revolut before changing the local subscription record.
  const eventId = `sha256:${payloadHash}`;

  const { data: claimed, error: claimError } = await admin.rpc(
    "fkt_revolut_claim_event",
    {
      _event_id: eventId,
      _event_type: event.event,
      _payload_sha256: payloadHash,
    },
  );
  if (claimError) {
    console.error("revolut_webhook_event_claim_failed");
    return response(500, { error: "Não foi possível registar o evento." });
  }
  if (claimed !== true) {
    const { data: existing, error: existingError } = await admin
      .from("fkt_revolut_webhook_events")
      .select("processing_status")
      .eq("event_id", eventId)
      .maybeSingle();
    if (existingError || !existing) {
      return response(500, { error: "Não foi possível verificar o evento." });
    }
    if (existing.processing_status === "processing") {
      return response(409, { error: "Evento em processamento." });
    }
    // A previously processed delivery can be replayed. Re-fetch the provider's
    // current state below rather than trusting the old event or its ordering.
  }

  try {
    const subscription = await retrieveRevolutSubscription(
      event.subscription_id,
      { environment, apiKey },
    );
    const status = internalStatus(subscription.state);

    const query = admin.from("fkt_workspace_subscriptions")
      .select("id")
      .eq("revolut_subscription_id", event.subscription_id);

    const { data: initialLocalSubscription, error: lookupError } = await query.maybeSingle();
    if (lookupError) throw lookupError;
    let localSubscription = initialLocalSubscription;

    if (!localSubscription && typeof event.external_reference === "string") {
      const fallback = await admin.from("fkt_workspace_subscriptions")
        .select("id")
        .eq("external_reference", event.external_reference)
        .maybeSingle();
      if (fallback.error) throw fallback.error;
      localSubscription = fallback.data;
    }
    if (!localSubscription) throw new Error("REVOLUT_SUBSCRIPTION_NOT_FOUND_LOCALLY");

    const { error: updateError } = await admin
      .from("fkt_workspace_subscriptions")
      .update({
        status,
        provider_status: subscription.state,
        revolut_subscription_id: subscription.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", localSubscription.id);
    if (updateError) throw updateError;

    const { error: markError } = await admin
      .from("fkt_revolut_webhook_events")
      .update({
        processing_status: "processed",
        processed_at: new Date().toISOString(),
        last_error: null,
      })
      .eq("event_id", eventId);
    if (markError) throw markError;

    return response(204);
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error &&
        typeof error.code === "string" && /^[0-9A-Z]{5}$/.test(error.code)
      ? error.code
      : "processing_error";
    await admin.from("fkt_revolut_webhook_events").update({
      processing_status: "failed",
      last_error: code,
    }).eq("event_id", eventId);
    console.error("revolut_webhook_processing_failed");
    return response(500, { error: "Não foi possível processar o evento." });
  }
});

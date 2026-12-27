import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasFktAccountAccess } from "../_shared/account-approval.ts";
import {
  createRevolutCustomer,
  createRevolutSubscription,
  getRevolutPlanVariationId,
  retrieveRevolutOrder,
} from "../_shared/revolut.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
    if (!authorization?.startsWith("Bearer ")) {
      return response({ error: "Sessão inválida." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const apiKey = Deno.env.get("REVOLUT_API_KEY");
    const environment = Deno.env.get("REVOLUT_ENVIRONMENT") === "production"
      ? "production"
      : "sandbox";
    const appUrlValue = Deno.env.get("FKT_APP_URL");
    if (!supabaseUrl || !anonKey || !serviceRoleKey || !apiKey || !appUrlValue) {
      return response({ error: "A configuração segura de pagamentos ainda não está concluída." }, 503);
    }
    const appUrl = new URL(appUrlValue);
    if (appUrl.protocol !== "https:") {
      return response({ error: "O endereço de retorno seguro não está configurado." }, 503);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const token = authorization.slice("Bearer ".length);
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !authData.user) {
      return response({ error: "Sessão inválida ou expirada." }, 401);
    }
    if (!await hasFktAccountAccess(() => userClient.rpc("fkt_account_access_status"))) {
      return response({ error: "A conta não está autorizada a utilizar o FKT." }, 403);
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).some((key) => !["workspace_id", "plan", "interval"].includes(key))) {
      return response({ error: "Pedido inválido." }, 400);
    }
    const workspaceId = body.workspace_id;
    const plan = body.plan;
    const interval = body.interval;
    if (typeof workspaceId !== "string" || !UUID.test(workspaceId) ||
        !["solo", "pro", "enterprise"].includes(plan) ||
        !["monthly", "annual"].includes(interval)) {
      return response({ error: "Workspace ou plano inválido." }, 400);
    }

    const { data: workspace, error: workspaceError } = await userClient
      .from("workspaces").select("id, user_id, name")
      .eq("id", workspaceId).maybeSingle();
    if (workspaceError) throw workspaceError;
    if (!workspace || workspace.user_id !== authData.user.id) {
      return response({ error: "Apenas o proprietário do workspace pode gerir a subscrição." }, 403);
    }
    if (!authData.user.email) {
      return response({ error: "A conta não tem um endereço de email válido para facturação." }, 400);
    }

    const planVariationId = getRevolutPlanVariationId(
      plan as "solo" | "pro" | "enterprise",
      interval as "monthly" | "annual",
    );
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let { data: customer, error: customerLookupError } = await admin
      .from("fkt_revolut_customers")
      .select("revolut_customer_id, email")
      .eq("workspace_id", workspaceId)
      .maybeSingle();
    if (customerLookupError) throw customerLookupError;

    if (!customer) {
      const revolutCustomer = await createRevolutCustomer(
        {
          email: authData.user.email,
          full_name: typeof workspace.name === "string" ? workspace.name : undefined,
          idempotency_key: `fkt-customer-${workspaceId}`,
        },
        { environment, apiKey },
      );
      const { data: savedCustomer, error: customerSaveError } = await admin
        .from("fkt_revolut_customers")
        .upsert({
          workspace_id: workspaceId,
          revolut_customer_id: revolutCustomer.id,
          email: authData.user.email,
          updated_at: new Date().toISOString(),
        }, { onConflict: "workspace_id" })
        .select("revolut_customer_id, email")
        .single();
      if (customerSaveError) throw customerSaveError;
      customer = savedCustomer;
    }

    const { data: existing, error: existingError } = await admin
      .from("fkt_workspace_subscriptions")
      .select("*")
      .eq("workspace_id", workspaceId)
      .in("status", ["checkout_pending", "pending", "active", "overdue", "paused"])
      .maybeSingle();
    if (existingError) throw existingError;
    if (existing && ["active", "overdue", "paused"].includes(existing.status)) {
      return response({ error: "Já existe uma subscrição base em vigor neste workspace." }, 409);
    }
    if (existing && (existing.plan_slug !== plan || existing.billing_interval !== interval)) {
      return response({ error: "Já existe um processo de subscrição pendente para este workspace." }, 409);
    }

    let pending = existing;
    if (!pending) {
      const attemptId = crypto.randomUUID();
      const { data: created, error: createError } = await admin
        .from("fkt_workspace_subscriptions")
        .insert({
          workspace_id: workspaceId,
          plan_slug: plan,
          billing_interval: interval,
          status: "checkout_pending",
          revolut_customer_id: customer.revolut_customer_id,
          plan_variation_id: planVariationId,
          external_reference: `fkt:${workspaceId}:${attemptId}`,
          idempotency_key: `fkt-sub-${workspaceId}-${attemptId}`,
        })
        .select("*")
        .single();
      if (createError) throw createError;
      pending = created;
    }

    if (pending.checkout_url) {
      return response({ checkout_url: pending.checkout_url });
    }

    let subscriptionId = pending.revolut_subscription_id;
    let setupOrderId = pending.revolut_setup_order_id;
    if (!subscriptionId) {
      const subscription = await createRevolutSubscription({
        customer_id: customer.revolut_customer_id,
        plan_variation_id: pending.plan_variation_id,
        external_reference: pending.external_reference,
        setup_order_redirect_url: new URL("/definicoes/subscricoes?billing=return", appUrl).toString(),
        idempotency_key: pending.idempotency_key,
      }, { environment, apiKey });
      subscriptionId = subscription.id;
      setupOrderId = subscription.setup_order_id ?? null;
      const { error: subscriptionSaveError } = await admin
        .from("fkt_workspace_subscriptions")
        .update({
          revolut_subscription_id: subscriptionId,
          revolut_setup_order_id: setupOrderId,
          provider_status: subscription.state,
          status: "pending",
          updated_at: new Date().toISOString(),
        })
        .eq("id", pending.id);
      if (subscriptionSaveError) throw subscriptionSaveError;
    }

    if (!setupOrderId) {
      const { data: refreshed, error: refreshError } = await admin
        .from("fkt_workspace_subscriptions")
        .select("revolut_setup_order_id")
        .eq("id", pending.id)
        .single();
      if (refreshError) throw refreshError;
      setupOrderId = refreshed.revolut_setup_order_id;
    }
    if (!setupOrderId) throw new Error("REVOLUT_SETUP_ORDER_MISSING");

    const order = await retrieveRevolutOrder(setupOrderId, { environment, apiKey });
    if (!order.checkout_url) throw new Error("REVOLUT_CHECKOUT_URL_MISSING");

    const { error: checkoutSaveError } = await admin
      .from("fkt_workspace_subscriptions")
      .update({
        checkout_url: order.checkout_url,
        updated_at: new Date().toISOString(),
      })
      .eq("id", pending.id);
    if (checkoutSaveError) throw checkoutSaveError;

    return response({ checkout_url: order.checkout_url });
  } catch (error) {
    console.error("create_core_subscription_checkout_failed");
    return response({ error: "Não foi possível iniciar a subscrição. Tente novamente." }, 500);
  }
});

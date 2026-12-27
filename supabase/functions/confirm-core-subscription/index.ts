import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasFktAccountAccess } from "../_shared/account-approval.ts";
import { retrieveRevolutSubscription } from "../_shared/revolut.ts";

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

function mapProviderState(state: string): string {
  if (!["pending", "active", "overdue", "paused", "cancelled", "finished"].includes(state)) {
    throw new Error("REVOLUT_SUBSCRIPTION_STATE_UNSUPPORTED");
  }
  return state;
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
    const apiKey = Deno.env.get("REVOLUT_API_KEY");
    const environment = Deno.env.get("REVOLUT_ENVIRONMENT") === "production"
      ? "production"
      : "sandbox";
    if (!supabaseUrl || !anonKey || !serviceRoleKey || !apiKey) {
      return response({ error: "A configuração segura de pagamentos ainda não está concluída." }, 503);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(
      authorization.slice("Bearer ".length),
    );
    if (authError || !authData.user) return response({ error: "Sessão inválida ou expirada." }, 401);
    if (!await hasFktAccountAccess(() => userClient.rpc("fkt_account_access_status"))) {
      return response({ error: "A conta não está autorizada a utilizar o FKT." }, 403);
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).some((key) => key !== "workspace_id") ||
        typeof body.workspace_id !== "string" || !UUID.test(body.workspace_id)) {
      return response({ error: "Workspace inválido." }, 400);
    }
    const workspaceId = body.workspace_id;
    const { data: workspace, error: workspaceError } = await userClient
      .from("workspaces").select("id, user_id")
      .eq("id", workspaceId).maybeSingle();
    if (workspaceError) throw workspaceError;
    if (!workspace || workspace.user_id !== authData.user.id) {
      return response({ error: "Apenas o proprietário do workspace pode consultar a subscrição." }, 403);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: local, error: localError } = await admin
      .from("fkt_workspace_subscriptions")
      .select("id, plan_slug, billing_interval, status, revolut_subscription_id")
      .eq("workspace_id", workspaceId)
      .in("status", ["checkout_pending", "pending", "active", "overdue", "paused"])
      .maybeSingle();
    if (localError) throw localError;
    if (!local) return response({ status: "none" });
    if (!local.revolut_subscription_id) {
      return response({ status: local.status, confirmed: false }, 202);
    }

    const provider = await retrieveRevolutSubscription(local.revolut_subscription_id, {
      environment,
      apiKey,
    });
    const status = mapProviderState(provider.state);
    const { error: updateError } = await admin
      .from("fkt_workspace_subscriptions")
      .update({
        status,
        provider_status: provider.state,
        updated_at: new Date().toISOString(),
      })
      .eq("id", local.id);
    if (updateError) throw updateError;

    return response({
      status,
      plan: local.plan_slug,
      interval: local.billing_interval,
      confirmed: status === "active",
    });
  } catch {
    console.error("confirm_core_subscription_failed");
    return response({ error: "Não foi possível confirmar a subscrição. Tente novamente." }, 500);
  }
});

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { hasApprovedFktAccount } from "../_shared/account-approval.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ALLOWED_PROVIDERS = new Set(["google", "microsoft", "github"]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await authClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!await hasApprovedFktAccount(() => authClient.rpc("fkt_account_access_status"))) return new Response(JSON.stringify({ error: "A conta aguarda aprovação do Administrador Global." }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const body = await req.json();
    const provider = typeof body.provider === "string" ? body.provider.trim() : "";
    const clientId = typeof body.client_id === "string" ? body.client_id.trim() : "";
    const clientSecret = typeof body.client_secret === "string" ? body.client_secret.trim() : "";

    if (!ALLOWED_PROVIDERS.has(provider) ||
        clientId.length < 1 || clientId.length > 512 ||
        clientSecret.length < 1 || clientSecret.length > 4096) {
      return new Response(JSON.stringify({ error: "Invalid credential payload" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { error: saveError } = await admin
      .from("user_oauth_credentials")
      .upsert({
        user_id: user.id,
        provider,
        client_id: clientId,
        client_secret: clientSecret,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id,provider" });

    if (saveError) {
      console.error("oauth_credentials_save_failed", {
        code: typeof saveError.code === "string" ? saveError.code : "unknown",
      });
      return new Response(JSON.stringify({ error: "Could not save credentials" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ saved: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch {
    console.error("oauth_credentials_save_unhandled_error");
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { hasFktAccountAccess } from "../_shared/account-approval.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ALLOWED_SERVICES = new Set([
  "gmail",
  "google_drive",
  "google_calendar",
  "outlook_calendar",
  "onedrive",
  "github",
]);

type RemoteRevocation = "revoked" | "not_supported" | "shared_grant" | "failed" | "no_token";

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

    if (!await hasFktAccountAccess(() => authClient.rpc("fkt_account_access_status"))) return new Response(JSON.stringify({ error: "A conta não está autorizada a utilizar o FKT." }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const body = await req.json();
    const service = typeof body.service === "string" ? body.service.trim() : "";
    if (!ALLOWED_SERVICES.has(service)) {
      return new Response(JSON.stringify({ error: "Invalid service" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const provider = service === "onedrive" || service === "outlook_calendar" ? "microsoft" : service === "github" ? "github" : "google";
    const { data: tokenRecord, error: tokenReadError } = await admin
      .from("oauth_tokens")
      .select("access_token, refresh_token")
      .eq("user_id", user.id)
      .eq("provider", service)
      .maybeSingle();

    if (tokenReadError) {
      console.error("oauth_token_read_for_revocation_failed", {
        code: typeof tokenReadError.code === "string" ? tokenReadError.code : "unknown",
      });
      return new Response(JSON.stringify({ error: "Could not read service token" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let remoteRevocation: RemoteRevocation = "no_token";
    if (tokenRecord) {
      if (provider === "google") {
        const { data: otherGoogleTokens, error: otherTokensError } = await admin
          .from("oauth_tokens")
          .select("provider")
          .eq("user_id", user.id)
          .in("provider", ["gmail", "google_drive", "google_calendar"])
          .neq("provider", service);

        if (otherTokensError) {
          remoteRevocation = "failed";
          console.error("google_oauth_other_tokens_check_failed", {
            code: typeof otherTokensError.code === "string" ? otherTokensError.code : "unknown",
          });
        } else if (otherGoogleTokens && otherGoogleTokens.length > 0) {
          // Google revocation can invalidate every scope/token granted to this
          // OAuth project, not just the selected service. Preserve other active
          // Google integrations and report that only the local link was removed.
          remoteRevocation = "shared_grant";
        } else {
          const token = tokenRecord.refresh_token || tokenRecord.access_token;
          try {
            const response = await fetch("https://oauth2.googleapis.com/revoke", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({ token }),
          });
          remoteRevocation = response.ok ? "revoked" : "failed";
            if (!response.ok) {
              console.error("google_oauth_remote_revocation_failed", { status: response.status, service });
            }
          } catch {
            remoteRevocation = "failed";
            console.error("google_oauth_remote_revocation_request_failed", { service });
          }
        }
      } else if (provider === "github") {
        const { data: creds, error: credsError } = await admin
          .from("user_oauth_credentials")
          .select("client_id, client_secret")
          .eq("user_id", user.id)
          .eq("provider", "github")
          .maybeSingle();

        if (credsError || !creds?.client_id || !creds?.client_secret) {
          remoteRevocation = "failed";
          console.error("github_oauth_revocation_credentials_unavailable");
        } else {
          try {
            const basicAuth = btoa(`${creds.client_id}:${creds.client_secret}`);
            const response = await fetch(
              `https://api.github.com/applications/${encodeURIComponent(creds.client_id)}/token`,
              {
                method: "DELETE",
                headers: {
                  Authorization: `Basic ${basicAuth}`,
                  Accept: "application/vnd.github+json",
                  "X-GitHub-Api-Version": "2022-11-28",
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({ access_token: tokenRecord.access_token }),
              },
            );
            remoteRevocation = response.status === 204 ? "revoked" : "failed";
            if (remoteRevocation === "failed") {
              console.error("github_oauth_remote_revocation_failed", { status: response.status });
            }
          } catch {
            remoteRevocation = "failed";
            console.error("github_oauth_remote_revocation_request_failed");
          }
        }
      } else {
        // Microsoft Graph revokeSignInSessions invalidates every app refresh token
        // for the user and is unavailable for personal Microsoft accounts. Do not
        // invoke this broad, tenant-dependent operation for a single-app disconnect.
        remoteRevocation = "not_supported";
      }
    }

    // Always remove the local credential after the remote attempt so the FKT
    // connection is disabled even if the provider is unavailable.
    const { error: tokenDeleteError } = await admin
      .from("oauth_tokens")
      .delete()
      .eq("user_id", user.id)
      .eq("provider", service);
    if (tokenDeleteError) {
      console.error("oauth_token_delete_failed", {
        code: typeof tokenDeleteError.code === "string" ? tokenDeleteError.code : "unknown",
      });
      return new Response(JSON.stringify({ error: "Could not disconnect service" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { error: statusError } = await admin
      .from("user_services")
      .update({ connected: false, connected_at: null })
      .eq("user_id", user.id)
      .eq("service", service);
    if (statusError) {
      console.error("oauth_service_status_update_failed", {
        code: typeof statusError.code === "string" ? statusError.code : "unknown",
      });
      return new Response(JSON.stringify({ error: "Could not update service status" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ disconnected: true, remote_revocation: remoteRevocation }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch {
    console.error("oauth_disconnect_unhandled_error");
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
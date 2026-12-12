import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { hasApprovedFktAccount } from "../_shared/account-approval.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const PROVIDER_TOKEN_URLS: Record<string, string> = {
  google: "https://oauth2.googleapis.com/token",
  microsoft: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
  github: "https://github.com/login/oauth/access_token",
};

const SERVICE_TO_PROVIDER: Record<string, string> = {
  gmail: "google",
  google_drive: "google",
  google_calendar: "google",
  onedrive: "microsoft",
  github: "github",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAuth = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await supabaseAuth.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!await hasApprovedFktAccount(() => supabaseAuth.rpc("fkt_account_access_status"))) return new Response(JSON.stringify({ error: "A conta aguarda aprovação do Administrador Global." }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const userId = user.id;
    const { service, action, params } = await req.json();

    if (!service || !SERVICE_TO_PROVIDER[service]) {
      return new Response(JSON.stringify({ error: "Invalid service" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const provider = SERVICE_TO_PROVIDER[service];
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Get current token
    const { data: oauthToken, error: oauthTokenError } = await supabaseAdmin
      .from("oauth_tokens")
      .select("*")
      .eq("user_id", userId)
      .eq("provider", service)
      .maybeSingle();

    if (oauthTokenError || !oauthToken) {
      return new Response(JSON.stringify({ error: "Service not connected" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let accessToken = oauthToken.access_token;
    const isExpired = oauthToken.expires_at ? new Date(oauthToken.expires_at) < new Date() : true;

    if (isExpired && oauthToken.refresh_token && provider !== 'github') {
      // Need refresh. Get credentials first.
      const { data: creds, error: credsError } = await supabaseAdmin
        .from("user_oauth_credentials")
        .select("client_id, client_secret")
        .eq("user_id", userId)
        .eq("provider", provider)
        .maybeSingle();

      if (credsError || !creds) {
        return new Response(JSON.stringify({ error: `No ${provider} credentials found for user` }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Refresh token
      const tokenRes = await fetch(PROVIDER_TOKEN_URLS[provider], {
        method: "POST",
        headers: { 
          "Content-Type": "application/x-www-form-urlencoded",
          "Accept": "application/json"
        },
        body: new URLSearchParams({
          client_id: creds.client_id,
          client_secret: creds.client_secret,
          refresh_token: oauthToken.refresh_token,
          grant_type: "refresh_token",
        }),
      });

      const tokenData = await tokenRes.json();
      if (!tokenRes.ok || typeof tokenData.access_token !== "string" || !tokenData.access_token) {
        console.error("oauth_token_refresh_failed", { provider, status: tokenRes.status });
        return new Response(JSON.stringify({ error: "Token refresh failed" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      accessToken = tokenData.access_token;
      const expiresAt = tokenData.expires_in ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString() : null;

      // Some providers rotate refresh tokens. Persist a replacement when
      // returned, while retaining the current token when the response omits it.
      const tokenUpdate: {
        access_token: string;
        expires_at: string | null;
        updated_at: string;
        refresh_token?: string;
      } = {
        access_token: accessToken,
        expires_at: expiresAt,
        updated_at: new Date().toISOString(),
      };
      if (typeof tokenData.refresh_token === "string" && tokenData.refresh_token.length > 0) {
        tokenUpdate.refresh_token = tokenData.refresh_token;
      }

      const { error: tokenUpdateError } = await supabaseAdmin
        .from("oauth_tokens")
        .update(tokenUpdate)
        .eq("user_id", userId)
        .eq("provider", service);
      if (tokenUpdateError) {
        console.error("oauth_token_refresh_persist_failed", {
          provider,
          code: typeof tokenUpdateError.code === "string" ? tokenUpdateError.code : "unknown",
        });
        return new Response(JSON.stringify({ error: "Token refresh persistence failed" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Perform action
    let result;
    if (service === "gmail") {
      if (action === "list_recent") {
        const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=5&q=is:unread", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const listData = await res.json() as { messages?: Array<{ id: string }> };
        const messages = await Promise.all((listData.messages ?? []).map(async (msg) => {
          const detailRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}`, {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          const detail = await detailRes.json() as { payload?: { headers?: Array<{ name?: string; value?: string }> }; snippet?: string };
          const headers = detail.payload?.headers || [];
          return {
            id: msg.id,
            from: headers.find((h) => h.name === "From")?.value || "Unknown",
            subject: headers.find((h) => h.name === "Subject")?.value || "(No Subject)",
            snippet: detail.snippet,
            date: headers.find((h) => h.name === "Date")?.value,
          };
        }));
        result = messages;
      }
    } else if (service === "google_calendar") {
      if (action === "list_upcoming") {
        const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${new Date().toISOString()}&maxResults=5&singleEvents=true&orderBy=startTime`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        result = await res.json();
      }
    } else if (service === "onedrive") {
      if (action === "list_files") {
        const res = await fetch("https://graph.microsoft.com/v1.0/me/drive/root/children", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        result = await res.json();
      }
    } else if (service === "github") {
      if (action === "list_repos") {
        const res = await fetch("https://api.github.com/user/repos?sort=updated&per_page=5", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        result = await res.json();
      }
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("service_proxy_unhandled_error");
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { hasFktAccountAccess } from "../_shared/account-approval.ts";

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
  outlook_calendar: "microsoft",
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

    if (!await hasFktAccountAccess(() => supabaseAuth.rpc("fkt_account_access_status"))) return new Response(JSON.stringify({ error: "A conta não está autorizada a utilizar o FKT." }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });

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
    } else if (service === "google_calendar" || service === "outlook_calendar") {
      const isGoogle = service === "google_calendar";
      const eventId = typeof params?.eventId === "string" ? params.eventId : "";
      const eventBody = params?.event;
      let url = isGoogle
        ? "https://www.googleapis.com/calendar/v3/calendars/primary/events"
        : "https://graph.microsoft.com/v1.0/me/events";
      let method = "GET";
      let body: string | undefined;

      if (action === "list_upcoming" || action === "list_events") {
        const query = new URLSearchParams();
        const maxResults = Math.min(Math.max(Number(params?.maxResults) || 50, 1), 250);
        if (isGoogle) {
          query.set("singleEvents", "true");
          query.set("orderBy", "startTime");
          query.set("timeMin", typeof params?.timeMin === "string" ? params.timeMin : new Date().toISOString());
          if (typeof params?.timeMax === "string") query.set("timeMax", params.timeMax);
          query.set("maxResults", String(Math.min(maxResults, 250)));
        } else {
          query.set("$orderby", "start/dateTime");
          query.set("$top", String(Math.min(maxResults, 100)));
          query.set("$select", "id,subject,body,start,end,location,webLink,lastModifiedDateTime");
          const outlookFilters: string[] = [];
          if (typeof params?.timeMin === "string") outlookFilters.push(`start/dateTime ge '${params.timeMin}'`);
          if (typeof params?.timeMax === "string") outlookFilters.push(`start/dateTime lt '${params.timeMax}'`);
          if (outlookFilters.length) query.set("$filter", outlookFilters.join(" and "));
        }

        let pageUrl: string | null = url + `?${query.toString()}`;
        const collected: unknown[] = [];
        // Providers paginate independently. Follow their continuation markers,
        // but cap the total returned records to the caller's requested limit.
        while (pageUrl && collected.length < maxResults) {
          const pageRes = await fetch(pageUrl, {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              ...(isGoogle ? {} : { Prefer: 'outlook.timezone="UTC"' }),
            },
          });
          if (!pageRes.ok) {
            const providerError = await pageRes.text();
            console.error("calendar_provider_request_failed", { service, action, status: pageRes.status });
            return new Response(JSON.stringify({ error: "Calendar provider request failed", status: pageRes.status, details: providerError.slice(0, 1000) }), {
              status: pageRes.status, headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          }
          const pageData = await pageRes.json();
          const pageItems = isGoogle ? pageData.items : pageData.value;
          if (!Array.isArray(pageItems)) break;
          collected.push(...pageItems.slice(0, maxResults - collected.length));
          if (isGoogle) {
            const nextToken = typeof pageData.nextPageToken === "string" ? pageData.nextPageToken : null;
            if (nextToken && collected.length < maxResults) {
              query.set("pageToken", nextToken);
              pageUrl = url + `?${query.toString()}`;
            } else pageUrl = null;
          } else {
            const nextLink = typeof pageData["@odata.nextLink"] === "string" ? pageData["@odata.nextLink"] : null;
            pageUrl = nextLink && collected.length < maxResults ? nextLink : null;
          }
        }
        result = isGoogle ? { items: collected } : { value: collected };
      } else if (action === "create_event" || action === "update_event") {
        if (!eventBody || typeof eventBody !== "object" || typeof eventBody.title !== "string" || !eventBody.title.trim() ||
            typeof eventBody.start !== "string" || typeof eventBody.end !== "string") {
          return new Response(JSON.stringify({ error: "Event requires title, start and end." }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        const startDate = new Date(eventBody.start);
        const endDate = new Date(eventBody.end);
        if (!Number.isFinite(startDate.getTime()) || !Number.isFinite(endDate.getTime()) || endDate <= startDate) {
          return new Response(JSON.stringify({ error: "Invalid event date range." }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        const externalEvent = isGoogle ? {
          summary: eventBody.title,
          description: typeof eventBody.description === "string" ? eventBody.description : undefined,
          location: typeof eventBody.location === "string" ? eventBody.location : undefined,
          start: { dateTime: startDate.toISOString() },
          end: { dateTime: endDate.toISOString() },
        } : {
          subject: eventBody.title,
          body: { contentType: "text", content: typeof eventBody.description === "string" ? eventBody.description : "" },
          location: typeof eventBody.location === "string" ? { displayName: eventBody.location } : undefined,
          start: { dateTime: startDate.toISOString(), timeZone: "UTC" },
          end: { dateTime: endDate.toISOString(), timeZone: "UTC" },
        };
        body = JSON.stringify(externalEvent);
        if (action === "create_event") method = "POST";
        else {
          if (!eventId) return new Response(JSON.stringify({ error: "eventId is required." }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
          method = "PATCH";
          url += isGoogle ? `/${encodeURIComponent(eventId)}` : `/${encodeURIComponent(eventId)}`;
        }
      } else if (action === "delete_event") {
        if (!eventId) return new Response(JSON.stringify({ error: "eventId is required." }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
        method = "DELETE";
        url += `/${encodeURIComponent(eventId)}`;
      } else {
        return new Response(JSON.stringify({ error: "Unsupported calendar action." }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const calendarRes = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${accessToken}`,
          ...(body ? { "Content-Type": "application/json" } : {}),
          ...(isGoogle ? {} : { Prefer: 'outlook.timezone="UTC"' }),
        },
        ...(body ? { body } : {}),
      });
      if (!calendarRes.ok) {
        const providerError = await calendarRes.text();
        console.error("calendar_provider_request_failed", { service, action, status: calendarRes.status });
        return new Response(JSON.stringify({ error: "Calendar provider request failed", status: calendarRes.status, details: providerError.slice(0, 1000) }), {
          status: calendarRes.status, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      result = calendarRes.status === 204 ? { success: true } : await calendarRes.json();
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

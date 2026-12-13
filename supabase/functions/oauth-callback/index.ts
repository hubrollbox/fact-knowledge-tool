import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "https://deno.land/x/jose@v5.9.6/index.ts";
import { DEFAULT_OAUTH_APP_URL, resolveOAuthReturnOrigin } from "../_shared/oauth-return-origin.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const APP_URL = Deno.env.get("APP_URL") || DEFAULT_OAUTH_APP_URL;
const REDIRECT_URI = Deno.env.get("GOOGLE_REDIRECT_URI") || `${SUPABASE_URL}/functions/v1/oauth-callback`;

const PROVIDER_TOKEN_URLS: Record<string, string> = {
  google: "https://oauth2.googleapis.com/token",
  microsoft: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
  github: "https://github.com/login/oauth/access_token",
};
const GOOGLE_JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const MICROSOFT_JWKS = createRemoteJWKSet(new URL("https://login.microsoftonline.com/common/discovery/v2.0/keys"));


const decodeUnverifiedPayload = (token: string): Record<string, unknown> | null => {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
    const parsed: unknown = JSON.parse(atob(padded));
    return parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : null;
  } catch {
    return null;
  }
};

Deno.serve(async (req) => {
  let returnOrigin: string | null = null;
  const redirectError = (reason: string) =>
    Response.redirect(`${returnOrigin || APP_URL}/gestao/perfil?oauth=error&message=${encodeURIComponent(reason)}`, 302);

  try {
    const url = new URL(req.url);
    const code = url.searchParams.get("code");
    const stateParam = url.searchParams.get("state");

    if (!stateParam) return redirectError(url.searchParams.has("error") ? "provider_authorization_denied" : "missing_params");

    let state: { nonce?: string };
    try {
      const decoded = JSON.parse(atob(stateParam));
      state = decoded && typeof decoded === "object" ? decoded : {};
    } catch {
      return redirectError("invalid_state");
    }
    if (typeof state.nonce !== "string" || state.nonce.length < 20) {
      return redirectError("missing_nonce");
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Consume the nonce atomically: a concurrent/replayed callback can only win once.
    const { data: nonceRecord, error: nonceError } = await supabase
      .from("oauth_state_nonces")
      .delete()
      .eq("nonce", state.nonce)
      .gt("expires_at", new Date().toISOString())
      .select("id, user_id, service, provider, service_email, return_origin")
      .maybeSingle();

    if (nonceError || !nonceRecord) {
      console.error("Invalid, expired or already used OAuth state");
      return redirectError("invalid_or_expired_state");
    }

    returnOrigin = resolveOAuthReturnOrigin(nonceRecord.return_origin);
    const { user_id: userId, service, provider, service_email: serviceEmail } = nonceRecord;

    const [{ data: approval, error: approvalError }, { data: globalAdmin, error: globalAdminError }] = await Promise.all([
      supabase.from("fkt_account_approvals").select("status").eq("user_id", userId).maybeSingle(),
      supabase.from("fkt_global_admins").select("user_id").eq("user_id", userId).maybeSingle(),
    ]);
    if (approvalError || globalAdminError || (!globalAdmin && (!approval || approval.status === "rejected"))) {
      return redirectError("account_not_approved");
    }

    if (url.searchParams.has("error")) return redirectError("provider_authorization_denied");
    if (!code) return redirectError("missing_params");
    if (!PROVIDER_TOKEN_URLS[provider]) return redirectError("unsupported_provider");

    const { data: creds, error: credsError } = await supabase
      .from("user_oauth_credentials")
      .select("client_id, client_secret")
      .eq("user_id", userId)
      .eq("provider", provider)
      .maybeSingle();

    if (credsError || !creds?.client_id || !creds?.client_secret) {
      console.error("OAuth credentials unavailable for callback");
      return redirectError("no_credentials");
    }

    const tokenParams = new URLSearchParams({
      code,
      client_id: creds.client_id,
      client_secret: creds.client_secret,
      redirect_uri: REDIRECT_URI,
      grant_type: "authorization_code",
    });
    const tokenRes = await fetch(PROVIDER_TOKEN_URLS[provider], {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: tokenParams,
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      console.error("OAuth token exchange failed", { provider, status: tokenRes.status });
      return redirectError("token_exchange_failed");
    }

    if (provider === "google" || provider === "microsoft") {
      if (typeof tokenData.id_token !== "string") return redirectError("missing_id_token");
      const untrusted = decodeUnverifiedPayload(tokenData.id_token);
      if (!untrusted || untrusted.nonce !== state.nonce) return redirectError("nonce_mismatch");

      let claims: Record<string, unknown>;
      try {
        if (provider === "google") {
          const verified = await jwtVerify(tokenData.id_token, GOOGLE_JWKS, {
            audience: creds.client_id,
            issuer: ["https://accounts.google.com", "accounts.google.com"],
            algorithms: ["RS256"],
            requiredClaims: ["exp", "iat", "sub"],
          });
          claims = verified.payload as Record<string, unknown>;
          if (claims.email_verified !== true) return redirectError("email_not_verified");
        } else {
          const tenantId = typeof untrusted.tid === "string" ? untrusted.tid : "";
          if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)) {
            return redirectError("invalid_identity_tenant");
          }
          const verified = await jwtVerify(tokenData.id_token, MICROSOFT_JWKS, {
            audience: creds.client_id,
            issuer: `https://login.microsoftonline.com/${tenantId}/v2.0`,
            algorithms: ["RS256"],
          });
          claims = verified.payload as Record<string, unknown>;
        }
      } catch (verificationError) {
        console.error("oidc_token_verification_failed", {
          provider,
          error_type: verificationError instanceof Error ? verificationError.name : "unknown",
        });
        return redirectError("invalid_identity_token");
      }

      const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
      if (audiences.length > 1 && claims.azp !== creds.client_id) {
        return redirectError("invalid_authorized_party");
      }
      if (typeof claims.sub !== "string" || !claims.sub) return redirectError("missing_subject");
      if (claims.nonce !== state.nonce) return redirectError("nonce_mismatch");
      // Google exposes an explicit email_verified claim. Microsoft does not
      // guarantee a verified email claim in every tenant/account type, so the
      // supplied address is only a login hint there; OIDC signature, issuer,
      // audience, expiry and nonce bind the authenticated Microsoft identity.
      if (provider === "google" && serviceEmail) {
        const verifiedEmail = typeof claims.email === "string" ? claims.email : "";
        if (!verifiedEmail || verifiedEmail.trim().toLowerCase() !== serviceEmail.trim().toLowerCase()) {
          return redirectError("email_mismatch");
        }
      }
    } else if (serviceEmail) {
      const headers = {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      };
      if (serviceEmail.includes("@")) {
        const emailRes = await fetch("https://api.github.com/user/emails", { headers });
        if (!emailRes.ok) return redirectError("github_email_verification_failed");
        const emails = await emailRes.json();
        const primaryVerified = Array.isArray(emails) && emails.some((entry) =>
          entry && entry.primary === true && entry.verified === true &&
          typeof entry.email === "string" &&
          entry.email.trim().toLowerCase() === serviceEmail.trim().toLowerCase()
        );
        if (!primaryVerified) return redirectError("email_mismatch");
      } else {
        const userRes = await fetch("https://api.github.com/user", { headers });
        if (!userRes.ok) return redirectError("github_identity_verification_failed");
        const githubUser = await userRes.json();
        if (typeof githubUser.login !== "string" ||
            githubUser.login.toLowerCase() !== serviceEmail.trim().replace(/^@/, "").toLowerCase()) {
          return redirectError("username_mismatch");
        }
      }
    }

    const expiresAt = tokenData.expires_in
      ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
      : null;
    const { error: upsertError } = await supabase.from("oauth_tokens").upsert(
      {
        user_id: userId,
        provider: service,
        access_token: tokenData.access_token,
        refresh_token: tokenData.refresh_token || null,
        expires_at: expiresAt,
        scopes: typeof tokenData.scope === "string" ? tokenData.scope.split(" ") : [],
      },
      { onConflict: "user_id,provider" },
    );
    if (upsertError) {
      console.error("oauth_token_storage_failed", { code: typeof upsertError.code === "string" ? upsertError.code : "unknown" });
      return redirectError("storage_failed");
    }

    const { error: serviceError } = await supabase.from("user_services").upsert(
      { user_id: userId, service, connected: true, connected_at: new Date().toISOString() },
      { onConflict: "user_id,service" },
    );
    if (serviceError) {
      console.error("oauth_service_status_update_failed", { code: typeof serviceError.code === "string" ? serviceError.code : "unknown" });
      return redirectError("service_status_failed");
    }

    return Response.redirect(`${returnOrigin || APP_URL}/gestao/perfil?oauth=success&service=${encodeURIComponent(service)}`, 302);
  } catch (error) {
    console.error("oauth_callback_unhandled_error");
    return redirectError("internal_error");
  }
});

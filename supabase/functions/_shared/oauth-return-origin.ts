export const DEFAULT_OAUTH_APP_URL = "https://v0-fact-knowledge-tool.vercel.app";

export const OAUTH_RETURN_ORIGINS = new Set([
  "https://fact-knowledge-tool.lovable.app",
  "https://v0-fact-knowledge-tool.vercel.app",
]);

/** Returns an exact allow-listed HTTPS origin, never a path or arbitrary URL. */
export function resolveOAuthReturnOrigin(origin: string | null): string | null {
  if (!origin) return null;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== "https:" || parsed.origin !== origin) return null;
    return OAUTH_RETURN_ORIGINS.has(parsed.origin) ? parsed.origin : null;
  } catch {
    return null;
  }
}

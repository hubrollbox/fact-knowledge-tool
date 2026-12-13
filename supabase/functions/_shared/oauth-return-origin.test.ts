import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { DEFAULT_OAUTH_APP_URL, resolveOAuthReturnOrigin } from "./oauth-return-origin.ts";

Deno.test("uses the official Vercel alias as the default callback destination", () => {
  assertEquals(DEFAULT_OAUTH_APP_URL, "https://v0-fact-knowledge-tool.vercel.app");
});

import { resolveOAuthReturnOrigin } from "./oauth-return-origin.ts";

Deno.test("accepts the Lovable origin", () => {
  assertEquals(resolveOAuthReturnOrigin("https://fact-knowledge-tool.lovable.app"), "https://fact-knowledge-tool.lovable.app");
});

Deno.test("accepts the configured Vercel origin", () => {
  assertEquals(resolveOAuthReturnOrigin("https://v0-fact-knowledge-tool.vercel.app"), "https://v0-fact-knowledge-tool.vercel.app");
});

Deno.test("rejects unknown origins and non-HTTPS origins", () => {
  assertEquals(resolveOAuthReturnOrigin("https://attacker.example"), null);
  assertEquals(resolveOAuthReturnOrigin("http://fact-knowledge-tool.lovable.app"), null);
});

Deno.test("rejects origins containing paths, credentials, or altered hostnames", () => {
  assertEquals(resolveOAuthReturnOrigin("https://fact-knowledge-tool.lovable.app/evil"), null);
  assertEquals(resolveOAuthReturnOrigin("https://fact-knowledge-tool.lovable.app.attacker.example"), null);
  assertEquals(resolveOAuthReturnOrigin("https://user@fact-knowledge-tool.lovable.app"), null);
});

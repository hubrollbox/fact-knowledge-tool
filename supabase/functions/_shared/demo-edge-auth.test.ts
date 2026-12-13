import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { authorizeDemoRequest } from "./demo-edge-auth.ts";

Deno.test("Demo authorization: missing or malformed Bearer token returns 401 without invoking dependencies", async () => {
  let verificationCalls = 0;
  let adminCalls = 0;
  for (const token of [null, "", "Basic token", "Bearer "]) {
    const result = await authorizeDemoRequest(token, async () => {
      verificationCalls += 1;
      return { userId: "user-1" };
    }, async () => {
      adminCalls += 1;
      return { isGlobalAdmin: true };
    });
    assertEquals(result, { authorized: false, status: 401, error: "Sessão inválida." });
  }
  assertEquals(verificationCalls, 0);
  assertEquals(adminCalls, 0);
});

Deno.test("Demo authorization: invalid or expired session returns 401 and never checks Global Admin", async () => {
  let adminCalls = 0;
  const result = await authorizeDemoRequest("Bearer invalid", async () => ({
    userId: null,
    error: new Error("invalid JWT"),
  }), async () => {
    adminCalls += 1;
    return { isGlobalAdmin: true };
  });
  assertEquals(result, { authorized: false, status: 401, error: "Sessão inválida ou expirada." });
  assertEquals(adminCalls, 0);
});

Deno.test("Demo authorization: false, null and non-boolean admin results return 403", async () => {
  for (const isGlobalAdmin of [false, null, "true", 1]) {
    const result = await authorizeDemoRequest("Bearer valid", async () => ({
      userId: "user-1",
    }), async () => ({ isGlobalAdmin }));
    assertEquals(result, {
      authorized: false,
      status: 403,
      error: "Apenas o Administrador Global FKT pode executar esta operação.",
    });
  }
});

Deno.test("Demo authorization: only explicit true authorizes and returns the verified actor", async () => {
  const calls: string[] = [];
  const result = await authorizeDemoRequest("Bearer valid", async (authorization) => {
    calls.push(authorization);
    return { userId: "global-admin-1" };
  }, async () => {
    calls.push("global-admin-check");
    return { isGlobalAdmin: true };
  });
  assertEquals(result, { authorized: true, userId: "global-admin-1" });
  assertEquals(calls, ["Bearer valid", "global-admin-check"]);
});

Deno.test("Demo authorization: RPC errors fail closed by throwing before authorization succeeds", async () => {
  await assertRejects(
    () => authorizeDemoRequest("Bearer valid", async () => ({ userId: "user-1" }), async () => ({
      isGlobalAdmin: null,
      error: new Error("RPC unavailable"),
    })),
    Error,
    "RPC unavailable",
  );
});

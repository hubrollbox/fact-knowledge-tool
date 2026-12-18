import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { hasFktAccountAccess } from "./account-approval.ts";

Deno.test("allows only approved accounts", async () => {
  assertEquals(
    await hasFktAccountAccess(async () => ({ data: [{ status: "approved" }], error: null })),
    true,
  );
  assertEquals(
    await hasFktAccountAccess(async () => ({ data: [{ status: "pending" }], error: null })),
    false,
  );
});

Deno.test("blocks rejected and unknown account states", async () => {
  assertEquals(
    await hasFktAccountAccess(async () => ({ data: [{ status: "rejected" }], error: null })),
    false,
  );
  assertEquals(
    await hasFktAccountAccess(async () => ({ data: [{ status: "unknown" }], error: null })),
    false,
  );
});

Deno.test("fails closed when the account-state check fails or returns no status", async () => {
  assertEquals(
    await hasFktAccountAccess(async () => ({ data: null, error: new Error("unavailable") })),
    false,
  );
  assertEquals(
    await hasFktAccountAccess(async () => ({ data: [], error: null })),
    false,
  );
});

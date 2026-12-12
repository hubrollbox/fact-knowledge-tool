import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { hasApprovedFktAccount } from "./account-approval.ts";

Deno.test("allows an account with approved status", async () => {
  assertEquals(
    await hasApprovedFktAccount(async () => ({ data: [{ status: "approved" }], error: null })),
    true,
  );
});

Deno.test("blocks pending and rejected accounts", async () => {
  assertEquals(
    await hasApprovedFktAccount(async () => ({ data: [{ status: "pending" }], error: null })),
    false,
  );
  assertEquals(
    await hasApprovedFktAccount(async () => ({ data: [{ status: "rejected" }], error: null })),
    false,
  );
});

Deno.test("fails closed when the approval check fails or returns no status", async () => {
  assertEquals(
    await hasApprovedFktAccount(async () => ({ data: null, error: new Error("unavailable") })),
    false,
  );
  assertEquals(
    await hasApprovedFktAccount(async () => ({ data: [], error: null })),
    false,
  );
});

import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { hasFktAccountAccess } from "./account-approval.ts";

Deno.test("allows Core-eligible pending and approved accounts", async () => {
  for (const status of ["pending", "approved"]) {
    assertEquals(
      await hasFktAccountAccess(async () => ({ data: [{ status }], error: null })),
      true,
    );
  }
});

Deno.test("blocks rejected and unknown account states", async () => {
  for (const status of ["rejected", "unknown"]) {
    assertEquals(
      await hasFktAccountAccess(async () => ({ data: [{ status }], error: null })),
      false,
    );
  }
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
  assertEquals(
    await hasFktAccountAccess(async () => ({ data: [{}], error: null })),
    false,
  );
});

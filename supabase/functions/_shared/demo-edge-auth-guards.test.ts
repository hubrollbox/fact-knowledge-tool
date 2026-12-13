import { assert, assertStringIncludes } from "https://deno.land/std@0.224.0/assert/mod.ts";

const functions = [
  "provision-fkt-demo-users",
  "seed-fkt-demo-works",
  "seed-fkt-demo-inspect",
  "seed-fkt-demo-perito",
] as const;

for (const name of functions) {
  Deno.test(`${name}: rejects requests without a Bearer session before creating clients`, async () => {
    const source = await Deno.readTextFile(new URL(`../${name}/index.ts`, import.meta.url));
    const bearerGuard = source.indexOf('if (!authorization?.startsWith("Bearer "))');
    const callerClient = source.indexOf("const caller = createClient(");
    assert(bearerGuard >= 0, "Bearer-token guard must exist");
    assert(callerClient > bearerGuard, "caller client must only be created after the Bearer-token guard");
    assertStringIncludes(source, "Sessão inválida.");
  });

  Deno.test(`${name}: validates the JWT and requires an explicit Global Admin result before service-role use`, async () => {
    const source = await Deno.readTextFile(new URL(`../${name}/index.ts`, import.meta.url));
    const verifyUser = source.indexOf("caller.auth.getUser()");
    const globalAdminCheck = source.indexOf('caller.rpc("is_fkt_global_admin")');
    const strictAdminDecision = source.indexOf("isGlobalAdmin !== true");
    const serviceRoleClient = source.indexOf("createClient(url, serviceRoleKey");
    assert(verifyUser >= 0, "JWT must be verified with auth.getUser()");
    assert(globalAdminCheck > verifyUser, "Global Admin RPC must follow JWT verification");
    assert(strictAdminDecision > globalAdminCheck, "Global Admin result must be checked strictly");
    assert(serviceRoleClient > strictAdminDecision, "service_role client must only be created after Global Admin authorization");
    assertStringIncludes(source, "403");
  });
}

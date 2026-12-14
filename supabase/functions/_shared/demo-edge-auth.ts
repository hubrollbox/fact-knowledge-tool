export type DemoAuthorizationResult =
  | { authorized: true; userId: string }
  | { authorized: false; status: 401 | 403; error: string };

type VerifiedSession = { userId: string | null; error?: unknown };
type GlobalAdminCheck = { isGlobalAdmin: unknown; error?: unknown };

/**
 * Shared fail-closed authorization gate for Demo Edge Functions.
 * Client creation and all privileged work must remain inside callbacks
 * executed only after the preceding authorization step has succeeded.
 */
export async function authorizeDemoRequest(
  authorization: string | null,
  verifySession: (authorization: string) => Promise<VerifiedSession>,
  checkGlobalAdmin: () => Promise<GlobalAdminCheck>,
): Promise<DemoAuthorizationResult> {
  if (!authorization?.startsWith("Bearer ") || authorization.length <= "Bearer ".length) {
    return { authorized: false, status: 401, error: "Sessão inválida." };
  }

  const session = await verifySession(authorization);
  if (session.error || !session.userId) {
    return { authorized: false, status: 401, error: "Sessão inválida ou expirada." };
  }

  const adminCheck = await checkGlobalAdmin();
  if (adminCheck.error) throw adminCheck.error;
  if (adminCheck.isGlobalAdmin !== true) {
    return { authorized: false, status: 403, error: "Apenas o Administrador Global FKT pode executar esta operação." };
  }

  return { authorized: true, userId: session.userId };
}

export type DemoHttpAuthorizationResult =
  | { authorized: true; userId: string }
  | { authorized: false; response: Response };

/** Request-level adapter used by Demo handlers to produce their real HTTP denial response. */
export async function authorizeDemoHttpRequest(
  request: Request,
  verifySession: (authorization: string) => Promise<VerifiedSession>,
  checkGlobalAdmin: () => Promise<GlobalAdminCheck>,
  respond: (body: { error: string }, status: 401 | 403) => Response,
): Promise<DemoHttpAuthorizationResult> {
  const result = await authorizeDemoRequest(
    request.headers.get("Authorization"),
    verifySession,
    checkGlobalAdmin,
  );
  if (!result.authorized) {
    return { authorized: false, response: respond({ error: result.error }, result.status) };
  }
  return result;
}

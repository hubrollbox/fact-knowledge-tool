export interface DemoUserClaims {
  app_metadata?: Record<string, unknown> | null;
}

/**
 * Demo privileges are bound to a server-issued app_metadata flag and the exact
 * workspace id. user_metadata and workspace names are never authorization.
 */
export function isDemoWorkspace(
  user: DemoUserClaims | null | undefined,
  workspaceId: string | null | undefined,
): boolean {
  if (!user || !workspaceId) return false;
  return user.app_metadata?.fkt_demo === true
    && user.app_metadata.fkt_demo_workspace_id === workspaceId;
}

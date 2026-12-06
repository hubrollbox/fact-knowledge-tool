export class WorksWorkspaceAccessRevokedError extends Error {
  constructor() {
    super('O acesso a este espaço de trabalho foi revogado ou deixou de estar activo. As alterações offline foram preservadas.');
    this.name = 'WorksWorkspaceAccessRevokedError';
  }
}

export class WorksWorkspaceSessionError extends Error {
  constructor(message = 'A sessão autenticada já não é válida. Volte a iniciar sessão para sincronizar as alterações.') {
    super(message);
    this.name = 'WorksWorkspaceSessionError';
  }
}

export type WorksWorkspaceRole = 'owner' | 'editor' | 'viewer';

interface WorksAuthorizationClient {
  auth: {
    getUser: () => Promise<{
      data: { user: { id: string } | null };
      error: { message?: string } | null;
    }>;
  };
  rpc: (
    functionName: 'workspace_role_for_user',
    args: { _ws: string; _uid: string },
  ) => PromiseLike<{ data: string | null; error: { message?: string } | null }>;
}

/**
 * Revalidates the current session and Core workspace membership against the
 * server. The workspace id is only a lookup key; it is never proof of access.
 */
export async function revalidarAcessoWorksWorkspace(
  client: WorksAuthorizationClient,
  expectedUserId: string,
  workspaceId: string,
  isOnline: () => boolean,
): Promise<WorksWorkspaceRole> {
  if (!isOnline()) throw new Error('Sem ligação à Internet. A sincronização aguarda pela recuperação da ligação.');

  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user || user.id !== expectedUserId) throw new WorksWorkspaceSessionError();

  const { data: role, error: roleError } = await client.rpc('workspace_role_for_user', {
    _ws: workspaceId,
    _uid: expectedUserId,
  });
  if (roleError) throw roleError;
  if (role !== 'owner' && role !== 'editor' && role !== 'viewer') throw new WorksWorkspaceAccessRevokedError();
  if (!isOnline()) throw new Error('A ligação foi interrompida durante a validação. A sincronização foi suspensa.');

  return role;
}

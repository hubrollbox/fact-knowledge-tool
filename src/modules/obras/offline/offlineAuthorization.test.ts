import { describe, expect, it, vi } from 'vitest';
import {
  revalidarAcessoWorksWorkspace,
  WorksWorkspaceAccessRevokedError,
  WorksWorkspaceSessionError,
} from './offlineAuthorization';

function client(userId: string | null, role: string | null, errors: { user?: Error; role?: Error } = {}) {
  return {
    auth: {
      getUser: vi.fn(async () => ({
        data: { user: userId ? { id: userId } : null },
        error: errors.user ?? null,
      })),
    },
    rpc: vi.fn(async () => ({
      data: role,
      error: errors.role ?? null,
    })),
  };
}

describe('revalidarAcessoWorksWorkspace', () => {
  it('permite sincronizar quando a sessão e a membership continuam válidas', async () => {
    const api = client('user-1', 'editor');
    await expect(revalidarAcessoWorksWorkspace(api, 'user-1', 'workspace-1', () => true))
      .resolves.toBe('editor');
    expect(api.rpc).toHaveBeenCalledWith('workspace_role_for_user', {
      _ws: 'workspace-1',
      _uid: 'user-1',
    });
  });

  it('bloqueia quando a membership foi removida ou o workspace deixou de ser acessível', async () => {
    const api = client('user-1', null);
    await expect(revalidarAcessoWorksWorkspace(api, 'user-1', 'workspace-1', () => true))
      .rejects.toBeInstanceOf(WorksWorkspaceAccessRevokedError);
  });

  it('não aceita a membership Core legada admin para sincronização offline', async () => {
    const api = client('user-1', 'admin');
    await expect(revalidarAcessoWorksWorkspace(api, 'user-1', 'workspace-1', () => true))
      .rejects.toBeInstanceOf(WorksWorkspaceAccessRevokedError);
  });

  it('reconhece o Owner apenas quando a RPC confirma a titularidade', async () => {
    const api = client('user-1', 'owner');
    await expect(revalidarAcessoWorksWorkspace(api, 'user-1', 'workspace-1', () => true))
      .resolves.toBe('owner');
  });

  it('bloqueia quando a sessão pertence a outro utilizador', async () => {
    const api = client('user-2', 'editor');
    await expect(revalidarAcessoWorksWorkspace(api, 'user-1', 'workspace-1', () => true))
      .rejects.toBeInstanceOf(WorksWorkspaceSessionError);
    expect(api.rpc).not.toHaveBeenCalled();
  });

  it('bloqueia quando não existe sessão autenticada', async () => {
    const api = client(null, 'editor');
    await expect(revalidarAcessoWorksWorkspace(api, 'user-1', 'workspace-1', () => true))
      .rejects.toBeInstanceOf(WorksWorkspaceSessionError);
  });

  it('não inicia validação sem ligação', async () => {
    const api = client('user-1', 'editor');
    await expect(revalidarAcessoWorksWorkspace(api, 'user-1', 'workspace-1', () => false))
      .rejects.toThrow('Sem ligação à Internet');
    expect(api.auth.getUser).not.toHaveBeenCalled();
  });

  it('preserva a falha de rede/servidor como erro, sem a tratar como revogação', async () => {
    const api = client('user-1', null, { role: new Error('Failed to fetch') });
    await expect(revalidarAcessoWorksWorkspace(api, 'user-1', 'workspace-1', () => true))
      .rejects.toThrow('Failed to fetch');
  });
});

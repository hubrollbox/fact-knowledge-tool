import { supabase } from '@/integrations/supabase/client';

export type CoreWorkspaceRole = 'owner' | 'editor' | 'viewer';
export type CoreWorkspaceMember = { user_id: string; role: CoreWorkspaceRole };

/**
 * Lists only members whose role is valid under the canonical Core resolver.
 * Legacy admin/forged-owner rows and the Global Administrator resolve to no role.
 */
export async function listWorkspaceCoreMembers(workspaceId: string): Promise<CoreWorkspaceMember[]> {
  const [{ data: memberships, error: membershipsError }, { data: workspace, error: workspaceError }] = await Promise.all([
    supabase.from('workspace_members').select('user_id').eq('workspace_id', workspaceId),
    supabase.from('workspaces').select('user_id').eq('id', workspaceId).maybeSingle(),
  ]);

  if (membershipsError) throw membershipsError;
  if (workspaceError) throw workspaceError;

  const userIds = [...new Set([
    ...(memberships ?? []).map((membership) => membership.user_id),
    ...(workspace?.user_id ? [workspace.user_id] : []),
  ])];

  const resolved = await Promise.all(userIds.map(async (userId) => {
    const { data: role, error } = await (supabase as any).rpc('workspace_role_for_user', {
      _ws: workspaceId,
      _uid: userId,
    });
    if (error) throw error;
    if (role !== 'owner' && role !== 'editor' && role !== 'viewer') return null;
    return { user_id: userId, role } as CoreWorkspaceMember;
  }));

  return resolved.filter((member): member is CoreWorkspaceMember => member !== null);
}

import { supabase } from '@/integrations/supabase/client';

export type CoreWorkspaceRole = 'owner' | 'editor' | 'viewer';
export type CoreWorkspaceMember = { user_id: string; role: CoreWorkspaceRole };

/**
 * Lists only roles visible to the current actor under the Core/Inspect model.
 * Legacy admin, forged Owner and Global Administrator memberships are omitted.
 */
export async function listWorkspaceCoreMembers(workspaceId: string): Promise<CoreWorkspaceMember[]> {
  const { data, error } = await (supabase as any).rpc('list_workspace_core_members', {
    _ws: workspaceId,
  });
  if (error) throw error;
  return (data ?? []) as CoreWorkspaceMember[];
}

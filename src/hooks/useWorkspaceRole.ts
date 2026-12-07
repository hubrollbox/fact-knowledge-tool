import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';

export type WorkspaceRole = 'owner' | 'editor' | 'viewer' | null;
type StoredWorkspaceRole = Exclude<WorkspaceRole, null> | 'admin';

/** Resolve the role for the active workspace, not the first workspace found for the account. */
export function useWorkspaceRole() {
  const { user } = useAuth();
  const { workspace } = useModuloActivo();
  const workspaceId = workspace?.id ?? null;

  const { data, isLoading } = useQuery({
    queryKey: ['workspace-role', workspaceId, user?.id],
    queryFn: async (): Promise<StoredWorkspaceRole | null> => {
      if (!user || !workspaceId) return null;
      if (workspace?.user_id === user.id) return 'owner';

      const { data: membership, error } = await supabase
        .from('workspace_members')
        .select('role')
        .eq('workspace_id', workspaceId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) throw error;
      return (membership?.role as StoredWorkspaceRole) ?? null;
    },
    enabled: !!user && !!workspaceId,
    refetchInterval: 30 * 1000,
    refetchOnWindowFocus: true,
  });

  const storedRole = data ?? null;
  const isLegacyAdmin = storedRole === 'admin';
  const role: WorkspaceRole = isLegacyAdmin ? 'viewer' : storedRole;
  const isOwner = role === 'owner';
  // Legacy `admin` memberships are not a Core role and must not inherit Owner privileges.
  const canWrite = isOwner || role === 'editor';

  return { role, isOwner, isLegacyAdmin, canWrite, isLoading };
}

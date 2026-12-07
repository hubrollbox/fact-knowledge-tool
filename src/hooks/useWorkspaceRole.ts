import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useFktGlobalAdmin } from '@/hooks/useFktGlobalAdmin';

export type WorkspaceRole = 'owner' | 'editor' | 'viewer' | null;

/** Resolve only the active workspace role; Global Admin is never a workspace member. */
export function useWorkspaceRole() {
  const { user } = useAuth();
  const { workspace } = useModuloActivo();
  const workspaceId = workspace?.id ?? null;
  const {
    isGlobalAdmin,
    isLoading: globalAdminLoading,
    isError: globalAdminError,
  } = useFktGlobalAdmin();

  const { data, isLoading } = useQuery({
    queryKey: ['workspace-role', workspaceId, user?.id, isGlobalAdmin],
    queryFn: async (): Promise<WorkspaceRole> => {
      if (!user || !workspaceId || isGlobalAdmin || globalAdminError) return null;
      if (workspace?.user_id === user.id) return 'owner';

      const { data: membership, error } = await supabase
        .from('workspace_members')
        .select('role')
        .eq('workspace_id', workspaceId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) throw error;
      return membership?.role === 'editor' || membership?.role === 'viewer'
        ? membership.role
        : null;
    },
    enabled: !!user && !!workspaceId && !globalAdminLoading && !globalAdminError,
  });

  const role: WorkspaceRole = data === 'owner' || data === 'editor' || data === 'viewer' ? data : null;
  const isOwner = role === 'owner';
  const canWrite = isOwner || role === 'editor';

  return { role, isOwner, canWrite, isLoading: globalAdminLoading || isLoading };
}

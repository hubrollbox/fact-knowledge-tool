import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useFktGlobalAdmin } from '@/hooks/useFktGlobalAdmin';

export type WorkspaceRole = 'owner' | 'editor' | 'viewer' | null;
type ResolvedWorkspaceRole = {
  role: WorkspaceRole;
  isLegacyAdmin: boolean;
};

/** Resolve workspace authority only after excluding the platform-wide administrator. */
export function useWorkspaceRole() {
  const { user } = useAuth();
  const { workspace } = useModuloActivo();
  const workspaceId = workspace?.id ?? null;
  const {
    isGlobalAdmin,
    isLoading: isGlobalAdminLoading,
    isError: isGlobalAdminError,
  } = useFktGlobalAdmin();

  const { data, isLoading: isRoleLoading, isError: isRoleError, error: roleError } = useQuery({
    queryKey: ['workspace-role', workspaceId, user?.id],
    queryFn: async (): Promise<ResolvedWorkspaceRole> => {
      if (!user || !workspaceId) return { role: null, isLegacyAdmin: false };

      if (workspace?.user_id === user.id) {
        return { role: 'owner', isLegacyAdmin: false };
      }

      const { data: membership, error } = await supabase
        .from('workspace_members')
        .select('role')
        .eq('workspace_id', workspaceId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) throw error;

      if (membership?.role === 'editor' || membership?.role === 'viewer') {
        return { role: membership.role, isLegacyAdmin: false };
      }

      return {
        role: null,
        isLegacyAdmin: membership?.role === 'admin',
      };
    },
    enabled: !!user && !!workspaceId && !isGlobalAdminLoading && !isGlobalAdminError && !isGlobalAdmin,
    refetchInterval: 30 * 1000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  // Fail closed: the Global Admin and sessions whose global identity cannot
  // be verified never inherit a workspace role in the client.
  const role = isGlobalAdminLoading || isGlobalAdmin || isGlobalAdminError ? null : data?.role ?? null;
  const isOwner = role === 'owner';
  // Global Admin has Owner-equivalent operational access without becoming the workspace Owner.
  const hasOwnerAccess = isOwner || isGlobalAdmin;
  const canWrite = hasOwnerAccess || role === 'editor';

  return {
    role,
    isOwner,
    hasOwnerAccess,
    isLegacyAdmin: data?.isLegacyAdmin ?? false,
    canWrite,
    isLoading: isGlobalAdminLoading || (!isGlobalAdmin && !isGlobalAdminError && isRoleLoading),
    isError: isGlobalAdminError || isRoleError,
    error: roleError ?? null,
  };
}

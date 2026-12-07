import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useFktGlobalAdmin } from '@/hooks/useFktGlobalAdmin';
import { resolveWorkspaceId, useSelectedWorkspaceId } from '@/hooks/workspaceSelection';

const workspaceCacheKey = (userId: string) => 'fkt:works:workspace:v2:' + userId;

function isNetworkFailure(error: unknown) {
  if (!navigator.onLine) return true;
  const message = error instanceof Error ? error.message : String(error);
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|offline|timeout/i.test(message);
}

export function useObrasWorkspace() {
  const { user } = useAuth();
  const selectedWorkspaceId = useSelectedWorkspaceId(user?.id);
  const { isGlobalAdmin, isLoading: globalAdminLoading, isError: globalAdminError } = useFktGlobalAdmin();
  const { data } = useQuery({
    queryKey: ['workspace', user?.id, selectedWorkspaceId, isGlobalAdmin],
    queryFn: async () => {
      if (!user?.id || isGlobalAdmin || globalAdminError) return null;
      try {
        const [{ data: owned, error: ownerError }, { data: memberships, error: memberError }] = await Promise.all([
          supabase.from('workspaces').select('*').eq('user_id', user.id),
          supabase.from('workspace_members').select('workspace_id').eq('user_id', user.id).in('role', ['editor', 'viewer']),
        ]);
        if (ownerError) throw ownerError;
        if (memberError) throw memberError;

        const workspaceIds = [...new Set([...(owned ?? []).map((item) => item.id), ...(memberships ?? []).map((item) => item.workspace_id)])];
        if (workspaceIds.length === 0) return null;

        const { data: accessible, error: accessibleError } = await supabase
          .from('workspaces')
          .select('*')
          .in('id', workspaceIds);
        if (accessibleError) throw accessibleError;

        const activeId = resolveWorkspaceId(accessible ?? [], selectedWorkspaceId, user.id);
        const activeWorkspace = (accessible ?? []).find((item) => item.id === activeId) ?? null;
        if (activeWorkspace) localStorage.setItem(workspaceCacheKey(user.id), activeWorkspace.id);
        return activeWorkspace;
      } catch (error) {
        if (!isNetworkFailure(error)) throw error;
        const cachedId = selectedWorkspaceId ?? localStorage.getItem(workspaceCacheKey(user.id));
        if (!cachedId) throw new Error('Este dispositivo ainda não tem um espaço de trabalho preparado para utilização offline.');
        return { id: cachedId };
      }
    },
    enabled: !!user && !globalAdminLoading && !globalAdminError,
    staleTime: 5 * 60 * 1000,
  });
  return data?.id ?? null;
}

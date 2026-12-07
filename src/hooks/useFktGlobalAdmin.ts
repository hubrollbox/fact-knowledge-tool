import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/** Platform-wide authority is independent from workspace ownership or membership. */
export function useFktGlobalAdmin() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['fkt-global-admin', user?.id],
    enabled: !!user,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('is_fkt_global_admin');
      if (error) throw error;
      return data === true;
    },
  });
  return { isGlobalAdmin: query.data === true, isLoading: !!user && query.isLoading, isError: query.isError };
}

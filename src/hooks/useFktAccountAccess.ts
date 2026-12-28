import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export type FktAccountStatus = {
  status: 'pending' | 'approved' | 'rejected';
  review_note: string | null;
  requested_at: string | null;
  reviewed_at: string | null;
};

/** Account eligibility is separate from Core trial validity and module activation. */
export function useFktAccountAccess() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['fkt-account-access', user?.id],
    enabled: !!user,
    retry: 1,
    refetchInterval: 30 * 1000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_account_access_status');
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row || !['pending', 'approved', 'rejected'].includes(row.status)) {
        throw new Error('Não foi possível determinar o estado de acesso da conta.');
      }
      return row as FktAccountStatus;
    },
  });

  return {
    accountStatus: query.data,
    hasAccess: query.data?.status === 'pending' || query.data?.status === 'approved',
    isLoading: !!user && query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}

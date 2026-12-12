import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export type FktAccountApprovalStatus = {
  status: 'pending' | 'approved' | 'rejected';
  review_note: string | null;
  requested_at: string | null;
  reviewed_at: string | null;
};

/** Server-authoritative account approval state; email confirmation is separate. */
export function useFktAccountApproval() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['fkt-account-approval', user?.id],
    enabled: !!user,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_account_access_status');
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row || !['pending', 'approved', 'rejected'].includes(row.status)) {
        throw new Error('Não foi possível determinar o estado de aprovação da conta.');
      }
      return row as FktAccountApprovalStatus;
    },
  });

  return {
    approval: query.data,
    isApproved: query.data?.status === 'approved',
    isLoading: !!user && query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}

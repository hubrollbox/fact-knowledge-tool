import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquare, ArrowRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useFktGlobalAdmin } from '@/hooks/useFktGlobalAdmin';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';

export function GlobalAdminSupportToday() {
  const { isGlobalAdmin, isLoading: adminLoading, isError: adminError } = useFktGlobalAdmin();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const tickets = useQuery({
    queryKey: ['global-admin-support-pending', user?.id],
    enabled: isGlobalAdmin && !!user?.id,
    queryFn: async () => {
      const { data: readState, error: readError } = await supabase
        .from('fkt_support_admin_reads')
        .select('last_read_at')
        .eq('admin_id', user!.id)
        .maybeSingle();
      if (readError) throw readError;

      let query = supabase
        .from('fkt_support_tickets')
        .select('id', { count: 'exact', head: true });
      if (readState?.last_read_at) query = query.gt('created_at', readState.last_read_at);
      const { count, error } = await query;
      if (error) throw error;
      return count ?? 0;
    },
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const markSupportRead = useMutation({
    mutationFn: async () => {
      if (!user?.id) throw new Error('Sessão não autenticada');
      const { error } = await supabase.from('fkt_support_admin_reads').upsert(
        { admin_id: user.id, last_read_at: new Date().toISOString() },
        { onConflict: 'admin_id' },
      );
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['global-admin-support-pending', user?.id] }),
  });

  if (adminLoading || adminError || !isGlobalAdmin) return null;

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <MessageSquare className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
          <div>
            <h2 className="font-semibold">Pedidos de suporte</h2>
            <p className="text-sm text-muted-foreground">
              {tickets.isError
                ? 'Não foi possível consultar os novos pedidos.'
                : tickets.isLoading
                  ? 'A consultar novos pedidos…'
                  : tickets.data === 0
                    ? 'Não existem pedidos novos desde a última consulta.'
                    : 'Pedidos recebidos desde a última consulta da Administração Global.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-2xl font-semibold tabular-nums" aria-label={tickets.data === undefined ? 'Contagem indisponível' : `${tickets.data} pedidos novos desde a última consulta`}>
            {tickets.isError ? '—' : tickets.data ?? '…'}
          </span>
          <Link
            to="/ajuda-suporte?tab=manage#support"
            onClick={() => { markSupportRead.mutate(); }}
            className="inline-flex items-center gap-1 text-sm font-medium text-primary underline underline-offset-4"
          >
            Gerir pedidos <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

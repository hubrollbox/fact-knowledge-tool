import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MessageSquare, ArrowRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useFktGlobalAdmin } from '@/hooks/useFktGlobalAdmin';
import { Card, CardContent } from '@/components/ui/card';

export function GlobalAdminSupportToday() {
  const { isGlobalAdmin, isLoading: adminLoading, isError: adminError } = useFktGlobalAdmin();
  const tickets = useQuery({
    queryKey: ['global-admin-support-pending'],
    enabled: isGlobalAdmin,
    queryFn: async () => {
      const { count, error } = await supabase
        .from('fkt_support_tickets')
        .select('id', { count: 'exact', head: true })
        .neq('status', 'resolved');
      if (error) throw error;
      return count ?? 0;
    },
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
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
                ? 'Não foi possível consultar os pedidos por tratar.'
                : tickets.isLoading
                  ? 'A consultar pedidos por tratar…'
                  : tickets.data === 0
                    ? 'Não existem pedidos por tratar.'
                    : 'Pedidos que aguardam tratamento pela Administração Global.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-2xl font-semibold tabular-nums" aria-label={tickets.data === undefined ? 'Contagem indisponível' : `${tickets.data} pedidos por tratar`}>
            {tickets.isError ? '—' : tickets.data ?? '…'}
          </span>
          <Link
            to="/ajuda-suporte?tab=manage#support"
            className="inline-flex items-center gap-1 text-sm font-medium text-primary underline underline-offset-4"
          >
            Gerir pedidos <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

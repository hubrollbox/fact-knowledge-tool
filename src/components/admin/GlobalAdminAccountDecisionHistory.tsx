import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { History } from 'lucide-react';

type AccountDecision = {
  id: string;
  actor_email: string;
  target_email: string;
  action: 'approved' | 'rejected';
  note: string | null;
  created_at: string;
};

/** Read-only history retained for audit; this is not an account approval queue. */
export function GlobalAdminAccountDecisionHistory() {
  const audit = useQuery({
    queryKey: ['global-admin-account-decision-history'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_account_approval_audit_list');
      if (error) throw error;
      return (data ?? []) as AccountDecision[];
    },
  });

  return (
    <Card id="account-decision-history" className="scroll-mt-24">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><History className="h-5 w-5" />Histórico legado de decisões de conta</CardTitle>
        <p className="text-sm text-muted-foreground">Registos históricos de aprovação/rejeição. O estado pending já não condiciona o acesso inicial ao Core; a activação de módulos é gerida separadamente por workspace.</p>
      </CardHeader>
      <CardContent>
        {audit.isLoading ? <p className="text-sm text-muted-foreground">A carregar histórico…</p>
          : audit.isError ? <p role="alert" className="text-sm text-destructive">Não foi possível carregar o histórico de decisões.</p>
          : (audit.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Ainda não existem decisões históricas.</p>
          : <div className="space-y-3">{audit.data?.map(entry => (
            <div key={entry.id} className="border-b pb-3 text-sm last:border-0">
              <p className="font-medium">{entry.action === 'approved' ? 'Conta aprovada' : 'Conta rejeitada'}: {entry.target_email}</p>
              <p className="text-muted-foreground">Por {entry.actor_email} · {new Date(entry.created_at).toLocaleString('pt-PT')}</p>
              {entry.note && <p className="text-muted-foreground">{entry.note}</p>}
            </div>
          ))}</div>}
      </CardContent>
    </Card>
  );
}

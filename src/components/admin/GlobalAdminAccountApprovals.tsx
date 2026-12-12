import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Loader2, ShieldCheck, ShieldX } from 'lucide-react';

type PendingAccount = {
  user_id: string;
  email: string;
  created_at: string;
  email_confirmed_at: string | null;
  requested_at: string;
};

type ApprovalAuditEntry = {
  id: string;
  actor_email: string;
  target_email: string;
  action: 'approved' | 'rejected';
  note: string | null;
  created_at: string;
};

export function GlobalAdminAccountApprovals() {
  const qc = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const pending = useQuery({
    queryKey: ['global-admin-account-approvals'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_account_approvals_list');
      if (error) throw error;
      return (data ?? []) as PendingAccount[];
    },
  });
  const audit = useQuery({
    queryKey: ['global-admin-account-approval-audit'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_account_approval_audit_list');
      if (error) throw error;
      return (data ?? []) as ApprovalAuditEntry[];
    },
  });
  const review = useMutation({
    mutationFn: async ({ account, decision }: { account: PendingAccount; decision: 'approved' | 'rejected' }) => {
      const { error } = await supabase.rpc('fkt_global_admin_review_account', {
        _user_id: account.user_id,
        _decision: decision,
        _note: notes[account.user_id]?.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: async (_data, variables) => {
      toast.success(variables.decision === 'approved' ? 'Conta aprovada. O acesso ao FKT Core está autorizado.' : 'Conta rejeitada.');
      setNotes(current => ({ ...current, [variables.account.user_id]: '' }));
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['global-admin-account-approvals'] }),
        qc.invalidateQueries({ queryKey: ['global-admin-account-approval-audit'] }),
        qc.invalidateQueries({ queryKey: ['global-admin-directory'] }),
      ]);
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível rever a conta.'),
  });

  return (
    <Card id="account-approvals" className="scroll-mt-24">
      <CardHeader>
        <CardTitle>Aprovação de contas</CardTitle>
        <p className="text-sm text-muted-foreground">Todas as contas, excepto o Administrador Global, aguardam aprovação antes de poderem entrar no Core ou nos módulos. A confirmação do email continua obrigatória e a activação de módulos é um processo separado.</p>
      </CardHeader>
      <CardContent className="space-y-6">
        {pending.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />A carregar contas pendentes…</div>
        ) : pending.isError ? (
          <p role="alert" className="text-sm text-destructive">Não foi possível carregar as contas pendentes.</p>
        ) : pending.data?.length === 0 ? (
          <p className="text-sm text-muted-foreground">Não existem contas pendentes de aprovação.</p>
        ) : pending.data?.map(account => (
          <article key={account.user_id} className="space-y-3 rounded-md border p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-all font-medium">{account.email}</p>
                <p className="text-xs text-muted-foreground">Registo: {new Date(account.created_at).toLocaleString('pt-PT')}</p>
                <p className="text-xs text-muted-foreground">Pedido: {new Date(account.requested_at).toLocaleString('pt-PT')}</p>
              </div>
              <span className="text-xs text-muted-foreground">{account.email_confirmed_at ? 'Email confirmado' : 'Email por confirmar'}</span>
            </div>
            <Input
              maxLength={1000}
              aria-label={`Nota administrativa para ${account.email}`}
              placeholder="Nota administrativa (opcional)"
              value={notes[account.user_id] ?? ''}
              onChange={event => setNotes(current => ({ ...current, [account.user_id]: event.target.value }))}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={review.isPending || !account.email_confirmed_at}
                onClick={() => review.mutate({ account, decision: 'approved' })}
              >
                <ShieldCheck className="mr-2 h-4 w-4" />Aprovar conta
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={review.isPending}
                onClick={() => review.mutate({ account, decision: 'rejected' })}
              >
                <ShieldX className="mr-2 h-4 w-4" />Rejeitar
              </Button>
            </div>
            {!account.email_confirmed_at && <p className="text-xs text-muted-foreground">A aprovação só fica disponível depois da confirmação do email.</p>}
          </article>
        ))}

        <section className="space-y-3 border-t pt-4">
          <h3 className="font-medium">Histórico de decisões</h3>
          {audit.isLoading ? (
            <p className="text-sm text-muted-foreground">A carregar histórico…</p>
          ) : audit.isError ? (
            <p role="alert" className="text-sm text-destructive">Não foi possível carregar o histórico de aprovações.</p>
          ) : audit.data?.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ainda não existem decisões registadas.</p>
          ) : audit.data?.map(entry => (
            <div key={entry.id} className="border-b pb-3 text-sm last:border-0">
              <p className="font-medium">{entry.action === 'approved' ? 'Conta aprovada' : 'Conta rejeitada'}: {entry.target_email}</p>
              <p className="text-muted-foreground">Por {entry.actor_email} · {new Date(entry.created_at).toLocaleString('pt-PT')}</p>
              {entry.note && <p className="text-muted-foreground">{entry.note}</p>}
            </div>
          ))}
        </section>
      </CardContent>
    </Card>
  );
}

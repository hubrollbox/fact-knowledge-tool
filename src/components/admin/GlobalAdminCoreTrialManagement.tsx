import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

type CoreTrialAuditRow = { id: string; workspace_id: string; workspace_name: string | null; actor_email: string | null; previous_expiry: string; new_expiry: string; note: string; created_at: string };

type CoreTrialRow = {
  workspace_id: string;
  workspace_name: string | null;
  owner_email: string | null;
  trial_expires_at: string;
  has_active_operational_module: boolean;
  core_access_allowed: boolean;
};

function toLocalInput(value: string) {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export function GlobalAdminCoreTrialManagement() {
  const qc = useQueryClient();
  const [dates, setDates] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const trials = useQuery({
    queryKey: ['global-admin-core-trials'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_core_trials_list');
      if (error) throw error;
      return (data ?? []) as CoreTrialRow[];
    },
  });

  const audit = useQuery({
    queryKey: ['global-admin-core-trial-audit'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_core_trial_audit_list');
      if (error) throw error;
      return (data ?? []) as CoreTrialAuditRow[];
    },
  });

  const extend = useMutation({
    mutationFn: async (row: CoreTrialRow) => {
      const value = dates[row.workspace_id] || toLocalInput(row.trial_expires_at);
      const note = (notes[row.workspace_id] || '').trim();
      if (!value || !note) throw new Error('Indique a nova data e o motivo da prorrogação.');
      const { error } = await supabase.rpc('fkt_global_admin_extend_core_trial', {
        _workspace_id: row.workspace_id,
        _new_expiry: new Date(value).toISOString(),
        _note: note,
      });
      if (error) throw error;
    },
    onSuccess: async (_data, row) => {
      toast.success('Prazo do FKT Core actualizado.');
      setNotes(current => ({ ...current, [row.workspace_id]: '' }));
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['global-admin-core-trials'] }),
        qc.invalidateQueries({ queryKey: ['global-admin-core-trial-audit'] }),
      ]);
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível prorrogar o prazo.'),
  });

  const ordered = useMemo(() => trials.data ?? [], [trials.data]);

  return (
    <Card id="core-trial" className="scroll-mt-24">
      <CardHeader>
        <CardTitle>Validade do FKT Core</CardTitle>
        <p className="text-sm text-muted-foreground">Consulte os períodos gratuitos e, quando necessário, conceda uma prorrogação com motivo registado.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {trials.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />A carregar períodos gratuitos…</div>
        ) : trials.isError ? (
          <p role="alert" className="text-sm text-destructive">Não foi possível consultar os períodos gratuitos.</p>
        ) : ordered.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ainda não existem workspaces com período gratuito registado.</p>
        ) : ordered.map(row => (
          <div key={row.workspace_id} className="space-y-3 rounded-md border p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-medium">{row.workspace_name || 'Workspace sem nome'}</p>
                <p className="text-xs text-muted-foreground">{row.owner_email || row.workspace_id}</p>
                <p className="text-xs text-muted-foreground">Validade actual: {new Date(row.trial_expires_at).toLocaleString('pt-PT')}</p>
              </div>
              <span className="text-xs font-medium">{row.has_active_operational_module ? 'Módulo activo — Core desbloqueado' : row.core_access_allowed ? 'Período gratuito válido' : 'Prazo terminado — Core bloqueado'}</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <Input
                aria-label={`Nova validade para ${row.workspace_name || row.workspace_id}`}
                type="datetime-local"
                min={toLocalInput(row.trial_expires_at)}
                value={dates[row.workspace_id] ?? toLocalInput(row.trial_expires_at)}
                onChange={event => setDates(current => ({ ...current, [row.workspace_id]: event.target.value }))}
              />
              <Input
                aria-label={`Motivo da prorrogação para ${row.workspace_name || row.workspace_id}`}
                maxLength={500}
                placeholder="Motivo obrigatório"
                value={notes[row.workspace_id] ?? ''}
                onChange={event => setNotes(current => ({ ...current, [row.workspace_id]: event.target.value }))}
              />
              <Button
                type="button"
                size="sm"
                disabled={extend.isPending || !notes[row.workspace_id]?.trim()}
                onClick={() => extend.mutate(row)}
              >
                {extend.isPending ? 'A guardar…' : 'Prorrogar'}
              </Button>
            </div>
          </div>
        ))}
        <details className="border-t pt-4">
          <summary className="cursor-pointer py-2 text-sm font-semibold">Consultar histórico de prorrogações</summary>
          <div className="mt-2 space-y-2">
            <h3 className="text-sm font-semibold">Histórico de prorrogações</h3>
          {audit.isLoading ? (
            <p className="text-xs text-muted-foreground">A carregar histórico…</p>
          ) : audit.isError ? (
            <p className="text-xs text-destructive">Não foi possível carregar o histórico.</p>
          ) : (audit.data ?? []).length === 0 ? (
            <p className="text-xs text-muted-foreground">Ainda não existem prorrogações registadas.</p>
          ) : (
            <div className="divide-y rounded-md border">
              {audit.data?.map(item => (
                <div key={item.id} className="space-y-1 p-3 text-xs">
                  <p className="font-medium">{item.workspace_name || item.workspace_id} · {new Date(item.created_at).toLocaleString('pt-PT')}</p>
                  <p className="text-muted-foreground">Por {item.actor_email || 'Administrador Global'} · {new Date(item.previous_expiry).toLocaleString('pt-PT')} → {new Date(item.new_expiry).toLocaleString('pt-PT')}</p>
                  <p>{item.note}</p>
                </div>
              ))}
            </div>
          )}
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

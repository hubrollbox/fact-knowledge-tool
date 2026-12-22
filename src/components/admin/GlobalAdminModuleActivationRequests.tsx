import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

type RequestRow = {
  request_id: string;
  workspace_id: string;
  workspace_name: string | null;
  owner_email: string | null;
  module_slug: string;
  requested_by_email: string | null;
  request_note: string | null;
  status: string;
  created_at: string;
};

type HistoryRow = RequestRow & {
  reviewed_by_email: string | null;
  reviewed_at: string | null;
  review_note: string | null;
};

const moduleNames: Record<string, string> = {
  obras: 'FKT Obras',
  inspect: 'FKT Inspecção',
  perito: 'FKT Vistoria',
  juridico: 'FKT Jurídico',
  canil: 'FKT Veterinária',
};

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleString('pt-PT') : '—';

export function GlobalAdminModuleActivationRequests() {
  const qc = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const requests = useQuery({
    queryKey: ['global-admin-module-activation-requests'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_module_activation_requests');
      if (error) throw error;
      return (data ?? []) as RequestRow[];
    },
  });
  const history = useQuery({
    queryKey: ['global-admin-module-activation-history'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_module_activation_history');
      if (error) throw error;
      return (data ?? []) as HistoryRow[];
    },
  });

  const process = useMutation({
    mutationFn: async ({ row, decision }: { row: RequestRow; decision: 'approve' | 'reject' }) => {
      const { error } = await supabase.rpc('fkt_global_admin_process_module_activation_request', {
        _request_id: row.request_id,
        _decision: decision,
        _review_note: notes[row.request_id]?.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: async (_data, variables) => {
      toast.success(
        variables.decision === 'reject'
          ? 'Pedido recusado.'
          : variables.row.module_slug === 'juridico'
            ? 'Avaliação de elegibilidade aprovada. O FKT Jurídico continua bloqueado e não foi concedido acesso.'
            : 'Pedido aprovado e módulo activado.',
      );
      setNotes(current => ({ ...current, [variables.row.request_id]: '' }));
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['global-admin-module-activation-requests'] }),
        qc.invalidateQueries({ queryKey: ['global-admin-module-activation-history'] }),
        qc.invalidateQueries({ queryKey: ['global-admin-module-workspaces'] }),
        qc.invalidateQueries({ queryKey: ['workspace-modules'] }),
        qc.invalidateQueries({ queryKey: ['global-admin-directory'] }),
      ]);
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível tratar o pedido.'),
  });

  return (
    <div className="space-y-6">
      <Card id="module-activation-requests" className="scroll-mt-24">
        <CardHeader>
          <CardTitle>Pedidos de activação e avaliação de módulos</CardTitle>
          <p className="text-sm text-muted-foreground">Os pedidos são analisados pelo Administrador Global. Nos módulos com activação normal, a aprovação activa o módulo no workspace. No FKT Jurídico, a decisão aprova apenas a avaliação de elegibilidade e não concede acesso.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {requests.isLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />A carregar pedidos…</div>
          ) : requests.isError ? (
            <p role="alert" className="text-sm text-destructive">Não foi possível carregar os pedidos pendentes.</p>
          ) : requests.data?.length === 0 ? (
            <p className="text-sm text-muted-foreground">Não existem pedidos pendentes.</p>
          ) : requests.data?.map(row => (
            <div key={row.request_id} className="space-y-3 rounded-md border p-3">
              <div>
                <p className="font-medium">{moduleNames[row.module_slug] ?? row.module_slug}</p>
                <p className="text-sm">{row.workspace_name || 'Workspace sem nome'}</p>
                <p className="text-xs text-muted-foreground">Responsável: {row.owner_email || 'Indisponível'} · Pedido por: {row.requested_by_email || 'Indisponível'}</p>
                <p className="text-xs text-muted-foreground">{formatDate(row.created_at)}</p>
              </div>
              {row.request_note && <p className="whitespace-pre-wrap text-sm">{row.request_note}</p>}
              <Input
                maxLength={1000}
                aria-label={`Nota administrativa para ${moduleNames[row.module_slug] ?? row.module_slug}`}
                placeholder="Nota de decisão (opcional)"
                value={notes[row.request_id] ?? ''}
                onChange={event => setNotes(current => ({ ...current, [row.request_id]: event.target.value }))}
              />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={process.isPending} onClick={() => process.mutate({ row, decision: 'approve' })}>
                  {process.isPending ? 'A processar…' : row.module_slug === 'juridico' ? 'Aprovar avaliação' : 'Aprovar e activar'}
                </Button>
                <Button size="sm" variant="outline" disabled={process.isPending} onClick={() => process.mutate({ row, decision: 'reject' })}>Recusar</Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <details className="rounded-lg border px-4">
        <summary className="cursor-pointer py-3 text-sm font-medium">Consultar histórico de decisões</summary>
        <Card id="module-activation-history" className="border-0 shadow-none">
          <CardHeader className="px-0 pt-1">
            <CardTitle>Histórico de decisões</CardTitle>
            <p className="text-sm text-muted-foreground">Últimas 200 decisões sobre pedidos de activação, incluindo o responsável e a nota administrativa.</p>
          </CardHeader>
          <CardContent className="space-y-3 px-0">
          {history.isLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />A carregar histórico…</div>
          ) : history.isError ? (
            <p role="alert" className="text-sm text-destructive">Não foi possível carregar o histórico de decisões.</p>
          ) : history.data?.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ainda não existem decisões registadas.</p>
          ) : history.data?.map(row => (
            <div key={row.request_id} className="space-y-1 rounded-md border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{moduleNames[row.module_slug] ?? row.module_slug} · {row.workspace_name || 'Workspace sem nome'}</p>
                <span className={row.status === 'approved' ? 'text-sm text-green-700' : 'text-sm text-destructive'}>
                  {row.status === 'approved' ? (row.module_slug === 'juridico' ? 'Avaliação aprovada · sem acesso' : 'Aprovado') : 'Recusado'}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">Responsável: {row.owner_email || 'Indisponível'} · Pedido por: {row.requested_by_email || 'Indisponível'}</p>
              <p className="text-xs text-muted-foreground">Pedido: {formatDate(row.created_at)} · Decisão: {formatDate(row.reviewed_at)}</p>
              <p className="text-xs text-muted-foreground">Decidido por: {row.reviewed_by_email || 'Indisponível'}</p>
              {row.request_note && <p className="whitespace-pre-wrap text-sm">Pedido: {row.request_note}</p>}
              {row.review_note && <p className="whitespace-pre-wrap text-sm">Nota administrativa: {row.review_note}</p>}
            </div>
          ))}
          </CardContent>
        </Card>
      </details>
    </div>
  );
}

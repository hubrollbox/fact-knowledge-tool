import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { History } from 'lucide-react';

type AuditEntry = {
  event_id: string;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_label: string | null;
  workspace_id: string | null;
  note: string | null;
  created_at: string;
};

type Props = {
  entries: AuditEntry[] | undefined;
  isLoading: boolean;
  isError: boolean;
};

const ENTITY_LABELS: Record<string, string> = {
  account: 'Conta',
  global_admin: 'Administração global',
  workspace_operation: 'Workspace',
  module: 'Módulo',
  module_request: 'Pedido de módulo',
  core_trial: 'Prorrogação antiga do Core',
  vat_rate: 'Taxa de IVA',
};

function actionLabel(action: string) {
  const labels: Record<string, string> = {
    approved: 'Conta aprovada',
    rejected: 'Conta recusada',
    admin_added: 'Administrador adicionado',
    admin_removed: 'Administrador removido',
    activated: 'Módulo activado',
    core_trial_extended: 'Prazo do Core prorrogado',
    created: 'Taxa de IVA criada',
    deactivated: 'Taxa de IVA desactivada',
    INSERT: 'Registo criado',
    UPDATE: 'Registo alterado',
    DELETE: 'Registo eliminado',
  };
  return labels[action] ?? action;
}

export function GlobalAdminAccountAudit({ entries, isLoading, isError }: Props) {
  return (
    <Card id="audit" className="scroll-mt-24">
      <CardHeader><CardTitle className="flex items-center gap-2"><History className="h-5 w-5" />Linha temporal de auditoria</CardTitle></CardHeader>
      <CardContent>
        {isLoading ? <p className="text-sm text-muted-foreground">A carregar histórico…</p> : isError ? <p role="alert" className="text-sm text-destructive">Não foi possível carregar o histórico administrativo.</p> : (entries ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Ainda não existem operações registadas nas fontes de auditoria integradas.</p> : (
          <div className="space-y-3">
            {entries?.map(entry => (
              <div key={entry.event_id} className="border-b pb-3 text-sm last:border-0">
                <p className="font-medium">{actionLabel(entry.action)} · {ENTITY_LABELS[entry.entity_type] ?? entry.entity_type}{entry.entity_label ? ': ' + entry.entity_label : ''}</p>
                <p className="text-muted-foreground">Por {entry.actor_email} · {new Date(entry.created_at).toLocaleString('pt-PT')}</p>
                {entry.workspace_id && <p className="text-xs text-muted-foreground">Workspace: {entry.workspace_id}</p>}
                {entry.note && <p className="text-muted-foreground">{entry.note}</p>}
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-muted-foreground">Últimos 100 eventos das fontes administrativas integradas. São apresentados metadados; os snapshots internos dos registos não são expostos.</p>
      </CardContent>
    </Card>
  );
}

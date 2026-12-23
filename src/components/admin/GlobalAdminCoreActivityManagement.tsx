import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

type InactiveCoreWorkspace = {
  workspace_id: string;
  workspace_name: string | null;
  owner_email: string | null;
  last_functional_activity_at: string | null;
  last_admin_reactivation_at: string | null;
  access_baseline_at: string;
};

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleString('pt-PT') : 'Sem registo';
}

export function GlobalAdminCoreActivityManagement() {
  const qc = useQueryClient();
  const [reasons, setReasons] = useState<Record<string, string>>({});

  const inactive = useQuery({
    queryKey: ['global-admin-inactive-core-workspaces'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_inactive_core_workspaces_list');
      if (error) throw error;
      return (data ?? []) as InactiveCoreWorkspace[];
    },
  });

  const reactivate = useMutation({
    mutationFn: async (row: InactiveCoreWorkspace) => {
      const reason = (reasons[row.workspace_id] ?? '').trim();
      if (!reason) throw new Error('O motivo da reactivação é obrigatório.');
      const { error } = await supabase.rpc('fkt_global_admin_reactivate_core_access', {
        _workspace_id: row.workspace_id,
        _reason: reason,
      });
      if (error) throw error;
    },
    onSuccess: async (_data, row) => {
      toast.success('Acesso ao FKT Core reactivado.');
      setReasons(current => ({ ...current, [row.workspace_id]: '' }));
      await qc.invalidateQueries({ queryKey: ['global-admin-inactive-core-workspaces'] });
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível reactivar o FKT Core.'),
  });

  return (
    <Card id="core-activity" className="scroll-mt-24">
      <CardHeader>
        <CardTitle>Reactivação do FKT Core</CardTitle>
        <p className="text-sm text-muted-foreground">
          O Core é gratuito. Só os workspaces sem módulos operacionais activos e sem actividade funcional há mais de 12 meses podem ser bloqueados. A reactivação exige motivo e fica auditada.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {inactive.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />A consultar workspaces bloqueados…</div>
        ) : inactive.isError ? (
          <p role="alert" className="text-sm text-destructive">Não foi possível consultar os workspaces bloqueados.</p>
        ) : (inactive.data ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">Não existem workspaces bloqueados por inactividade.</p>
        ) : (inactive.data ?? []).map(row => (
          <div key={row.workspace_id} className="space-y-3 rounded-md border p-3">
            <div>
              <p className="font-medium">{row.workspace_name || 'Workspace sem nome'}</p>
              <p className="text-xs text-muted-foreground">{row.owner_email || row.workspace_id}</p>
              <p className="text-xs text-muted-foreground">Última actividade funcional: {formatDate(row.last_functional_activity_at)}</p>
              <p className="text-xs text-muted-foreground">Última reactivação administrativa: {formatDate(row.last_admin_reactivation_at)}</p>
              <p className="text-xs text-muted-foreground">Baseline de acesso: {formatDate(row.access_baseline_at)}</p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                aria-label={`Motivo da reactivação para ${row.workspace_name || row.workspace_id}`}
                maxLength={500}
                placeholder="Motivo obrigatório"
                value={reasons[row.workspace_id] ?? ''}
                onChange={event => setReasons(current => ({ ...current, [row.workspace_id]: event.target.value }))}
              />
              <Button
                type="button"
                disabled={reactivate.isPending || !reasons[row.workspace_id]?.trim()}
                onClick={() => reactivate.mutate(row)}
              >
                {reactivate.isPending ? 'A reactivar…' : 'Reactivar Core'}
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

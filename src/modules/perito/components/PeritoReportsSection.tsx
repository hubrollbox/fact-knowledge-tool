import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

type Report = { id: string; title: string; status: string; created_at: string };
type Version = { id: string; report_id: string; version_number: number; status: string; issued_at: string | null; created_at: string; content_snapshot: Record<string, unknown> };

const reportStatus: Record<string, string> = { draft: 'Rascunho', in_review: 'Em revisão', issued: 'Emitido', superseded: 'Substituído' };

export function PeritoReportsSection({ caseId }: { caseId: string }) {
  const { workspace } = useModuloActivo();
  const { canWrite } = useWorkspaceRole();
  const client = useQueryClient();
  const [title, setTitle] = useState('');

  const reportsQuery = useQuery({
    queryKey: ['perito-reports', workspace?.id, caseId],
    enabled: !!workspace?.id && !!caseId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_reports')
        .select('id,title,status,created_at').eq('workspace_id', workspace!.id)
        .eq('case_id', caseId).order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Report[];
    },
  });

  const versionsQuery = useQuery({
    queryKey: ['perito-report-versions', workspace?.id, caseId, reportsQuery.data?.map((r) => r.id).join(',')],
    enabled: !!workspace?.id && !!reportsQuery.data?.length,
    queryFn: async () => {
      const ids = (reportsQuery.data ?? []).map((r) => r.id);
      const { data, error } = await (supabase as any).from('perito_report_versions')
        .select('id,report_id,version_number,status,issued_at,created_at,content_snapshot')
        .eq('workspace_id', workspace!.id).in('report_id', ids).order('version_number', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Version[];
    },
  });

  const refresh = async () => {
    await client.invalidateQueries({ queryKey: ['perito-reports', workspace?.id, caseId] });
    await client.invalidateQueries({ queryKey: ['perito-report-versions', workspace?.id, caseId] });
  };

  const createReport = useMutation({
    mutationFn: async () => {
      if (!workspace?.id) throw new Error('Workspace não seleccionado.');
      const { error } = await (supabase as any).rpc('perito_create_report', {
        _workspace_id: workspace.id, _case_id: caseId, _title: title.trim(),
      });
      if (error) throw error;
    },
    onSuccess: async () => { setTitle(''); await refresh(); toast.success('Relatório criado.'); },
    onError: (e: Error) => toast.error(e.message || 'Não foi possível criar o relatório.'),
  });

  const runRpc = async (name: string, reportId: string, versionId?: string) => {
    if (!workspace?.id) throw new Error('Workspace não seleccionado.');
    const args: Record<string, string> = { _workspace_id: workspace.id, _report_id: reportId };
    if (versionId) args._version_id = versionId;
    const { error } = await (supabase as any).rpc(name, name === 'perito_create_report_draft_version'
      ? { ...args, _template_version: '1' } : args);
    if (error) throw error;
  };

  const action = useMutation({
    mutationFn: ({ name, reportId, versionId }: { name: string; reportId: string; versionId?: string }) => runRpc(name, reportId, versionId),
    onSuccess: async () => { await refresh(); toast.success('Estado do relatório actualizado.'); },
    onError: (e: Error) => toast.error(e.message || 'Não foi possível actualizar o relatório.'),
  });

  return (
    <section className="space-y-3">
      <div><h2 className="text-lg font-semibold">Relatórios</h2><p className="text-sm text-muted-foreground">Snapshots estruturados, revisão e emissão com histórico de versões.</p></div>
      {canWrite && <Card><CardHeader><CardTitle className="text-base">Novo relatório</CardTitle></CardHeader><CardContent className="flex flex-wrap gap-2"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título do relatório" maxLength={240} className="min-w-[220px] flex-1" /><Button onClick={() => createReport.mutate()} disabled={createReport.isPending || title.trim().length < 2}>{createReport.isPending ? 'A criar…' : 'Criar relatório'}</Button></CardContent></Card>}
      {reportsQuery.isLoading ? <p className="text-sm text-muted-foreground">A carregar relatórios…</p> : reportsQuery.isError ? <p className="text-sm text-destructive">Não foi possível carregar os relatórios.</p> : !reportsQuery.data?.length ? <p className="text-sm text-muted-foreground">Ainda não existem relatórios neste processo.</p> : reportsQuery.data.map((report) => {
        const versions = (versionsQuery.data ?? []).filter((v) => v.report_id === report.id);
        const latest = versions[0];
        return <Card key={report.id}><CardHeader className="pb-2"><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle className="text-base">{report.title}</CardTitle><Badge variant="outline">{reportStatus[report.status] ?? report.status}</Badge></div></CardHeader><CardContent className="space-y-3">
          {versionsQuery.isLoading ? <p className="text-sm text-muted-foreground">A carregar versões…</p> : versions.map((version) => <div key={version.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"><div><p className="text-sm font-medium">Versão {version.version_number}</p><p className="text-xs text-muted-foreground">{version.status === 'issued' ? `Emitida em ${new Date(version.issued_at!).toLocaleString('pt-PT')}` : `Rascunho criado em ${new Date(version.created_at).toLocaleString('pt-PT')}`}</p></div><Badge variant={version.status === 'issued' ? 'default' : 'secondary'}>{version.status === 'issued' ? 'Imutável' : 'Rascunho'}</Badge></div>)}
          {canWrite && <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={action.isPending || report.status === 'in_review'} onClick={() => action.mutate({ name: 'perito_create_report_draft_version', reportId: report.id })}>Gerar nova versão</Button>
            {latest?.status === 'draft' && report.status !== 'in_review' && <Button size="sm" variant="outline" disabled={action.isPending} onClick={() => action.mutate({ name: 'perito_submit_report_for_review', reportId: report.id, versionId: latest.id })}>Submeter a revisão</Button>}
            {latest?.status === 'draft' && report.status === 'in_review' && <Button size="sm" disabled={action.isPending} onClick={() => action.mutate({ name: 'perito_issue_report_version', reportId: report.id, versionId: latest.id })}>Emitir versão</Button>}
          </div>}
          <p className="text-xs text-muted-foreground">O snapshot é gerado a partir dos registos existentes. Ainda não corresponde a um PDF nem a uma assinatura electrónica.</p>
        </CardContent></Card>;
      })}
    </section>
  );
}

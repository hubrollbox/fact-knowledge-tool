import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarClock, ClipboardList, Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { QueryState } from '@/components/common/QueryState';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

type CaseRecord = { id: string; reference: string; title: string; status: string; scope: string | null; received_at: string | null; due_at: string | null; created_at: string };
type Inspection = { id: string; status: string; scheduled_at: string | null; performed_at: string | null; methodology: string | null; limitations: string | null; created_at: string };

const inspectionLabels: Record<string, string> = { planned: 'Planeada', in_progress: 'Em curso', completed: 'Concluída', cancelled: 'Cancelada' };

export function PeritoCaseDetail() {
  const { id } = useParams<{ id: string }>();
  const { workspace } = useModuloActivo();
  const { canWrite } = useWorkspaceRole();
  const queryClient = useQueryClient();
  const [showNewInspection, setShowNewInspection] = useState(false);
  const [methodology, setMethodology] = useState('');
  const [limitations, setLimitations] = useState('');

  const caseQuery = useQuery({
    queryKey: ['perito-case', workspace?.id, id],
    enabled: !!workspace?.id && !!id,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_cases')
        .select('id, reference, title, status, scope, received_at, due_at, created_at')
        .eq('workspace_id', workspace!.id).eq('id', id!).maybeSingle();
      if (error) throw error;
      return data as CaseRecord | null;
    },
  });

  const inspectionsQuery = useQuery({
    queryKey: ['perito-inspections', workspace?.id, id],
    enabled: !!workspace?.id && !!id,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_inspections')
        .select('id, status, scheduled_at, performed_at, methodology, limitations, created_at')
        .eq('workspace_id', workspace!.id).eq('case_id', id!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Inspection[];
    },
  });

  const createInspection = useMutation({
    mutationFn: async () => {
      if (!workspace?.id || !id) throw new Error('Processo ou workspace não seleccionado.');
      const { data, error } = await (supabase as any).rpc('perito_create_inspection', {
        _workspace_id: workspace.id,
        _case_id: id,
        _scheduled_at: null,
        _methodology: methodology.trim() || null,
        _limitations: limitations.trim() || null,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['perito-inspections', workspace?.id, id] });
      toast.success('Vistoria criada.');
      setShowNewInspection(false);
      setMethodology('');
      setLimitations('');
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível criar a vistoria.'),
  });

  if (caseQuery.isLoading) return <QueryState loading skeletonRows={3}>{null}</QueryState>;
  if (caseQuery.isError) return <p className="text-sm text-destructive">Não foi possível carregar o processo.</p>;
  if (!caseQuery.data) return <div className="space-y-4"><p className="text-sm text-muted-foreground">Processo não encontrado neste workspace.</p><Button asChild variant="outline"><Link to="/perito"><ArrowLeft className="mr-2 h-4 w-4" />Voltar aos processos</Link></Button></div>;

  const record = caseQuery.data;
  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to="/perito"><ArrowLeft className="mr-2 h-4 w-4" />Processos</Link></Button>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader title={record.title} description={`Processo ${record.reference}`} />
        <Badge variant="outline">{record.status}</Badge>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Identificação e âmbito</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div><p className="text-xs text-muted-foreground">Referência</p><p className="font-medium">{record.reference}</p></div>
          <div><p className="text-xs text-muted-foreground">Data de entrada</p><p className="font-medium">{record.received_at ? new Date(record.received_at).toLocaleDateString('pt-PT') : 'Não indicada'}</p></div>
          <div><p className="text-xs text-muted-foreground">Prazo</p><p className="font-medium">{record.due_at ? new Date(record.due_at).toLocaleDateString('pt-PT') : 'Não definido'}</p></div>
          <div className="sm:col-span-2"><p className="text-xs text-muted-foreground">Âmbito</p><p className="whitespace-pre-wrap text-sm">{record.scope || 'Não especificado.'}</p></div>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-semibold">Vistorias</h2><p className="text-sm text-muted-foreground">Registos de observação no local e respectivas limitações.</p></div>
          {canWrite && <Button onClick={() => setShowNewInspection((value) => !value)}><Plus className="mr-2 h-4 w-4" />Nova vistoria</Button>}
        </div>
        {showNewInspection && <Card><CardHeader><CardTitle className="text-base">Preparar vistoria</CardTitle></CardHeader><CardContent className="space-y-3">
          <div className="space-y-1"><label htmlFor="perito-methodology" className="text-sm font-medium">Metodologia (opcional)</label><Textarea id="perito-methodology" value={methodology} onChange={(event) => setMethodology(event.target.value)} placeholder="Ex.: inspecção visual e medições não destrutivas." /></div>
          <div className="space-y-1"><label htmlFor="perito-limitations" className="text-sm font-medium">Limitações previstas (opcional)</label><Textarea id="perito-limitations" value={limitations} onChange={(event) => setLimitations(event.target.value)} placeholder="Ex.: zonas inacessíveis ou elementos ocultos." /></div>
          <div className="flex gap-2"><Button onClick={() => createInspection.mutate()} disabled={createInspection.isPending}>{createInspection.isPending ? 'A criar…' : 'Criar vistoria'}</Button><Button variant="outline" onClick={() => setShowNewInspection(false)}>Cancelar</Button></div>
        </CardContent></Card>}
        {inspectionsQuery.isLoading ? <QueryState loading skeletonRows={2}>{null}</QueryState> : inspectionsQuery.isError ? <p className="text-sm text-destructive">Não foi possível carregar as vistorias.</p> : !inspectionsQuery.data?.length ? (
          <Card><CardContent className="py-8 text-center"><ClipboardList className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" /><p className="text-sm text-muted-foreground">Ainda não existem vistorias neste processo.</p></CardContent></Card>
        ) : <div className="grid gap-3 md:grid-cols-2">{inspectionsQuery.data.map((inspection) => <Link key={inspection.id} to={`/perito/processo/${id}/vistoria/${inspection.id}`} className="block"><Card className="h-full transition-colors hover:border-primary/50"><CardHeader className="pb-2"><div className="flex items-center justify-between gap-2"><CardTitle className="text-base">Vistoria</CardTitle><Badge variant="outline">{inspectionLabels[inspection.status] ?? inspection.status}</Badge></div></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground">{inspection.scheduled_at && <p className="flex items-center gap-2"><CalendarClock className="h-4 w-4" />Agendada para {new Date(inspection.scheduled_at).toLocaleString('pt-PT')}</p>}{inspection.methodology && <p><strong className="text-foreground">Metodologia:</strong> {inspection.methodology}</p>}{inspection.limitations && <p><strong className="text-foreground">Limitações:</strong> {inspection.limitations}</p>}</CardContent></Card></Link>)}</div>}
      </section>
    </div>
  );
}

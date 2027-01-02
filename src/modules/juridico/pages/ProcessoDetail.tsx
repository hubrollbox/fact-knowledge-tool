import { QueryState } from '@/components/common/QueryState';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { useProcesso, useUpdateProcesso } from '../hooks/useProcessos';
import type { Processo, Prazo } from '../types/juridico';
import { PartesTab, DocumentosTab, FactosTab, QuestoesTab, FontesTab, AplicacoesTab, ConclusoesTab } from '../components/FIRACSections';
import { CronologiaTab } from '../components/CronologiaTab';
import { ActosProcessuaisTab } from '../components/ActosProcessuaisTab';
import { FinanceCommitmentsTab } from '../components/FinanceCommitmentsTab';
import { usePrazos, useCreatePrazo, useUpdatePrazo, useDeletePrazo, useConfirmarCalculoPrazo } from '../hooks/usePrazos';
import { usePartes, useFactos, useQuestoes, useFontes, useAplicacoes, useConclusoes } from '../hooks/useFIRAC';
import { useDocumentos } from '../hooks/useDocumentos';
import { useActosProcessuais } from '../hooks/useActosProcessuais';
import { useMembrosFilaAcoes } from '@/modules/obras/hooks/useFilaAcoes';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, ArrowLeft, Calendar, FileText, Users, Scale, Trash2, Pencil, Plus } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { pt } from 'date-fns/locale';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

const tipos = [{ value: 'civel', label: 'Cível' }, { value: 'penal', label: 'Penal' }, { value: 'administrativo', label: 'Administrativo' }, { value: 'laboral', label: 'Laboral' }, { value: 'outro', label: 'Outro' }];
const estados = ['activo', 'suspenso', 'concluido', 'arquivado'];
const estadoCores: Record<string, string> = {
  activo: 'bg-green-600 text-white',
  suspenso: 'bg-yellow-500 text-white',
  concluido: 'bg-muted text-muted-foreground',
  arquivado: 'bg-secondary text-secondary-foreground',
};
const prazoCores: Record<string, string> = {
  pendente: 'bg-yellow-500 text-white',
  cumprido: 'bg-green-600 text-white',
  perdido: 'bg-destructive text-destructive-foreground',
};

interface Props {
  processoId: string;
  onBack?: () => void;
}

export function ProcessoDetail({ processoId, onBack }: Props) {
  const { data: processo, isLoading } = useProcesso(processoId);
  const { data: prazos } = usePrazos(processoId);
  const update = useUpdateProcesso();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(requestedTab || 'resumo');
  const [pendingAnchor, setPendingAnchor] = useState<string | null>(null);

  useEffect(() => {
    const tab = searchParams.get('tab');
    const hash = window.location.hash.slice(1);
    const allowedTabs = ['resumo', 'cronologia', 'actos', 'factos', 'questoes', 'fontes', 'analise', 'conclusoes', 'partes', 'documentos', 'prazos', 'financeiro'];
    if (tab && allowedTabs.includes(tab)) {
      setActiveTab(tab);
      if (hash) setPendingAnchor(hash);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!pendingAnchor) return;
    let attempts = 0;
    let timeout: ReturnType<typeof setTimeout>;
    const scrollWhenReady = () => {
      const target = document.getElementById(pendingAnchor);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setPendingAnchor(null);
        return;
      }
      attempts += 1;
      if (attempts < 20) timeout = setTimeout(scrollWhenReady, 100);
      else setPendingAnchor(null);
    };
    scrollWhenReady();
    return () => clearTimeout(timeout);
  }, [activeTab, pendingAnchor]);

  const navigateTo = (tab: string, anchor: string) => {
    setPendingAnchor(anchor);
    setActiveTab(tab);
  };

  const handleBack = () => {
    if (onBack) onBack();
    else navigate('/juridico');
  };

  if (isLoading || !processo) {
    return (
      <div className="flex items-center justify-center py-12">
        <QueryState loading skeletonRows={3}>{null}</QueryState>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={processo.titulo} onBack={handleBack}
        breadcrumbs={[{ label: 'Início', href: '/dashboard' }, { label: 'FKT Jurídico', href: '/juridico' }, { label: processo.titulo }]}
        titleAside={<Badge className={estadoCores[processo.estado] ?? ''}>{processo.estado}</Badge>}
        description={processo.numero_processo ? `Proc. ${processo.numero_processo}` : undefined}
        actions={<Button variant="outline" size="sm" asChild><Link to={`/juridico/${processoId}/relatorio`}><FileText className="mr-1.5 h-4 w-4" />Relatório PDF</Link></Button>}
      />

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="resumo"><Scale className="mr-1.5 h-3.5 w-3.5" />Resumo</TabsTrigger>
          <TabsTrigger value="cronologia"><Calendar className="mr-1.5 h-3.5 w-3.5" />Cronologia</TabsTrigger>
          <TabsTrigger value="actos"><FileText className="mr-1.5 h-3.5 w-3.5" />Actos processuais</TabsTrigger>
          <TabsTrigger value="factos">Factos</TabsTrigger>
          <TabsTrigger value="questoes">Questões</TabsTrigger>
          <TabsTrigger value="fontes">Fontes</TabsTrigger>
          <TabsTrigger value="analise"><FileText className="mr-1.5 h-3.5 w-3.5" />Aplicação</TabsTrigger>
          <TabsTrigger value="conclusoes">Conclusões</TabsTrigger>
          <TabsTrigger value="partes"><Users className="mr-1.5 h-3.5 w-3.5" />Partes</TabsTrigger>
          <TabsTrigger value="documentos"><FileText className="mr-1.5 h-3.5 w-3.5" />Documentos</TabsTrigger>
          <TabsTrigger value="prazos"><Calendar className="mr-1.5 h-3.5 w-3.5" />Prazos processuais</TabsTrigger>
          <TabsTrigger value="financeiro">Honorários e despesas</TabsTrigger>
        </TabsList>

        {/* Tab Resumo */}
        <TabsContent value="resumo">
          <ResumoTab processo={processo} onUpdate={update} processoId={processoId} prazos={prazos ?? []} onNavigate={navigateTo} />
        </TabsContent>

        <TabsContent value="cronologia"><CronologiaTab processoId={processoId} onNavigate={navigateTo} /></TabsContent>
        <TabsContent value="actos"><ActosProcessuaisTab processoId={processoId} onNavigate={navigateTo} /></TabsContent>

        {/* Tab Análise */}
        <TabsContent value="factos"><FactosTab processoId={processoId} onNavigate={navigateTo} /></TabsContent>
        <TabsContent value="questoes"><QuestoesTab processoId={processoId} onNavigate={navigateTo} /></TabsContent>
        <TabsContent value="fontes"><FontesTab processoId={processoId} onNavigate={navigateTo} /></TabsContent>
        <TabsContent value="analise"><div className="space-y-4"><AplicacoesTab processoId={processoId} onNavigate={navigateTo} /><AnaliseTab processo={processo} onUpdate={update} /></div></TabsContent>
        <TabsContent value="conclusoes"><ConclusoesTab processoId={processoId} onNavigate={navigateTo} /></TabsContent>

        {/* Tab Partes */}
        <TabsContent value="partes">
          <PartesTab processoId={processoId} />
        </TabsContent>

        {/* Tab Documentos */}
        <TabsContent value="documentos"><DocumentosTab processoId={processoId} onNavigate={navigateTo} /></TabsContent>

        {/* Tab Prazos */}
        <TabsContent value="prazos">
          <PrazosTab prazos={prazos ?? []} processoId={processoId} />
        </TabsContent>
        <TabsContent value="financeiro"><FinanceCommitmentsTab processoId={processoId} /></TabsContent>
      </Tabs>
    </div>
  );
}

/* ─── Sub-components ─── */

function ResumoTab({
  processo,
  onUpdate,
  processoId,
  prazos,
  onNavigate,
}: {
  processo: Processo;
  onUpdate: ReturnType<typeof useUpdateProcesso>;
  processoId: string;
  prazos: Prazo[];
  onNavigate: (tab: string, anchor: string) => void;
}) {
  const { data: partes = [], isLoading: loadingPartes, isError: errorPartes } = usePartes(processoId);
  const { data: documentos = [], isLoading: loadingDocumentos, isError: errorDocumentos } = useDocumentos(processoId);
  const { data: factos = [], isLoading: loadingFactos, isError: errorFactos } = useFactos(processoId);
  const { data: questoes = [], isLoading: loadingQuestoes, isError: errorQuestoes } = useQuestoes(processoId);
  const { data: fontes = [], isLoading: loadingFontes, isError: errorFontes } = useFontes(processoId);
  const { data: aplicacoes = [], isLoading: loadingAplicacoes, isError: errorAplicacoes } = useAplicacoes(processoId);
  const { data: conclusoes = [], isLoading: loadingConclusoes, isError: errorConclusoes } = useConclusoes(processoId);
  const { data: actos = [], isLoading: loadingActos, isError: errorActos } = useActosProcessuais(processoId);
  const { workspace } = useModuloActivo();
  const taskRecordIds = [...new Set([processoId, ...partes.map(x => x.id), ...documentos.map(x => x.id), ...factos.map(x => x.id), ...questoes.map(x => x.id), ...fontes.map(x => x.id), ...aplicacoes.map(x => x.id), ...conclusoes.map(x => x.id), ...actos.map(x => x.id)])];
  const { data: tarefasJuridicas = [], isLoading: loadingTarefas, isError: errorTarefas } = useQuery({
    queryKey: ['juridico-core-tasks', workspace?.id, processoId, taskRecordIds],
    enabled: !!workspace?.id && taskRecordIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from('core_tasks')
        .select('id,title,status,due_date,priority,related_record_id')
        .eq('workspace_id', workspace!.id)
        .eq('related_module', 'juridico')
        .in('related_record_id', taskRecordIds);
      if (error) throw error;
      return data ?? [];
    },
  });
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    referencia: processo.referencia ?? '',
    numero_processo: processo.numero_processo ?? '',
    tipo: processo.tipo ?? 'civel',
    tribunal: processo.tribunal ?? '',
    estado: processo.estado,
  });

  const loading = [loadingPartes, loadingDocumentos, loadingFactos, loadingQuestoes, loadingFontes, loadingAplicacoes, loadingConclusoes, loadingActos].some(Boolean);
  const hasError = [errorPartes, errorDocumentos, errorFactos, errorQuestoes, errorFontes, errorAplicacoes, errorConclusoes, errorActos].some(Boolean);
  const metricas = [
    { label: 'Entidades associadas', count: new Set(partes.map(parte => parte.core_entity_id).filter((id): id is string => !!id)).size, tab: 'partes' },
    { label: 'Partes e intervenientes', count: partes.length, tab: 'partes' },
    { label: 'Documentos e evidências', count: documentos.length, tab: 'documentos' },
    { label: 'Factos e inferências', count: factos.length, tab: 'factos' },
    { label: 'Questões jurídicas', count: questoes.length, tab: 'questoes' },
    { label: 'Fontes', count: fontes.length, tab: 'fontes' },
    { label: 'Aplicações do direito', count: aplicacoes.length, tab: 'analise' },
    { label: 'Conclusões', count: conclusoes.length, tab: 'conclusoes' },
    { label: 'Actos processuais', count: actos.length, tab: 'actos' },
    { label: 'Prazos em acompanhamento', count: prazos.filter(prazo => prazo.estado === 'pendente').length, tab: 'prazos' },
  ];

  const save = async () => {
    try {
      await onUpdate.mutateAsync({ id: processo.id, ...form });
      toast.success('Dossier actualizado');
      setEditing(false);
    } catch {
      toast.error('Erro ao actualizar');
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Visão geral do dossier</CardTitle>
          <p className="text-sm text-muted-foreground">Aceda aos intervenientes, documentos, factos, análise jurídica e acompanhamento operacional a partir deste espaço de trabalho.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {metricas.map(metrica => (
              <button
                key={metrica.label}
                type="button"
                onClick={() => onNavigate(metrica.tab, '')}
                className="flex items-center justify-between gap-3 rounded-md border p-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Abrir ${metrica.label}`}
              >
                <span className="text-sm text-muted-foreground">{metrica.label}</span>
                <span className="text-xl font-semibold tabular-nums">{loading ? '—' : hasError ? '—' : metrica.count}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => onNavigate('cronologia', '')}
              className="flex items-center justify-between gap-3 rounded-md border p-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="text-sm text-muted-foreground">Cronologia e verificações</span>
              <Calendar className="h-5 w-5 text-muted-foreground" />
            </button>
          </div>
          {hasError && <p role="status" className="text-xs text-muted-foreground">Não foi possível carregar todos os indicadores. Consulte os separadores para identificar o elemento com erro.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tarefas do FKT Core</CardTitle>
          <p className="text-sm text-muted-foreground">Tarefas partilhadas do Core ligadas a este dossier ou aos seus registos. A gestão e a atribuição continuam no Core.</p>
        </CardHeader>
        <CardContent className="space-y-2">
          {loadingTarefas ? <p className="text-sm text-muted-foreground">A carregar tarefas…</p> : errorTarefas ? <p role="status" className="text-sm text-destructive">Não foi possível carregar as tarefas do Core.</p> : tarefasJuridicas.length === 0 ? <p className="text-sm text-muted-foreground">Ainda não existem tarefas do Core associadas a este dossier.</p> : tarefasJuridicas.map(tarefa => (
            <div key={tarefa.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{tarefa.title}</p>
                <p className="text-xs text-muted-foreground">{tarefa.status === "done" ? "Concluída" : tarefa.status === "in_progress" ? "Em curso" : "Por iniciar"}{tarefa.due_date ? ` · Prazo: ${format(parseISO(tarefa.due_date), "dd/MM/yyyy")}` : ""}</p>
              </div>
              <Badge variant={tarefa.status === "done" ? "outline" : "secondary"}>{tarefa.priority === "high" ? "Prioridade alta" : tarefa.priority === "low" ? "Prioridade baixa" : "Prioridade normal"}</Badge>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => onNavigate("cronologia", "")}>Ver lacunas e criar tarefas</Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Dados do Dossier</CardTitle>
          <Button variant="outline" size="sm" onClick={() => editing ? save() : setEditing(true)}>
            {editing ? 'Guardar' : 'Editar'}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Referência interna</Label>
              {editing ? (
                <Input value={form.referencia} onChange={(e) => setForm({ ...form, referencia: e.target.value })} />
              ) : (
                <p className="text-sm">{processo.referencia || '—'}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Número do processo</Label>
              {editing ? (
                <Input value={form.numero_processo} onChange={(e) => setForm({ ...form, numero_processo: e.target.value })} />
              ) : (
                <p className="text-sm">{processo.numero_processo || '—'}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              {editing ? (
                <Select value={form.tipo} onValueChange={(v) => setForm({ ...form, tipo: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {tipos.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-sm capitalize">{processo.tipo || '—'}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Tribunal</Label>
              {editing ? (
                <Input value={form.tribunal} onChange={(e) => setForm({ ...form, tribunal: e.target.value })} />
              ) : (
                <p className="text-sm">{processo.tribunal || '—'}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Estado</Label>
              {editing ? (
                <Select value={form.estado} onValueChange={(v) => setForm({ ...form, estado: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {estados.map((e) => <SelectItem key={e} value={e} className="capitalize">{e}</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : (
                <Badge className={estadoCores[processo.estado] ?? ''}>{processo.estado}</Badge>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function AnaliseTab({ processo, onUpdate }: { processo: Processo; onUpdate: ReturnType<typeof useUpdateProcesso> }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    contexto: processo.contexto ?? '',
    questao: processo.questao ?? '',
    referencias: processo.referencias ?? '',
    analise: processo.analise ?? '',
    conclusao: processo.conclusao ?? '',
  });

  const fields = [
    { key: 'contexto', label: 'Contexto' },
    { key: 'questao', label: 'Questão' },
    { key: 'referencias', label: 'Referências' },
    { key: 'analise', label: 'Análise' },
    { key: 'conclusao', label: 'Conclusão' },
  ] as const;

  const save = async () => {
    try {
      await onUpdate.mutateAsync({ id: processo.id, ...form });
      toast.success('Análise actualizada');
      setEditing(false);
    } catch {
      toast.error('Erro ao actualizar');
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Análise anterior — texto livre</CardTitle>
        <Button variant="outline" size="sm" onClick={() => editing ? save() : setEditing(true)}>
          {editing ? 'Guardar' : 'Editar'}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {fields.map(({ key, label }) => (
          <div key={key} className="space-y-1.5">
            <Label>{label}</Label>
            {editing ? (
              <Textarea
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                rows={4}
              />
            ) : (
              <p className="whitespace-pre-wrap text-sm">{processo[key] || '—'}</p>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function PrazosTab({ prazos, processoId }: { prazos: Prazo[]; processoId: string }) {
  const create = useCreatePrazo(processoId);
  const update = useUpdatePrazo(processoId);
  const remove = useDeletePrazo(processoId);
  const confirmCalculation = useConfirmarCalculoPrazo(processoId);
  const { data: membros = [] } = useMembrosFilaAcoes();
  const [descricao, setDescricao] = useState('');
  const [dataLimite, setDataLimite] = useState('');
  const [antecedencia, setAntecedencia] = useState('5');
  const [notas, setNotas] = useState('');
  const [origemTipo, setOrigemTipo] = useState<'manual' | 'calculo_externo'>('manual');
  const [dataInicioContagem, setDataInicioContagem] = useState('');
  const [regraContagem, setRegraContagem] = useState('dias_corridos');
  const [fundamentoLegal, setFundamentoLegal] = useState('');
  const [dataLimiteProposta, setDataLimiteProposta] = useState('');
  const [notasCalculo, setNotasCalculo] = useState('');
  const [responsavelId, setResponsavelId] = useState('none');
  const [editingId, setEditingId] = useState<string | null>(null);

  const reset = () => {
    setDescricao(''); setDataLimite(''); setAntecedencia('5'); setNotas(''); setOrigemTipo('manual'); setDataInicioContagem(''); setRegraContagem('dias_corridos'); setFundamentoLegal(''); setDataLimiteProposta(''); setNotasCalculo(''); setResponsavelId('none'); setEditingId(null);
  };

  const startEdit = (prazo: Prazo) => {
    setEditingId(prazo.id);
    setDescricao(prazo.descricao);
    setDataLimite(prazo.data_limite);
    setAntecedencia(String(prazo.antecedencia_alerta));
    setNotas(prazo.notas ?? '');
    setOrigemTipo(prazo.origem_tipo === 'calculo_externo' ? 'calculo_externo' : 'manual');
    setDataInicioContagem(prazo.data_inicio_contagem ?? '');
    setRegraContagem(prazo.regra_contagem ?? 'dias_corridos');
    setFundamentoLegal(prazo.fundamento_legal ?? '');
    setDataLimiteProposta(prazo.data_limite_proposta ?? '');
    setNotasCalculo(prazo.notas_calculo ?? '');
    setResponsavelId(prazo.responsavel_id ?? 'none');
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!descricao.trim() || !dataLimite) return;
    try {
      const values = {
        descricao: descricao.trim(),
        data_limite: dataLimite,
        antecedencia_alerta: Math.max(0, Number(antecedencia) || 0),
        notas: notas.trim() || null,
        origem_tipo: origemTipo,
        data_inicio_contagem: origemTipo === 'calculo_externo' ? dataInicioContagem || null : null,
        regra_contagem: origemTipo === 'calculo_externo' ? regraContagem : null,
        fundamento_legal: origemTipo === 'calculo_externo' ? fundamentoLegal.trim() || null : null,
        data_limite_proposta: origemTipo === 'calculo_externo' ? dataLimiteProposta || null : null,
        estado_validacao: origemTipo === 'calculo_externo' ? 'por_validar' : 'nao_aplicavel',
        notas_calculo: origemTipo === 'calculo_externo' ? notasCalculo.trim() || null : null,
        responsavel_id: responsavelId === 'none' ? null : responsavelId,
        validado_por: null,
        validado_em: null,
      };
      if (editingId) {
        await update.mutateAsync({ id: editingId, ...values });
        toast.success('Prazo actualizado');
      } else {
        await create.mutateAsync(values);
        toast.success('Prazo registado');
      }
      reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível guardar o prazo');
    }
  };

  const changeState = async (id: string, estado: string) => {
    try {
      await update.mutateAsync({ id, estado });
      toast.success('Estado do prazo actualizado');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível actualizar o prazo');
    }
  };

  const deletePrazo = async (id: string) => {
    if (!window.confirm('Eliminar este prazo?')) return;
    try {
      await remove.mutateAsync(id);
      toast.success('Prazo eliminado');
      if (editingId === id) reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível eliminar o prazo');
    }
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Prazos do processo</CardTitle></CardHeader>
      <CardContent className="space-y-5">
        <form onSubmit={save} className="space-y-3 rounded-md border p-3">
          <p className="text-sm font-medium">{editingId ? 'Editar prazo' : 'Registar prazo'}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="prazo-descricao">Descrição</Label><Input id="prazo-descricao" required value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Ex.: Entrega de articulado" /></div>
            <div className="space-y-1"><Label htmlFor="prazo-data-limite">Data-limite em acompanhamento</Label><Input id="prazo-data-limite" required type="date" value={dataLimite} onChange={e => setDataLimite(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="prazo-antecedencia">Antecedência do alerta (dias)</Label><Input id="prazo-antecedencia" type="number" min="0" value={antecedencia} onChange={e => setAntecedencia(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="prazo-notas">Notas / origem do prazo</Label><Input id="prazo-notas" value={notas} onChange={e => setNotas(e.target.value)} placeholder="Indicar a notificação ou fonte" /></div>
            <div className="space-y-1">
              <Label htmlFor="prazo-responsavel">Responsável pelo prazo</Label>
              <Select value={responsavelId} onValueChange={setResponsavelId}>
                <SelectTrigger id="prazo-responsavel"><SelectValue placeholder="Seleccionar responsável" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem responsável</SelectItem>
                  {membros.map(m => <SelectItem key={m.user_id} value={m.user_id}>Membro {m.user_id.slice(0, 8)} · {m.role}</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Os alertas pessoais são enviados ao responsável atribuído.</p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="prazo-origem">Origem da data</Label>
              <Select value={origemTipo} onValueChange={(v: 'manual' | 'calculo_externo') => setOrigemTipo(v)}>
                <SelectTrigger id="prazo-origem"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="manual">Introduzida manualmente</SelectItem>
                  <SelectItem value="calculo_externo">Cálculo externo / proposta</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {origemTipo === 'calculo_externo' && <>
              <div className="space-y-1"><Label htmlFor="prazo-inicio-contagem">Início da contagem</Label><Input id="prazo-inicio-contagem" type="date" required value={dataInicioContagem} onChange={e => setDataInicioContagem(e.target.value)} /></div>
              <div className="space-y-1">
                <Label htmlFor="prazo-regra-contagem">Regra de contagem indicada</Label>
                <Select value={regraContagem} onValueChange={setRegraContagem}>
                  <SelectTrigger id="prazo-regra-contagem"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="dias_corridos">Dias corridos</SelectItem>
                    <SelectItem value="dias_uteis">Dias úteis</SelectItem>
                    <SelectItem value="meses">Meses</SelectItem>
                    <SelectItem value="anos">Anos</SelectItem>
                    <SelectItem value="especial">Regra especial</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1"><Label htmlFor="prazo-data-proposta">Data-limite proposta</Label><Input id="prazo-data-proposta" type="date" required value={dataLimiteProposta} onChange={e => setDataLimiteProposta(e.target.value)} /></div>
              <div className="space-y-1"><Label htmlFor="prazo-fundamento">Fundamento legal / fonte</Label><Input id="prazo-fundamento" required value={fundamentoLegal} onChange={e => setFundamentoLegal(e.target.value)} placeholder="Norma, artigo e versão consultada" /></div>
              <div className="space-y-1 sm:col-span-2"><Label htmlFor="prazo-notas-calculo">Notas do cálculo e suspensões consideradas</Label><Textarea id="prazo-notas-calculo" rows={2} value={notasCalculo} onChange={e => setNotasCalculo(e.target.value)} /></div>
              <p className="text-xs text-muted-foreground sm:col-span-2">A aplicação não calcula nem valida o prazo. A data proposta só substitui a data em acompanhamento depois de confirmação humana.</p>
            </>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={create.isPending || update.isPending}><Plus className="mr-1 h-4 w-4" />{editingId ? 'Guardar alterações' : 'Adicionar prazo'}</Button>
            {editingId && <Button type="button" size="sm" variant="outline" onClick={reset}>Cancelar edição</Button>}
          </div>
        </form>

        {prazos.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum prazo definido.</p>
        ) : (
          <div className="space-y-2">
            {prazos.map((prazo) => (
              <div id={`prazo-${prazo.id}`} key={prazo.id} className="flex flex-col gap-3 rounded-md border p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium">{prazo.descricao}</p>
                  {prazo.notas && <p className="text-xs text-muted-foreground">{prazo.notas}</p>}
                  <p className="text-xs text-muted-foreground">Responsável: {prazo.responsavel_id ? `Membro ${prazo.responsavel_id.slice(0, 8)}` : 'Não atribuído'}</p>
                  <p className="text-xs text-muted-foreground">Limite: {format(parseISO(prazo.data_limite), "d MMM yyyy", { locale: pt })} · Alerta: {prazo.antecedencia_alerta} dias antes</p>
                  <p className="text-xs text-muted-foreground">Origem: {prazo.origem_tipo === 'calculo_externo' ? 'proposta externa' : 'introdução manual'}{prazo.estado_validacao === 'por_validar' ? ' · proposta por validar' : prazo.estado_validacao === 'confirmado' ? ' · proposta confirmada' : ''}</p>
                  {prazo.origem_tipo === 'calculo_externo' && <p className="text-xs text-muted-foreground">Início: {prazo.data_inicio_contagem ?? '—'} · Regra: {prazo.regra_contagem ?? '—'} · Proposta: {prazo.data_limite_proposta ?? '—'} · Fundamento: {prazo.fundamento_legal ?? '—'}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className={prazoCores[prazo.estado] ?? ''}>{prazo.estado}</Badge>
                  {prazo.origem_tipo === 'calculo_externo' && prazo.estado_validacao === 'por_validar' && <Button size="sm" variant="outline" disabled={confirmCalculation.isPending} onClick={async () => { try { await confirmCalculation.mutateAsync(prazo.id); toast.success('Data proposta confirmada e aplicada'); } catch (error) { toast.error(error instanceof Error ? error.message : 'Não foi possível confirmar'); } }}>Confirmar data proposta</Button>}
                  {prazo.estado === 'pendente' && <>
                    <Button size="sm" variant="outline" onClick={() => changeState(prazo.id, 'cumprido')}>Cumprido</Button>
                    <Button size="sm" variant="outline" onClick={() => changeState(prazo.id, 'perdido')}>Perdido</Button>
                  </>}
                  {prazo.estado !== 'pendente' && <Button size="sm" variant="outline" onClick={() => changeState(prazo.id, 'pendente')}>Reabrir</Button>}
                  <Button size="icon" variant="ghost" aria-label="Editar prazo" onClick={() => startEdit(prazo)}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" aria-label="Eliminar prazo" disabled={remove.isPending} onClick={() => deletePrazo(prazo.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

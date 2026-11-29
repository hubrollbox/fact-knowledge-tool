import { useProcesso, useUpdateProcesso } from '../hooks/useProcessos';
import { PartesTab, DocumentosTab, FactosTab, QuestoesTab, FontesTab, AplicacoesTab, ConclusoesTab } from '../components/FIRACSections';
import { CronologiaTab } from '../components/CronologiaTab';
import { ActosProcessuaisTab } from '../components/ActosProcessuaisTab';
import { usePrazos, useCreatePrazo, useUpdatePrazo, useDeletePrazo, useConfirmarCalculoPrazo } from '../hooks/usePrazos';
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
import { Link, useNavigate } from 'react-router-dom';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

const tipos = ['cível', 'penal', 'administrativo', 'laboral', 'outro'];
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
  const [activeTab, setActiveTab] = useState('resumo');
  const [pendingAnchor, setPendingAnchor] = useState<string | null>(null);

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
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/dashboard">Dashboard</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/juridico">Jurídico</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="max-w-[240px] truncate">{processo.titulo}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header */}
      <div className="flex items-start gap-3">
        <Button variant="outline" size="sm" onClick={handleBack}>
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          Voltar
        </Button>
        <div className="flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold">{processo.titulo}</h1>
            <Badge className={estadoCores[processo.estado] ?? ''}>{processo.estado}</Badge>
          </div>
          {processo.numero_processo && (
            <p className="text-sm text-muted-foreground">Proc. {processo.numero_processo}</p>
          )}
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link to={`/juridico/${processoId}/relatorio`}><FileText className="mr-1.5 h-4 w-4" />Relatório PDF</Link>
        </Button>
      </div>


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
          <TabsTrigger value="prazos"><Calendar className="mr-1.5 h-3.5 w-3.5" />Prazos</TabsTrigger>
        </TabsList>

        {/* Tab Resumo */}
        <TabsContent value="resumo">
          <ResumoTab processo={processo} onUpdate={update} />
        </TabsContent>

        <TabsContent value="cronologia"><CronologiaTab processoId={processoId} onNavigate={navigateTo} /></TabsContent>
        <TabsContent value="actos"><ActosProcessuaisTab processoId={processoId} onNavigate={navigateTo} /></TabsContent>

        {/* Tab Análise */}
        <TabsContent value="factos"><FactosTab processoId={processoId} /></TabsContent>
        <TabsContent value="questoes"><QuestoesTab processoId={processoId} onNavigate={navigateTo} /></TabsContent>
        <TabsContent value="fontes"><FontesTab processoId={processoId} /></TabsContent>
        <TabsContent value="analise"><div className="space-y-4"><AplicacoesTab processoId={processoId} onNavigate={navigateTo} /><AnaliseTab processo={processo} onUpdate={update} /></div></TabsContent>
        <TabsContent value="conclusoes"><ConclusoesTab processoId={processoId} onNavigate={navigateTo} /></TabsContent>

        {/* Tab Partes */}
        <TabsContent value="partes">
          <PartesTab processoId={processoId} />
        </TabsContent>

        {/* Tab Documentos */}
        <TabsContent value="documentos"><DocumentosTab processoId={processoId} /></TabsContent>

        {/* Tab Prazos */}
        <TabsContent value="prazos">
          <PrazosTab prazos={prazos ?? []} processoId={processoId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ─── Sub-components ─── */

function ResumoTab({ processo, onUpdate }: { processo: any; onUpdate: any }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    referencia: processo.referencia ?? '',
    numero_processo: processo.numero_processo ?? '',
    tipo: processo.tipo ?? 'cível',
    tribunal: processo.tribunal ?? '',
    estado: processo.estado,
  });

  const save = async () => {
    try {
      await onUpdate.mutateAsync({ id: processo.id, ...form });
      toast.success('Processo actualizado');
      setEditing(false);
    } catch {
      toast.error('Erro ao actualizar');
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Dados do Processo</CardTitle>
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
                  {tipos.map((t) => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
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
  );
}

function AnaliseTab({ processo, onUpdate }: { processo: any; onUpdate: any }) {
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
              <p className="whitespace-pre-wrap text-sm">{(processo as any)[key] || '—'}</p>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function PrazosTab({ prazos, processoId }: { prazos: any[]; processoId: string }) {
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

  const startEdit = (prazo: any) => {
    setEditingId(prazo.id);
    setDescricao(prazo.descricao);
    setDataLimite(prazo.data_limite);
    setAntecedencia(String(prazo.antecedencia_alerta));
    setNotas(prazo.notas ?? '');
    setOrigemTipo(prazo.origem_tipo ?? 'manual');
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
            <div className="space-y-1"><Label>Descrição</Label><Input required value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Ex.: Entrega de articulado" /></div>
            <div className="space-y-1"><Label>Data-limite em acompanhamento</Label><Input required type="date" value={dataLimite} onChange={e => setDataLimite(e.target.value)} /></div>
            <div className="space-y-1"><Label>Antecedência do alerta (dias)</Label><Input type="number" min="0" value={antecedencia} onChange={e => setAntecedencia(e.target.value)} /></div>
            <div className="space-y-1"><Label>Notas / origem do prazo</Label><Input value={notas} onChange={e => setNotas(e.target.value)} placeholder="Indicar a notificação ou fonte" /></div>
            <div className="space-y-1">
              <Label>Responsável pelo prazo</Label>
              <Select value={responsavelId} onValueChange={setResponsavelId}>
                <SelectTrigger><SelectValue placeholder="Seleccionar responsável" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem responsável</SelectItem>
                  {membros.map(m => <SelectItem key={m.user_id} value={m.user_id}>Membro {m.user_id.slice(0, 8)} · {m.role}</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Os alertas pessoais são enviados ao responsável atribuído.</p>
            </div>
            <div className="space-y-1">
              <Label>Origem da data</Label>
              <Select value={origemTipo} onValueChange={(v: 'manual' | 'calculo_externo') => setOrigemTipo(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="manual">Introduzida manualmente</SelectItem>
                  <SelectItem value="calculo_externo">Cálculo externo / proposta</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {origemTipo === 'calculo_externo' && <>
              <div className="space-y-1"><Label>Início da contagem</Label><Input type="date" required value={dataInicioContagem} onChange={e => setDataInicioContagem(e.target.value)} /></div>
              <div className="space-y-1">
                <Label>Regra de contagem indicada</Label>
                <Select value={regraContagem} onValueChange={setRegraContagem}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="dias_corridos">Dias corridos</SelectItem>
                    <SelectItem value="dias_uteis">Dias úteis</SelectItem>
                    <SelectItem value="meses">Meses</SelectItem>
                    <SelectItem value="anos">Anos</SelectItem>
                    <SelectItem value="especial">Regra especial</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1"><Label>Data-limite proposta</Label><Input type="date" required value={dataLimiteProposta} onChange={e => setDataLimiteProposta(e.target.value)} /></div>
              <div className="space-y-1"><Label>Fundamento legal / fonte</Label><Input required value={fundamentoLegal} onChange={e => setFundamentoLegal(e.target.value)} placeholder="Norma, artigo e versão consultada" /></div>
              <div className="space-y-1 sm:col-span-2"><Label>Notas do cálculo e suspensões consideradas</Label><Textarea rows={2} value={notasCalculo} onChange={e => setNotasCalculo(e.target.value)} /></div>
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

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { CalendarClock, FileText, Scale, Clock, Loader2, ScrollText, FilterX } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useFactos, useConclusaoEventos, usePartes, useQuestoes, useQuestaoFactos, useQuestaoFontes, useFactosDocumentos, useAplicacoes, useAplicacaoFactos, useAplicacaoFontes, useConclusoes, useFactosPartes, useFontes, useRegistoAlteracoes } from '../hooks/useFIRAC';
import { useDocumentos } from '../hooks/useDocumentos';
import { usePrazos } from '../hooks/usePrazos';
import { useActosProcessuais } from '../hooks/useActosProcessuais';
import { buildTimelineActLinks } from '../lib/timelineActLinks';

type TimelineItem = {
  id: string;
  date: string;
  dateLabel: string;
  kind: 'facto' | 'documento' | 'prazo' | 'revisao' | 'acto';
  title: string;
  detail?: string | null;
  status?: string | null;
  questionIds?: string[];
  personIds?: string[];
  relatedDocumentIds?: string[];
  relatedFactIds?: string[];
  relatedSourceIds?: string[];
  relatedDeadlineIds?: string[];
  relatedActIds?: string[];
  relatedActLabel?: string;
  recordTab?: string;
  recordAnchor?: string;
};

function parseTimelineDate(value: string) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatTimelineDate(value: string) {
  const date = parseTimelineDate(value);
  return date ? new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: 'long', year: 'numeric' }).format(date) : 'Data inválida';
}

const kindLabels: Record<TimelineItem['kind'], string> = {
  facto: 'Facto', documento: 'Documento', prazo: 'Prazo', revisao: 'Revisão jurídica', acto: 'Acto processual',
};
const kindIcons = { facto: Scale, documento: FileText, prazo: Clock, revisao: CalendarClock, acto: ScrollText };

export function CronologiaTab({ processoId, onNavigate }: { processoId: string; onNavigate?: (tab: string, anchor: string) => void }) {
  const factosQuery = useFactos(processoId);
  const documentosQuery = useDocumentos(processoId);
  const prazosQuery = usePrazos(processoId);
  const eventosQuery = useConclusaoEventos(processoId);
  const actosQuery = useActosProcessuais(processoId);
  const partesQuery = usePartes(processoId);
  const factosPartesQuery = useFactosPartes(processoId);
  const questoesQuery = useQuestoes(processoId);
  const questaoFactosQuery = useQuestaoFactos(processoId);
  const questaoFontesQuery = useQuestaoFontes(processoId);
  const factosDocumentosQuery = useFactosDocumentos(processoId);
  const aplicacoesQuery = useAplicacoes(processoId);
  const aplicacaoFactosQuery = useAplicacaoFactos(processoId);
  const aplicacaoFontesQuery = useAplicacaoFontes(processoId);
  const conclusoesQuery = useConclusoes(processoId);
  const fontesQuery = useFontes(processoId);
  const alteracoesQuery = useRegistoAlteracoes(processoId);

  const [filterQuestion, setFilterQuestion] = useState('all');
  const [filterPerson, setFilterPerson] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const { workspace } = useModuloActivo();
  const [creatingTaskFor, setCreatingTaskFor] = useState<string | null>(null);

  const queries = [factosQuery, documentosQuery, prazosQuery, eventosQuery, actosQuery, partesQuery, factosPartesQuery, questoesQuery, questaoFactosQuery, questaoFontesQuery, factosDocumentosQuery, aplicacoesQuery, aplicacaoFactosQuery, aplicacaoFontesQuery, conclusoesQuery, fontesQuery];
  const items = useMemo(() => {
    const linksByFact = new Map<string, string[]>();
    const peopleByFact = new Map<string, string[]>();
    const documentsByFact = new Map<string, string[]>();
    const factsByDocument = new Map<string, string[]>();
    const evidenceNotesByDocument = new Map<string, string[]>();
    const sourcesByQuestion = new Map<string, string[]>();
    (factosPartesQuery.data ?? []).forEach(link => { peopleByFact.set(link.facto_id, [...(peopleByFact.get(link.facto_id) ?? []), link.parte_id]); });
    (factosDocumentosQuery.data ?? []).forEach(link => {
      documentsByFact.set(link.facto_id, [...(documentsByFact.get(link.facto_id) ?? []), link.documento_id]);
      factsByDocument.set(link.documento_id, [...(factsByDocument.get(link.documento_id) ?? []), link.facto_id]);
      if (link.notas?.trim()) evidenceNotesByDocument.set(link.documento_id, [...(evidenceNotesByDocument.get(link.documento_id) ?? []), link.notas.trim()]);
    });
    (questaoFontesQuery.data ?? []).forEach(link => {
      sourcesByQuestion.set(link.questao_id, [...(sourcesByQuestion.get(link.questao_id) ?? []), link.fonte_id]);
    });
    (questaoFactosQuery.data ?? []).forEach(link => {
      linksByFact.set(link.facto_id, [...(linksByFact.get(link.facto_id) ?? []), link.questao_id]);
    });


    const actLinks = buildTimelineActLinks(
      (factosQuery.data ?? []).map(fact => ({
        id: fact.id,
        documentIds: documentsByFact.get(fact.id) ?? [],
      })),
      (documentosQuery.data ?? []).map(document => document.id),
      (prazosQuery.data ?? []).map(deadline => deadline.id),
      (actosQuery.data ?? []).map(act => ({
        id: act.id,
        documentId: act.documento_id,
        deadlineId: act.prazo_id,
      })),
    );
    const factos: TimelineItem[] = (factosQuery.data ?? []).map(item => ({
      id: `facto-${item.id}`, date: item.data_facto ?? item.created_at,
      dateLabel: item.data_facto ? `Data do acontecimento · Registado em ${formatTimelineDate(item.created_at)}` : 'Data de registo — acontecimento sem data indicada',
      kind: 'facto', title: item.descricao, detail: [item.natureza === 'inferencia' ? 'Natureza: inferência' : 'Natureza: facto', item.origem ? `Origem: ${item.origem}` : null].filter(Boolean).join(' · '), status: item.estado,
      questionIds: linksByFact.get(item.id) ?? [],
      personIds: peopleByFact.get(item.id) ?? [],
      relatedDocumentIds: documentsByFact.get(item.id) ?? [],
      relatedSourceIds: [...new Set((linksByFact.get(item.id) ?? []).flatMap(questionId => sourcesByQuestion.get(questionId) ?? []))],
      relatedActIds: actLinks.factActIds.get(item.id) ?? [],
      relatedActLabel: 'Actos que referenciam a evidência associada',
    }));
    const documentos: TimelineItem[] = (documentosQuery.data ?? []).map(item => ({
      id: `documento-${item.id}`, date: item.data_documento ?? item.created_at,
      dateLabel: item.data_documento ? `Data do documento · Registado em ${formatTimelineDate(item.created_at)}` : 'Data de registo — data documental não indicada',
      kind: 'documento', title: item.nome,
      detail: [item.categoria, ...(evidenceNotesByDocument.get(item.id) ?? []).map(note => `Relação com facto: ${note}`)].filter(Boolean).join(' · ') || null,
      status: item.versao ? `Versão ${item.versao}` : null,
      relatedFactIds: factsByDocument.get(item.id) ?? [],
      relatedActIds: actLinks.documentActIds.get(item.id) ?? [],
      relatedActLabel: 'Actos que referenciam este documento',
    }));
    const prazos: TimelineItem[] = (prazosQuery.data ?? []).map(item => ({
      id: `prazo-${item.id}`, date: item.data_limite, dateLabel: 'Data-limite',
      kind: 'prazo', title: item.descricao, detail: item.notas, status: item.estado,
      relatedActIds: actLinks.deadlineActIds.get(item.id) ?? [],
      relatedActLabel: 'Actos associados a este prazo',
    }));
    const revisoes: TimelineItem[] = (eventosQuery.data ?? []).map(item => ({
      id: `revisao-${item.id}`, date: item.created_at, dateLabel: 'Data do registo de auditoria',
      kind: 'revisao', title: `Conclusão: ${item.evento.replace(/_/g, ' ')}`, detail: item.notas, status: item.estado_novo,
    }));
    const actos: TimelineItem[] = (actosQuery.data ?? []).map(item => ({
      id: `acto-${item.id}`, date: item.data_acto ?? item.created_at,
      dateLabel: item.data_acto ? `Data do acto · Registado em ${formatTimelineDate(item.created_at)}` : 'Data de registo — data do acto não indicada',
      kind: 'acto', title: `${item.tipo}: ${item.titulo}`, detail: item.referencia ?? item.descricao,
      personIds: item.parte_id ? [item.parte_id] : [],
      relatedDocumentIds: item.documento_id ? [item.documento_id] : [],
      relatedDeadlineIds: item.prazo_id ? [item.prazo_id] : [],
    }));
    const alteracoes: TimelineItem[] = (alteracoesQuery.data ?? []).map(item => {
      const nomes: Record<string, string> = { facto: 'facto', questao: 'questão jurídica', fonte: 'fonte', aplicacao: 'aplicação do direito' };
      const labels: Record<string, string> = { INSERT: 'Criado', UPDATE: 'Alterado', DELETE: 'Eliminado' };
      const before = item.estado_anterior && typeof item.estado_anterior === 'object' && !Array.isArray(item.estado_anterior) ? item.estado_anterior as Record<string, unknown> : {};
      const after = item.estado_novo && typeof item.estado_novo === 'object' && !Array.isArray(item.estado_novo) ? item.estado_novo as Record<string, unknown> : {};
      const changed = item.operacao === 'INSERT' ? Object.keys(after) : item.operacao === 'DELETE' ? Object.keys(before) :
        [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
      const recordTabs: Record<string, { tab: string; anchor: string }> = {
        facto: { tab: 'factos', anchor: `facto-${item.registo_id}` },
        questao: { tab: 'questoes', anchor: `questao-${item.registo_id}` },
        fonte: { tab: 'fontes', anchor: `fonte-${item.registo_id}` },
        aplicacao: { tab: 'analise', anchor: `aplicacao-${item.registo_id}` },
      };
      const target = item.operacao === 'DELETE' ? null : recordTabs[item.entidade] ?? null;
      return {
        id: `alteracao-${item.id}`, date: item.ocorrido_em, dateLabel: 'Data e hora da alteração',
        kind: 'revisao', title: `${labels[item.operacao] ?? item.operacao} · ${nomes[item.entidade] ?? item.entidade}`,
        detail: `${changed.length ? `Campos: ${changed.join(', ')}` : 'Sem diferenças de campos identificadas'} · ${item.actor_id ? `Autor: ${item.actor_id.slice(0, 8)}…` : 'Autor não identificado'}`,
        recordTab: target?.tab,
        recordAnchor: target?.anchor,
      };
    });
    return [...factos, ...documentos, ...prazos, ...revisoes, ...actos, ...alteracoes]
      .map(item => ({ ...item, parsedDate: parseTimelineDate(item.date) }))
      .sort((a, b) => (b.parsedDate?.getTime() ?? 0) - (a.parsedDate?.getTime() ?? 0));
  }, [factosQuery.data, documentosQuery.data, prazosQuery.data, eventosQuery.data, actosQuery.data, questaoFactosQuery.data, questaoFontesQuery.data, factosPartesQuery.data, factosDocumentosQuery.data, questoesQuery.data, alteracoesQuery.data]);

  const filteredItems = items.filter(item => {
    if (filterQuestion !== 'all' && !item.questionIds?.includes(filterQuestion)) return false;
    if (filterPerson !== 'all' && !item.personIds?.includes(filterPerson)) return false;
    if (filterStatus !== 'all' && item.status !== filterStatus) return false;
    const day = item.parsedDate ? item.parsedDate.toISOString().slice(0, 10) : '';
    if (dateFrom && (!day || day < dateFrom)) return false;
    if (dateTo && (!day || day > dateTo)) return false;
    return true;
  });
  const statuses = [...new Set(items.map(item => item.status).filter((value): value is string => !!value))].sort();
  const partesById = new Map((partesQuery.data ?? []).map(parte => [parte.id, parte.nome]));
  const questionTitles = new Map((questoesQuery.data ?? []).map(question => [question.id, question.titulo]));
  const sourceTitles = new Map((fontesQuery.data ?? []).map(source => [source.id, source.titulo]));
  const gaps = useMemo(() => {
    const questionFacts = questaoFactosQuery.data ?? [];
    const questionSources = questaoFontesQuery.data ?? [];
    const factDocuments = factosDocumentosQuery.data ?? [];
    const applications = aplicacoesQuery.data ?? [];
    const applicationFacts = aplicacaoFactosQuery.data ?? [];
    const applicationSources = aplicacaoFontesQuery.data ?? [];
    const findings: { id: string; label: string; detail: string; recordId: string }[] = [];
    (questoesQuery.data ?? []).forEach(question => {
      if (!questionFacts.some(link => link.questao_id === question.id)) findings.push({ id: 'question-fact-' + question.id, label: 'Questão sem factos associados', detail: question.titulo, recordId: question.id });
      if (!questionSources.some(link => link.questao_id === question.id)) findings.push({ id: 'question-source-' + question.id, label: 'Questão sem fontes associadas', detail: question.titulo, recordId: question.id });
    });
    (factosQuery.data ?? []).forEach(fact => {
      if (!factDocuments.some(link => link.facto_id === fact.id)) findings.push({ id: 'fact-document-' + fact.id, label: 'Facto sem documento associado', detail: fact.descricao, recordId: fact.id });
    });
    applications.forEach(application => {
      if (!applicationFacts.some(link => link.aplicacao_id === application.id)) findings.push({ id: 'application-fact-' + application.id, label: 'Aplicação sem factos associados', detail: application.raciocinio || 'Aplicação registada sem raciocínio descrito', recordId: application.id });
      if (!applicationSources.some(link => link.aplicacao_id === application.id)) findings.push({ id: 'application-source-' + application.id, label: 'Aplicação sem fontes associadas', detail: application.raciocinio || 'Aplicação registada sem raciocínio descrito', recordId: application.id });
    });
    (conclusoesQuery.data ?? []).forEach(conclusion => {
      if (!applications.some(application => application.id === conclusion.aplicacao_id)) findings.push({ id: 'conclusion-application-' + conclusion.id, label: 'Conclusão sem aplicação do direito associada', detail: 'Versão ' + conclusion.versao, recordId: conclusion.id });
    });
    return findings;
  }, [questoesQuery.data, questaoFactosQuery.data, questaoFontesQuery.data, factosQuery.data, factosDocumentosQuery.data, aplicacoesQuery.data, aplicacaoFactosQuery.data, aplicacaoFontesQuery.data, conclusoesQuery.data]);
  const createInvestigationTask = async (gap: { id: string; label: string; detail: string; recordId: string }) => {
    if (!workspace?.id || creatingTaskFor) return;
    setCreatingTaskFor(gap.id);
    const description = `Processo: ${processoId}\nLacuna: ${gap.id}\nRegisto: ${gap.detail}`;
    try {
      const existing = await supabase.from('core_tasks').select('id')
        .eq('workspace_id', workspace.id).eq('related_module', 'juridico')
        .eq('related_record_id', gap.recordId).eq('description', description).maybeSingle();
      if (existing.error) throw existing.error;
      if (existing.data) {
        toast.info('Já existe uma tarefa para esta lacuna');
        return;
      }
      const { error } = await supabase.from('core_tasks').insert({
        workspace_id: workspace.id,
        title: `Investigar: ${gap.label}`.slice(0, 180),
        description,
        priority: 'normal',
        related_module: 'juridico',
        related_record_id: gap.recordId,
      });
      if (error) throw error;
      toast.success('Tarefa de investigação criada no FKT Core');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível criar a tarefa');
    } finally {
      setCreatingTaskFor(null);
    }
  };

  const resetFilters = () => {
    setFilterQuestion('all'); setFilterPerson('all'); setFilterStatus('all'); setDateFrom(''); setDateTo('');
  };

  if (queries.some(query => query.isLoading)) {
    return <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }
  if (queries.some(query => query.isError)) {
    return <Card><CardContent className="py-6 text-sm text-destructive">Não foi possível carregar todos os elementos da cronologia. Actualize a página; a cronologia parcial não é apresentada.</CardContent></Card>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base"><CalendarClock className="h-4 w-4" />Cronologia do processo</CardTitle>
        <p className="text-sm text-muted-foreground">Factos, documentos, actos processuais, prazos e eventos de revisão. As datas do acontecimento/documento/acto são distintas da data de registo sempre que ambas existem.</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {alteracoesQuery.isError && <p className="text-xs text-muted-foreground">O histórico detalhado de alterações ainda não está disponível nesta base de dados.</p>}
        <section aria-label="Verificações de completude" className="rounded-md border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Verificações de completude</h3>
            <Badge variant={gaps.length ? 'secondary' : 'outline'}>{gaps.length} ligações em falta</Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Verificações estruturais dos registos. A ausência de uma ligação não prova falta de prova nem determina a validade jurídica de uma conclusão.</p>
          {gaps.length ? (
            <ul className="mt-3 space-y-2">{gaps.map(gap => (
              <li key={gap.id} className="flex items-start justify-between gap-3 rounded-sm border-l-2 border-muted-foreground/30 pl-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium">{gap.label}</p>
                  <p className="text-xs text-muted-foreground">{gap.detail}</p>
                  {onNavigate && (
                    <button
                      type="button"
                      className="mt-1 text-xs text-primary underline"
                      onClick={() => {
                        const [kind] = gap.id.split('-', 1);
                        const tab = kind === 'fact' ? 'factos' : kind === 'question' ? 'questoes' : kind === 'application' ? 'analise' : 'conclusoes';
                        const anchor = kind === 'fact' ? `facto-${gap.recordId}` : kind === 'question' ? `questao-${gap.recordId}` : kind === 'application' ? `aplicacao-${gap.recordId}` : null;
                        if (anchor) onNavigate(tab, anchor);
                        else onNavigate(tab, `conclusao-${gap.recordId}`);
                      }}
                    >
                      Abrir registo
                    </button>
                  )}
                </div>
                <Button type="button" size="sm" variant="outline" className="shrink-0" disabled={!workspace?.id || creatingTaskFor !== null} onClick={() => void createInvestigationTask(gap)}>
                  {creatingTaskFor === gap.id ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : null}Criar tarefa
                </Button>
              </li>
            ))}</ul>
          ) : <p className="mt-3 text-xs text-muted-foreground">Não foram detectadas estas lacunas de associação nos registos actuais.</p>}
        </section>
        <section aria-label="Filtros da cronologia" className="grid gap-3 rounded-md border p-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1"><Label>Questão</Label>
            <Select value={filterQuestion} onValueChange={setFilterQuestion}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todas as questões</SelectItem>{(questoesQuery.data ?? []).map(q => <SelectItem key={q.id} value={q.id}>{q.titulo}</SelectItem>)}</SelectContent></Select>
          </div>
          <div className="space-y-1"><Label>Interveniente</Label>
            <Select value={filterPerson} onValueChange={setFilterPerson}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos os intervenientes</SelectItem>{(partesQuery.data ?? []).map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}</SelectContent></Select>
          </div>
          <div className="space-y-1"><Label>Estado</Label>
            <Select value={filterStatus} onValueChange={setFilterStatus}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos os estados</SelectItem>{statuses.map(status => <SelectItem key={status} value={status}>{status}</SelectItem>)}</SelectContent></Select>
          </div>
          <div className="space-y-1"><Label>Desde</Label><Input type="date" value={dateFrom} onChange={event => setDateFrom(event.target.value)} /></div>
          <div className="space-y-1"><Label>Até</Label><Input type="date" value={dateTo} onChange={event => setDateTo(event.target.value)} /></div>
          <div className="sm:col-span-2 lg:col-span-5 flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">{filteredItems.length} de {items.length} elementos</span>
            <Button type="button" size="sm" variant="ghost" onClick={resetFilters}><FilterX className="mr-1.5 h-4 w-4" />Limpar filtros</Button>
          </div>
        </section>
        {filteredItems.length === 0 ? (
          <p className="py-5 text-sm text-muted-foreground">Não existem elementos que correspondam aos filtros seleccionados.</p>
        ) : (
          <ol className="space-y-3">
            {filteredItems.map(item => {
              const Icon = kindIcons[item.kind];
              return (
                <li key={item.id} className="relative flex gap-3 border-l pl-4 pb-3 last:pb-0">
                  <span className="absolute -left-[13px] top-0 flex h-6 w-6 items-center justify-center rounded-full border bg-background"><Icon className="h-3.5 w-3.5 text-muted-foreground" /></span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-muted-foreground">{formatTimelineDate(item.date)}</span>
                      <Badge variant="outline">{kindLabels[item.kind]}</Badge>
                      {item.status && <Badge variant="secondary">{item.status}</Badge>}
                    </div>
                    <p className="text-sm font-medium">{item.title}</p>
                    {onNavigate && item.recordTab && item.recordAnchor && (
                      <button type="button" className="text-xs text-primary underline" onClick={() => onNavigate(item.recordTab!, item.recordAnchor!)}>
                        Abrir registo alterado
                      </button>
                    )}
                    {onNavigate && (item.kind === 'facto' || item.kind === 'documento' || item.kind === 'acto') && (
                      <button type="button" className="text-xs text-primary underline" onClick={() => onNavigate(item.kind === 'facto' ? 'factos' : item.kind === 'documento' ? 'documentos' : 'actos', item.id)}>
                        Abrir registo
                      </button>
                    )}
                    {onNavigate && item.relatedDocumentIds?.length ? (
                      <div className="flex flex-wrap gap-2">{item.relatedDocumentIds.map(id => (
                        <button key={id} type="button" className="text-xs text-primary underline" onClick={() => onNavigate('documentos', `documento-${id}`)}>
                          Abrir documento: {(documentosQuery.data ?? []).find(document => document.id === id)?.nome ?? 'Documento'}
                        </button>
                      ))}</div>
                    ) : null}
                    {onNavigate && item.relatedDeadlineIds?.length ? (
                      <div className="flex flex-wrap gap-2">{item.relatedDeadlineIds.map(id => (
                        <button key={id} type="button" className="text-xs text-primary underline" onClick={() => onNavigate('prazos', `prazo-${id}`)}>
                          Abrir prazo: {(prazosQuery.data ?? []).find(deadline => deadline.id === id)?.descricao ?? 'Prazo associado'}
                        </button>
                      ))}</div>
                    ) : null}
                    {onNavigate && item.relatedFactIds?.length ? (
                      <div className="flex flex-wrap gap-2">{item.relatedFactIds.map(id => (
                        <button key={id} type="button" className="text-xs text-primary underline" onClick={() => onNavigate('factos', `facto-${id}`)}>
                          Abrir facto relacionado
                        </button>
                      ))}</div>
                    ) : null}
                    {item.relatedSourceIds?.length ? (
                      <div className="flex flex-wrap gap-2 text-xs">
                        {item.relatedSourceIds.map(id => onNavigate ? (
                          <button key={id} type="button" className="text-primary underline" onClick={() => onNavigate('fontes', `fonte-${id}`)}>
                            Fonte: {sourceTitles.get(id) ?? 'Fonte relacionada'}
                          </button>
                        ) : <span key={id} className="text-muted-foreground">Fonte: {sourceTitles.get(id) ?? 'Fonte relacionada'}</span>)}
                      </div>
                    ) : null}
                    <p className="text-xs text-muted-foreground">{item.dateLabel}{item.detail ? ` · ${item.detail}` : ''}{item.personIds?.length ? ` · Intervenientes: ${item.personIds.map(id => partesById.get(id) ?? 'Interveniente').join(', ')}` : ''}</p>
                    {item.relatedDocumentIds?.length ? <div className="flex flex-wrap gap-2 text-xs">{item.relatedDocumentIds.map(id => <button key={id} type="button" className="text-primary underline" onClick={() => onNavigate?.('documentos', `documento-${id}`)}>Documento associado</button>)}</div> : null}
                    {item.questionIds?.length ? <div className="flex flex-wrap gap-2 text-xs">{item.questionIds.map(id => <button key={id} type="button" className="text-primary underline" onClick={() => onNavigate?.('questoes', `questao-${id}`)}>{questionTitles.get(id) ?? 'Questão associada'}</button>)}</div> : null}
                    {item.relatedFactIds?.length ? <div className="flex flex-wrap gap-2 text-xs">{item.relatedFactIds.map(id => <button key={id} type="button" className="text-primary underline" onClick={() => onNavigate?.('factos', `facto-${id}`)}>Facto associado</button>)}</div> : null}
                    {onNavigate && item.relatedActIds?.length ? (
                      <div className="flex flex-wrap gap-2 text-xs">
                        {item.relatedActIds.map(id => {
                          const act = (actosQuery.data ?? []).find(candidate => candidate.id === id);
                          return (
                            <button key={id} type="button" className="text-primary underline" onClick={() => onNavigate('actos', `acto-${id}`)}>
                              {item.relatedActLabel ?? 'Abrir acto relacionado'}: {act?.titulo ?? 'Acto processual'}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <p className="border-t pt-3 text-xs text-muted-foreground">Limitações conhecidas: documentos e prazos ainda não têm associação directa a intervenientes. As ligações a fontes são indirectas, através das questões jurídicas; a cronologia não determina suficiência probatória nem validade jurídica. As lacunas podem originar tarefas no FKT Core; a criação é manual e evita duplicados exactos no mesmo registo/processo.</p>
      </CardContent>
    </Card>
  );
}

import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useProcesso } from '../hooks/useProcessos';
import { usePartes, useFactos, useFactosDocumentos, useQuestoes, useConclusoes, useConclusaoSnapshots, useConclusaoEventos } from '../hooks/useFIRAC';
import { useDocumentos } from '../hooks/useDocumentos';
import { usePrazos } from '../hooks/usePrazos';
import { useActosProcessuais } from '../hooks/useActosProcessuais';
import '@/modules/obras/pages/relatorio-visita.css';

const dataPt = (v?: string | null) => (v ? new Date(v.length === 10 ? `${v}T00:00:00` : v).toLocaleDateString('pt-PT') : '—');
type SnapshotFact = { facto_id: string; descricao: string; estado: string; natureza?: 'facto' | 'inferencia'; data_facto: string | null; ligacao_notas?: string | null };
type SnapshotSource = { fonte_id: string; titulo: string; referencia: string | null; tipo: string; entidade: string | null; versao: string | null; segmento_aplicavel: string | null; ligacao_notas?: string | null };
type SnapshotApplication = { raciocinio: string | null; pressupostos: string | null; argumentos_favoraveis: string | null; argumentos_contrarios: string | null; lacunas: string | null };
const list = <T,>(value: unknown): T[] => Array.isArray(value) ? value as T[] : [];

export function RelatorioFIRAC() {
  const { id = '' } = useParams();
  const [searchParams] = useSearchParams();
  const requestedQuestionId = searchParams.get('questao');
  const processoQuery = useProcesso(id);
  const partesQuery = usePartes(id);
  const factosQuery = useFactos(id);
  const factosDocumentosQuery = useFactosDocumentos(id);
  const questoesQuery = useQuestoes(id);
  const conclusoesQuery = useConclusoes(id);
  const snapshotsQuery = useConclusaoSnapshots(id);
  const eventosQuery = useConclusaoEventos(id);
  const documentosQuery = useDocumentos(id);
  const prazosQuery = usePrazos(id);
  const actosQuery = useActosProcessuais(id);

  const processo = processoQuery.data;
  const partes = partesQuery.data ?? [];
  const factos = factosQuery.data ?? [];
  const factosDocumentos = factosDocumentosQuery.data ?? [];
  const questoes = questoesQuery.data ?? [];
  const conclusoes = conclusoesQuery.data ?? [];
  const snapshots = snapshotsQuery.data ?? [];
  const eventos = eventosQuery.data ?? [];
  const documentos = documentosQuery.data ?? [];
  const prazos = prazosQuery.data ?? [];
  const actos = actosQuery.data ?? [];

  const queries = [processoQuery, partesQuery, factosQuery, factosDocumentosQuery, questoesQuery, conclusoesQuery, snapshotsQuery, eventosQuery, documentosQuery, prazosQuery, actosQuery];
  if (queries.some(query => query.isLoading)) {
    return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }
  if (queries.some(query => query.isError) || !processo) {
    return <div className="mx-auto max-w-2xl py-12 text-center text-sm text-destructive">Não foi possível carregar todos os dados do relatório FIRAC. Actualize a página e tente novamente; não foi gerado um relatório parcial.</div>;
  }

  const snapshotByConclusion = new Map<string, (typeof snapshots)[number]>(snapshots.map(snapshot => [snapshot.conclusao_id, snapshot] as const));
  const latestEventByConclusion = new Map<string, (typeof eventos)[number]>();
  eventos.forEach(event => latestEventByConclusion.set(event.conclusao_id, event));
  const visibleQuestoes = requestedQuestionId ? questoes.filter(question => question.id === requestedQuestionId) : questoes;
  const selectedQuestionMissing = !!requestedQuestionId && visibleQuestoes.length === 0;
  if (selectedQuestionMissing) {
    return (
      <div className="mx-auto max-w-2xl py-12 text-center">
        <p className="text-sm text-destructive">A questão solicitada não pertence a este processo ou já não está disponível.</p>
        <Link className="mt-4 inline-block text-sm underline" to={`/juridico/${id}/relatorio`}>Voltar ao relatório consolidado</Link>
      </div>
    );
  }
  const conclusionsByIssue = new Map<string, (typeof conclusoes)[number][]>();
  conclusoes.forEach(conclusao => {
    const key = conclusao.questao_id ?? '__sem_questao__';
    conclusionsByIssue.set(key, [...(conclusionsByIssue.get(key) ?? []), conclusao]);
  });

  return (
    <div className="fkt-print-report">
      <div className="report-toolbar no-print print:hidden">
        <Button variant="outline" size="sm" asChild><Link to={`/juridico/${id}`}><ArrowLeft className="mr-1.5 h-4 w-4" />Voltar</Link></Button>
        <Button size="sm" onClick={() => window.print()}><Printer className="mr-1.5 h-4 w-4" />Imprimir / Guardar PDF</Button>
      </div>
      <header className="report-header">
        <div>
          <p className="report-eyebrow">FKT LEX · {requestedQuestionId ? 'RELATÓRIO FIRAC POR QUESTÃO' : 'RELATÓRIO FIRAC CONSOLIDADO'}</p>
          <h1>{processo.titulo}</h1>
          <p className="report-subtitle">{[processo.numero_processo && `Proc. ${processo.numero_processo}`, processo.estado].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="report-number"><small>Emitido em</small><br /><strong>{dataPt(new Date().toISOString())}</strong></div>
      </header>

      {requestedQuestionId && <p className="report-muted no-print print:hidden"><Link className="underline" to={`/juridico/${id}/relatorio`}>Ver relatório consolidado do processo</Link></p>}
      {!requestedQuestionId && questoes.length > 0 && <section className="no-print print:hidden"><h2>Relatórios por questão</h2><ul>{questoes.map(q => <li key={q.id}><Link className="underline" to={`/juridico/${id}/relatorio?questao=${encodeURIComponent(q.id)}`}>{q.titulo} — abrir relatório autónomo</Link></li>)}</ul></section>}
      {!requestedQuestionId && partes.length > 0 && <section><h2>Partes</h2><ul>{partes.map(p => <li key={p.id}><strong>{p.nome}</strong> — {p.tipo}{p.mandatario ? ` (mandatário: ${p.mandatario})` : ''}</li>)}</ul></section>}

      {!requestedQuestionId && <section>
        <h2>Cronologia processual</h2>
        <p className="report-muted">Elementos ordenados pela data relevante. Quando a data do acto ou acontecimento não está indicada, é apresentada a data de registo como tal.</p>
        {(() => {
          const evidenceNotesByDocument = new Map<string, string[]>();
          factosDocumentos.forEach(link => {
            if (!link.notas?.trim()) return;
            const fact = factos.find(item => item.id === link.facto_id);
            const note = `${fact ? `Relação com o facto «${fact.descricao}»` : 'Relação com facto'}: ${link.notas.trim()}`;
            evidenceNotesByDocument.set(link.documento_id, [...(evidenceNotesByDocument.get(link.documento_id) ?? []), note]);
          });
          const timeline = [
            ...actos.map(item => ({ id: `acto-${item.id}`, date: item.data_acto ?? item.created_at, label: item.data_acto ? 'Data do acto' : 'Data de registo; data do acto não indicada', title: `${item.tipo}: ${item.titulo}`, detail: item.referencia ?? item.descricao })),
            ...factos.map(item => ({ id: `facto-${item.id}`, date: item.data_facto ?? item.created_at, label: item.data_facto ? 'Data do acontecimento' : 'Data de registo; data do acontecimento não indicada', title: item.descricao, detail: item.origem })),
            ...documentos.map(item => ({ id: `doc-${item.id}`, date: item.data_documento ?? item.created_at, label: item.data_documento ? 'Data do documento' : 'Data de registo; data documental não indicada', title: item.nome, detail: [item.categoria, ...(evidenceNotesByDocument.get(item.id) ?? [])].filter(Boolean).join(' · ') })),
            ...prazos.map(item => ({ id: `prazo-${item.id}`, date: item.data_limite, label: 'Data-limite', title: item.descricao, detail: `Estado: ${item.estado}` })),
            ...eventos.map(item => ({ id: `revisao-${item.id}`, date: item.created_at, label: 'Data do registo de auditoria', title: `Conclusão: ${String(item.evento).replace(/_/g, ' ')}`, detail: item.notas }))
          ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
          return timeline.length ? <ol>{timeline.map(item => <li key={item.id}><strong>{dataPt(item.date)} — {item.title}</strong><br/><small className="report-muted">{item.label}{item.detail ? ` · ${item.detail}` : ''}</small></li>)}</ol> : <p className="report-muted">Sem elementos cronológicos registados.</p>;
        })()}
      </section>}

      {!requestedQuestionId && <section>
        <h2>Actos processuais</h2>
        {actos.length ? <ol>{actos.map(item => <li key={item.id}><strong>{item.tipo}: {item.titulo}</strong> — {item.data_acto ? dataPt(item.data_acto) : 'Data do acto não indicada'}{item.data_notificacao ? ` · Notificação: ${dataPt(item.data_notificacao)}` : ''}{item.referencia ? ` · Ref.: ${item.referencia}` : ''}{item.descricao ? <p>{item.descricao}</p> : null}</li>)}</ol> : <p className="report-muted">Sem actos processuais registados.</p>}
      </section>}

      {!requestedQuestionId && <section>
        <h2>Documentos e evidências</h2>
        {documentos.length ? <ul>{documentos.map(item => <li key={item.id}>{item.nome} — {item.categoria}{item.data_documento ? ` · ${dataPt(item.data_documento)}` : ''}{item.notas ? ` · ${item.notas}` : ''}{factosDocumentos.filter(link => link.documento_id === item.id).map(link => { const fact = factos.find(entry => entry.id === link.facto_id); return ` · ${fact ? `Associado ao facto «${fact.descricao}»` : 'Associado a um facto'}${link.notas?.trim() ? ` — Relação: ${link.notas.trim()}` : ''}`; }).join('')}</li>)}</ul> : <p className="report-muted">Sem documentos registados.</p>}
      </section>}

      {!requestedQuestionId && <section>
        <h2>Prazos</h2>
        {prazos.length ? <ul>{prazos.map(item => <li key={item.id}>{item.descricao} — limite: {dataPt(item.data_limite)} · Estado: {item.estado}{item.notas ? ` · ${item.notas}` : ''}</li>)}</ul> : <p className="report-muted">Sem prazos registados.</p>}
      </section>}

      {!requestedQuestionId && <section>
        <h2>F — Factos do processo</h2>
        <p className="report-muted">Lista actual dos factos registados. A fundamentação de cada versão de conclusão é apresentada separadamente através do respectivo snapshot histórico.</p>
        {factos.length ? <ol>{factos.map(f => <li key={f.id}><Link className="underline" to={`/juridico/${id}?tab=factos#facto-${f.id}`}>{f.descricao}</Link> <small className="report-muted">[{f.natureza === 'inferencia' ? 'Inferência' : 'Facto'} · Estado: {f.estado}{f.data_facto ? ` · ${dataPt(f.data_facto)}` : ''}{f.origem ? ` · ${f.origem}` : ''}]</small>{factosDocumentos.filter(link => link.facto_id === f.id).length > 0 && <ul>{factosDocumentos.filter(link => link.facto_id === f.id).map(link => { const document = documentos.find(item => item.id === link.documento_id); return <li key={link.documento_id}><strong>Evidência:</strong> {document ? <Link className="underline" to={`/juridico/${id}?tab=documentos#documento-${link.documento_id}`}>{document.nome}</Link> : 'Documento indisponível'}{link.notas?.trim() ? ` — ${link.notas.trim()}` : ''}</li>; })}</ul>}</li>)}</ol> : <p className="report-muted">Sem factos registados.</p>}
      </section>}

      <section><h2>I / R / A / C — Questões e fundamentação</h2>
        {selectedQuestionMissing ? <p className="report-muted">A questão solicitada não pertence a este processo ou já não está disponível.</p> : visibleQuestoes.length ? visibleQuestoes.map((q, i) => {
          const versions = conclusionsByIssue.get(q.id) ?? [];
          return (
            <article key={q.id} className="report-occurrence">
              <h3>{i + 1}. <Link className="underline" to={`/juridico/${id}?tab=questoes#questao-${q.id}`}>{q.titulo}</Link> <small className="report-muted">({q.estado})</small></h3>
              <p><strong>Questão:</strong> {q.pergunta}</p>
              {versions.length ? versions.map(c => {
                const snapshot = snapshotByConclusion.get(c.id);
                const qFacts = list<SnapshotFact>(snapshot?.factos_questao);
                const qSources = list<SnapshotSource>(snapshot?.fontes_questao);
                const applicationFacts = list<SnapshotFact>(snapshot?.factos_aplicacao);
                const applicationSources = list<SnapshotSource>(snapshot?.fontes_aplicacao);
                const application = snapshot?.aplicacao as SnapshotApplication | null | undefined;
                return (
                  <section key={c.id} className="report-analysis-block">
                    <h4>Conclusão v{c.versao} — {latestEventByConclusion.get(c.id)?.estado_novo ?? c.estado}</h4>
                    <p className="report-muted">Criada em {dataPt(c.created_at)} · Versão {c.versao} · Autor: {c.autor_id ? `${c.autor_id.slice(0, 8)}…` : 'não identificado'} · {snapshot ? `Contexto capturado em ${dataPt(snapshot.captured_at)}` : 'Snapshot histórico indisponível — não é possível reconstruir com segurança a fundamentação desta versão.'}</p>
                    <div><strong>Factos considerados na questão</strong>
                      {qFacts.length ? <ul>{qFacts.map(f => <li key={f.facto_id}><Link className="underline" to={`/juridico/${id}?tab=factos#facto-${f.facto_id}`}>{f.descricao}</Link> <small>({f.natureza ? (f.natureza === 'inferencia' ? 'Inferência' : 'Facto') : 'Natureza não preservada nesta versão'} · Estado: {f.estado}{f.data_facto ? ` · ${dataPt(f.data_facto)}` : ''})</small></li>)}</ul> : <p className="report-muted">Nenhum facto associado no momento da captura.</p>}
                    </div>
                    <div><strong>Fontes consideradas na questão</strong>
                      {qSources.length ? <ul>{qSources.map(s => <li key={s.fonte_id}><Link className="underline" to={`/juridico/${id}?tab=fontes#fonte-${s.fonte_id}`}>{s.titulo}</Link>{s.referencia ? ` — ${s.referencia}` : ''} <small>({s.tipo}{s.entidade ? ` · ${s.entidade}` : ''}{s.versao ? ` · ${s.versao}` : ''})</small>{s.segmento_aplicavel && <p>{s.segmento_aplicavel}</p>}</li>)}</ul> : <p className="report-muted">Nenhuma fonte associada no momento da captura.</p>}
                    </div>
                    <div><strong>Aplicação do direito</strong>
                      {application ? <>
                        <p>{application.raciocinio || '—'}</p>
                        {application.pressupostos && <p><em>Pressupostos:</em> {application.pressupostos}</p>}
                        {application.argumentos_favoraveis && <p><em>Argumentos favoráveis:</em> {application.argumentos_favoraveis}</p>}
                        {application.argumentos_contrarios && <p><em>Argumentos contrários:</em> {application.argumentos_contrarios}</p>}
                        {application.lacunas && <p><em>Lacunas:</em> {application.lacunas}</p>}
                      </> : <p className="report-muted">Sem aplicação capturada nesta versão.</p>}
                    </div>
                    <div><strong>Factos efectivamente usados na aplicação</strong>
                      {applicationFacts.length ? <ul>{applicationFacts.map(f => <li key={f.facto_id}><Link className="underline" to={`/juridico/${id}?tab=factos#facto-${f.facto_id}`}>{f.descricao}</Link> <small>({f.natureza ? (f.natureza === 'inferencia' ? 'Inferência' : 'Facto') : 'Natureza não preservada nesta versão'} · Estado: {f.estado})</small>{f.ligacao_notas ? ` — ${f.ligacao_notas}` : ''}</li>)}</ul> : <p className="report-muted">Nenhum facto associado à aplicação.</p>}
                    </div>
                    <div><strong>Fontes efectivamente usadas na aplicação</strong>
                      {applicationSources.length ? <ul>{applicationSources.map(s => <li key={s.fonte_id}><Link className="underline" to={`/juridico/${id}?tab=fontes#fonte-${s.fonte_id}`}>{s.titulo}</Link>{s.referencia ? ` — ${s.referencia}` : ''}{s.segmento_aplicavel ? ` — ${s.segmento_aplicavel}` : ''}{s.ligacao_notas ? ` — ${s.ligacao_notas}` : ''}</li>)}</ul> : <p className="report-muted">Nenhuma fonte associada à aplicação.</p>}
                    </div>
                    <div><strong>Conclusão</strong><p>{c.texto}</p></div>
                  </section>
                );
              }) : <p className="report-muted">Ainda não existe uma conclusão versionada para esta questão.</p>}
            </article>
          );
        }) : <p className="report-muted">Sem questões registadas.</p>}
      </section>

      <footer className="report-muted" style={{ marginTop: 32, borderTop: '1px solid #ccc', paddingTop: 12, fontSize: 11 }}>
        Este documento apresenta a versão e o contexto de fundamentação preservado no momento da criação da conclusão. Não constitui aconselhamento jurídico nem substitui a apreciação de um profissional habilitado.
      </footer>
    </div>
  );
}

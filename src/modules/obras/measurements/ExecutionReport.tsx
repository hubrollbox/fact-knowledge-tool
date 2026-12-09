import { Link, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/common/QueryState';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import { downloadExecutionCsv } from './exportExecutionCsv';
import { useObra } from '../hooks/useObras';
import { useMeasurements } from './useMeasurements';
import { quantityFormat, dateFormat, stateLabels } from './calculations';
import '../pages/relatorio-visita.css';
import './measurement-print.css';

export function ExecutionReport() {
  const { id, executionId } = useParams();
  const obraQuery = useObra(id);
  const obra = obraQuery.data;
  const query = useMeasurements(obra?.workspace_id, id);
  const data = query.data;
  const record = data?.executions.find(item => item.id === executionId);
  const version = data?.versions.find(item => item.id === record?.versao_contratual_id);
  const lines = data?.executionLines.filter(line => line.execucao_id === record?.id)
    .sort((a, b) => (data.contractLines.find(line => line.id === a.linha_orcamento_id)?.ordem ?? 0)
      - (data.contractLines.find(line => line.id === b.linha_orcamento_id)?.ordem ?? 0)) ?? [];
  const events = data?.executionEvents.filter(event => event.execucao_id === record?.id) ?? [];

  const exportCsv = () => {
    if (!obra || !data || !record || !version) return;
    const history = events.map(event =>
      [event.ocorrido_em, event.resumo, event.actor_id].filter(Boolean).join(' · ')
    ).join(' | ');
    const rows = (lines.length ? lines : [null]).map(row => {
      const contract = row ? data.contractLines.find(line => line.id === row.linha_orcamento_id) : undefined;
      return [
        record.data_execucao, obra.nome, obra.codigo, version.titulo, version.numero_versao,
        stateLabels[record.estado] ?? record.estado, record.periodo_inicio, record.periodo_fim,
        contract?.referencia, contract?.rubrica, row?.descricao_snapshot, row?.unidade_snapshot,
        contract?.quantidade, row?.quantidade_reportada, record.observacao,
        record.observacao_confirmacao, record.created_by, record.reportada_por,
        record.reportada_em, record.confirmada_por, record.confirmada_em, history,
      ];
    });
    downloadExecutionCsv(
      `works-execucao-${record.data_execucao}-${record.id.slice(0, 8)}`,
      [
        'Data de execução', 'Obra', 'Código da obra', 'Orçamento', 'Versão contratual',
        'Estado', 'Início do período', 'Fim do período', 'Referência', 'Rubrica',
        'Descrição da linha', 'Unidade', 'Quantidade contratual', 'Quantidade reportada',
        'Observações', 'Observação da decisão', 'Autor', 'Submetida por', 'Submetida em',
        'Confirmada por', 'Confirmada em', 'Histórico de eventos',
      ],
      rows,
    );
  };

  if (obraQuery.isLoading || query.isLoading) return <div className="p-6"><QueryState loading>{null}</QueryState></div>;
  if (!obra || !data || !record || !version || query.isError) return <div className="space-y-3 p-6"><p>Não foi possível carregar o relatório de execução.</p><Button asChild variant="outline"><Link to={id ? '/obras/' + id : '/obras'}>Voltar à obra</Link></Button></div>;

  return <main className="fkt-print-report works-measurement-report works-execution-report">
    <div className="report-toolbar no-print"><Button asChild variant="ghost" size="sm"><Link to={'/obras/' + obra.id}><ArrowLeft className="mr-2 h-4 w-4" />Voltar à obra</Link></Button><Button size="sm" variant="outline" onClick={exportCsv}><Download className="mr-2 h-4 w-4" />Exportar CSV</Button><Button size="sm" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Imprimir / Guardar PDF</Button></div>
    <header className="report-header"><div><p className="report-eyebrow">FKT WORKS · EXECUÇÃO REPORTADA</p><h1>Relatório de execução</h1><p className="report-subtitle">{obra.nome}</p></div><div className="report-number"><span>Estado do registo</span><strong>{stateLabels[record.estado] ?? record.estado}</strong><small>{dateFormat(record.data_execucao)}</small></div></header>
    {record.estado !== 'confirmada' && <p className="report-notes"><strong>Este registo ainda não está confirmado pelo Fiscal.</strong> As quantidades abaixo são execução reportada pelo Empreiteiro, não uma confirmação de execução.</p>}
    <section className="report-section"><h2>1. Obra e referência contratual</h2><div className="report-grid"><div><span>Obra / código</span><strong>{obra.nome} · {obra.codigo || '—'}</strong></div><div><span>Dono de obra</span><strong>{obra.dono_obra || '—'}</strong></div><div><span>Morada</span><strong>{obra.morada || '—'}</strong></div><div><span>Orçamento / versão</span><strong>{version.titulo} · v{version.numero_versao}</strong></div><div><span>Período</span><strong>{dateFormat(record.periodo_inicio)} — {dateFormat(record.periodo_fim)}</strong></div><div><span>Referência do registo</span><strong>{record.id}</strong></div></div></section>
    <section className="report-section"><h2>2. Quantidades de execução reportada</h2><p className="report-muted">Quantidades comunicadas pelo Empreiteiro para o período. Não são medições físicas aprovadas, facturação, certificação legal ou pagamento.</p>
      <div className="measurement-table-scroll"><table className="report-table"><thead><tr><th>Artigo / rubrica</th><th>Unidade</th><th>Quantidade contratual</th><th>Quantidade reportada</th></tr></thead><tbody>{lines.map(row => { const contract = data.contractLines.find(line => line.id === row.linha_orcamento_id); return <tr key={row.id}><td><strong>{row.descricao_snapshot}</strong><small className="block">{[contract?.referencia, contract?.rubrica].filter(Boolean).join(' · ')}</small></td><td>{row.unidade_snapshot}</td><td>{quantityFormat(contract?.quantidade ?? 0)}</td><td>{quantityFormat(row.quantidade_reportada)}</td></tr>; })}</tbody></table></div>
      {!lines.length && <p className="report-muted">Sem linhas quantitativas neste registo.</p>}
    </section>
    <section className="report-section"><h2>3. Observações</h2>{record.observacao ? <p className="report-description">{record.observacao}</p> : <p className="report-muted">Sem observações.</p>}{record.observacao_confirmacao && <div className="report-notes"><span>Observação da decisão do Fiscal</span><p>{record.observacao_confirmacao}</p></div>}</section>
    <section className="report-section"><h2>4. Rastreabilidade</h2><div className="report-grid"><div><span>Autor</span><strong>{record.created_by}</strong></div><div><span>Submetida por / em</span><strong>{record.reportada_por || '—'} · {dateFormat(record.reportada_em)}</strong></div><div><span>Confirmada por / em</span><strong>{record.confirmada_por || '—'} · {dateFormat(record.confirmada_em)}</strong></div><div><span>Gerado em</span><strong>{new Date().toLocaleString('pt-PT')}</strong></div></div><ul className="report-references">{events.map(event => <li key={event.id}>{dateFormat(event.ocorrido_em)} · {event.resumo}<small>{event.actor_id}</small></li>)}</ul></section>
    <section className="report-section report-validation"><h2>5. Registo de validação</h2><div className="report-signatures"><div><strong>Empreiteiro</strong><span>Nome / assinatura: ____________________</span><small>Data: ____ / ____ / ______</small></div><div><strong>Fiscal de obra</strong><span>Nome / assinatura: ____________________</span><small>Data: ____ / ____ / ______</small></div></div></section>
    <footer className="report-footer"><span>FKT — Factual Knowledge Tool</span><span>Registo de execução reportada; não equivale a medição aprovada, certificação, factura ou pagamento.</span></footer>
  </main>;
}

import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Loader2, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useObra } from '../hooks/useObras';
import { useObrasWorkspace } from '../hooks/useObrasWorkspace';
import './relatorio-visita.css';

const db = supabase as any;

function dataPt(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('pt-PT');
}

function dataHoraPt(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('pt-PT');
}

function money(value: number | string | null | undefined) {
  return new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(Number(value ?? 0));
}

function numberPt(value: number | string | null | undefined, digits = 4) {
  if (value == null || value === '') return '—';
  return new Intl.NumberFormat('pt-PT', { maximumFractionDigits: digits }).format(Number(value));
}

type BudgetLine = {
  id: string; descricao: string; referencia: string | null; rubrica: string | null;
  tipo_linha: string; quantidade: number | null; unidade: string | null;
  preco_unitario: number | null; valor_global: number | null;
  desconto_tipo: string | null; desconto_valor: number | null;
  taxa_iva: number | null; base_tributavel: number | null;
  valor_iva: number | null; total_com_iva: number | null;
};

function getVatBreakdown(lines: BudgetLine[]) {
  const totals = new Map<number, { base: number; vat: number; gross: number }>();
  for (const line of lines ?? []) {
    const rate = Number(line.taxa_iva ?? 0);
    const current = totals.get(rate) ?? { base: 0, vat: 0, gross: 0 };
    current.base += Math.round(Number(line.base_tributavel ?? 0) * 100);
    current.vat += Math.round(Number(line.valor_iva ?? 0) * 100);
    current.gross += Math.round(Number(line.total_com_iva ?? 0) * 100);
    totals.set(rate, current);
  }
  return Array.from(totals.entries()).sort((a, b) => a[0] - b[0]).map(([rate, values]) => ({
    rate, base: values.base / 100, vat: values.vat / 100, gross: values.gross / 100,
  }));
}

export function RelatorioOrcamento() {
  const { id, budgetId, versionId } = useParams();
  const workspaceId = useObrasWorkspace();
  const { data: obra, isLoading: obraLoading } = useObra(id);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['works-budget-print', workspaceId, id, budgetId, versionId],
    enabled: !!workspaceId && !!id && !!budgetId && !!versionId,
    queryFn: async () => {
      const { data: budget, error: budgetError } = await db.from('obras_orcamentos')
        .select('id,codigo,titulo,tipo,entidade_proponente,obra_id,workspace_id')
        .eq('id', budgetId).eq('obra_id', id).eq('workspace_id', workspaceId).single();
      if (budgetError) throw budgetError;
      let { data: version, error: versionError } = await db.from('obras_orcamento_versoes')
        .select('id,numero_versao,estado,titulo,entidade_proponente,modo_preco,moeda,validade,prazo,condicoes_comerciais,base_tributavel,total_iva,total_com_iva,created_at,submitted_at')
        .eq('id', versionId).eq('orcamento_id', budgetId).eq('obra_id', id).eq('workspace_id', workspaceId).single();
      const missingSnapshotColumns = versionError && (
        versionError.code === '42703' || versionError.code === 'PGRST204' ||
        /column .* does not exist|could not find .* column/i.test(versionError.message ?? '')
      );
      if (missingSnapshotColumns) {
        const fallback = await db.from('obras_orcamento_versoes')
          .select('id,numero_versao,estado,modo_preco,moeda,validade,prazo,condicoes_comerciais,base_tributavel,total_iva,total_com_iva,created_at,submitted_at')
          .eq('id', versionId).eq('orcamento_id', budgetId).eq('obra_id', id).eq('workspace_id', workspaceId).single();
        version = fallback.data;
        versionError = fallback.error;
      }
      if (versionError) throw versionError;
      const [{ data: lines, error: linesError }, { data: approvals, error: approvalsError }] = await Promise.all([
        db.from('obras_orcamento_linhas')
          .select('id,ordem,referencia,descricao,rubrica,tipo_linha,quantidade,unidade,preco_unitario,valor_global,desconto_tipo,desconto_valor,modo_preco,taxa_iva,valor_antes_desconto,valor_desconto,base_tributavel,valor_iva,total_com_iva')
          .eq('orcamento_versao_id', versionId).eq('obra_id', id).eq('workspace_id', workspaceId).order('ordem'),
        db.from('obras_orcamento_aprovacoes')
          .select('estado,decidido_por,decidido_em,observacao,created_at')
          .eq('versao_id', versionId).eq('obra_id', id).eq('workspace_id', workspaceId).order('created_at', { ascending: false }),
      ]);
      if (linesError) throw linesError;
      if (approvalsError) throw approvalsError;
      return { budget, version, lines: (lines ?? []) as BudgetLine[], approval: approvals?.[0] ?? null };
    },
  });

  const vatBreakdown = useMemo(() => getVatBreakdown(data?.lines ?? []), [data?.lines]);
  const geradoEm = new Date();

  if (obraLoading || isLoading) return <div className="p-8 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />A preparar orçamento…</div>;
  if (isError || !obra || !data || data.budget.obra_id !== obra.id) {
    return <div className="p-8 space-y-3"><p className="text-sm text-muted-foreground">Não foi possível localizar o orçamento, a versão ou a obra.</p><Button asChild variant="outline"><Link to={id ? '/obras/' + id : '/obras'}>Voltar</Link></Button></div>;
  }

  const { budget, version, lines, approval } = data;
  const title = version.titulo ?? budget.titulo;
  const entity = version.entidade_proponente ?? budget.entidade_proponente ?? '';
  const statusLabels: Record<string, string> = {
    rascunho: 'Rascunho', submetido: 'Submetido', pendente_aprovacao: 'Pendente de aprovação',
    aprovado: 'Aprovado', rejeitado: 'Rejeitado', substituido: 'Substituído',
  };

  return (
    <main className="fkt-print-report">
      <div className="report-toolbar no-print print:hidden">
        <Button asChild variant="ghost" size="sm"><Link to={'/obras/' + obra.id}><ArrowLeft className="h-4 w-4 mr-1" />Voltar à obra</Link></Button>
        <Button size="sm" onClick={() => window.print()}><Printer className="h-4 w-4 mr-2" />Imprimir / Guardar PDF A4</Button>
      </div>

      <header className="report-header">
        <div>
          <p className="report-eyebrow">FKT WORKS · ORÇAMENTO</p>
          <h1>{title}</h1>
          <p className="report-subtitle">{obra.nome}</p>
        </div>
        <div className="report-number">
          <span>VERSÃO {version.numero_versao}</span>
          <strong>{statusLabels[version.estado] ?? version.estado}</strong>
          <small>{dataPt(version.created_at)}</small>
        </div>
      </header>

      <section className="report-section">
        <h2>1. Identificação da obra</h2>
        <div className="report-grid">
          <div><span>Obra</span><strong>{obra.nome}</strong></div>
          <div><span>Código da obra</span><strong>{obra.codigo || '—'}</strong></div>
          <div><span>Morada</span><strong>{obra.morada || '—'}</strong></div>
          <div><span>Dono de obra</span><strong>{obra.dono_obra || '—'}</strong></div>
        </div>
      </section>

      <section className="report-section">
        <h2>2. Identificação do orçamento</h2>
        <div className="report-grid">
          <div><span>Título</span><strong>{title}</strong></div>
          <div><span>Referência</span><strong>{budget.codigo || '—'}</strong></div>
          <div><span>Entidade proponente</span><strong>{entity || '—'}</strong></div>
          <div><span>Modo de preço</span><strong>{version.modo_preco === 'com_iva' ? 'Preços com IVA incluído' : 'Preços sem IVA'}</strong></div>
          <div><span>Validade</span><strong>{dataPt(version.validade)}</strong></div>
          <div><span>Prazo</span><strong>{version.prazo || '—'}</strong></div>
        </div>
        {version.condicoes_comerciais && <div className="report-notes"><span>Condições comerciais</span><p>{version.condicoes_comerciais}</p></div>}
      </section>

      <section className="report-section">
        <h2>3. Mapa de trabalhos e preços</h2>
        {!lines.length ? <p className="report-muted">Esta versão não contém linhas.</p> : (
          <table className="report-table">
            <thead><tr><th>Descrição</th><th>Quantidade / unidade</th><th>Preço / verba</th><th>Desconto</th><th>IVA</th><th>Base</th><th>Valor IVA</th><th>Total</th></tr></thead>
            <tbody>
              {lines.map(line => (
                <tr key={line.id}>
                  <td><strong>{line.descricao}</strong>{line.referencia && <small className="block">{line.referencia}</small>}{line.rubrica && <small className="block">{line.rubrica}</small>}</td>
                  <td>{line.tipo_linha === 'quantidade' ? numberPt(line.quantidade) + ' ' + (line.unidade ?? '') : 'Verba global'}</td>
                  <td>{line.tipo_linha === 'quantidade' ? money(line.preco_unitario) : money(line.valor_global)}</td>
                  <td>{line.desconto_tipo === 'percentagem' ? numberPt(line.desconto_valor) + '%' : line.desconto_tipo === 'valor' ? money(line.desconto_valor) : '—'}</td>
                  <td>{numberPt(line.taxa_iva, 2)}%</td>
                  <td>{money(line.base_tributavel)}</td>
                  <td>{money(line.valor_iva)}</td>
                  <td><strong>{money(line.total_com_iva)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="report-section">
        <h2>4. Resumo financeiro</h2>
        <table className="report-table">
          <tbody>
            <tr><th>Base tributável</th><td className="text-right">{money(version.base_tributavel)}</td></tr>
            <tr><th>IVA</th><td className="text-right">{money(version.total_iva)}</td></tr>
            <tr><th>Total com IVA</th><td className="text-right"><strong>{money(version.total_com_iva)}</strong></td></tr>
          </tbody>
        </table>
        <div className="report-notes">
          <span>Discriminação do IVA por taxa</span>
          <table className="report-table">
            <thead><tr><th>Taxa</th><th>Base tributável</th><th>IVA</th><th>Total</th></tr></thead>
            <tbody>{vatBreakdown.map((item) => <tr key={item.rate}><td>{numberPt(item.rate, 2)}%</td><td>{money(item.base)}</td><td>{money(item.vat)}</td><td>{money(item.gross)}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="report-section">
        <h2>5. Estado e decisão</h2>
        <div className="report-grid">
          <div><span>Estado da versão</span><strong>{statusLabels[version.estado] ?? version.estado}</strong></div>
          <div><span>Última submissão</span><strong>{dataHoraPt(version.submitted_at)}</strong></div>
          {approval && <><div><span>Decisão</span><strong>{statusLabels[approval.estado] ?? approval.estado}</strong></div><div><span>Data da decisão</span><strong>{dataHoraPt(approval.decidido_em)}</strong></div></>}
        </div>
        {approval?.observacao && <div className="report-notes"><span>Observação da decisão</span><p>{approval.observacao}</p></div>}
      </section>

      <footer className="report-footer">
        <span>FKT Obras · {title} · Versão {version.numero_versao}</span>
        <span>Gerado em {geradoEm.toLocaleString('pt-PT')}</span>
      </footer>
    </main>
  );
}

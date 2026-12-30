import type { PdfBudgetCandidate } from './parsePdfBudgetRows';

type PdfLineReview = { included: boolean; descricao: string; quantidade?: number; unidade?: string; precoUnitario?: number; subtotal?: number; taxaIvaId?: string };

export type PreparedPdfBudgetLine = {
  descricao: string;
  tipo_linha: 'quantidade' | 'verba_global';
  quantidade: number | null;
  unidade: string | null;
  preco_unitario: number | null;
  valor_global: number | null;
  taxa_iva_id: string;
  modo_preco: 'com_iva' | 'sem_iva';
  subtotal_origem: number;
  modo_iva_origem: 'com_iva' | 'sem_iva';
  taxa_iva_origem: number;
  source_row: number;
};

export type PdfImportPreparation = {
  lines: PreparedPdfBudgetLine[];
  errors: string[];
  warnings: string[];
  sourceTotal: number;
  includedCount: number;
};

export function preparePdfBudgetLines(
  candidates: PdfBudgetCandidate[],
  review: Record<number, PdfLineReview>,
  vatRateId: string,
  budgetMode: 'com_iva' | 'sem_iva',
  globalSubtotalMode: 'com_iva' | 'sem_iva' | '',
  vatRates: Array<{ id: string; taxa: number | string }>,
): PdfImportPreparation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const lines: PreparedPdfBudgetLine[] = [];
  let sourceTotal = 0;

  candidates.forEach((candidate) => {
    const selected = review[candidate.sourceRow]?.included
      ?? (candidate.quantidade !== undefined || candidate.subtotal !== undefined);
    if (!selected) return;

    const descricao = review[candidate.sourceRow]?.descricao.trim() || candidate.descricao.trim();
    if (!descricao) {
      errors.push(`Linha PDF ${candidate.sourceRow}: descrição em falta.`);
      return;
    }

    const quantidade = review[candidate.sourceRow]?.quantidade ?? candidate.quantidade;
    const unidade = review[candidate.sourceRow]?.unidade ?? candidate.unidade;
    const precoUnitario = review[candidate.sourceRow]?.precoUnitario ?? candidate.precoUnitario;
    const subtotal = review[candidate.sourceRow]?.subtotal ?? candidate.subtotal;
    const selectedVatRateId = review[candidate.sourceRow]?.taxaIvaId ?? vatRateId;
    const selectedVatRate = vatRates.find((rate) => rate.id === selectedVatRateId);
    const taxaIvaPercent = selectedVatRate ? Number(selectedVatRate.taxa) : undefined;
    const isQuantityLine = quantidade !== undefined || precoUnitario !== undefined || Boolean(unidade);
    const isGlobalLine = !isQuantityLine && subtotal !== undefined;
    if (isQuantityLine && (quantidade === undefined || quantidade <= 0 || precoUnitario === undefined || precoUnitario < 0 || !unidade?.trim())) {
      errors.push(`Linha PDF ${candidate.sourceRow}: quantidade, unidade e preço unitário têm de estar completos.`);
      return;
    }
    if (!isQuantityLine && !isGlobalLine) {
      errors.push(`Linha PDF ${candidate.sourceRow}: não foi possível determinar um tipo de linha suportado.`);
      return;
    }
    if (subtotal === undefined || !Number.isFinite(subtotal) || subtotal < 0) {
      errors.push(`Linha PDF ${candidate.sourceRow}: subtotal em falta ou inválido.`);
      return;
    }
    if (candidate.reasons.length > 0) {
      warnings.push(`Linha PDF ${candidate.sourceRow}: ${candidate.reasons.join(' ')}`);
    }

    const modoIvaOrigem = isGlobalLine ? globalSubtotalMode : budgetMode;
    if (!modoIvaOrigem) {
      errors.push(`Linha PDF ${candidate.sourceRow}: indique se o subtotal da verba global inclui ou exclui IVA.`);
    }
    if (!selectedVatRateId) {
      errors.push(`Linha PDF ${candidate.sourceRow}: seleccione uma taxa de IVA para esta linha ou uma taxa predefinida.`);
    } else if (!selectedVatRate || taxaIvaPercent === undefined || !Number.isFinite(taxaIvaPercent) || taxaIvaPercent < 0 || taxaIvaPercent > 100) {
      errors.push(`Linha PDF ${candidate.sourceRow}: seleccione uma taxa de IVA válida para esta linha.`);
    }
    if (!modoIvaOrigem || !selectedVatRateId || !selectedVatRate || taxaIvaPercent === undefined || !Number.isFinite(taxaIvaPercent) || taxaIvaPercent < 0 || taxaIvaPercent > 100) {
      return;
    }

    const calculatedSubtotal = isQuantityLine ? Math.round((quantidade! * precoUnitario!) * 100) / 100 : subtotal!;
    if (Math.abs(calculatedSubtotal - subtotal!) > 0.01) warnings.push(`Linha PDF ${candidate.sourceRow}: subtotal revisto (${subtotal!.toFixed(2)}) difere de quantidade × preço unitário (${calculatedSubtotal.toFixed(2)}); será reconciliado no servidor.`);
    sourceTotal += subtotal!;
    lines.push({
      descricao,
      tipo_linha: isQuantityLine ? 'quantidade' : 'verba_global',
      quantidade: isQuantityLine ? quantidade ?? null : null,
      unidade: isQuantityLine ? unidade ?? null : null,
      preco_unitario: isQuantityLine ? precoUnitario ?? null : null,
      valor_global: isGlobalLine ? subtotal! : null,
      taxa_iva_id: selectedVatRateId,
      modo_preco: budgetMode,
      subtotal_origem: subtotal!,
      modo_iva_origem: modoIvaOrigem,
      taxa_iva_origem: taxaIvaPercent,
      source_row: candidate.sourceRow,
    });
  });

  if (lines.length === 0) errors.push('Seleccione pelo menos uma linha PDF válida para preparar a importação.');
  if (warnings.length > 0) warnings.unshift('Existem linhas seleccionadas que continuam a exigir revisão humana antes da confirmação.');

  return { lines, errors: [...new Set(errors)], warnings: [...new Set(warnings)], sourceTotal, includedCount: lines.length };
}

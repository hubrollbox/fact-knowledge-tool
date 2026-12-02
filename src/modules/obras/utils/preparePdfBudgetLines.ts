import type { PdfBudgetCandidate } from './parsePdfBudgetRows';

type PdfLineReview = { included: boolean; descricao: string };

export type PreparedPdfBudgetLine = {
  descricao: string;
  tipo_linha: 'quantidade' | 'verba_global';
  quantidade: number | null;
  unidade: string | null;
  preco_unitario: number | null;
  valor_global: number | null;
  taxa_iva_id: string | null;
  modo_preco: 'com_iva' | 'sem_iva';
  subtotal_origem: number;
  modo_iva_origem: 'com_iva' | 'sem_iva';
  taxa_iva_origem: null;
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

    const isQuantityLine = candidate.quantidade !== undefined || candidate.precoUnitario !== undefined || candidate.unidade !== undefined;
    const isGlobalLine = !isQuantityLine && candidate.subtotal !== undefined;
    if (isQuantityLine && (candidate.quantidade === undefined || candidate.precoUnitario === undefined || !candidate.unidade)) {
      errors.push(`Linha PDF ${candidate.sourceRow}: quantidade, unidade e preço unitário têm de estar completos.`);
      return;
    }
    if (!isQuantityLine && !isGlobalLine) {
      errors.push(`Linha PDF ${candidate.sourceRow}: não foi possível determinar um tipo de linha suportado.`);
      return;
    }
    if (candidate.subtotal === undefined || candidate.subtotal < 0) {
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
    if (!vatRateId) {
      errors.push('Seleccione uma taxa de IVA vigente antes de preparar as linhas PDF.');
    }
    if (!modoIvaOrigem || !vatRateId) {
      return;
    }

    sourceTotal += candidate.subtotal;
    lines.push({
      descricao,
      tipo_linha: isQuantityLine ? 'quantidade' : 'verba_global',
      quantidade: isQuantityLine ? candidate.quantidade ?? null : null,
      unidade: isQuantityLine ? candidate.unidade ?? null : null,
      preco_unitario: isQuantityLine ? candidate.precoUnitario ?? null : null,
      valor_global: isGlobalLine ? candidate.subtotal : null,
      taxa_iva_id: vatRateId,
      modo_preco: budgetMode,
      subtotal_origem: candidate.subtotal,
      modo_iva_origem: modoIvaOrigem,
      taxa_iva_origem: null,
      source_row: candidate.sourceRow,
    });
  });

  if (lines.length === 0) errors.push('Seleccione pelo menos uma linha PDF válida para preparar a importação.');
  if (warnings.length > 0) warnings.unshift('Existem linhas seleccionadas que continuam a exigir revisão humana antes da confirmação.');

  return { lines, errors: [...new Set(errors)], warnings: [...new Set(warnings)], sourceTotal, includedCount: lines.length };
}

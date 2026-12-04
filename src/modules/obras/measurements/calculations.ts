import type { Tables } from '@/integrations/supabase/types';

export type ContractLine = Tables<'obras_orcamento_linhas'>;
export type Measurement = Tables<'obras_medicoes'>;
export type MeasurementLine = Tables<'obras_medicoes_linhas'>;
export type Execution = Tables<'obras_execucoes'>;
export type ExecutionLine = Tables<'obras_execucoes_linhas'>;

export const quantityFormat = (value: number) => new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 4 }).format(value);
export const moneyFormat = (value: number) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(value);
export const dateFormat = (value: string | null) => value ? new Date(value.length === 10 ? value + 'T12:00:00' : value).toLocaleDateString('pt-PT') : '—';
export const stateLabels: Record<string, string> = { rascunho: 'Rascunho', submetida: 'Submetida', aprovada: 'Aprovada', confirmada: 'Confirmada', rejeitada: 'Rejeitada', cancelada: 'Cancelada' };

export function isQuantitative(line: ContractLine) {
  return line.tipo_linha === 'quantidade' && (line.quantidade ?? 0) > 0 && Boolean(line.unidade?.trim());
}

/** Rejected/cancelled records must not block a corrected replacement for the same period. */
export function hasActivePeriodDuplicate(headers: (Measurement | Execution)[], versionId: string, start: string, end: string, excludeId?: string) {
  return headers.some(record => record.versao_contratual_id === versionId
    && record.periodo_inicio === start
    && record.periodo_fim === end
    && record.id !== excludeId
    && !['rejeitada', 'cancelada'].includes(record.estado));
}

/** Only accepted records of the same immutable version contribute to totals. */
export function accumulatedMeasurements(headers: Measurement[], lines: MeasurementLine[], versionId: string, beforePeriod?: string, excludeId?: string) {
  const accepted = new Set(headers.filter(h => h.versao_contratual_id === versionId && h.estado === 'aprovada' && h.id !== excludeId && (!beforePeriod || h.periodo_fim < beforePeriod)).map(h => h.id));
  const totals = new Map<string, number>();
  for (const line of lines) if (accepted.has(line.medicao_id)) totals.set(line.linha_orcamento_id, (totals.get(line.linha_orcamento_id) ?? 0) + line.quantidade_periodo);
  return totals;
}

export function accumulatedExecutions(headers: Execution[], lines: ExecutionLine[], versionId: string) {
  const accepted = new Set(headers.filter(h => h.versao_contratual_id === versionId && h.estado === 'confirmada').map(h => h.id));
  const totals = new Map<string, number>();
  for (const line of lines) if (accepted.has(line.execucao_id)) totals.set(line.linha_orcamento_id, (totals.get(line.linha_orcamento_id) ?? 0) + line.quantidade_reportada);
  return totals;
}

export function lineProgress(line: ContractLine, measured: number, executed = 0) {
  const contract = line.quantidade ?? 0;
  return {
    percentage: contract > 0 ? measured / contract * 100 : 0,
    remaining: contract - measured,
    deviation: measured - contract,
    executionGap: executed - measured,
    // The approved net line amount already includes discounts and price mode.
    indicativeNet: contract > 0 ? Math.round(line.base_tributavel / contract * measured * 100) / 100 : 0,
  };
}

export function validatePeriod(start: string, end: string, date: string) {
  if (!start || !end || !date || end < start || date < start || date > end) throw new Error('Indique um período válido e uma data dentro desse período.');
}

export function quantityPayload(lines: ContractLine[], quantities: Record<string, string>) {
  const result: { linha_orcamento_id: string; quantidade: number }[] = [];
  for (const line of lines) {
    const raw = quantities[line.id]?.trim();
    if (!raw) continue;
    const quantity = Number(raw.replace(',', '.'));
    if (!isQuantitative(line) || !Number.isFinite(quantity) || quantity <= 0 || Math.abs(quantity * 10000 - Math.round(quantity * 10000)) > 0.000001) {
      throw new Error('As quantidades devem ser positivas, com no máximo quatro casas decimais, em linhas quantitativas.');
    }
    result.push({ linha_orcamento_id: line.id, quantidade: quantity });
  }
  if (!result.length) throw new Error('Preencha pelo menos uma quantidade do período.');
  return result;
}

export function workflowPermissions(profile: string | undefined, canWrite: boolean, isApprover: boolean, userId: string | undefined, state?: string, authorId?: string) {
  return {
    create: canWrite && profile === 'empreiteiro',
    submit: canWrite && profile === 'empreiteiro' && Boolean(userId) && authorId === userId && state === 'rascunho',
    decide: canWrite && profile === 'fiscal' && isApprover && state === 'submetida',
  };
}
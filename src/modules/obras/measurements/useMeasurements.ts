import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { formatDatabaseError } from '@/lib/error-utils';
import type { PostgrestError } from '@supabase/supabase-js';
import type { Tables } from '@/integrations/supabase/types';
import { quantityPayload, validatePeriod } from './calculations';
import type { ContractLine } from './calculations';

// Avoid silently dropping rows at PostgREST's default 1,000-row limit.
async function allRows<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await fetchPage(from, from + 499);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < 500) return rows;
  }
}

export function useMeasurements(workspaceId: string | undefined, obraId: string | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['works-measurements', workspaceId, obraId, user?.id],
    enabled: Boolean(workspaceId && obraId && user),
    queryFn: async () => {
      if (!workspaceId || !obraId) throw new Error('Obra não disponível.');
      const [versions, contractLines, measurements, measurementLines, executions, executionLines, profiles, approvers, events, executionEvents, references, visits, occurrences, documents, reconciliations, reconciliationEvents] = await Promise.all([
        allRows((a,b) => supabase.from('obras_orcamento_versoes').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('id').range(a,b)),
        allRows((a,b) => supabase.from('obras_orcamento_linhas').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('ordem').order('id').range(a,b)),
        allRows((a,b) => supabase.from('obras_medicoes').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('periodo_inicio', { ascending: false }).order('id').range(a,b)),
        allRows((a,b) => supabase.from('obras_medicoes_linhas').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('id').range(a,b)),
        allRows((a,b) => supabase.from('obras_execucoes').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('periodo_inicio', { ascending: false }).order('id').range(a,b)),
        allRows((a,b) => supabase.from('obras_execucoes_linhas').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('id').range(a,b)),
        allRows((a,b) => supabase.from('obras_perfis_profissionais').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('id').range(a,b)),
        allRows((a,b) => supabase.from('obras_orcamento_aprovadores').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('user_id').range(a,b)),
        allRows((a,b) => supabase.from('obras_medicao_eventos').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('ocorrido_em').order('id').range(a,b)),
        allRows((a,b) => supabase.from('obras_execucao_eventos').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('ocorrido_em').order('id').range(a,b)),
        allRows((a,b) => supabase.from('obras_medicao_referencias').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('id').range(a,b)),
        allRows((a,b) => supabase.from('obras_visitas').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('id').range(a,b)),
        allRows((a,b) => supabase.from('obras_ocorrencias').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('id').range(a,b)),
        allRows((a,b) => supabase.from('obras_documento_versoes').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('id').range(a,b)),
        allRows((a,b) => supabase.from('obras_medicao_execucao_reconciliacoes').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('created_at', { ascending: false }).order('id').range(a,b)),
        allRows((a,b) => supabase.from('obras_medicao_execucao_reconciliacao_eventos').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('evento_numero').range(a,b)),
      ]);
      return { versions, contractLines, measurements, measurementLines, executions, executionLines, profiles, approvers, events, executionEvents, references, visits, occurrences, documents, reconciliations, reconciliationEvents };
    },
  });
}

export type MeasurementData = NonNullable<ReturnType<typeof useMeasurements>['data']>;
export type ReferenceInput = { tipo: 'visita' | 'ocorrencia' | 'acao' | 'documento_versao'; id: string };
export type Reconciliation = Tables<'obras_medicao_execucao_reconciliacoes'>;
export type ReconciliationCreateInput = { measurementLineId: string; executionLineId: string; quantityDelta: number; justification: string; documentVersionId: string; originId?: string | null };
export type CreateInput = { kind: 'measurement' | 'execution'; version: Tables<'obras_orcamento_versoes'>; start: string; end: string; date: string; notes: string; lines: ContractLine[]; quantities: Record<string, string>; references: ReferenceInput[] };

class InputError extends Error {}

export function useMeasurementActions(workspaceId: string, obraId: string) {
  const qc = useQueryClient();
  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['works-measurements', workspaceId, obraId] }),
      qc.invalidateQueries({ queryKey: ['works-reconciliation-summary', workspaceId, obraId] }),
    ]);
  };
  const onError = (error: unknown) => toast.error(error instanceof InputError ? error.message : formatDatabaseError(error));
  const create = useMutation({
    mutationFn: async (input: CreateInput) => {
      let quantities;
      try { validatePeriod(input.start, input.end, input.date); quantities = quantityPayload(input.lines, input.quantities); }
      catch (error) { throw new InputError(error instanceof Error ? error.message : 'Verifique os dados.'); }
      const common = { p_workspace_id: workspaceId, p_obra_id: obraId, p_orcamento_id: input.version.orcamento_id, p_versao_contratual_id: input.version.id, p_periodo_inicio: input.start, p_periodo_fim: input.end, p_observacao: input.notes.trim() };
      const result = input.kind === 'measurement'
        ? await supabase.rpc('works_create_measurement', { ...common, p_data_medicao: input.date, p_linhas: quantities.map(q => ({ linha_orcamento_id: q.linha_orcamento_id, quantidade_periodo: q.quantidade })), p_referencias: input.references })
        : await supabase.rpc('works_create_execution', { ...common, p_data_execucao: input.date, p_linhas: quantities.map(q => ({ linha_orcamento_id: q.linha_orcamento_id, quantidade_reportada: q.quantidade })) });
      if (result.error) throw result.error;
      return result.data;
    },
    onSuccess: async () => { toast.success('Rascunho guardado.'); await refresh(); }, onError,
  });
  const update = useMutation({
    mutationFn: async ({ id, ...input }: CreateInput & { id: string }) => {
      let quantities;
      try { validatePeriod(input.start, input.end, input.date); quantities = quantityPayload(input.lines, input.quantities); }
      catch (error) { throw new InputError(error instanceof Error ? error.message : 'Verifique os dados.'); }
      const common = { p_workspace_id: workspaceId, p_obra_id: obraId, p_periodo_inicio: input.start, p_periodo_fim: input.end, p_observacao: input.notes.trim() };
      const result = input.kind === 'measurement'
        ? await supabase.rpc('works_update_measurement_draft', {
            ...common, p_medicao_id: id, p_data_medicao: input.date,
            p_linhas: quantities.map(q => ({ linha_orcamento_id: q.linha_orcamento_id, quantidade_periodo: q.quantidade })),
            p_referencias: input.references,
          })
        : await supabase.rpc('works_update_execution_draft', {
            ...common, p_execucao_id: id, p_data_execucao: input.date,
            p_linhas: quantities.map(q => ({ linha_orcamento_id: q.linha_orcamento_id, quantidade_reportada: q.quantidade })),
          });
      if (result.error) throw result.error;
      return result.data;
    },
    onSuccess: async () => { toast.success('Rascunho actualizado. O histórico anterior foi preservado.'); await refresh(); }, onError,
  });
  const submit = useMutation({
    mutationFn: async ({ kind, id }: { kind: 'measurement' | 'execution'; id: string }) => {
      const common = { p_workspace_id: workspaceId, p_obra_id: obraId };
      const result = kind === 'measurement' ? await supabase.rpc('works_submit_measurement', { ...common, p_medicao_id: id }) : await supabase.rpc('works_submit_execution', { ...common, p_execucao_id: id });
      if (result.error) throw result.error;
    },
    onSuccess: async () => { toast.success('Submetida ao fiscal.'); await refresh(); }, onError,
  });
  const decide = useMutation({
    mutationFn: async ({ kind, id, accepted, notes }: { kind: 'measurement' | 'execution'; id: string; accepted: boolean; notes: string }) => {
      if (!accepted && !notes.trim()) throw new InputError('Indique a justificação da rejeição.');
      const common = { p_workspace_id: workspaceId, p_obra_id: obraId, p_observacao: notes.trim() };
      const result = kind === 'measurement' ? await supabase.rpc('works_decide_measurement', { ...common, p_medicao_id: id, p_decisao: accepted ? 'aprovada' : 'rejeitada' }) : await supabase.rpc('works_decide_execution', { ...common, p_execucao_id: id, p_decisao: accepted ? 'confirmada' : 'rejeitada' });
      if (result.error) throw result.error;
    },
    onSuccess: async () => { toast.success('Decisão registada.'); await refresh(); }, onError,
  });
  const createReconciliation = useMutation({
    mutationFn: async (input: ReconciliationCreateInput) => {
      const { data, error } = await supabase.rpc('works_create_measurement_execution_reconciliation', {
        p_workspace_id: workspaceId,
        p_obra_id: obraId,
        p_medicao_linha_id: input.measurementLineId,
        p_execucao_linha_id: input.executionLineId,
        p_quantidade_delta: input.quantityDelta,
        p_justificacao: input.justification.trim(),
        p_documento_versao_id: input.documentVersionId,
        p_reconciliacao_origem_id: input.originId ?? null,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async () => { toast.success('Proposta de reconciliação criada.'); await refresh(); },
    onError,
  });
  const createNoOverlapReconciliation = useMutation({
    mutationFn: async (input: Omit<ReconciliationCreateInput, 'quantityDelta' | 'originId'>) => {
      const { data, error } = await supabase.rpc('works_create_no_overlap_measurement_execution_reconciliation', {
        p_workspace_id: workspaceId,
        p_obra_id: obraId,
        p_medicao_linha_id: input.measurementLineId,
        p_execucao_linha_id: input.executionLineId,
        p_justificacao: input.justification.trim(),
        p_documento_versao_id: input.documentVersionId,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async () => { toast.success('Declaração de ausência de sobreposição criada.'); await refresh(); },
    onError,
  });
  const submitReconciliation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('works_submit_measurement_execution_reconciliation', {
        p_workspace_id: workspaceId, p_obra_id: obraId, p_reconciliacao_id: id,
      });
      if (error) throw error;
    },
    onSuccess: async () => { toast.success('Reconciliação submetida ao fiscal.'); await refresh(); },
    onError,
  });
  const decideReconciliation = useMutation({
    mutationFn: async ({ id, accepted, notes }: { id: string; accepted: boolean; notes: string }) => {
      if (!accepted && !notes.trim()) throw new InputError('Indique a justificação da rejeição.');
      const { error } = await supabase.rpc('works_decide_measurement_execution_reconciliation', {
        p_workspace_id: workspaceId, p_obra_id: obraId, p_reconciliacao_id: id,
        p_decisao: accepted ? 'aprovada' : 'rejeitada', p_observacao: notes.trim(),
      });
      if (error) throw error;
    },
    onSuccess: async () => { toast.success('Decisão de reconciliação registada.'); await refresh(); },
    onError,
  });
  return { create, update, submit, decide, createReconciliation, createNoOverlapReconciliation, submitReconciliation, decideReconciliation };
}
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllPages } from '@/lib/fetchAllPages';
import { addDays, format } from 'date-fns';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import type { PrazoInsert, Prazo } from '../types/juridico';

function useWorkspaceId() {
  const { workspace } = useModuloActivo();
  return workspace?.id ?? null;
}

export function usePrazos(processoId: string | undefined) {
  return useQuery({
    queryKey: ['juridico_prazos', processoId],
    queryFn: async () => {
      return fetchAllPages((from, to) => supabase
        .from('juridico_prazos')
        .select('*')
        .eq('processo_id', processoId!)
        .order('data_limite', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to));
    },
    enabled: !!processoId,
  });
}

export function usePrazosUrgentes() {
  const workspaceId = useWorkspaceId();
  const limiteStr = format(addDays(new Date(), 7), 'yyyy-MM-dd');

  return useQuery({
    queryKey: ['juridico_prazos_urgentes', workspaceId, limiteStr],
    queryFn: async () => {
      return fetchAllPages((from, to) => supabase
        .from('juridico_prazos')
        .select('*, juridico_processos(titulo)')
        .eq('workspace_id', workspaceId!)
        .eq('estado', 'pendente')
        .lte('data_limite', limiteStr)
        .order('data_limite', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to));
    },
    enabled: !!workspaceId,
    staleTime: 60_000,
  });
}

export function useCreatePrazo(processoId: string) {
  const workspaceId = useWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Pick<PrazoInsert, 'descricao' | 'data_limite' | 'antecedencia_alerta' | 'notas' | 'origem_tipo' | 'data_inicio_contagem' | 'regra_contagem' | 'fundamento_legal' | 'data_limite_proposta' | 'estado_validacao' | 'validado_por' | 'validado_em' | 'notas_calculo' | 'responsavel_id'>) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase.from('juridico_prazos')
        .insert({ ...input, processo_id: processoId, workspace_id: workspaceId })
        .select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['juridico_prazos', processoId] });
      qc.invalidateQueries({ queryKey: ['juridico_prazos_urgentes'] });
      qc.invalidateQueries({ queryKey: ['alertas'] });
    },
  });
}

export function useUpdatePrazo(processoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Pick<Prazo, 'descricao' | 'data_limite' | 'antecedencia_alerta' | 'estado' | 'notas' | 'origem_tipo' | 'data_inicio_contagem' | 'regra_contagem' | 'fundamento_legal' | 'data_limite_proposta' | 'estado_validacao' | 'validado_por' | 'validado_em' | 'notas_calculo' | 'responsavel_id'>> & { id: string }) => {
      const { data, error } = await supabase.from('juridico_prazos')
        .update(updates).eq('id', id).eq('processo_id', processoId).select().maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Não tem permissões para actualizar este prazo');
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['juridico_prazos', processoId] });
      qc.invalidateQueries({ queryKey: ['juridico_prazos_urgentes'] });
      qc.invalidateQueries({ queryKey: ['alertas'] });
    },
  });
}

export function useDeletePrazo(processoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from('juridico_prazos')
        .delete().eq('id', id).eq('processo_id', processoId).select('id').maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Não tem permissões para eliminar este prazo');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['juridico_prazos', processoId] });
      qc.invalidateQueries({ queryKey: ['juridico_prazos_urgentes'] });
      qc.invalidateQueries({ queryKey: ['alertas'] });
    },
  });
}

export function useConfirmarCalculoPrazo(processoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error('Sessão não autenticada');
      const { data: current, error: currentError } = await supabase.from('juridico_prazos')
        .select('data_limite_proposta').eq('id', id).eq('processo_id', processoId)
        .eq('origem_tipo', 'calculo_externo').eq('estado_validacao', 'por_validar').maybeSingle();
      if (currentError) throw currentError;
      if (!current?.data_limite_proposta) throw new Error('Não existe uma data proposta por validar');
      const { data, error } = await supabase.from('juridico_prazos')
        .update({
          estado_validacao: 'confirmado',
          data_limite: current.data_limite_proposta,
          validado_por: auth.user.id,
          validado_em: new Date().toISOString(),
        })
        .eq('id', id).eq('processo_id', processoId).eq('origem_tipo', 'calculo_externo')
        .eq('estado_validacao', 'por_validar')
        .select().maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('O cálculo já foi revisto ou não pode ser confirmado');
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['juridico_prazos', processoId] });
      qc.invalidateQueries({ queryKey: ['juridico_prazos_urgentes'] });
      qc.invalidateQueries({ queryKey: ['alertas'] });
    },
  });
}

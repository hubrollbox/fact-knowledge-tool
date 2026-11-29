import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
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
      const { data, error } = await supabase
        .from('juridico_prazos')
        .select('*')
        .eq('processo_id', processoId!)
        .order('data_limite', { ascending: true });
      if (error) throw error;
      return data;
    },
    enabled: !!processoId,
  });
}

export function usePrazosUrgentes() {
  const limiteStr = format(addDays(new Date(), 7), 'yyyy-MM-dd');

  return useQuery({
    queryKey: ['juridico_prazos_urgentes', limiteStr],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('juridico_prazos')
        .select('*, juridico_processos(titulo)')
        .eq('estado', 'pendente')
        .lte('data_limite', limiteStr)
        .order('data_limite', { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

export function useCreatePrazo(processoId: string) {
  const workspaceId = useWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Pick<PrazoInsert, 'descricao' | 'data_limite' | 'antecedencia_alerta' | 'notas'>) => {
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
    },
  });
}

export function useUpdatePrazo(processoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Pick<Prazo, 'descricao' | 'data_limite' | 'antecedencia_alerta' | 'estado' | 'notas'>> & { id: string }) => {
      const { data, error } = await supabase.from('juridico_prazos')
        .update(updates).eq('id', id).eq('processo_id', processoId).select().maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Não tem permissões para actualizar este prazo');
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['juridico_prazos', processoId] });
      qc.invalidateQueries({ queryKey: ['juridico_prazos_urgentes'] });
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
    },
  });
}

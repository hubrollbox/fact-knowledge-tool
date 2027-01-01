import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllPages } from '@/lib/fetchAllPages';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import type { ActoProcessual, ActoProcessualInsert } from '../types/juridico';

function useWorkspaceId() {
  const { workspace } = useModuloActivo();
  return workspace?.id ?? null;
}

export function useActosProcessuais(processoId: string | undefined) {
  return useQuery({
    queryKey: ['juridico_actos_processuais', processoId],
    queryFn: async () => {
      return fetchAllPages((from, to) => supabase.from('juridico_actos_processuais')
        .select('*').eq('processo_id', processoId!)
        .order('data_acto', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to));
    },
    enabled: !!processoId,
  });
}

export function useCreateActoProcessual(processoId: string) {
  const workspaceId = useWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Pick<ActoProcessualInsert, 'tipo' | 'titulo' | 'descricao' | 'data_acto' | 'data_notificacao' | 'referencia' | 'parte_id' | 'documento_id' | 'prazo_id'>) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase.from('juridico_actos_processuais')
        .insert({ ...input, processo_id: processoId, workspace_id: workspaceId })
        .select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['juridico_actos_processuais', processoId] });
    },
  });
}

export function useDeleteActoProcessual(processoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from('juridico_actos_processuais')
        .delete().eq('id', id).eq('processo_id', processoId).select('id').maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Não tem permissões para eliminar este acto');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['juridico_actos_processuais', processoId] });
      qc.invalidateQueries({ queryKey: ['juridico_actos_processuais_eventos', processoId] });
    },
  });
}

export function useUpdateActoProcessual(processoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Pick<ActoProcessual, 'tipo' | 'titulo' | 'descricao' | 'data_acto' | 'data_notificacao' | 'referencia' | 'parte_id' | 'documento_id' | 'prazo_id'>> & { id: string }) => {
      const { data, error } = await supabase.from('juridico_actos_processuais')
        .update(updates).eq('id', id).eq('processo_id', processoId).select().maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Não tem permissões para actualizar este acto');
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['juridico_actos_processuais', processoId] });
      qc.invalidateQueries({ queryKey: ['juridico_actos_processuais_eventos', processoId] });
    },
  });
}

export function useActosProcessuaisEventos(processoId: string | undefined) {
  return useQuery({
    queryKey: ['juridico_actos_processuais_eventos', processoId],
    queryFn: async () => {
      return fetchAllPages((from, to) => supabase.from('juridico_actos_processuais_eventos')
        .select('*').eq('processo_id', processoId!)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to));
    },
    enabled: !!processoId,
  });
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspaceId } from './useWorkspaceId';
import type { NinhadaInsert, NinhadaUpdate, CachorroInsert, CachorroUpdate } from '../types/canil';

export function useNinhadas() {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_ninhadas', workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('canil_ninhadas')
        .select('*, mae:canil_animais!canil_ninhadas_workspace_mae_fkey(id,nome), pai:canil_animais!canil_ninhadas_workspace_pai_fkey(id,nome)')
        .eq('workspace_id', workspaceId!)
        .order('data_parto', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useNinhada(id: string | undefined) {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_ninhada', workspaceId, id],
    enabled: !!workspaceId && !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('canil_ninhadas')
        .select('*, mae:canil_animais!canil_ninhadas_workspace_mae_fkey(id,nome), pai:canil_animais!canil_ninhadas_workspace_pai_fkey(id,nome)')
        .eq('workspace_id', workspaceId!)
        .eq('id', id!)
        .single();
      if (error) throw error;
      return data;
    },
  });
}

export function useCachorrosDaNinhada(ninhadaId: string | undefined) {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_cachorros', workspaceId, ninhadaId],
    enabled: !!workspaceId && !!ninhadaId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('canil_cachorros')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .eq('ninhada_id', ninhadaId!)
        .order('created_at');
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateNinhada() {
  const workspaceId = useWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Omit<NinhadaInsert, 'workspace_id'>) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase.from('canil_ninhadas')
        .insert({ ...input, workspace_id: workspaceId }).select('id').single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['canil_ninhadas', workspaceId] }),
  });
}

export function useUpdateNinhada() {
  const workspaceId = useWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: NinhadaUpdate & { id: string }) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase.from('canil_ninhadas')
        .update(updates).eq('workspace_id', workspaceId).eq('id', id).select('id').single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['canil_ninhadas', workspaceId] });
      qc.invalidateQueries({ queryKey: ['canil_ninhada', workspaceId, variables.id] });
      qc.invalidateQueries({ queryKey: ['canil_ninhadas_animal'] });
    },
  });
}

export function useCreateCachorro() {
  const workspaceId = useWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Omit<CachorroInsert, 'workspace_id'>) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase.from('canil_cachorros')
        .insert({ ...input, workspace_id: workspaceId }).select('id').single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['canil_cachorros', workspaceId, variables.ninhada_id] });
      qc.invalidateQueries({ queryKey: ['canil_ninhada', workspaceId, variables.ninhada_id] });
    },
  });
}

export function useUpdateCachorro() {
  const workspaceId = useWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ninhada_id, ...updates }: CachorroUpdate & { id: string; ninhada_id: string }) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase.from('canil_cachorros')
        .update(updates).eq('workspace_id', workspaceId).eq('ninhada_id', ninhada_id).eq('id', id).select('id').single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['canil_cachorros', workspaceId, variables.ninhada_id] });
      qc.invalidateQueries({ queryKey: ['canil_ninhada', workspaceId, variables.ninhada_id] });
    },
  });
}

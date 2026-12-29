import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspaceId } from './useWorkspaceId';
import type { AnimalInsert, AnimalUpdate } from '../types/canil';

export function useAnimais() {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_animais', workspaceId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('canil_animais')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .eq('activo', true)
        .order('nome');
      if (error) throw error;
      return data;
    },
    enabled: !!workspaceId,
  });
}

export function useTodosAnimais() {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_todos_animais', workspaceId],
    queryFn: async () => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase
        .from('canil_animais')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('nome');
      if (error) throw error;
      return data;
    },
    enabled: !!workspaceId,
  });
}

export function useAnimaisArquivados() {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_animais_arquivados', workspaceId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('canil_animais')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .eq('activo', false)
        .order('nome');
      if (error) throw error;
      return data;
    },
    enabled: !!workspaceId,
  });
}

export function useAnimal(id: string | undefined) {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_animal', workspaceId, id],
    queryFn: async () => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase
        .from('canil_animais')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('id', id!)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id && !!workspaceId,
  });
}

export function useCreateAnimal() {
  const qc = useQueryClient();
  const workspaceId = useWorkspaceId();
  return useMutation({
    mutationFn: async (input: Omit<AnimalInsert, 'workspace_id'>) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase
        .from('canil_animais')
        .insert({ ...input, workspace_id: workspaceId })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['canil_animais'] }),
  });
}

export function useUpdateAnimal() {
  const qc = useQueryClient();
  const workspaceId = useWorkspaceId();
  return useMutation({
    mutationFn: async ({ id, ...updates }: AnimalUpdate & { id: string }) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase
        .from('canil_animais')
        .update(updates)
        .eq('workspace_id', workspaceId)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['canil_animais'] });
      qc.invalidateQueries({ queryKey: ['canil_animais_arquivados'] });
      qc.invalidateQueries({ queryKey: ['canil_animal', workspaceId, data.id] });
      qc.invalidateQueries({ queryKey: ['canil_historico_longitudinal', workspaceId, data.id] });
    },
  });
}

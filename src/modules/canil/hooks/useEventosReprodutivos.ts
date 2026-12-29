import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspaceId } from './useWorkspaceId';
import type { EventoReprodutivoInsert, EventoReprodutivoUpdate } from '../types/canil';

export function useEventosReprodutivos() {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_eventos_reprodutivos', workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('canil_eventos_reprodutivos')
        .select('*, animal:canil_animais!canil_eventos_reprodutivos_animal_fkey(id,nome), parceiro:canil_animais!canil_eventos_reprodutivos_parceiro_fkey(id,nome)')
        .eq('workspace_id', workspaceId!)
        .order('data_evento', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useEventosReprodutivosDoAnimal(animalId: string | undefined) {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_eventos_reprodutivos_animal', workspaceId, animalId],
    enabled: !!workspaceId && !!animalId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('canil_eventos_reprodutivos')
        .select('*, animal:canil_animais!canil_eventos_reprodutivos_animal_fkey(id,nome), parceiro:canil_animais!canil_eventos_reprodutivos_parceiro_fkey(id,nome)')
        .eq('workspace_id', workspaceId!)
        .or(`animal_id.eq.${animalId},parceiro_animal_id.eq.${animalId}`)
        .order('data_evento', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateEventoReprodutivo() {
  const workspaceId = useWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: EventoReprodutivoInsert) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase
        .from('canil_eventos_reprodutivos')
        .insert({ ...input, workspace_id: workspaceId })
        .select('id')
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['canil_eventos_reprodutivos', workspaceId] });
      qc.invalidateQueries({ queryKey: ['canil_eventos_reprodutivos_animal', workspaceId] });
      qc.invalidateQueries({ queryKey: ['canil_historico_longitudinal', workspaceId] });
    },
  });
}

export function useUpdateEventoReprodutivo() {
  const workspaceId = useWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: EventoReprodutivoUpdate & { id: string }) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase
        .from('canil_eventos_reprodutivos')
        .update(updates)
        .eq('workspace_id', workspaceId)
        .eq('id', id)
        .select('id')
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['canil_eventos_reprodutivos', workspaceId] });
      qc.invalidateQueries({ queryKey: ['canil_eventos_reprodutivos_animal', workspaceId] });
      qc.invalidateQueries({ queryKey: ['canil_evento_reprodutivo_historico', workspaceId, variables.id] });
      qc.invalidateQueries({ queryKey: ['canil_historico_longitudinal', workspaceId] });
    },
  });
}

export function useHistoricoEventoReprodutivo(eventoId: string | undefined) {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_evento_reprodutivo_historico', workspaceId, eventoId],
    enabled: !!workspaceId && !!eventoId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('canil_eventos_reprodutivos_historico')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .eq('evento_id', eventoId!)
        .order('occurred_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

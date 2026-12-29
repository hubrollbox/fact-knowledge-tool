import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { addDays, format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspaceId } from './useWorkspaceId';
import type { RegistoClinicoInsert, RegistoClinicoUpdate } from '../types/canil';

export function useRegistosClinicos(animalId: string | undefined) {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_clinico', workspaceId, animalId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('canil_registos_clinicos')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .eq('animal_id', animalId!)
        .order('data_registo', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!animalId && !!workspaceId,
  });
}

export function useCreateRegistoClinico() {
  const qc = useQueryClient();
  const workspaceId = useWorkspaceId();
  return useMutation({
    mutationFn: async (input: Omit<RegistoClinicoInsert, 'workspace_id'>) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase
        .from('canil_registos_clinicos')
        .insert({ ...input, workspace_id: workspaceId })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['canil_clinico', workspaceId, data.animal_id] });
      qc.invalidateQueries({ queryKey: ['canil_alertas_vacinas'] });
    },
  });
}

export function useUpdateRegistoClinico() {
  const qc = useQueryClient();
  const workspaceId = useWorkspaceId();
  return useMutation({
    mutationFn: async (input: Pick<RegistoClinicoUpdate, 'tipo' | 'descricao' | 'data_registo' | 'data_proxima' | 'produto' | 'veterinario' | 'custo' | 'estado_acompanhamento' | 'data_conclusao'> & { id: string }) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { id, ...changes } = input;
      const { data, error } = await supabase
        .from('canil_registos_clinicos')
        .update(changes)
        .eq('id', id)
        .eq('workspace_id', workspaceId)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['canil_clinico', workspaceId, data.animal_id] });
      qc.invalidateQueries({ queryKey: ['canil_historico_longitudinal', workspaceId, data.animal_id] });
      qc.invalidateQueries({ queryKey: ['canil_alertas_cuidados', workspaceId] });
    },
  });
}

export function useAlertasCuidados() {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_alertas_cuidados', workspaceId],
    queryFn: async () => {
      const hoje = new Date();
      const limite = format(addDays(hoje, 30), 'yyyy-MM-dd');
      const { data, error } = await supabase
        .from('canil_registos_clinicos')
        .select('*, animal:canil_animais(id, nome, raca, foto_url)')
        .eq('workspace_id', workspaceId!)
        .eq('estado_acompanhamento', 'pending')
        .not('data_proxima', 'is', null)
        .lte('data_proxima', limite)
        .order('data_proxima');
      if (error) throw error;
      return data;
    },
    enabled: !!workspaceId,
  });
}

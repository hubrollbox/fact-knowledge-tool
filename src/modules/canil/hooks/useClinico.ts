import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { addDays, format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspaceId } from './useWorkspaceId';
import type { RegistoClinicoInsert, RegistoClinicoUpdate } from '../types/canil';

function validarRegistoClinico(input: {
  data_registo?: string;
  data_proxima?: string | null;
  custo?: number | null;
  estado_acompanhamento?: string | null;
  data_conclusao?: string | null;
}) {
  if (input.data_registo === undefined && input.estado_acompanhamento === undefined) throw new Error('A data do registo é obrigatória.');
  if (input.data_proxima && input.data_registo !== undefined && input.data_proxima < input.data_registo) {
    throw new Error('A próxima data não pode anteceder a data do registo.');
  }
  if (input.custo != null && (!Number.isFinite(Number(input.custo)) || Number(input.custo) < 0)) {
    throw new Error('O custo tem de ser um valor numérico igual ou superior a zero.');
  }
  const estado = input.estado_acompanhamento ?? 'pending';
  if (!['pending', 'completed', 'cancelled'].includes(estado)) {
    throw new Error('Estado de acompanhamento inválido.');
  }
  if (estado === 'completed') {
    if (!input.data_conclusao) throw new Error('A data de conclusão é obrigatória.');
    if (input.data_registo !== undefined && input.data_conclusao < input.data_registo) {
      throw new Error('A data de conclusão não pode anteceder a data do registo.');
    }
  } else if (input.data_conclusao) {
    throw new Error('Só os acompanhamentos concluídos podem ter data de conclusão.');
  }
}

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
      validarRegistoClinico(input);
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
      qc.invalidateQueries({ queryKey: ['canil_historico_longitudinal', workspaceId, data.animal_id] });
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
      validarRegistoClinico(changes);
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

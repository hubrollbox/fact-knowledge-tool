import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspaceId } from './useWorkspaceId';
import type { NinhadaInsert, NinhadaUpdate, CachorroInsert, CachorroUpdate } from '../types/canil';

function validarDatasNinhada(input: { data_cobertura?: string | null; data_parto?: string | null }) {
  if (input.data_cobertura && input.data_parto && input.data_parto < input.data_cobertura) {
    throw new Error('A data de parto não pode ser anterior à data de cobertura.');
  }
}

function validarTotaisNinhada(input: { numero_cachorros?: number | null; numero_sobreviventes?: number | null }) {
  const total = input.numero_cachorros;
  const sobreviventes = input.numero_sobreviventes;
  if (total != null && (!Number.isInteger(total) || total < 0)) {
    throw new Error('O número total de cachorros tem de ser um inteiro igual ou superior a zero.');
  }
  if (sobreviventes != null && (!Number.isInteger(sobreviventes) || sobreviventes < 0)) {
    throw new Error('O número de sobreviventes tem de ser um inteiro igual ou superior a zero.');
  }
  if (total != null && sobreviventes != null && sobreviventes > total) {
    throw new Error('O número de sobreviventes não pode exceder o total de cachorros.');
  }
}

function validarDadosCachorro(input: { preco_venda?: number | null; data_saida?: string | null }) {
  if (input.preco_venda != null && (!Number.isFinite(Number(input.preco_venda)) || input.preco_venda < 0)) {
    throw new Error('O preço de venda tem de ser um valor numérico igual ou superior a zero.');
  }
}

function validarPesagem(input: { data_registo: string; peso_gramas: number }) {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(input.data_registo)) {
    throw new Error('Indique uma data válida para a pesagem.');
  }
  const [year, month, day] = input.data_registo.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    throw new Error('Indique uma data válida para a pesagem.');
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (date > today) throw new Error('A data da pesagem não pode ser futura.');
  if (!Number.isInteger(input.peso_gramas) || input.peso_gramas <= 0) {
    throw new Error('O peso tem de ser um número inteiro de gramas superior a zero.');
  }
}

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
      validarDatasNinhada(input);
      validarTotaisNinhada(input);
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
      validarDatasNinhada(updates);
      validarTotaisNinhada(updates);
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
      validarDadosCachorro(input);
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
      validarDadosCachorro(updates);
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

export function usePesagensDaNinhada(ninhadaId: string | undefined) {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_cachorro_pesagens_ninhada', workspaceId, ninhadaId],
    enabled: !!workspaceId && !!ninhadaId,
    queryFn: async () => {
      const { data: pups, error: pupsError } = await supabase
        .from('canil_cachorros')
        .select('id')
        .eq('workspace_id', workspaceId!)
        .eq('ninhada_id', ninhadaId!);
      if (pupsError) throw pupsError;
      const ids = (pups ?? []).map((p) => p.id);
      if (!ids.length) return [];
      const { data, error } = await supabase
        .from('canil_cachorro_pesagens')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .in('cachorro_id', ids)
        .order('data_registo', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useHistoricoCachorro(cachorroId: string | undefined) {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_cachorro_historico', workspaceId, cachorroId],
    enabled: !!workspaceId && !!cachorroId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('canil_cachorro_historico')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .eq('cachorro_id', cachorroId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useCreatePesagem() {
  const workspaceId = useWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { cachorro_id: string; data_registo: string; peso_gramas: number; observacoes?: string | null; ninhada_id: string }) => {
      validarPesagem(input);
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { ninhada_id, ...values } = input;
      const { data, error } = await supabase
        .from('canil_cachorro_pesagens')
        .insert({ ...values, workspace_id: workspaceId })
        .select('id')
        .single();
      if (error) throw error;
      return { ...data, ninhada_id };
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['canil_cachorro_pesagens_ninhada', workspaceId, data.ninhada_id] });
    },
  });
}

export function useConverterCachorro() {
  const workspaceId = useWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { cachorro_id: string; nome: string; ninhada_id: string }) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase.rpc('canil_converter_cachorro_em_animal', {
        p_cachorro_id: input.cachorro_id,
        p_nome: input.nome,
      });
      if (error) throw error;
      return { animalId: data, ninhadaId: input.ninhada_id };
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['canil_cachorros', workspaceId, data.ninhadaId] });
      qc.invalidateQueries({ queryKey: ['canil_ninhada', workspaceId, data.ninhadaId] });
      qc.invalidateQueries({ queryKey: ['canil_animais', workspaceId] });
      qc.invalidateQueries({ queryKey: ['canil_animal', workspaceId, data.animalId] });
    },
  });
}

export function useHistoricoDaNinhada(ninhadaId: string | undefined) {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_cachorro_historico_ninhada', workspaceId, ninhadaId],
    enabled: !!workspaceId && !!ninhadaId,
    queryFn: async () => {
      const { data: pups, error: pupsError } = await supabase
        .from('canil_cachorros')
        .select('id')
        .eq('workspace_id', workspaceId!)
        .eq('ninhada_id', ninhadaId!);
      if (pupsError) throw pupsError;
      const ids = (pups ?? []).map((p) => p.id);
      if (!ids.length) return [];
      const { data, error } = await supabase
        .from('canil_cachorro_historico')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .in('cachorro_id', ids)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

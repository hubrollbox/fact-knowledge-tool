import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspaceId } from './useWorkspaceId';
import type { Database } from '@/integrations/supabase/types';

type InstalacaoInsert = Database['public']['Tables']['canil_instalacoes']['Insert'];
type EspacoInsert = Database['public']['Tables']['canil_espacos']['Insert'];

export function useInstalacoes() {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_instalacoes', workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase
        .from('canil_instalacoes')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('nome');
      if (error) throw error;
      return data;
    },
  });
}

export function useEspacos(instalacaoId?: string) {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_espacos', workspaceId, instalacaoId ?? null],
    enabled: !!workspaceId,
    queryFn: async () => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      let query = supabase
        .from('canil_espacos')
        .select('*, instalacao:canil_instalacoes(id, nome, activo)')
        .eq('workspace_id', workspaceId)
        .order('nome');
      if (instalacaoId) query = query.eq('instalacao_id', instalacaoId);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateInstalacao() {
  const workspaceId = useWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Omit<InstalacaoInsert, 'workspace_id'>) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase
        .from('canil_instalacoes')
        .insert({ ...input, workspace_id: workspaceId })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['canil_instalacoes', workspaceId] }),
  });
}

export function useCreateEspaco() {
  const workspaceId = useWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Omit<EspacoInsert, 'workspace_id'>) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase
        .from('canil_espacos')
        .insert({ ...input, workspace_id: workspaceId })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['canil_espacos', workspaceId] });
      qc.invalidateQueries({ queryKey: ['canil_instalacoes', workspaceId] });
    },
  });
}

export function useHistoricoReserva(reservaId?: string) {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_reserva_historico', workspaceId, reservaId],
    enabled: !!workspaceId && !!reservaId,
    queryFn: async () => {
      if (!workspaceId || !reservaId) throw new Error('Reserva indisponível');
      const { data, error } = await supabase
        .from('canil_reservas_historico')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('reserva_id', reservaId)
        .order('occurred_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useUpdateInstalacao() {
  const workspaceId = useWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; activo?: boolean; nome?: string; descricao?: string | null }) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase
        .from('canil_instalacoes')
        .update(updates)
        .eq('workspace_id', workspaceId)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['canil_instalacoes', workspaceId] });
      qc.invalidateQueries({ queryKey: ['canil_espacos', workspaceId] });
    },
  });
}

export function useUpdateEspaco() {
  const workspaceId = useWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; estado?: 'operacional' | 'manutencao' | 'inactivo'; capacidade?: number; nome?: string; descricao?: string | null }) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase
        .from('canil_espacos')
        .update(updates)
        .eq('workspace_id', workspaceId)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['canil_espacos', workspaceId] });
      qc.invalidateQueries({ queryKey: ['canil_reservas_periodo', workspaceId] });
    },
  });
}

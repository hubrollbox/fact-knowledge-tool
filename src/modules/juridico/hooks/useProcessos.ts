import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { fetchAllPages } from '@/lib/fetchAllPages';
import type { ProcessoInsert, ProcessoUpdate } from '../types/juridico';
import type { Json } from '@/integrations/supabase/types';

function useWorkspaceId() {
  const { workspace } = useModuloActivo();
  return workspace?.id ?? null;
}

export function useProcessos() {
  const workspaceId = useWorkspaceId();

  return useQuery({
    queryKey: ['juridico_processos', workspaceId],
    queryFn: async () => fetchAllPages((from, to) => supabase
      .from('juridico_processos')
      .select('*')
      .eq('workspace_id', workspaceId!)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to)),
    enabled: !!workspaceId,
  });
}

export function useProcesso(id: string | undefined) {
  return useQuery({
    queryKey: ['juridico_processos', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('juridico_processos')
        .select('*')
        .eq('id', id!)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });
}

export interface CreateDossierWithClientInput {
  titulo: string;
  tipo: string;
  tribunal: string | null;
  termo: string;
  resultados: Array<{ tipo: 'cliente' | 'parte' | 'entidade'; id: string; processo_id?: string }>;
  decisao: 'sem_correspondencia' | 'revisto_sem_impedimento';
  nota: string;
  clienteId: string | null;
  novoCliente: {
    nome: string;
    entity_type: 'person' | 'organization';
    nif: string;
    contacto: string;
    email: string;
  } | null;
}

export function useCreateDossierWithClient() {
  const queryClient = useQueryClient();
  const workspaceId = useWorkspaceId();

  return useMutation({
    mutationFn: async (input: CreateDossierWithClientInput) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase.rpc('create_fkt_lex_dossier', {
        p_workspace_id: workspaceId,
        p_titulo: input.titulo.trim(),
        p_tipo: input.tipo,
        p_tribunal: input.tribunal,
        p_termo_pesquisa: input.termo.trim(),
        p_resultados: input.resultados.map(({ tipo, id, processo_id }) => ({
          tipo, id, processo_id: processo_id ?? null,
        })) as Json,
        p_decisao: input.decisao,
        p_nota_revisao: input.nota.trim() || null,
        p_cliente_id: input.clienteId,
        p_novo_cliente: input.novoCliente as Json | null,
      });
      if (error) throw error;
      const created = data?.[0];
      if (!created?.processo_id || !created.cliente_id) {
        throw new Error('A operação não devolveu os identificadores do dossier e do cliente.');
      }
      return created;
    },
    onSuccess: async (created) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['juridico_processos'] }),
        queryClient.invalidateQueries({ queryKey: ['juridico_partes', created.processo_id] }),
        queryClient.invalidateQueries({ queryKey: ['juridico_clientes', workspaceId] }),
        queryClient.invalidateQueries({ queryKey: ['core_entities_lex', workspaceId] }),
      ]);
    },
  });
}

export function useCreateProcesso() {
  const queryClient = useQueryClient();
  const workspaceId = useWorkspaceId();

  return useMutation({
    mutationFn: async (input: Omit<ProcessoInsert, 'workspace_id'>) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const { data, error } = await supabase
        .from('juridico_processos')
        .insert({ ...input, workspace_id: workspaceId })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['juridico_processos'] });
    },
  });
}

export function useUpdateProcesso() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: ProcessoUpdate & { id: string }) => {
      const { data, error } = await supabase
        .from('juridico_processos')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['juridico_processos'] });
      queryClient.invalidateQueries({ queryKey: ['juridico_processos', data.id] });
    },
  });
}

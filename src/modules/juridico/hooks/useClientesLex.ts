import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';

export interface ClienteLexInput {
  nome: string;
  nif?: string | null;
  contacto?: string | null;
  email?: string | null;
  notas?: string | null;
}

export interface PotencialConflito {
  tipo: 'cliente' | 'parte';
  id: string;
  nome: string;
  nif: string | null;
  processo_id?: string;
  processo_titulo?: string | null;
}

function useLexWorkspaceId() {
  const { workspace } = useModuloActivo();
  return workspace?.id ?? null;
}

export function useClientesLex() {
  const workspaceId = useLexWorkspaceId();
  return useQuery({
    queryKey: ['juridico_clientes', workspaceId],
    queryFn: async () => {
      if (!workspaceId) return [];
      const { data, error } = await supabase.from('juridico_clientes')
        .select('id,nome,nif,contacto,email,notas')
        .eq('workspace_id', workspaceId)
        .order('nome');
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!workspaceId,
  });
}

export function useCreateClienteLex() {
  const workspaceId = useLexWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: ClienteLexInput) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const nome = input.nome.trim();
      if (!nome) throw new Error('O nome do cliente é obrigatório');
      const { data, error } = await supabase.from('juridico_clientes')
        .insert({
          workspace_id: workspaceId,
          nome,
          nif: input.nif?.trim() || null,
          contacto: input.contacto?.trim() || null,
          email: input.email?.trim() || null,
          notas: input.notas?.trim() || null,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['juridico_clientes', workspaceId] }),
  });
}

/**
 * Searches only the active workspace. A match is a review alert, never an
 * automatic legal conflict decision. The reviewed result is stored append-only.
 */
export function usePesquisarConflitosLex() {
  const workspaceId = useLexWorkspaceId();
  return useMutation({
    mutationFn: async (termoInput: string): Promise<PotencialConflito[]> => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const termo = termoInput.trim();
      if (termo.length < 2) throw new Error('Indique pelo menos dois caracteres');

      const [clientesNome, partesNome, clientesNif, partesNif] = await Promise.all([
        supabase.from('juridico_clientes').select('id,nome,nif').eq('workspace_id', workspaceId).ilike('nome', `%${termo}%`).limit(50),
        supabase.from('juridico_partes').select('id,nome,nif,processo_id,juridico_processos(titulo)').eq('workspace_id', workspaceId).ilike('nome', `%${termo}%`).limit(50),
        supabase.from('juridico_clientes').select('id,nome,nif').eq('workspace_id', workspaceId).eq('nif', termo).limit(50),
        supabase.from('juridico_partes').select('id,nome,nif,processo_id,juridico_processos(titulo)').eq('workspace_id', workspaceId).eq('nif', termo).limit(50),
      ]);
      for (const result of [clientesNome, partesNome, clientesNif, partesNif]) {
        if (result.error) throw result.error;
      }

      const byId = new Map<string, PotencialConflito>();
      for (const item of [...(clientesNome.data ?? []), ...(clientesNif.data ?? [])]) {
        byId.set(`cliente:${item.id}`, { tipo: 'cliente', id: item.id, nome: item.nome, nif: item.nif });
      }
      for (const item of [...(partesNome.data ?? []), ...(partesNif.data ?? [])]) {
        const process = Array.isArray(item.juridico_processos) ? item.juridico_processos[0] : item.juridico_processos;
        byId.set(`parte:${item.id}`, {
          tipo: 'parte',
          id: item.id,
          nome: item.nome,
          nif: item.nif,
          processo_id: item.processo_id,
          processo_titulo: process?.titulo ?? null,
        });
      }
      const resultados = [...byId.values()];
      return resultados;
    },
  });
}


export function useUpdateClienteLex() {
  const workspaceId = useLexWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, changes }: {
      id: string;
      changes: Partial<Pick<ClienteLexInput, 'nome' | 'nif' | 'contacto' | 'email' | 'notas'>>;
    }) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const normalized = {
        ...changes,
        ...(changes.nome !== undefined ? { nome: changes.nome.trim() } : {}),
        ...(changes.nif !== undefined ? { nif: changes.nif?.trim() || null } : {}),
        ...(changes.contacto !== undefined ? { contacto: changes.contacto?.trim() || null } : {}),
        ...(changes.email !== undefined ? { email: changes.email?.trim() || null } : {}),
        ...(changes.notas !== undefined ? { notas: changes.notas?.trim() || null } : {}),
      };
      if (normalized.nome !== undefined && !normalized.nome) {
        throw new Error('O nome do cliente é obrigatório');
      }
      const { data, error } = await supabase.from('juridico_clientes')
        .update(normalized)
        .eq('id', id)
        .eq('workspace_id', workspaceId)
        .select('id,nome,nif,contacto,email,notas')
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Não tem permissões para actualizar este cliente');
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['juridico_clientes', workspaceId] }),
  });
}


export function useCreateConflitoReviewLex() {
  const workspaceId = useLexWorkspaceId();
  return useMutation({
    mutationFn: async (input: {
      termo: string;
      resultados: PotencialConflito[];
      decisao: 'sem_correspondencia' | 'revisto_sem_impedimento' | 'impedimento';
      nota?: string;
    }) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      if (input.decisao === 'sem_correspondencia' && input.resultados.length > 0) {
        throw new Error('Existem correspondências; registe a revisão humana.');
      }
      if (input.decisao === 'revisto_sem_impedimento' && input.resultados.length === 0) {
        throw new Error('Sem correspondências, use a decisão correspondente.');
      }
      const { data, error } = await supabase.from('juridico_conflito_pesquisas')
        .insert({
          workspace_id: workspaceId,
          termo_pesquisa: input.termo.trim(),
          resultados: input.resultados.map(({ tipo, id, processo_id }) => ({ tipo, id, processo_id: processo_id ?? null })),
          decisao: input.decisao,
          nota_revisao: input.nota?.trim() || null,
        })
        .select('id')
        .single();
      if (error) throw error;
      return data.id;
    },
  });
}

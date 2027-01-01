import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { fetchAllPages } from '@/lib/fetchAllPages';

export type CoreEntityType = 'person' | 'organization';

export interface ClienteLexInput {
  nome: string;
  entity_type: CoreEntityType;
  nif?: string | null;
  contacto?: string | null;
  email?: string | null;
  notas?: string | null;
}

export interface PotencialConflito {
  tipo: 'cliente' | 'parte' | 'entidade';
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

function clean(value?: string | null) {
  return value?.trim() || null;
}

export function useCoreEntitiesLex() {
  const workspaceId = useLexWorkspaceId();
  return useQuery({
    queryKey: ['core_entities_lex', workspaceId],
    queryFn: async () => {
      if (!workspaceId) return [];
      return fetchAllPages((from, to) => supabase.from('core_entities')
        .select('id,name,entity_type,tax_id')
        .eq('workspace_id', workspaceId)
        .order('name')
        .order('id')
        .range(from, to));
    },
    enabled: !!workspaceId,
  });
}

export function useClientesLex() {
  const workspaceId = useLexWorkspaceId();
  return useQuery({
    queryKey: ['juridico_clientes', workspaceId],
    queryFn: async () => {
      if (!workspaceId) return [];
      const [clientes, entities] = await Promise.all([
        fetchAllPages((from, to) => supabase.from('juridico_clientes')
          .select('id,nome,nif,contacto,email,notas,core_entity_id')
          .eq('workspace_id', workspaceId)
          .order('nome')
          .order('id')
          .range(from, to)),
        fetchAllPages((from, to) => supabase.from('core_entities')
          .select('id,entity_type')
          .eq('workspace_id', workspaceId)
          .order('id')
          .range(from, to)),
      ]);
      const entityTypes = new Map(entities.map(entity => [entity.id, entity.entity_type]));
      return clientes.map(cliente => ({ ...cliente, entity_type: entityTypes.get(cliente.core_entity_id ?? '') ?? '' }));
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
      const { data, error } = await supabase.rpc('save_fkt_lex_client_entity', {
        p_workspace_id: workspaceId,
        p_cliente_id: null,
        p_entity_type: input.entity_type,
        p_nome: nome,
        p_nif: clean(input.nif),
        p_email: clean(input.email),
        p_contacto: clean(input.contacto),
        p_notas: clean(input.notas),
      });
      if (error) throw error;
      const result = data?.[0];
      if (!result) throw new Error('A operação não devolveu a ficha criada');
      return result;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['juridico_clientes', workspaceId] });
      qc.invalidateQueries({ queryKey: ['core_entities_lex', workspaceId] });
    },
  });
}

/**
 * Searches the active workspace across canonical Core identities and Lex records.
 * A match is a review alert, never an automatic legal conflict decision.
 */
export function usePesquisarConflitosLex() {
  const workspaceId = useLexWorkspaceId();
  return useMutation({
    mutationFn: async (termoInput: string): Promise<PotencialConflito[]> => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const termo = termoInput.trim();
      if (termo.length < 2) throw new Error('Indique pelo menos dois caracteres');

      const [entitiesName, entitiesNif, clientsName, partsName, clientsNif, partsNif] = await Promise.all([
        fetchAllPages((from, to) => supabase.from('core_entities').select('id,name,tax_id')
          .eq('workspace_id', workspaceId).ilike('name', `%${termo}%`)
          .order('name').order('id').range(from, to)),
        fetchAllPages((from, to) => supabase.from('core_entities').select('id,name,tax_id')
          .eq('workspace_id', workspaceId).eq('tax_id', termo)
          .order('id').range(from, to)),
        fetchAllPages((from, to) => supabase.from('juridico_clientes').select('id,nome,nif,core_entity_id')
          .eq('workspace_id', workspaceId).ilike('nome', `%${termo}%`)
          .order('nome').order('id').range(from, to)),
        fetchAllPages((from, to) => supabase.from('juridico_partes').select('id,nome,nif,processo_id,juridico_processos(titulo)')
          .eq('workspace_id', workspaceId).ilike('nome', `%${termo}%`)
          .order('nome').order('id').range(from, to)),
        fetchAllPages((from, to) => supabase.from('juridico_clientes').select('id,nome,nif,core_entity_id')
          .eq('workspace_id', workspaceId).eq('nif', termo)
          .order('id').range(from, to)),
        fetchAllPages((from, to) => supabase.from('juridico_partes').select('id,nome,nif,processo_id,juridico_processos(titulo)')
          .eq('workspace_id', workspaceId).eq('nif', termo)
          .order('id').range(from, to)),
      ]);

      const byId = new Map<string, PotencialConflito>();
      for (const entity of [...(entitiesName.data ?? []), ...(entitiesNif.data ?? [])]) {
        byId.set(`entity:${entity.id}`, {
          tipo: 'entidade', id: entity.id, nome: entity.name, nif: entity.tax_id,
        });
      }
      const matchedEntityIds = new Set(
        [...(entitiesName.data ?? []), ...(entitiesNif.data ?? [])].map(entity => entity.id),
      );
      for (const client of [...(clientsName.data ?? []), ...(clientsNif.data ?? [])]) {
        // A Lex client is an extension of its canonical Core identity. Do not
        // show the same person/organisation twice when both records match.
        if (client.core_entity_id && matchedEntityIds.has(client.core_entity_id)) continue;
        const key = client.core_entity_id ? `entity:${client.core_entity_id}` : `cliente:${client.id}`;
        if (!byId.has(key)) {
          byId.set(key, { tipo: 'cliente', id: client.id, nome: client.nome, nif: client.nif });
        }
      }
      for (const item of [...(partsName.data ?? []), ...(partsNif.data ?? [])]) {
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
      return [...byId.values()];
    },
  });
}

export function useUpdateClienteLex() {
  const workspaceId = useLexWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, changes }: { id: string; changes: ClienteLexInput }) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const nome = changes.nome.trim();
      if (!nome) throw new Error('O nome do cliente é obrigatório');
      const { data, error } = await supabase.rpc('save_fkt_lex_client_entity', {
        p_workspace_id: workspaceId,
        p_cliente_id: id,
        p_entity_type: changes.entity_type,
        p_nome: nome,
        p_nif: clean(changes.nif),
        p_email: clean(changes.email),
        p_contacto: clean(changes.contacto),
        p_notas: clean(changes.notas),
      });
      if (error) throw error;
      const result = data?.[0];
      if (!result) throw new Error('A operação não devolveu a ficha actualizada');
      return result;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['juridico_clientes', workspaceId] });
      qc.invalidateQueries({ queryKey: ['core_entities_lex', workspaceId] });
    },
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

import { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { revalidarAcessoWorksWorkspace } from './offlineAuthorization';
import { useOfflineQueue } from '@/core/offline/useOfflineQueue';
import {
  actualizarOperacaoOffline,
  compararCamposOffline,
  limparOperacoesOfflineDoWorkspace,
  listarOperacoesOffline,
  removerOperacaoOffline,
  type WorksOfflineOperation,
} from './offlineStore';

async function inserirSeAindaNaoExiste(
  table: 'obras_visitas' | 'obras_ocorrencias',
  id: string,
  workspaceId: string,
  payload: Record<string, unknown>,
) {
  // Avoid upsert: existing production policies grant INSERT/SELECT, not necessarily UPDATE.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const client = supabase as any;
  const verificar = async () => {
    const { data, error } = await client.from(table).select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  };
  const validarExistente = (existing: Record<string, unknown> | null) => {
    if (!existing) return false;
    if (existing.workspace_id !== workspaceId) {
      throw new Error('Conflito: o identificador já existe noutro espaço de trabalho.');
    }
    const conflicts = Object.entries(payload).filter(([key, value]) =>
      !['created_at', 'updated_at'].includes(key) &&
      JSON.stringify(existing[key]) !== JSON.stringify(value),
    );
    if (conflicts.length) {
      throw new Error('Conflito de sincronização: o registo remoto foi alterado. Os dados locais foram preservados neste dispositivo.');
    }
    return true;
  };
  if (validarExistente(await verificar())) return;
  const { error } = await client.from(table).insert(payload);
  if (!error) return;
  // A previous request may have reached Postgres even if its response was lost.
  if (validarExistente(await verificar())) return;
  throw error;
}

async function sincronizarAtualizacao(operation: WorksOfflineOperation) {
  const table = operation.entity === 'visita' ? 'obras_visitas' : 'obras_ocorrencias';
  // The generated Supabase schema does not yet expose this legacy dynamic-table union.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const client = supabase as any;
  const { data: remote, error } = await client.from(table).select('*').eq('id', operation.id).maybeSingle();
  if (error) throw error;
  if (!remote || remote.workspace_id !== operation.workspaceId) {
    throw new Error('O registo original já não existe ou não pertence a este espaço de trabalho.');
  }
  const base = operation.basePayload ?? {};
  const fields = operation.changedFields ?? Object.keys(operation.payload).filter((key) =>
    !['id', 'workspace_id', 'created_at', 'updated_at'].includes(key),
  );
  const conflicts = compararCamposOffline(base, remote, fields);
  if (conflicts.length) {
    throw new Error('Conflito de edição: o registo foi alterado no servidor desde a última consulta.');
  }
  const updatePayload = Object.fromEntries(fields.map((key) => [key, operation.payload[key]]));
  let update = client.from(table).update(updatePayload).eq('id', operation.id);
  if (remote.updated_at) update = update.eq('updated_at', remote.updated_at);
  const { data: updated, error: updateError } = await update.select('id').maybeSingle();
  if (updateError) throw updateError;
  if (!updated) throw new Error('Conflito de edição: o registo mudou durante a sincronização.');
}

async function sincronizarFoto(operation: WorksOfflineOperation) {
  const payload = operation.payload;
  const blob = payload.file;
  if (!(blob instanceof Blob)) throw new Error('A fotografia pendente não contém um ficheiro válido.');

  const actionId = typeof payload.campoActionId === 'string' ? payload.campoActionId : null;
  const photoId = typeof payload.photoId === 'string' ? payload.photoId : operation.id;
  const idempotencyKey = typeof payload.idempotencyKey === 'string' ? payload.idempotencyKey : null;
  if (actionId && !idempotencyKey) {
    throw new Error('A fotografia Campo não contém a chave de sincronização necessária.');
  }

  const suppliedName = blob instanceof File ? blob.name : (
    typeof payload.fileName === 'string' ? payload.fileName : `${photoId}.jpg`
  );
  const form = new FormData();
  form.append('file', new File([blob], suppliedName, { type: blob.type || 'image/jpeg' }));
  form.append('photo_id', photoId);
  if (actionId) form.append('action_id', actionId);
  if (idempotencyKey) form.append('idempotency_key', idempotencyKey);

  const visitaId = (payload.visitaId as string | null) ?? null;
  const ocorrenciaId = (payload.ocorrenciaId as string | null) ?? null;
  if (visitaId) form.append('visita_id', visitaId);
  if (ocorrenciaId) form.append('ocorrencia_id', ocorrenciaId);
  if (typeof payload.legenda === 'string') form.append('legenda', payload.legenda);
  form.append('capturada_em', String(payload.capturadaEm ?? operation.createdAt));
  if (typeof payload.latitude === 'number') form.append('latitude', String(payload.latitude));
  if (typeof payload.longitude === 'number') form.append('longitude', String(payload.longitude));

  const { error } = await supabase.functions.invoke('upload-works-photo', { body: form });
  if (error) throw error;
}

export function useWorksOfflineQueue(workspaceId: string | null) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const store = useMemo(() => ({
    list: listarOperacoesOffline,
    remove: (operation: WorksOfflineOperation) => removerOperacaoOffline(operation.id),
    discard: limparOperacoesOfflineDoWorkspace,
  }), []);

  const adapter = useMemo(() => ({
    authorize: async ({ userId, workspaceId: scopedWorkspaceId }: { userId: string; workspaceId: string }) => {
      await revalidarAcessoWorksWorkspace(
        supabase, userId, scopedWorkspaceId, () => navigator.onLine,
      );
    },
    synchronize: async (operation: WorksOfflineOperation) => {
      if (operation.entity === 'visita' || operation.entity === 'ocorrencia') {
        if (operation.operationType === 'update') {
          await sincronizarAtualizacao(operation);
        } else {
          const table = operation.entity === 'visita' ? 'obras_visitas' : 'obras_ocorrencias';
          await inserirSeAindaNaoExiste(
            table,
            String(operation.payload.id ?? operation.id),
            operation.workspaceId,
            operation.payload,
          );
        }
      } else {
        await sincronizarFoto(operation);
      }
    },
    markFailed: async (operation: WorksOfflineOperation, error: unknown) => {
      let conflictRemote: Record<string, unknown> | null = null;
      const isRecordConflict = error instanceof Error && (
        error.message.includes('Conflito de edição') ||
        error.message.includes('Conflito de sincronização')
      );
      if (isRecordConflict && (operation.entity === 'visita' || operation.entity === 'ocorrencia')) {
        const table = operation.entity === 'visita' ? 'obras_visitas' : 'obras_ocorrencias';
        // Dynamic table selection is constrained to the two Works record tables above.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        try {
          const { data, error: readError } = await (supabase as any)
            .from(table)
            .select('*')
            .eq('workspace_id', operation.workspaceId)
            .eq('id', operation.id)
            .maybeSingle();
          if (readError) throw readError;
          conflictRemote = data ?? null;
        } catch {
          // A failed diagnostic read must never prevent the original failure
          // from being persisted. The operation stays queued and can be retried;
          // conflict details can be fetched on the next successful attempt.
          conflictRemote = null;
        }
      }
      await actualizarOperacaoOffline(operation.id, {
        attempts: operation.attempts + 1,
        lastError: error instanceof Error ? error.message : 'Falha de sincronização.',
        conflictRemote,
      });
    },
    afterSync: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['obras_visitas'] }),
        queryClient.invalidateQueries({ queryKey: ['obras_ocorrencias'] }),
        queryClient.invalidateQueries({ queryKey: ['obras_visita'] }),
        queryClient.invalidateQueries({ queryKey: ['obras_ocorrencia'] }),
        queryClient.invalidateQueries({ queryKey: ['obras_fotos'] }),
        queryClient.invalidateQueries({ queryKey: ['obras_ocorrencias_abertas'] }),
      ]);
    },
  }), [queryClient]);

  return useOfflineQueue<WorksOfflineOperation>({
    userId: user?.id ?? null,
    workspaceId,
    store,
    adapter,
  });
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { revalidarAcessoWorksWorkspace } from './offlineAuthorization';
import { runOfflineSync } from '@/core/offline/offlineSyncRuntime';
import {
  actualizarOperacaoOffline,
  compararCamposOffline,
  limparOperacoesOfflineDoWorkspace,
  listarOperacoesOffline,
  removerOperacaoOffline,
  type WorksOfflineOperation,
} from './offlineStore';

function extension(file: File): string {
  const fromName = file.name.split('.').pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]{1,8}$/.test(fromName)) return fromName;
  const fromMime = file.type.split('/')[1]?.toLowerCase();
  return fromMime && /^[a-z0-9.+-]{1,12}$/.test(fromMime) ? fromMime : 'jpg';
}

async function inserirSeAindaNaoExiste(
  table: 'obras_visitas' | 'obras_ocorrencias' | 'obras_fotos',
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
  const file = operation.payload.file;
  if (!(file instanceof Blob)) throw new Error('A fotografia pendente não contém um ficheiro válido.');
  const id = String(operation.payload.photoId ?? operation.id);
  const path = operation.workspaceId + '/' + id + '.' + extension(file as File);
  const { error: uploadError } = await supabase.storage.from('obras-fotos').upload(path, file, {
    contentType: file.type || 'image/jpeg',
  });
  if (uploadError) {
    // A previous attempt may have uploaded the object before metadata failed.
    // Confirm that exact object exists instead of requiring Storage UPDATE rights.
    if (!/already exists|duplicate/i.test(uploadError.message)) throw uploadError;
    const folder = operation.workspaceId;
    const filename = id + '.' + extension(file as File);
    const { data: existing, error: listError } = await supabase.storage.from('obras-fotos').list(folder, { search: filename });
    if (listError || !existing?.some((item) => item.name === filename)) throw uploadError;
  }

  const metadata = {
    id,
    workspace_id: operation.workspaceId,
    storage_path: path,
    visita_id: (operation.payload.visitaId as string | null) ?? null,
    ocorrencia_id: (operation.payload.ocorrenciaId as string | null) ?? null,
    legenda: (operation.payload.legenda as string | null) ?? null,
    capturada_em: String(operation.payload.capturadaEm ?? operation.createdAt),
    latitude: (operation.payload.latitude as number | null) ?? null,
    longitude: (operation.payload.longitude as number | null) ?? null,
  };
  await inserirSeAindaNaoExiste('obras_fotos', id, operation.workspaceId, metadata);
}

export function useWorksOfflineQueue(workspaceId: string | null) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [operations, setOperations] = useState<WorksOfflineOperation[]>([]);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [queueLoaded, setQueueLoaded] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [queueBusy, setQueueBusy] = useState(false);
  const running = useRef(false);
  const activeWorkspaceId = useRef(workspaceId);
  activeWorkspaceId.current = workspaceId;
  const activeUserId = useRef(user?.id ?? null);
  activeUserId.current = user?.id ?? null;

  const refresh = useCallback(async () => {
    if (!user?.id || !workspaceId) { setOperations([]); setQueueLoaded(false); setStorageError(null); return; }
    setQueueLoaded(false);
    try {
      setOperations(await listarOperacoesOffline(user.id, workspaceId));
      setStorageError(null);
    } catch (error) {
      setOperations([]);
      setStorageError(error instanceof Error ? error.message : 'Não foi possível consultar a fila offline.');
    } finally {
      setQueueLoaded(true);
    }
  }, [user?.id, workspaceId]);

  const sync = useCallback(async () => {
    if (!user?.id || !workspaceId || !navigator.onLine || running.current) return;
    running.current = true;
    setSyncing(true);
    setQueueBusy(true);
    let synchronized = false;
    let failureMessage: string | null = null;
    try {
      const pending = await listarOperacoesOffline(user.id, workspaceId);
      const result = await runOfflineSync({
        userId: user.id,
        workspaceId,
        operations: pending,
        isContextCurrent: () =>
          activeWorkspaceId.current === workspaceId &&
          activeUserId.current === user.id,
        adapter: {
          authorize: async ({ userId, workspaceId: scopedWorkspaceId }) => {
            await revalidarAcessoWorksWorkspace(
              supabase, userId, scopedWorkspaceId, () => navigator.onLine,
            );
            setSyncError(null);
          },
          synchronize: async (operation) => {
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
          markSynchronized: async (operation) => {
            await removerOperacaoOffline(operation.id);
            synchronized = true;
          },
          markFailed: async (operation, error) => {
            let conflictRemote: Record<string, unknown> | null = null;
            const isRecordConflict = error instanceof Error && (
              error.message.includes('Conflito de edição') ||
              error.message.includes('Conflito de sincronização')
            );
            if (isRecordConflict && (operation.entity === 'visita' || operation.entity === 'ocorrencia')) {
              const table = operation.entity === 'visita' ? 'obras_visitas' : 'obras_ocorrencias';
              // Dynamic table selection is constrained to the two Works record tables above.
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const { data } = await (supabase as any)
                .from(table)
                .select('*')
                .eq('workspace_id', operation.workspaceId)
                .eq('id', operation.id)
                .maybeSingle();
              conflictRemote = data ?? null;
            }
            failureMessage = error instanceof Error ? error.message : 'Falha de sincronização.';
            await actualizarOperacaoOffline(operation.id, {
              attempts: operation.attempts + 1,
              lastError: failureMessage,
              conflictRemote,
            });
          },
        },
      });
      if (result.failedOperationId) {
        setSyncError(failureMessage ?? 'Uma operação ficou pendente e requer nova tentativa ou intervenção.');
      }
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : 'Não foi possível validar o acesso antes da sincronização.');
    } finally {
      running.current = false;
      setSyncing(false);
      setQueueBusy(false);
      if (synchronized) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['obras_visitas'] }),
          queryClient.invalidateQueries({ queryKey: ['obras_ocorrencias'] }),
          queryClient.invalidateQueries({ queryKey: ['obras_visita'] }),
          queryClient.invalidateQueries({ queryKey: ['obras_ocorrencia'] }),
          queryClient.invalidateQueries({ queryKey: ['obras_fotos'] }),
          queryClient.invalidateQueries({ queryKey: ['obras_ocorrencias_abertas'] }),
        ]);
      }
      await refresh();
    }
  }, [user?.id, workspaceId, refresh, queryClient]);

  const discard = useCallback(async (confirm: (pending: WorksOfflineOperation[]) => boolean): Promise<boolean> => {
    if (!user?.id || !workspaceId || running.current) return false;

    // Share the same mutex as sync(): never delete an operation while its
    // remote request may still be in flight.
    running.current = true;
    setQueueBusy(true);
    try {
      const pending = await listarOperacoesOffline(user.id, workspaceId);
      if (pending.length === 0 || !confirm(pending)) return false;

      await limparOperacoesOfflineDoWorkspace(
        user.id,
        workspaceId,
        pending.map((operation) => operation.id),
      );
      return true;
    } finally {
      running.current = false;
      setQueueBusy(false);
      await refresh();
    }
  }, [user?.id, workspaceId, refresh]);

  useEffect(() => { void refresh(); if (navigator.onLine) void sync(); }, [refresh, sync]);
  useEffect(() => {
    const onOnline = () => { void sync(); };
    const onVisible = () => { if (document.visibilityState === 'visible' && navigator.onLine) void sync(); };
    const onQueueChanged = () => { void refresh(); };
    window.addEventListener('online', onOnline);
    window.addEventListener('focus', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('fkt:offline-queue-changed', onQueueChanged);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('focus', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('fkt:offline-queue-changed', onQueueChanged);
    };
  }, [sync, refresh]);

  return { operations, pendingCount: operations.length, syncing, queueBusy, queueLoaded, storageError, syncError, refresh, sync, discard };
}

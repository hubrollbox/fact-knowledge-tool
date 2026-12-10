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

async function sincronizarFotoCampo(operation: WorksOfflineOperation) {
  const payload = operation.payload;
  const file = payload.file;
  if (!(file instanceof Blob)) throw new Error('A fotografia Campo pendente não contém um ficheiro válido.');
  const actionId = typeof payload.campoActionId === 'string' ? payload.campoActionId : '';
  const photoId = typeof payload.photoId === 'string' ? payload.photoId : operation.id;
  const idempotencyKey = typeof payload.idempotencyKey === 'string' ? payload.idempotencyKey : '';
  const path = typeof payload.storagePath === 'string' ? payload.storagePath : '';
  if (!actionId || !idempotencyKey || !path.startsWith(operation.workspaceId + '/')) {
    throw new Error('A fotografia Campo não contém a associação ou a chave de sincronização necessárias.');
  }

  const { error: uploadError } = await supabase.storage.from('obras-fotos').upload(path, file, {
    contentType: file.type || 'image/jpeg',
    upsert: false,
  });
  if (uploadError) {
    if (!/already exists|duplicate/i.test(uploadError.message)) throw uploadError;
    const separator = path.lastIndexOf('/');
    const folder = path.slice(0, separator);
    const filename = path.slice(separator + 1);
    const { data: existing, error: listError } = await supabase.storage.from('obras-fotos').list(folder, { search: filename });
    if (listError || !existing?.some((item) => item.name === filename)) throw uploadError;
  }

  const { error } = await supabase.rpc('obras_campo_registar_fotografia', {
    p_acao_id: actionId,
    p_photo_id: photoId,
    p_visita_id: (payload.visitaId as string | null) ?? null,
    p_ocorrencia_id: (payload.ocorrenciaId as string | null) ?? null,
    p_storage_path: path,
    p_idempotency_key: idempotencyKey,
    p_legenda: (payload.legenda as string | null) ?? null,
    p_capturada_em: String(payload.capturadaEm ?? operation.createdAt),
    p_latitude: (payload.latitude as number | null) ?? null,
    p_longitude: (payload.longitude as number | null) ?? null,
  });
  if (error) throw error;
}

async function sincronizarFoto(operation: WorksOfflineOperation) {
  if (typeof operation.payload.campoActionId === 'string') {
    await sincronizarFotoCampo(operation);
    return;
  }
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
        const { data } = await (supabase as any)
          .from(table)
          .select('*')
          .eq('workspace_id', operation.workspaceId)
          .eq('id', operation.id)
          .maybeSingle();
        conflictRemote = data ?? null;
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

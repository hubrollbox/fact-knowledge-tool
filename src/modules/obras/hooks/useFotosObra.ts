import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useObrasWorkspace } from './useObrasWorkspace';
import { useAuth } from '@/contexts/AuthContext';
import { criarOperacaoOffline, guardarOperacaoOffline, isFalhaDeLigacao, listarOperacoesOffline, limparFotosCacheOffline, filtrarFotosDisponiveisSemLigacao } from '../offline/offlineStore';

const MAX = 20 * 1024 * 1024;

export function useFotos(filtro: { visitaId?: string; ocorrenciaId?: string; ocorrenciaIds?: string[] }) {
  const key = filtro.visitaId ?? filtro.ocorrenciaId ?? filtro.ocorrenciaIds?.join(',');
  const ws = useObrasWorkspace();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isOnline, setIsOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  useEffect(() => {
    const purgeLocalPhotoBlobs = () => {
      if (!user?.id || !ws) return;
      void limparFotosCacheOffline(user.id, ws).catch((cacheError) => {
        console.warn('legacy_photo_cache_cleanup_failed');
      });
    };
    purgeLocalPhotoBlobs();
    const handleOnline = () => {
      setIsOnline(true);
      purgeLocalPhotoBlobs();
      void queryClient.invalidateQueries({ queryKey: ['obras_fotos', user?.id, ws, key] });
    };
    const handleOffline = () => {
      setIsOnline(false);
      purgeLocalPhotoBlobs();
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [queryClient, user?.id, ws, key]);
  const query = useQuery({
    queryKey: ['obras_fotos', user?.id, ws, key],
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
    refetchOnWindowFocus: true,
    enabled: !!key && !!ws && !!user?.id,
    queryFn: async () => {
      if (!user?.id || !ws) throw new Error('Sem sessão ou espaço de trabalho para consultar fotografias.');
      // Submitted photos are deliberately not available offline. Purge legacy
      // blobs from earlier versions before resolving either online or offline.
      await limparFotosCacheOffline(user.id, ws).catch((cacheError) => {
        console.warn('legacy_photo_cache_cleanup_failed');
      });
      const pendingOperations = await listarOperacoesOffline(user.id, ws).catch(() => []);
      const pendingPhotos = pendingOperations
        .filter((operation) => operation.entity === 'foto')
        .filter((operation) => filtro.visitaId
          ? operation.payload.visitaId === filtro.visitaId
          : filtro.ocorrenciaId
            ? operation.payload.ocorrenciaId === filtro.ocorrenciaId
            : !!filtro.ocorrenciaIds?.includes(String(operation.payload.ocorrenciaId ?? '')))
        .map((operation) => ({
          id: operation.id,
          url: null,
          cachedBlob: operation.payload.file instanceof Blob ? operation.payload.file : null,
          legenda: (operation.payload.legenda as string | null) ?? null,
          capturada_em: (operation.payload.capturadaEm as string | null) ?? operation.createdAt,
          created_at: operation.createdAt,
          workspace_id: ws,
          visita_id: (operation.payload.visitaId as string | null) ?? null,
          ocorrencia_id: (operation.payload.ocorrenciaId as string | null) ?? null,
          storage_path: '',
          removed_at: null,
          removed_by: null,
          removal_reason: null,
          latitude: (operation.payload.latitude as number | null) ?? null,
          longitude: (operation.payload.longitude as number | null) ?? null,
          pending: true,
        }));
      if (!navigator.onLine) {
        return pendingPhotos.sort((a, b) => (b.capturada_em ?? '').localeCompare(a.capturada_em ?? ''));
      }
      try {
        let q = supabase.from('obras_fotos').select('*').is('removed_at', null).order('capturada_em', { ascending: false });
        if (filtro.visitaId) q = q.eq('visita_id', filtro.visitaId);
        else if (filtro.ocorrenciaId) q = q.eq('ocorrencia_id', filtro.ocorrenciaId);
        else if (filtro.ocorrenciaIds?.length) q = q.in('ocorrencia_id', filtro.ocorrenciaIds);
        else return [];
        const { data, error } = await q;
        if (error) throw error;

        if (!data.length) return pendingPhotos;
        // Read private photos through the authenticated Storage API instead
        // of issuing bearer URLs that remain usable after membership removal.
        const photoDownloads = await Promise.all(data.map(async (photo) => {
          const { data: blob, error } = await supabase.functions.invoke('download-works-photo', {
            body: { photo_id: photo.id },
            responseType: 'blob',
          });
          if (error) return { photo, url: null as string | null, error };
          if (!(blob instanceof Blob)) return { photo, url: null as string | null, error: new Error('O serviço não devolveu a fotografia.') };
          return { photo, url: URL.createObjectURL(blob), error: null };
        }));
        const failedPhotoDownload = photoDownloads.find((result) => result.error);
        if (failedPhotoDownload) {
          photoDownloads.forEach((result) => {
            if (result.url) URL.revokeObjectURL(result.url);
          });
          throw failedPhotoDownload.error;
        }
        const remotePhotos = photoDownloads.map(({ photo, url }) => ({
          ...photo,
          url,
          cachedBlob: null,
          pending: false,
        }));
        const remoteIds = new Set(remotePhotos.map((photo) => photo.id));
        return [...remotePhotos, ...pendingPhotos.filter((photo) => !remoteIds.has(photo.id))]
          .sort((a, b) => (b.capturada_em ?? '').localeCompare(a.capturada_em ?? ''));
      } catch (error) {
        if (!isFalhaDeLigacao(error)) throw error;
        return pendingPhotos.sort((a, b) => (b.capturada_em ?? '').localeCompare(a.capturada_em ?? ''));
      }
    },
  });
  useEffect(() => {
    const urls = (query.data ?? [])
      .map((photo) => photo.url)
      .filter((url): url is string => typeof url === 'string');
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [query.data]);

  // React Query may retain the last successful response after connectivity is
  // lost. Hide submitted photos immediately; only unsent captures remain local.
  const safeData = query.data?.map((photo) => photo.pending ? photo : { ...photo, cachedBlob: null });
  return {
    ...query,
    isOnline,
    data: isOnline ? safeData : safeData ? filtrarFotosDisponiveisSemLigacao(safeData) : safeData,
  };
}

function getPosicao(): Promise<{ lat: number; lng: number } | null> {
  if (!('geolocation' in navigator)) return Promise.resolve(null);
  return new Promise((res) =>
    navigator.geolocation.getCurrentPosition(
      (p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => res(null),
      { timeout: 5000, maximumAge: 60000 },
    ),
  );
}


async function enviarFotografiaWorks(input: {
  file: File; photoId: string; actionId?: string; idempotencyKey?: string;
  visitaId?: string; ocorrenciaId?: string; legenda?: string | null;
  capturadaEm: string; latitude: number | null; longitude: number | null;
}) {
  const form = new FormData();
  form.append('file', input.file); form.append('photo_id', input.photoId);
  if (input.actionId) form.append('action_id', input.actionId);
  if (input.idempotencyKey) form.append('idempotency_key', input.idempotencyKey);
  if (input.visitaId) form.append('visita_id', input.visitaId);
  if (input.ocorrenciaId) form.append('ocorrencia_id', input.ocorrenciaId);
  if (input.legenda) form.append('legenda', input.legenda);
  form.append('capturada_em', input.capturadaEm);
  if (input.latitude !== null) form.append('latitude', String(input.latitude));
  if (input.longitude !== null) form.append('longitude', String(input.longitude));
  const { data, error } = await supabase.functions.invoke('upload-works-photo', { body: form });
  if (error) throw error;
  return data as { id: string; security_status: 'clean' };
}
type CampoPhotoAttempt = {
  photoId: string;
  idempotencyKey: string;
  storagePath: string;
  capturedAt: string;
  latitude: number | null;
  longitude: number | null;
};

const CAMPO_PHOTO_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Campo and Office captures use the same server-side quarantine, antimalware
 * scan and atomic photo registration. Offline captures retain their photo ID
 * and Campo idempotency key across reloads and retries.
 */
export function useUploadFotoCampo() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const attempts = useRef(new WeakMap<File, Map<string, CampoPhotoAttempt>>());

  return useMutation({
    mutationFn: async ({
      file, workspaceId, acaoId, obraId, visitaId, ocorrenciaId, legenda,
    }: {
      file: File;
      workspaceId: string;
      acaoId: string;
      obraId: string;
      visitaId?: string;
      ocorrenciaId?: string;
      legenda?: string;
    }) => {
      if (!workspaceId || !user?.id) throw new Error('Sem contexto autorizado de workspace ou sessão válida.');
      if (!acaoId || !obraId) throw new Error('A fotografia tem de estar ligada a uma acção e obra.');
      if ((visitaId ? 1 : 0) + (ocorrenciaId ? 1 : 0) !== 1) {
        throw new Error('Associe a fotografia a uma visita ou ocorrência.');
      }
      const extension = CAMPO_PHOTO_MIME[file.type];
      if (!extension) throw new Error('Formato não permitido. Utilize JPEG, PNG ou WebP.');
      if (file.size <= 0 || file.size > MAX) throw new Error('A fotografia tem de ter até 20 MB.');

      const signature = JSON.stringify({
        workspaceId, obraId, acaoId, visitaId: visitaId ?? null,
        ocorrenciaId: ocorrenciaId ?? null, legenda: legenda?.trim() || null,
      });
      let fileAttempts = attempts.current.get(file);
      if (!fileAttempts) {
        fileAttempts = new Map<string, CampoPhotoAttempt>();
        attempts.current.set(file, fileAttempts);
      }
      let attempt = fileAttempts.get(signature);
      if (!attempt) {
        const photoId = crypto.randomUUID();
        const pos = await getPosicao();
        attempt = {
          photoId,
          idempotencyKey: crypto.randomUUID(),
          storagePath: workspaceId + '/' + obraId + '/' + photoId + '/' + photoId + '/' +
            (file.name.normalize('NFKC').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'fotografia'),
          capturedAt: new Date().toISOString(),
          latitude: pos?.lat ?? null,
          longitude: pos?.lng ?? null,
        };
        fileAttempts.set(signature, attempt);
      }
      const queueCampoPhoto = async () => {
        await guardarOperacaoOffline(criarOperacaoOffline({
          id: attempt!.photoId,
          userId: user.id,
          workspaceId,
          entity: 'foto',
          payload: {
            photoId: attempt!.photoId,
            file,
            fileName: file.name,
            campoActionId: acaoId,
            obraId,
            storagePath: attempt!.storagePath,
            idempotencyKey: attempt!.idempotencyKey,
            visitaId: visitaId ?? null,
            ocorrenciaId: ocorrenciaId ?? null,
            legenda: legenda?.trim() || null,
            capturadaEm: attempt!.capturedAt,
            latitude: attempt!.latitude,
            longitude: attempt!.longitude,
          },
        }));
        fileAttempts!.delete(signature);
        if (fileAttempts!.size === 0) attempts.current.delete(file);
        window.dispatchEvent(new Event('fkt:offline-queue-changed'));
        return { queued: true as const };
      };

      if (!navigator.onLine) return queueCampoPhoto();

      try {
        const result = await enviarFotografiaWorks({
          file, photoId: attempt.photoId, actionId: acaoId, idempotencyKey: attempt.idempotencyKey,
          visitaId, ocorrenciaId, legenda: legenda?.trim() || null,
          capturadaEm: attempt.capturedAt, latitude: attempt.latitude, longitude: attempt.longitude,
        });
        fileAttempts.delete(signature);
        if (fileAttempts.size === 0) attempts.current.delete(file);
        return { queued: false as const, id: result.id, storagePath: attempt.storagePath };
      } catch (error) {
        if (isFalhaDeLigacao(error)) return queueCampoPhoto();
        throw error;
      }
    },
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['obras_fotos'] });
      toast({
        title: result.queued ? 'Fotografia guardada no dispositivo' : 'Fotografia submetida',
        description: result.queued
          ? 'Ficou pendente e será enviada quando a ligação e a autorização forem confirmadas.'
          : 'A fotografia ficou associada à acção e ao respectivo registo.',
      });
    },
    onError: (error: Error) => toast({
      title: 'A fotografia não foi submetida',
      description: error.message,
      variant: 'destructive',
    }),
  });
}


export function useUploadFoto() {
  const ws = useObrasWorkspace();
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, visitaId, ocorrenciaId, legenda }: { file: File; visitaId?: string; ocorrenciaId?: string; legenda?: string }) => {
      if (!ws || !user?.id) throw new Error('Sem espaço de trabalho ou sessão válida');
      if (!CAMPO_PHOTO_MIME[file.type]) throw new Error('Formato não permitido. Utilize JPEG, PNG ou WebP.');
      if (file.size <= 0 || file.size > MAX) throw new Error('A foto tem de ter conteúdo e não pode exceder 20 MB.');
      if ((visitaId ? 1 : 0) + (ocorrenciaId ? 1 : 0) !== 1) {
        throw new Error('Associe a fotografia a uma visita ou ocorrência.');
      }
      const pos = await getPosicao();
      const id = crypto.randomUUID();
      const capturedAt = new Date().toISOString();
      const metadata = {
        id, workspace_id: ws, visita_id: visitaId ?? null, ocorrencia_id: ocorrenciaId ?? null,
        legenda: legenda || null, capturada_em: capturedAt, latitude: pos?.lat ?? null, longitude: pos?.lng ?? null,
      };
      if (!navigator.onLine) {
        await guardarOperacaoOffline(criarOperacaoOffline({
          id, userId: user.id, workspaceId: ws, entity: 'foto',
          payload: { ...metadata, photoId: id, file, fileName: file.name, visitaId: visitaId ?? null, ocorrenciaId: ocorrenciaId ?? null, legenda: legenda ?? null, capturadaEm: capturedAt },
        }));
        return { queued: true };
      }
      try {
        await enviarFotografiaWorks({
          file, photoId: id, visitaId, ocorrenciaId, legenda: legenda ?? null,
          capturadaEm: capturedAt, latitude: pos?.lat ?? null, longitude: pos?.lng ?? null,
        });
        return { queued: false };
      } catch (error) {
        if (!isFalhaDeLigacao(error)) throw error;
        await guardarOperacaoOffline(criarOperacaoOffline({
          id, userId: user.id, workspaceId: ws, entity: 'foto',
          payload: { ...metadata, photoId: id, file, fileName: file.name, visitaId: visitaId ?? null, ocorrenciaId: ocorrenciaId ?? null, legenda: legenda ?? null, capturadaEm: capturedAt },
        }));
        return { queued: true };
      }
    },
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['obras_fotos'] });
      toast({ title: result?.queued ? 'Foto guardada no dispositivo' : 'Foto guardada', description: result?.queued ? 'Será enviada quando recuperar a ligação.' : undefined });
    },
    onError: (e: Error) => toast({ title: 'A foto não foi guardada', description: e.message, variant: 'destructive' }),
  });
}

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
        console.warn('Não foi possível limpar a cache antiga de fotografias.', cacheError);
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
        console.warn('Não foi possível limpar a cache antiga de fotografias.', cacheError);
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
          const { data: blob, error } = await supabase.storage.from('obras-fotos').download(photo.storage_path);
          if (error) return { photo, url: null as string | null, error };
          if (!blob) return { photo, url: null as string | null, error: new Error('O Storage não devolveu o ficheiro.') };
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
 * Campo upload is intentionally online-only. The Storage object is uploaded
 * first; the idempotent RPC then commits its metadata and action association.
 * A retry with the same File object reuses the same object path and key.
 */
export function useUploadFotoCampo() {
  const ws = useObrasWorkspace();
  const { user } = useAuth();
  const qc = useQueryClient();
  const attempts = useRef(new WeakMap<File, CampoPhotoAttempt>());

  return useMutation({
    mutationFn: async ({
      file, acaoId, obraId, visitaId, ocorrenciaId, legenda,
    }: {
      file: File;
      acaoId: string;
      obraId: string;
      visitaId?: string;
      ocorrenciaId?: string;
      legenda?: string;
    }) => {
      if (!ws || !user?.id) throw new Error('Sem espaço de trabalho ou sessão válida.');
      if (!navigator.onLine) throw new Error('A fotografia só pode ser submetida com ligação à Internet. A captura local não foi marcada como enviada.');
      if (!acaoId || !obraId) throw new Error('A fotografia tem de estar ligada a uma acção e obra.');
      if ((visitaId ? 1 : 0) + (ocorrenciaId ? 1 : 0) !== 1) {
        throw new Error('Associe a fotografia a uma visita ou ocorrência.');
      }
      const extension = CAMPO_PHOTO_MIME[file.type];
      if (!extension) throw new Error('Formato não permitido. Utilize JPEG, PNG ou WebP.');
      if (file.size <= 0 || file.size > MAX) throw new Error('A fotografia tem de ter até 20 MB.');

      let attempt = attempts.current.get(file);
      if (!attempt) {
        const photoId = crypto.randomUUID();
        const pos = await getPosicao();
        attempt = {
          photoId,
          idempotencyKey: crypto.randomUUID(),
          storagePath: ws + '/' + obraId + '/' + acaoId + '/' + photoId + '.' + extension,
          capturedAt: new Date().toISOString(),
          latitude: pos?.lat ?? null,
          longitude: pos?.lng ?? null,
        };
        attempts.current.set(file, attempt);
      }
      const { error: uploadError } = await supabase.storage.from('obras-fotos').upload(
        attempt.storagePath,
        file,
        { contentType: file.type, upsert: false },
      );
      if (uploadError && !/already exists|duplicate/i.test(uploadError.message)) {
        throw uploadError;
      }

      const { data, error } = await supabase.rpc('obras_campo_registar_fotografia', {
        p_acao_id: acaoId,
        p_photo_id: attempt.photoId,
        p_visita_id: visitaId ?? null,
        p_ocorrencia_id: ocorrenciaId ?? null,
        p_storage_path: attempt.storagePath,
        p_idempotency_key: attempt.idempotencyKey,
        p_legenda: legenda?.trim() || null,
        p_capturada_em: attempt.capturedAt,
        p_latitude: attempt.latitude,
        p_longitude: attempt.longitude,
      });
      if (error) throw error;
      attempts.current.delete(file);
      return { id: data, storagePath: attempt.storagePath };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['obras_fotos'] });
      toast({ title: 'Fotografia submetida', description: 'A fotografia ficou associada à acção e ao respectivo registo.' });
    },
    onError: (error: Error) => toast({
      title: 'A fotografia não foi submetida',
      description: error.message,
      variant: 'destructive',
    }),
  });
}


type CampoPhotoAttempt = {
  photoId: string;
  idempotencyKey: string;
  storagePath: string;
  capturedAt: string;
};

const CAMPO_PHOTO_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Upload first, then idempotent metadata finalization. Retries reuse the same File identity. */
export function useUploadFotoCampo() {
  const ws = useObrasWorkspace();
  const { user } = useAuth();
  const qc = useQueryClient();
  const attempts = useRef(new WeakMap<File, CampoPhotoAttempt>());

  return useMutation({
    mutationFn: async ({
      file, acaoId, obraId, visitaId, ocorrenciaId, legenda,
    }: {
      file: File;
      acaoId: string;
      obraId: string;
      visitaId?: string;
      ocorrenciaId?: string;
      legenda?: string;
    }) => {
      if (!ws || !user?.id) throw new Error('Sem espaço de trabalho ou sessão válida.');
      if (!navigator.onLine) throw new Error('A fotografia só pode ser submetida com ligação à Internet.');
      if (!acaoId || !obraId) throw new Error('A fotografia tem de estar ligada a uma acção e obra.');
      if ((visitaId ? 1 : 0) + (ocorrenciaId ? 1 : 0) !== 1) throw new Error('Associe a fotografia a uma visita ou ocorrência.');
      const extension = CAMPO_PHOTO_MIME[file.type];
      if (!extension) throw new Error('Formato não permitido. Utilize JPEG, PNG ou WebP.');
      if (file.size <= 0 || file.size > MAX) throw new Error('A fotografia tem de ter até 20 MB.');

      let attempt = attempts.current.get(file);
      if (!attempt) {
        const photoId = crypto.randomUUID();
        attempt = {
          photoId,
          idempotencyKey: crypto.randomUUID(),
          storagePath: ws + '/' + obraId + '/' + acaoId + '/' + photoId + '.' + extension,
          capturedAt: new Date().toISOString(),
        };
        attempts.current.set(file, attempt);
      }

      const pos = await getPosicao();
      const { error: uploadError } = await supabase.storage.from('obras-fotos').upload(
        attempt.storagePath, file, { contentType: file.type, upsert: false },
      );
      if (uploadError && !/already exists|duplicate/i.test(uploadError.message)) throw uploadError;

      const { data, error } = await supabase.rpc('obras_campo_registar_fotografia', {
        p_acao_id: acaoId,
        p_photo_id: attempt.photoId,
        p_visita_id: visitaId ?? null,
        p_ocorrencia_id: ocorrenciaId ?? null,
        p_storage_path: attempt.storagePath,
        p_idempotency_key: attempt.idempotencyKey,
        p_legenda: legenda?.trim() || null,
        p_capturada_em: attempt.capturedAt,
        p_latitude: pos?.lat ?? null,
        p_longitude: pos?.lng ?? null,
      });
      if (error) throw error;
      attempts.current.delete(file);
      return { id: data, storagePath: attempt.storagePath };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['obras_fotos'] });
      toast({ title: 'Fotografia submetida', description: 'A fotografia ficou associada à acção e ao respectivo registo.' });
    },
    onError: (error: Error) => toast({
      title: 'A fotografia não foi submetida', description: error.message, variant: 'destructive',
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
      if (!file.type.startsWith('image/')) throw new Error('O ficheiro tem de ser uma imagem');
      if (file.size > MAX) throw new Error('A foto excede 20 MB');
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
          payload: { ...metadata, photoId: id, file, visitaId: visitaId ?? null, ocorrenciaId: ocorrenciaId ?? null, legenda: legenda ?? null, capturadaEm: capturedAt },
        }));
        return { queued: true };
      }
      const ext = file.name.split('.').pop() || 'jpg';
      const storagePath = ws + '/' + id + '.' + ext;
      const { error: upErr } = await supabase.storage.from('obras-fotos').upload(storagePath, file, { contentType: file.type });
      if (upErr) {
        if (!isFalhaDeLigacao(upErr)) throw upErr;
        await guardarOperacaoOffline(criarOperacaoOffline({
          id, userId: user.id, workspaceId: ws, entity: 'foto',
          payload: { ...metadata, photoId: id, file, visitaId: visitaId ?? null, ocorrenciaId: ocorrenciaId ?? null, legenda: legenda ?? null, capturadaEm: capturedAt },
        }));
        return { queued: true };
      }
      const { error } = await supabase.from('obras_fotos').insert({ ...metadata, storage_path: storagePath });
      if (error) {
        if (isFalhaDeLigacao(error)) {
          await guardarOperacaoOffline(criarOperacaoOffline({
            id, userId: user.id, workspaceId: ws, entity: 'foto',
            payload: { ...metadata, photoId: id, file, visitaId: visitaId ?? null, ocorrenciaId: ocorrenciaId ?? null, legenda: legenda ?? null, capturadaEm: capturedAt },
          }));
          return { queued: true };
        }
        await supabase.storage.from('obras-fotos').remove([storagePath]);
        throw error;
      }
      return { queued: false };
    },
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['obras_fotos'] });
      toast({ title: result?.queued ? 'Foto guardada no dispositivo' : 'Foto guardada', description: result?.queued ? 'Será enviada quando recuperar a ligação.' : undefined });
    },
    onError: (e: Error) => toast({ title: 'A foto não foi guardada', description: e.message, variant: 'destructive' }),
  });
}

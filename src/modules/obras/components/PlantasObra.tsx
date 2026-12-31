import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, MapPin, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';

type Props = { obraId: string; workspaceId: string; canWrite: boolean };
type Drawing = { id: string; titulo: string; categoria: string; codigo_desenho: string | null };
type Version = { id: string; documento_id: string; numero_versao: number; revisao: string | null; nome_ficheiro: string; mime_type: string; storage_path: string; created_at: string };
type Occurrence = { id: string; titulo: string; estado: string };
type Marker = { id: string; documento_versao_id: string; ocorrencia_id: string; pagina: number; tipo_geometria: 'ponto' | 'area'; x: number; y: number; largura: number | null; altura: number | null; etiqueta: string | null };
const BUCKET = 'obras-documentos';
const client = supabase as any;
const EMPTY_VERSIONS: Version[] = [];

export function PlantasObra({ obraId, workspaceId, canWrite }: Props) {
  const queryClient = useQueryClient();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);
  const [documentId, setDocumentId] = useState('');
  const [versionId, setVersionId] = useState('');
  const [occurrenceId, setOccurrenceId] = useState('');
  const [pageNumber, setPageNumber] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [imageUrl, setImageUrl] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [placingMarker, setPlacingMarker] = useState(false);
  const [markerGeometry, setMarkerGeometry] = useState<'ponto' | 'area'>('ponto');
  const [areaStart, setAreaStart] = useState<{ x: number; y: number } | null>(null);
  const [draftArea, setDraftArea] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['works-drawing-markers', workspaceId, obraId],
    enabled: !!workspaceId && !!obraId,
    queryFn: async () => {
      const [documents, versions, occurrences, markers] = await Promise.all([
        supabase.from('obras_documentos').select('id,titulo,categoria,codigo_desenho').eq('workspace_id', workspaceId).eq('obra_id', obraId).eq('categoria', 'desenho_tecnico').order('created_at', { ascending: false }),
        client.from('obras_documento_versoes').select('id,documento_id,numero_versao,revisao,nome_ficheiro,mime_type,storage_path,created_at').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('numero_versao', { ascending: false }),
        client.from('obras_ocorrencias').select('id,titulo,estado').eq('workspace_id', workspaceId).eq('obra_id', obraId).order('created_at', { ascending: false }),
        client.from('obras_planta_marcacoes').select('*').eq('workspace_id', workspaceId).eq('obra_id', obraId),
      ]);
      for (const result of [documents, versions, occurrences, markers]) if (result.error) throw result.error;
      return {
        documents: (documents.data ?? []) as Drawing[],
        versions: (versions.data ?? []) as Version[],
        occurrences: (occurrences.data ?? []) as Occurrence[],
        markers: (markers.data ?? []) as Marker[],
      };
    },
  });

  const documents = data?.documents ?? [];
  const versions = data?.versions ?? EMPTY_VERSIONS;
  const occurrences = data?.occurrences ?? [];
  const markers = data?.markers ?? [];
  const selectedDocument = documents.find((item) => item.id === documentId) ?? documents[0];
  const documentVersions = useMemo(
    () => versions.filter((item) => item.documento_id === selectedDocument?.id),
    [versions, selectedDocument?.id],
  );
  const selectedVersion = documentVersions.find((item) => item.id === versionId) ?? documentVersions[0];
  const visibleMarkers = markers.filter((marker) => marker.documento_versao_id === selectedVersion?.id && marker.pagina === pageNumber);

  useEffect(() => {
    if (!selectedDocument) return;
    if (documentId !== selectedDocument.id) setDocumentId(selectedDocument.id);
  }, [selectedDocument, documentId]);

  useEffect(() => {
    if (!selectedVersion) return;
    if (versionId !== selectedVersion.id) setVersionId(selectedVersion.id);
  }, [selectedVersion, versionId]);

  useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel: () => void } | undefined;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- PDF.js page proxy is supplied by its dynamically loaded runtime.
    let pdfDocument: { getPage: (page: number) => Promise<any>; numPages: number; destroy: () => Promise<void> } | undefined;
    let nextImageUrl = '';
    const canvas = canvasRef.current;

    async function render() {
      if (!selectedVersion || !canvas) return;
      setLoadingPreview(true);
      setImageUrl('');
      try {
        const { data: file, error } = await supabase.storage.from(BUCKET).download(selectedVersion.storage_path);
        if (error) throw error;
        if (!file) throw new Error('O Storage não devolveu o ficheiro.');
        if (cancelled) return;

        if (selectedVersion.mime_type === 'application/pdf') {
          const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
          pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.mjs', import.meta.url).toString();
          pdfDocument = await pdfjs.getDocument({
            data: new Uint8Array(await file.arrayBuffer()),
            isEvalSupported: false,
            useWorkerFetch: false,
          }).promise;
          if (cancelled) return;
          setPageCount(pdfDocument.numPages);
          const page = await pdfDocument.getPage(Math.min(pageNumber, pdfDocument.numPages));
          const viewport = page.getViewport({ scale: 1.5 });
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Não foi possível preparar o visualizador.');
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          renderTask = page.render({ canvasContext: context, viewport });
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- PDF.js render task is dynamically loaded.
          await (renderTask as any).promise;
          if (cancelled) return;
        } else if (selectedVersion.mime_type.startsWith('image/')) {
          nextImageUrl = URL.createObjectURL(file);
          setImageUrl(nextImageUrl);
          setPageCount(1);
          canvas.width = 0;
          canvas.height = 0;
        } else {
          throw new Error('A pré-visualização de plantas suporta PDF e imagens JPG/PNG.');
        }
      } catch (error) {
        if (!cancelled) toast({
          title: 'Não foi possível abrir a planta',
          description: error instanceof Error ? error.message : 'Erro ao carregar o ficheiro.',
          variant: 'destructive',
        });
      } finally {
        if (!cancelled) setLoadingPreview(false);
      }
    }

    void render();
    return () => {
      cancelled = true;
      renderTask?.cancel();
      if (nextImageUrl) URL.revokeObjectURL(nextImageUrl);
      if (pdfDocument) void pdfDocument.destroy();
    };
  }, [selectedVersion, pageNumber]);

  const saveMarker = async (geometry: 'ponto' | 'area', x: number, y: number, width?: number, height?: number) => {
    if (!canWrite || !selectedVersion || !occurrenceId) return;
    const { error } = await supabase.from('obras_planta_marcacoes').insert({
      workspace_id: workspaceId,
      obra_id: obraId,
      documento_versao_id: selectedVersion.id,
      ocorrencia_id: occurrenceId,
      pagina: pageNumber,
      tipo_geometria: geometry,
      x,
      y,
      ...(geometry === 'area' ? { largura: width, altura: height } : {}),
    });
    if (error) {
      toast({ title: 'Não foi possível marcar a planta', description: error.message, variant: 'destructive' });
      return;
    }
    setPlacingMarker(false);
    setAreaStart(null);
    setDraftArea(null);
    await queryClient.invalidateQueries({ queryKey: ['works-drawing-markers', workspaceId, obraId] });
    toast({ title: geometry === 'area' ? 'Área associada à ocorrência' : 'Localização associada à ocorrência' });
  };

  const getNormalizedPoint = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = viewerRef.current!.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
    };
  };

  const addMarker = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!placingMarker || markerGeometry !== 'ponto' || !canWrite || !selectedVersion || !occurrenceId || !viewerRef.current) return;
    const rect = viewerRef.current.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    void saveMarker('ponto', x, y);
  };

  const startArea = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!placingMarker || markerGeometry !== 'area' || !canWrite || !selectedVersion || !occurrenceId || !viewerRef.current) return;
    if ((event.target as HTMLElement).closest('a, button')) return;
    const point = getNormalizedPoint(event);
    setAreaStart(point);
    setDraftArea({ x: point.x, y: point.y, width: 0, height: 0 });
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const updateArea = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!areaStart || !viewerRef.current) return;
    const point = getNormalizedPoint(event);
    setDraftArea({
      x: Math.min(areaStart.x, point.x),
      y: Math.min(areaStart.y, point.y),
      width: Math.abs(point.x - areaStart.x),
      height: Math.abs(point.y - areaStart.y),
    });
  };

  const finishArea = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!areaStart || !viewerRef.current) return;
    const point = getNormalizedPoint(event);
    const x = Math.min(areaStart.x, point.x);
    const y = Math.min(areaStart.y, point.y);
    const width = Math.abs(point.x - areaStart.x);
    const height = Math.abs(point.y - areaStart.y);
    setAreaStart(null);
    setDraftArea(null);
    if (width < 0.005 || height < 0.005) {
      toast({ title: 'Área demasiado pequena', description: 'Arraste para delimitar uma área visível na planta.', variant: 'destructive' });
      return;
    }
    void saveMarker('area', x, y, width, height);
  };

  const removeMarker = async (markerId: string) => {
    const { error } = await supabase.from('obras_planta_marcacoes').delete().eq('id', markerId).eq('workspace_id', workspaceId).eq('obra_id', obraId);
    if (error) {
      toast({ title: 'Não foi possível remover a marcação', description: error.message, variant: 'destructive' });
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ['works-drawing-markers', workspaceId, obraId] });
  };

  if (isLoading) return <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />A carregar plantas…</div>;
  if (isError) return <div className="flex flex-wrap items-center gap-2 text-sm" role="alert"><span className="text-destructive">Não foi possível carregar as plantas e respectivas marcações.</span><Button type="button" size="sm" variant="outline" onClick={() => void refetch()}>Tentar novamente</Button></div>;
  if (!documents.length) return <p className="text-sm text-muted-foreground">Ainda não existem desenhos técnicos arquivados nesta obra. Arquive primeiro um PDF ou uma imagem na secção Documentos.</p>;

  return (
    <section className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="works-drawing-select">Desenho</Label>
          <select id="works-drawing-select" value={selectedDocument?.id ?? ''} onChange={(event) => { setDocumentId(event.target.value); setVersionId(''); setPageNumber(1); }} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
            {documents.map((document) => <option key={document.id} value={document.id}>{document.codigo_desenho ? document.codigo_desenho + ' · ' : ''}{document.titulo}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="works-drawing-version">Revisão</Label>
          <select id="works-drawing-version" value={selectedVersion?.id ?? ''} onChange={(event) => { setVersionId(event.target.value); setPageNumber(1); }} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" disabled={!documentVersions.length}>
            {documentVersions.map((version) => <option key={version.id} value={version.id}>V{version.numero_versao}{version.revisao ? ' · Rev. ' + version.revisao : ''} · {new Date(version.created_at).toLocaleDateString('pt-PT')}</option>)}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-2">
        <p className="text-xs text-muted-foreground">As marcações ficam ligadas à revisão seleccionada; não transitam automaticamente para revisões posteriores.</p>
        {selectedVersion?.mime_type === 'application/pdf' && pageCount > 1 && (
          <div className="flex items-center gap-2 text-sm">
            <Button size="sm" variant="outline" disabled={pageNumber <= 1} onClick={() => setPageNumber((value) => Math.max(1, value - 1))}>Anterior</Button>
            <span>Página {pageNumber} de {pageCount}</span>
            <Button size="sm" variant="outline" disabled={pageNumber >= pageCount} onClick={() => setPageNumber((value) => Math.min(pageCount, value + 1))}>Seguinte</Button>
          </div>
        )}
      </div>

      {canWrite && (
        <div className="flex flex-wrap items-end gap-2 rounded-md border p-3">
          <div className="min-w-[180px] space-y-1">
            <Label htmlFor="works-marker-geometry">Tipo de localização</Label>
            <select id="works-marker-geometry" value={markerGeometry} onChange={(event) => setMarkerGeometry(event.target.value as 'ponto' | 'area')} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="ponto">Ponto</option>
              <option value="area">Área (arrastar)</option>
            </select>
          </div>
          <div className="min-w-[220px] flex-1 space-y-1">
            <Label htmlFor="works-marker-occurrence">Ocorrência a localizar</Label>
            <select id="works-marker-occurrence" value={occurrenceId} onChange={(event) => setOccurrenceId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="">Seleccione uma ocorrência</option>
              {occurrences.map((occurrence) => <option key={occurrence.id} value={occurrence.id}>{occurrence.titulo} · {occurrence.estado}</option>)}
            </select>
          </div>
          <Button type="button" size="sm" variant={placingMarker ? 'default' : 'outline'} disabled={!occurrenceId || !selectedVersion || loadingPreview} onClick={() => setPlacingMarker((value) => !value)}>
            <MapPin className="mr-1 h-4 w-4" />{placingMarker ? 'Cancelar marcação' : 'Marcar na planta'}
          </Button>
        </div>
      )}

      {placingMarker && <p className="text-sm text-primary">Clique no ponto da planta onde se encontra a ocorrência.</p>}

      <div ref={viewerRef} onClick={addMarker} onPointerDown={startArea} onPointerMove={updateArea} onPointerUp={finishArea} className={`relative mx-auto w-full max-w-5xl overflow-hidden rounded-md border bg-muted/20 ${placingMarker ? 'cursor-crosshair' : ''}`}>
        {loadingPreview && <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/70"><Loader2 className="h-6 w-6 animate-spin" /></div>}
        {imageUrl ? <img src={imageUrl} alt={selectedDocument?.titulo ?? 'Planta da obra'} className="block h-auto w-full" draggable={false} /> : <canvas ref={canvasRef} className="block h-auto w-full" aria-label="Pré-visualização da planta" />}
        {!loadingPreview && (imageUrl || (canvasRef.current && canvasRef.current.width > 0)) && (
          <div className="pointer-events-none absolute inset-0">
            {visibleMarkers.map((marker) => {
              const occurrence = occurrences.find((item) => item.id === marker.ocorrencia_id);
              const markerNumber = visibleMarkers.indexOf(marker) + 1;
              return marker.tipo_geometria === 'area' && marker.largura && marker.altura ? (
                <div key={marker.id} className="pointer-events-none absolute border-2 border-primary bg-primary/15" style={{ left: `${marker.x * 100}%`, top: `${marker.y * 100}%`, width: `${marker.largura * 100}%`, height: `${marker.altura * 100}%` }}>
                  <Link to={`/obras/${obraId}/ocorrencia/${marker.ocorrencia_id}`} onClick={(event) => event.stopPropagation()} title={occurrence?.titulo ?? 'Abrir ocorrência'} className="pointer-events-auto absolute -left-3 -top-3 flex h-7 min-w-7 items-center justify-center rounded-full border-2 border-background bg-primary px-2 text-xs font-semibold text-primary-foreground shadow-lg">{markerNumber}</Link>
                  {canWrite && <button type="button" aria-label="Remover marcação de área" onClick={(event) => { event.stopPropagation(); void removeMarker(marker.id); }} className="pointer-events-auto absolute -right-3 -top-3 inline-flex h-6 w-6 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow"><Trash2 className="h-3 w-3" /></button>}
                </div>
              ) : (
                <div key={marker.id} className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${marker.x * 100}%`, top: `${marker.y * 100}%` }}>
                  <Link to={`/obras/${obraId}/ocorrencia/${marker.ocorrencia_id}`} onClick={(event) => event.stopPropagation()} title={occurrence?.titulo ?? 'Abrir ocorrência'} className="flex h-7 min-w-7 items-center justify-center rounded-full border-2 border-background bg-primary px-2 text-xs font-semibold text-primary-foreground shadow-lg">{markerNumber}</Link>
                  {canWrite && <button type="button" aria-label="Remover marcação" onClick={(event) => { event.stopPropagation(); void removeMarker(marker.id); }} className="ml-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow"><Trash2 className="h-3 w-3" /></button>}
                </div>
              );
            })}
            {draftArea && <div className="pointer-events-none absolute border-2 border-dashed border-primary bg-primary/20" style={{ left: `${draftArea.x * 100}%`, top: `${draftArea.y * 100}%`, width: `${draftArea.width * 100}%`, height: `${draftArea.height * 100}%` }} />}
          </div>
        )}
      </div>

      <div className="space-y-1">
        <h3 className="text-sm font-semibold">Ocorrências localizadas nesta revisão</h3>
        {!visibleMarkers.length ? <p className="text-xs text-muted-foreground">Ainda não existem marcações nesta revisão.</p> : visibleMarkers.map((marker, index) => {
          const occurrence = occurrences.find((item) => item.id === marker.ocorrencia_id);
          return <div key={marker.id} className="flex items-center justify-between gap-2 text-sm"><Link className="text-primary hover:underline" to={`/obras/${obraId}/ocorrencia/${marker.ocorrencia_id}`}>{index + 1}. {occurrence?.titulo ?? 'Ocorrência indisponível'}</Link><span className="text-xs text-muted-foreground">{occurrence?.estado ?? ''}</span></div>;
        })}
      </div>
    </section>
  );
}

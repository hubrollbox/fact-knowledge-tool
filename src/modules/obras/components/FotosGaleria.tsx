import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Camera, Loader2, MapPin, ShieldAlert } from 'lucide-react';
import { useFotos, useUploadFoto } from '../hooks/useFotosObra';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

const SIGNED_PHOTO_URL_TTL_SECONDS = 300;

interface Props { visitaId?: string; ocorrenciaId?: string; canWrite: boolean }

type FotoVisivel = {
  id: string;
  legenda?: string | null;
  pending?: boolean;
};

export function FotosGaleria({ visitaId, ocorrenciaId, canWrite }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const { data: fotos, isLoading, isOnline } = useFotos({ visitaId, ocorrenciaId });
  const upload = useUploadFoto();
  const { isAdmin } = useWorkspaceRole();
  const queryClient = useQueryClient();
  const [localUrls, setLocalUrls] = useState<Record<string, string>>({});
  const [legenda, setLegenda] = useState('');
  const [uploadResumo, setUploadResumo] = useState<string | null>(null);
  const [uploadErros, setUploadErros] = useState<string[]>([]);
  const [fotoParaRemover, setFotoParaRemover] = useState<FotoVisivel | null>(null);
  const [motivoRemocao, setMotivoRemocao] = useState('');

  const removerFoto = useMutation({
    mutationFn: async ({ fotoId, motivo }: { fotoId: string; motivo: string }) => {
      const { error } = await supabase.rpc('works_remove_photo', {
        p_foto_id: fotoId,
        p_motivo: motivo.trim(),
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['obras_fotos'] });
      toast({ title: 'Fotografia marcada como removida', description: 'O ficheiro foi preservado e deixou de estar disponível para novos acessos na aplicação.' });
      setFotoParaRemover(null);
      setMotivoRemocao('');
    },
    onError: (error: Error) => {
      toast({ title: 'Não foi possível remover a fotografia', description: error.message, variant: 'destructive' });
    },
  });

  useEffect(() => {
    const urls: Record<string, string> = {};
    for (const photo of fotos ?? []) {
      if (photo.cachedBlob instanceof Blob) urls[photo.id] = URL.createObjectURL(photo.cachedBlob);
    }
    setLocalUrls(urls);
    return () => Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
  }, [fotos]);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const selected = Array.from(files);
    let guardadas = 0;
    let pendentes = 0;
    const erros: string[] = [];
    setUploadResumo(null);
    setUploadErros([]);
    for (const file of selected) {
      try {
        const result = await upload.mutateAsync({
          file, visitaId, ocorrenciaId, legenda: legenda.trim() || undefined,
        });
        if (result?.queued) pendentes += 1;
        else guardadas += 1;
      } catch {
        erros.push(file.name);
      }
    }
    const partes = [];
    if (guardadas) partes.push(guardadas + (guardadas === 1 ? ' fotografia guardada' : ' fotografias guardadas'));
    if (pendentes) partes.push(pendentes + (pendentes === 1 ? ' fotografia pendente de envio' : ' fotografias pendentes de envio'));
    setUploadResumo(partes.join(' · ') || null);
    setUploadErros(erros);
    if (ref.current) ref.current.value = '';
  };

  return (
    <div className="space-y-3">
      {canWrite && (
        <>
          <input ref={ref} type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
          <div className="max-w-xl space-y-2">
            <label htmlFor={`foto-legenda-${visitaId ?? ocorrenciaId}`} className="text-xs font-medium">Legenda das fotografias seleccionadas (opcional)</label>
            <Input id={`foto-legenda-${visitaId ?? ocorrenciaId}`} value={legenda} onChange={(e) => setLegenda(e.target.value)} placeholder="Ex.: Fissura junto ao vão da fachada norte" className="min-h-11" />
            <p className="text-[11px] text-muted-foreground">A mesma legenda será aplicada a todas as fotografias escolhidas nesta selecção.</p>
          </div>
          <Button size="sm" variant="outline" className="min-h-11" onClick={() => ref.current?.click()} disabled={upload.isPending}>
            {upload.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Camera className="h-4 w-4 mr-1" />}
            Adicionar foto
          </Button>
        </>
      )}
      {uploadResumo && <p role="status" className="text-xs text-muted-foreground">{uploadResumo}</p>}
      {uploadErros.length > 0 && <div role="alert" className="rounded-md border border-destructive/40 p-2 text-xs text-destructive">Não foi possível guardar: {uploadErros.join(', ')}. Pode voltar a seleccionar estas fotografias para tentar novamente.</div>}
      {!isOnline && <p className="text-xs text-muted-foreground">Sem ligação: as fotografias já submetidas não são apresentadas. As novas capturas pendentes continuam disponíveis neste dispositivo até serem enviadas.</p>}
      {isLoading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : !fotos?.length ? (
        <p className="text-sm text-muted-foreground">{isOnline ? 'Ainda não há fotos.' : 'Não existem capturas pendentes neste dispositivo.'}</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {fotos.map((f) => (
            <div key={f.id} className="overflow-hidden rounded-md border border-border bg-muted">
              {(f.url ?? localUrls[f.id]) && (f.pending
                ? <img src={f.url ?? localUrls[f.id]} alt={f.legenda ?? 'Foto de obra'} className="aspect-square w-full object-cover" loading="lazy" />
                : <a href={f.url ?? localUrls[f.id]} target="_blank" rel="noreferrer" aria-label="Abrir fotografia em tamanho completo">
                    <img src={f.url ?? localUrls[f.id]} alt={f.legenda ?? 'Foto de obra'} className="aspect-square w-full object-cover" loading="lazy" />
                  </a>)}
              <div className="space-y-1.5 p-1.5 text-[11px] text-muted-foreground">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  {f.pending && <Badge variant="outline">Por enviar</Badge>}
                  {f.legenda && <span className="font-medium text-foreground">{f.legenda}</span>}
                </div>
                {f.capturada_em && <div>{new Date(f.capturada_em).toLocaleString('pt-PT')}</div>}
                {f.latitude != null && <div className="flex items-center gap-1"><MapPin className="h-3 w-3" />{f.latitude.toFixed(5)}, {f.longitude?.toFixed(5)}</div>}
                {isAdmin && !f.pending && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 px-2 text-destructive hover:text-destructive"
                    onClick={() => { setFotoParaRemover(f); setMotivoRemocao(''); }}
                  >
                    <ShieldAlert className="mr-1 h-3.5 w-3.5" />
                    Remoção excepcional
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="text-[11px] text-muted-foreground">Quando autorizada, a app regista a hora e a localização da foto. Isto não constitui certificação.</p>

      <Dialog open={!!fotoParaRemover} onOpenChange={(open) => {
        if (!open && !removerFoto.isPending) {
          setFotoParaRemover(null);
          setMotivoRemocao('');
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remoção excepcional de fotografia</DialogTitle>
            <DialogDescription>
              A fotografia será marcada como removida e deixará de estar disponível para novos acessos na aplicação. O ficheiro original será preservado e a operação ficará registada no histórico. Um endereço de acesso já emitido pode continuar válido até expirar, no máximo durante cinco minutos.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label htmlFor="motivo-remocao-foto" className="text-sm font-medium">Motivo obrigatório</label>
            <Textarea
              id="motivo-remocao-foto"
              value={motivoRemocao}
              onChange={(e) => setMotivoRemocao(e.target.value)}
              placeholder="Indique o motivo concreto da remoção."
              maxLength={1000}
              rows={4}
            />
            <p className="text-xs text-muted-foreground">{motivoRemocao.trim().length}/1000 caracteres</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setFotoParaRemover(null)} disabled={removerFoto.isPending}>Cancelar</Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!fotoParaRemover || !motivoRemocao.trim() || removerFoto.isPending}
              onClick={() => fotoParaRemover && removerFoto.mutate({ fotoId: fotoParaRemover.id, motivo: motivoRemocao })}
            >
              {removerFoto.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirmar remoção
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

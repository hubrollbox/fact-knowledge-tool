import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, ImagePlus, Loader2, ExternalLink, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

type RecordKind = 'monitoring' | 'cleaning' | 'receipt' | 'receipt_item';
type RecordRow = { id: string; date?: string; observed_at?: string; performed_at?: string };
type EvidenceRow = {
  id: string;
  monitoring_record_id: string | null;
  cleaning_record_id: string | null;
  receipt_id: string | null;
  receipt_item_id: string | null;
  storage_path: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  uploaded_at: string;
};

type Props = {
  recordKind: RecordKind;
  records: RecordRow[];
  preferCamera?: boolean;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

function isTransportFailure(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /failed to fetch|networkerror|load failed|fetch failed|network request failed|timeout|connection/i.test(message);
}

export function InspectRecordEvidenceList({ recordKind, records, preferCamera = false }: Props) {
  const [evidence, setEvidence] = useState<EvidenceRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [busyRecordId, setBusyRecordId] = useState<string | null>(null);
  const [busyEvidenceId, setBusyEvidenceId] = useState<string | null>(null);
  const idsKey = records.map(record => record.id).filter(Boolean).join(',');
  const ids = useMemo(() => idsKey ? idsKey.split(',') : [], [idsKey]);

  const refresh = useCallback(async () => {
    if (!ids.length) {
      setEvidence([]);
      setLoadError(false);
      return;
    }
    setLoading(true);
    setLoadError(false);
    try {
      const recordColumn = ({ monitoring: 'monitoring_record_id', cleaning: 'cleaning_record_id', receipt: 'receipt_id', receipt_item: 'receipt_item_id' } as const)[recordKind];
      const { data, error } = await db.from('inspect_record_evidence')
        .select('id,monitoring_record_id,cleaning_record_id,receipt_id,receipt_item_id,storage_path,original_name,mime_type,size_bytes,uploaded_at')
        .eq('record_kind', recordKind)
        .in(recordColumn, ids)
        .order('uploaded_at', { ascending: true });
      if (error) throw error;
      const rows = (data ?? []) as EvidenceRow[];
      setEvidence(rows);
    } catch (error) {
      setLoadError(true);
      toast({ title: 'Não foi possível carregar as evidências', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [ids, recordKind]);

  useEffect(() => { void refresh(); }, [refresh]);
  const downloadEvidence = async (item: EvidenceRow) => {
    setBusyEvidenceId(item.id);
    try {
      const { data: file, error } = await db.functions.invoke('download-inspect-record-evidence', {
        body: { evidence_id: item.id },
        responseType: 'blob',
      });
      if (error) throw error;
      const objectUrl = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = item.original_name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      toast({
        title: isTransportFailure(error) ? 'Descarregamento interrompido' : 'Não foi possível descarregar a evidência',
        description: isTransportFailure(error)
          ? 'Verifique a ligação à Internet e tente descarregar novamente. O ficheiro original não é alterado.'
          : error instanceof Error ? error.message : 'Erro inesperado',
        variant: 'destructive',
      });
    } finally {
      setBusyEvidenceId(null);
    }
  };

  const upload = async (recordId: string, file?: File) => {
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type) || file.size < 1 || file.size > MAX_BYTES) {
      toast({ title: 'Ficheiro não permitido', description: 'Aceitam-se PDF, JPEG ou PNG até 10 MB.', variant: 'destructive' });
      return;
    }
    setBusyRecordId(recordId);
    try {
      const form = new FormData();
      form.append('record_kind', recordKind);
      form.append('record_id', recordId);
      form.append('file', file, file.name);
      const { error: uploadError } = await db.functions.invoke('upload-inspect-record-evidence', {
        body: form,
        headers: {
          'x-inspect-record-kind': recordKind,
          'x-inspect-record-id': recordId,
        },
      });
      if (uploadError) throw uploadError;
      await refresh();
      toast({ title: 'Evidência anexada' });
    } catch (error) {
      toast({
        title: isTransportFailure(error) ? 'Envio da evidência não confirmado' : 'Não foi possível anexar a evidência',
        description: isTransportFailure(error)
          ? 'A ligação foi interrompida. O ficheiro pode ter sido recebido; actualize a lista de evidências antes de repetir o envio.'
          : error instanceof Error ? error.message : 'Erro inesperado',
        variant: 'destructive',
      });
      if (isTransportFailure(error)) await refresh();
    } finally {
      setBusyRecordId(null);
    }
  };

  const evidenceFor = (recordId: string) => evidence.filter(item =>
    ({ monitoring: item.monitoring_record_id, cleaning: item.cleaning_record_id, receipt: item.receipt_id, receipt_item: item.receipt_item_id } as const)[recordKind] === recordId
  );

  if (records.length === 0) return null;

  return (
    <div className="mt-3 space-y-2 border-t pt-3">
      <p className="text-xs font-medium text-muted-foreground">Evidências dos registos</p>
      {loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/30 p-3">
          <p className="text-xs text-destructive">Não foi possível carregar a lista de evidências. A ausência de resultados não confirma que não existam ficheiros.</p>
          <Button type="button" size="sm" variant="outline" onClick={() => void refresh()} disabled={loading}>
            {loading ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-2 h-3.5 w-3.5" />}
            Tentar novamente
          </Button>
        </div>
      )}
      {loading && evidence.length === 0 && !loadError && <p className="text-xs text-muted-foreground">A carregar evidências…</p>}
      {records.map(record => {
        const items = evidenceFor(record.id);
        const date = record.date ?? (recordKind === 'monitoring' ? record.observed_at : recordKind === 'cleaning' ? record.performed_at : undefined);
        return (
          <div key={record.id} className="flex flex-wrap items-center gap-2 text-xs">
            <span className="min-w-0 flex-1 text-muted-foreground">{date ? new Date(date).toLocaleString('pt-PT') : record.id.slice(0, 8)}</span>
            {items.map(item => (
              <button key={item.id} type="button" onClick={() => void downloadEvidence(item)} disabled={busyEvidenceId !== null} className="inline-flex max-w-full items-center gap-1 rounded border px-2 py-1 hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50">
                {busyEvidenceId === item.id ? <Loader2 className="h-3 w-3 animate-spin" /> : item.mime_type === 'application/pdf' ? <FileText className="h-3 w-3 shrink-0" /> : <ImagePlus className="h-3 w-3 shrink-0" />}
                <span className="max-w-32 truncate">{item.original_name}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </button>
            ))}
            {preferCamera && (
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded border px-3 py-2 text-sm hover:bg-accent has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
                <ImagePlus className="h-4 w-4" />
                Tirar fotografia
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  capture="environment"
                  className="sr-only"
                  disabled={loading || busyRecordId !== null}
                  onChange={event => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    void upload(record.id, file);
                  }}
                />
              </label>
            )}
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded border px-3 py-2 text-sm hover:bg-accent has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
              {busyRecordId === record.id || loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <FileText className="h-3 w-3" />}
              {preferCamera ? 'Anexar ficheiro' : 'Anexar'}
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                className="sr-only"
                disabled={loading || busyRecordId !== null}
                onChange={event => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  void upload(record.id, file);
                }}
              />
            </label>
          </div>
        );
      })}
      <p className="text-[11px] text-muted-foreground">PDF, JPEG ou PNG · máximo 10 MB por ficheiro · ligações privadas temporárias</p>
    </div>
  );
}

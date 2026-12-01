import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, ImagePlus, Loader2, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

type RecordKind = 'monitoring' | 'cleaning';
type RecordRow = { id: string; observed_at?: string; performed_at?: string };
type EvidenceRow = {
  id: string;
  monitoring_record_id: string | null;
  cleaning_record_id: string | null;
  storage_path: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  uploaded_at: string;
};

type Props = {
  recordKind: RecordKind;
  records: RecordRow[];
  organisationId: string;
  establishmentId: string;
};

const db = supabase as any;
const BUCKET = 'inspect-evidencias';
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

function safeName(name: string) {
  return name.normalize('NFKC').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100) || 'evidencia';
}

export function InspectRecordEvidenceList({ recordKind, records, organisationId, establishmentId }: Props) {
  const { user } = useAuth();
  const [evidence, setEvidence] = useState<EvidenceRow[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [busyRecordId, setBusyRecordId] = useState<string | null>(null);
  const ids = useMemo(() => records.map(record => record.id).filter(Boolean), [records]);
  const idsKey = ids.join(',');

  const refresh = useCallback(async () => {
    if (!ids.length) {
      setEvidence([]);
      setUrls({});
      return;
    }
    setLoading(true);
    try {
      const recordColumn = recordKind === 'monitoring' ? 'monitoring_record_id' : 'cleaning_record_id';
      const { data, error } = await db.from('inspect_record_evidence')
        .select('id,monitoring_record_id,cleaning_record_id,storage_path,original_name,mime_type,size_bytes,uploaded_at')
        .eq('record_kind', recordKind)
        .in(recordColumn, ids)
        .order('uploaded_at', { ascending: true });
      if (error) throw error;
      const rows = (data ?? []) as EvidenceRow[];
      const signed = await Promise.all(rows.map(async row => {
        const { data: signedData, error: signedError } = await db.storage.from(BUCKET).createSignedUrl(row.storage_path, 3600);
        if (signedError) throw signedError;
        return [row.id, signedData.signedUrl] as const;
      }));
      setEvidence(rows);
      setUrls(Object.fromEntries(signed));
    } catch (error) {
      toast({ title: 'Não foi possível carregar as evidências', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [idsKey, recordKind]);

  useEffect(() => { void refresh(); }, [refresh]);

  const upload = async (recordId: string, file?: File) => {
    if (!file || !user?.id) return;
    if (!ALLOWED_TYPES.includes(file.type) || file.size < 1 || file.size > MAX_BYTES) {
      toast({ title: 'Ficheiro não permitido', description: 'Aceitam-se PDF, JPEG ou PNG até 10 MB.', variant: 'destructive' });
      return;
    }
    setBusyRecordId(recordId);
    const path = `${user.id}/${organisationId}/${establishmentId}/${recordKind}/${recordId}/${crypto.randomUUID()}-${safeName(file.name)}`;
    try {
      const { error: uploadError } = await db.storage.from(BUCKET).upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (uploadError) throw uploadError;
      const { error: registerError } = await db.rpc('inspect_register_record_evidence', {
        _record_kind: recordKind,
        _record_id: recordId,
        _storage_path: path,
        _original_name: file.name,
        _mime_type: file.type,
        _size_bytes: file.size,
      });
      if (registerError) {
        const { error: cleanupError } = await db.storage.from(BUCKET).remove([path]);
        if (cleanupError) console.error('Inspect evidence cleanup failed', cleanupError);
        throw registerError;
      }
      await refresh();
      toast({ title: 'Evidência anexada' });
    } catch (error) {
      toast({ title: 'Não foi possível anexar a evidência', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    } finally {
      setBusyRecordId(null);
    }
  };

  const evidenceFor = (recordId: string) => evidence.filter(item =>
    (recordKind === 'monitoring' ? item.monitoring_record_id : item.cleaning_record_id) === recordId
  );

  if (records.length === 0) return null;

  return (
    <div className="mt-3 space-y-2 border-t pt-3">
      <p className="text-xs font-medium text-muted-foreground">Evidências dos registos</p>
      {records.map(record => {
        const items = evidenceFor(record.id);
        const date = recordKind === 'monitoring' ? record.observed_at : record.performed_at;
        return (
          <div key={record.id} className="flex flex-wrap items-center gap-2 text-xs">
            <span className="min-w-0 flex-1 text-muted-foreground">{date ? new Date(date).toLocaleString('pt-PT') : record.id.slice(0, 8)}</span>
            {items.map(item => (
              <a key={item.id} href={urls[item.id]} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 rounded border px-2 py-1 hover:bg-accent">
                {item.mime_type === 'application/pdf' ? <FileText className="h-3 w-3 shrink-0" /> : <ImagePlus className="h-3 w-3 shrink-0" />}
                <span className="max-w-32 truncate">{item.original_name}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            ))}
            <label className="inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-1 hover:bg-accent has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
              {busyRecordId === record.id || loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <ImagePlus className="h-3 w-3" />}
              Anexar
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

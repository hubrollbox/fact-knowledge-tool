import { useState } from 'react';
import { Eye, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';

type CoreRecordType = 'entity' | 'project' | 'subject' | 'task';
type RecordReaderProps = { recordType: CoreRecordType; recordId: string; title: string };

const labels: Record<string, string> = {
  title: 'Título', name: 'Nome', description: 'Descrição', entity_type: 'Tipo',
  status: 'Estado', priority: 'Prioridade', reference_code: 'Referência',
  start_date: 'Data de início', due_date: 'Data-limite', email: 'Email',
  phone: 'Telefone', tax_id: 'NIF', address: 'Morada', notes: 'Notas',
  assigned_to: 'Responsável', created_at: 'Criado em', updated_at: 'Actualizado em',
};

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (Array.isArray(value)) return value.map(String).join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function CoreRecordReader({ recordType, recordId, title }: RecordReaderProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [record, setRecord] = useState<Record<string, unknown> | null>(null);

  const read = async () => {
    setOpen(true);
    setLoading(true);
    setError(null);
    setRecord(null);
    const rpc = supabase.rpc as unknown as (
      name: string,
      args: { _record_type: string; _record_id: string }
    ) => Promise<{ data: unknown; error: { message: string } | null }>;
    const { data, error: readError } = await rpc('fkt_core_read_record', {
      _record_type: recordType, _record_id: recordId,
    });
    if (readError) setError(readError.message);
    else if (data && typeof data === 'object' && !Array.isArray(data)) setRecord(data as Record<string, unknown>);
    else setError('O servidor não devolveu o registo.');
    setLoading(false);
  };

  return (
    <>
      <Button type="button" size="icon" variant="ghost" aria-label={'Consultar ' + title} onClick={() => void read()}>
        <Eye className="h-4 w-4" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>Consulta do registo guardado no FKT Core.</DialogDescription>
          </DialogHeader>
          {loading ? <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />A consultar o registo…</div>
            : error ? <p role="alert" className="py-4 text-sm text-destructive">Não foi possível consultar o registo: {error}</p>
            : record ? <dl className="grid gap-3 sm:grid-cols-2">
              {Object.entries(record).filter(([key]) => !['id', 'workspace_id', 'created_by'].includes(key)).map(([key, value]) => (
                <div key={key} className="min-w-0 space-y-1">
                  <dt className="text-xs font-medium text-muted-foreground">{labels[key] ?? key.replaceAll('_', ' ')}</dt>
                  <dd className="whitespace-pre-wrap break-words text-sm">{displayValue(value)}</dd>
                </div>
              ))}
            </dl> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

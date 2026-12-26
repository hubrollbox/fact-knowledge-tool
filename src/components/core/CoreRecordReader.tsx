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
  const [related, setRelated] = useState<Array<{ label: string; value: string }>>([]);
  const [relatedError, setRelatedError] = useState<string | null>(null);

  const loadRelated = async (value: Record<string, unknown>) => {
    const workspaceId = value.workspace_id;
    if (typeof workspaceId !== 'string') return;
    const entries: Array<{ label: string; value: string }> = [];
    const addNames = async (ids: string[], table: 'core_entities' | 'core_projects' | 'core_subjects' | 'core_tasks', field: 'name' | 'title', label: string) => {
      if (!ids.length) return;
      const uniqueIds = [...new Set(ids)];
      const { data, error: relationError } = await supabase.from(table).select(`id,${field}`).eq('workspace_id', workspaceId).in('id', uniqueIds);
      if (relationError) throw relationError;
      (data ?? []).forEach(item => entries.push({ label, value: String(item[field]) }));
    };

    if (recordType === 'project') {
      const { data, error: relationError } = await supabase.from('core_project_entities').select('entity_id').eq('workspace_id', workspaceId).eq('project_id', recordId);
      if (relationError) throw relationError;
      await addNames((data ?? []).map(item => item.entity_id), 'core_entities', 'name', 'Entidade');
    } else if (recordType === 'subject') {
      const [entityLinks, projectLinks, taskLinks] = await Promise.all([
        supabase.from('core_subject_entities').select('entity_id').eq('workspace_id', workspaceId).eq('subject_id', recordId),
        supabase.from('core_subject_projects').select('project_id').eq('workspace_id', workspaceId).eq('subject_id', recordId),
        supabase.from('core_subject_tasks').select('task_id').eq('workspace_id', workspaceId).eq('subject_id', recordId),
      ]);
      if (entityLinks.error || projectLinks.error || taskLinks.error) throw entityLinks.error ?? projectLinks.error ?? taskLinks.error;
      await Promise.all([
        addNames((entityLinks.data ?? []).map(item => item.entity_id), 'core_entities', 'name', 'Entidade'),
        addNames((projectLinks.data ?? []).map(item => item.project_id), 'core_projects', 'name', 'Projecto'),
        addNames((taskLinks.data ?? []).map(item => item.task_id), 'core_tasks', 'title', 'Tarefa'),
      ]);
    } else if (recordType === 'entity') {
      const [projectLinks, subjectLinks] = await Promise.all([
        supabase.from('core_project_entities').select('project_id').eq('workspace_id', workspaceId).eq('entity_id', recordId),
        supabase.from('core_subject_entities').select('subject_id').eq('workspace_id', workspaceId).eq('entity_id', recordId),
      ]);
      if (projectLinks.error || subjectLinks.error) throw projectLinks.error ?? subjectLinks.error;
      await Promise.all([
        addNames((projectLinks.data ?? []).map(item => item.project_id), 'core_projects', 'name', 'Projecto'),
        addNames((subjectLinks.data ?? []).map(item => item.subject_id), 'core_subjects', 'title', 'Assunto'),
      ]);
    } else if (recordType === 'task') {
      const { data, error: relationError } = await supabase.from('core_subject_tasks').select('subject_id').eq('workspace_id', workspaceId).eq('task_id', recordId);
      if (relationError) throw relationError;
      await addNames((data ?? []).map(item => item.subject_id), 'core_subjects', 'title', 'Assunto');
    }
    setRelated(entries);
  };

  const read = async () => {
    setOpen(true);
    setLoading(true);
    setError(null);
    setRecord(null);
    setRelated([]);
    setRelatedError(null);
    const rpc = supabase.rpc as unknown as (
      name: string,
      args: { _record_type: string; _record_id: string }
    ) => Promise<{ data: unknown; error: { message: string } | null }>;
    const { data, error: readError } = await rpc('fkt_core_read_record', {
      _record_type: recordType, _record_id: recordId,
    });
    if (readError) setError(readError.message);
    else if (data && typeof data === 'object' && !Array.isArray(data)) {
      const nextRecord = data as Record<string, unknown>;
      setRecord(nextRecord);
      try { await loadRelated(nextRecord); }
      catch (relationError) { setRelatedError(relationError instanceof Error ? relationError.message : 'Não foi possível carregar as relações.'); }
    } else setError('O servidor não devolveu o registo.');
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
                  <dt className="text-xs font-medium text-muted-foreground">{labels[key] ?? key.replace(/_/g, ' ')}</dt>
                  <dd className="whitespace-pre-wrap break-words text-sm">{displayValue(value)}</dd>
                </div>
              ))}
            </dl> : null}
          {!loading && record && <section className="mt-5 space-y-2 border-t pt-4">
            <h3 className="text-sm font-semibold">Registos relacionados</h3>
            {relatedError ? <p role="alert" className="text-sm text-destructive">Não foi possível carregar as relações: {relatedError}</p>
              : related.length ? <ul className="grid gap-2 sm:grid-cols-2">{related.map((item, index) => <li key={`${item.label}-${item.value}-${index}`} className="rounded-md bg-muted/50 px-3 py-2 text-sm"><span className="text-xs text-muted-foreground">{item.label}</span><p className="font-medium">{item.value}</p></li>)}</ul>
              : <p className="text-sm text-muted-foreground">Não existem registos relacionados.</p>}
          </section>}
        </DialogContent>
      </Dialog>
    </>
  );
}

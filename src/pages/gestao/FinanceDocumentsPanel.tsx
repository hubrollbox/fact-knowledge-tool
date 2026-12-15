import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, ExternalLink, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

type FinanceDocument = {
  id: string;
  workspace_id: string;
  item_id: string | null;
  transaction_id: string | null;
  storage_path: string;
  original_name: string;
  media_type: string;
  file_size: number;
  created_at: string;
};

type ParentRecord = { id: string; description: string; item_type?: string; transaction_type?: string };

export function FinanceDocumentsPanel({
  workspaceId,
  items,
  transactions,
}: {
  workspaceId: string;
  items: ParentRecord[];
  transactions: ParentRecord[];
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [recordKey, setRecordKey] = useState('');
  const [openingId, setOpeningId] = useState<string | null>(null);

  const permissionsQuery = useQuery({
    queryKey: ['finance-document-permissions', workspaceId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_finance_document_permissions', { _workspace_id: workspaceId });
      if (error) throw error;
      if (!data || data.length === 0) return { can_view: false, can_manage: false };
      return data[0] as { can_view: boolean; can_manage: boolean };
    },
  });
  const canView = !!permissionsQuery.data?.can_view;
  const canManage = !!permissionsQuery.data?.can_manage;
  const documentsQuery = useQuery({
    queryKey: ['finance-documents', workspaceId],
    enabled: canView,
    queryFn: async () => {
      const { data, error } = await supabase.from('finance_documents').select('*')
        .eq('workspace_id', workspaceId).order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as FinanceDocument[];
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!canManage) throw new Error('Não tem autorização para anexar documentos.');
      const [recordType, recordId] = recordKey.split(':');
      if (!recordType || !recordId) throw new Error('Seleccione primeiro um compromisso ou movimento.');
      const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
      if (!allowedTypes.includes(file.type) || file.size < 1 || file.size > 10 * 1024 * 1024) {
        throw new Error('Formato não permitido ou ficheiro superior a 10 MB. Utilize PDF, JPEG, PNG ou WEBP.');
      }
      const path = `${workspaceId}/${recordType}/${recordId}/${crypto.randomUUID()}`;
      const { error: uploadError } = await supabase.storage.from('fkt-finance-documents').upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (uploadError) throw uploadError;
      const { error: registerError } = await supabase.rpc('fkt_finance_register_document', {
        _workspace_id: workspaceId,
        _record_type: recordType,
        _record_id: recordId,
        _storage_path: path,
        _original_name: file.name,
        _media_type: file.type,
        _file_size: file.size,
        _checksum_sha256: null,
      });
      if (registerError) {
        await supabase.storage.from('fkt-finance-documents').remove([path]);
        throw registerError;
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['finance-documents', workspaceId] });
      toast({ title: 'Documento anexado.' });
    },
    onError: error => toast({ title: 'Não foi possível anexar o documento', description: error.message, variant: 'destructive' }),
  });

  const openDocument = async (document: FinanceDocument) => {
    setOpeningId(document.id);
    const { data, error } = await supabase.storage.from('fkt-finance-documents').createSignedUrl(document.storage_path, 60);
    setOpeningId(null);
    if (error || !data?.signedUrl) {
      toast({ title: 'Não foi possível abrir o documento', description: error?.message ?? 'Ligação indisponível.', variant: 'destructive' });
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  if (permissionsQuery.isLoading) return null;
  if (!canView && !canManage) return null;

  const records = [
    ...items.map(item => ({ key: `item:${item.id}`, label: `Compromisso · ${item.description}` })),
    ...transactions.map(tx => ({ key: `transaction:${tx.id}`, label: `Movimento · ${tx.description}` })),
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5" /> Documentos e anexos</CardTitle>
        <CardDescription>Anexos privados associados a compromissos ou movimentos financeiros. O acesso depende de uma permissão documental específica.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {canManage && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <select className="h-10 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm" value={recordKey} onChange={event => setRecordKey(event.target.value)}>
              <option value="">Associar a compromisso ou movimento…</option>
              {records.map(record => <option key={record.key} value={record.key}>{record.label}</option>)}
            </select>
            <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              <Upload className="h-4 w-4" /> Anexar ficheiro
              <input
                type="file"
                className="sr-only"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                disabled={!recordKey || uploadMutation.isPending}
                onChange={event => {
                  const file = event.target.files?.[0];
                  if (file) uploadMutation.mutate(file);
                  event.currentTarget.value = '';
                }}
              />
            </label>
          </div>
        )}
        {documentsQuery.isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar os documentos: {documentsQuery.error.message}</p>}
        {documentsQuery.isLoading && <p className="text-sm text-muted-foreground">A carregar documentos…</p>}
        {(documentsQuery.data ?? []).length === 0 && !documentsQuery.isLoading
          ? <p className="text-sm text-muted-foreground">Ainda não existem documentos associados.</p>
          : <div className="space-y-2">{(documentsQuery.data ?? []).map(document => (
            <div key={document.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{document.original_name}</p>
                <p className="text-xs text-muted-foreground">
                  {document.item_id ? 'Compromisso' : 'Movimento'} · {(document.file_size / 1024).toFixed(0)} KB · {new Date(document.created_at).toLocaleDateString('pt-PT')}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => openDocument(document)} disabled={openingId === document.id}>
                <ExternalLink className="mr-2 h-4 w-4" /> {openingId === document.id ? 'A abrir…' : 'Abrir'}
              </Button>
            </div>
          ))}</div>}
      </CardContent>
    </Card>
  );
}

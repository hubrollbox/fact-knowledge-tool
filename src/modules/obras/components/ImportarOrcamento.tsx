import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileUp, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/hooks/use-toast';

const BUCKET = 'obras-documentos';
const MAX_SIZE = 25 * 1024 * 1024;
const FORMATS = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
} as const;

type ImportFormat = keyof typeof FORMATS;

export function ImportarOrcamento({ obraId, workspaceId, canWrite }: {
  obraId: string;
  workspaceId: string;
  canWrite: boolean;
}) {
  const queryClient = useQueryClient();

  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (!canWrite) throw new Error('Não tem permissões para importar orçamentos.');
      if (!workspaceId || !obraId) throw new Error('Não foi possível identificar a obra e o espaço de trabalho.');
      const extension = file.name.toLowerCase().split('.').pop();
      if (extension !== 'xlsx' && extension !== 'pdf') {
        throw new Error('Formato não suportado. Seleccione um ficheiro .xlsx ou .pdf.');
      }
      const format = extension as ImportFormat;
      if (file.type && file.type !== FORMATS[format] && file.type !== 'application/octet-stream') {
        throw new Error('O tipo de ficheiro não corresponde à extensão seleccionada.');
      }
      if (file.size <= 0 || file.size > MAX_SIZE) {
        throw new Error('O ficheiro tem de ter conteúdo e não pode exceder 25 MB.');
      }

      const signature = new Uint8Array(await file.slice(0, 4).arrayBuffer());
      const validSignature = format === 'pdf'
        ? signature[0] === 0x25 && signature[1] === 0x50 && signature[2] === 0x44 && signature[3] === 0x46
        : signature[0] === 0x50 && signature[1] === 0x4b && signature[2] === 0x03 && signature[3] === 0x04;
      if (!validSignature) throw new Error('O conteúdo do ficheiro não corresponde a um PDF ou XLSX válido.');

      const documentId = crypto.randomUUID();
      const versionId = crypto.randomUUID();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${workspaceId}/${obraId}/${documentId}/${versionId}/${safeName}`;
      const uploaded = await supabase.storage.from(BUCKET).upload(path, file, {
        contentType: FORMATS[format],
        upsert: false,
      });
      if (uploaded.error) throw uploaded.error;

      let documentVersionCreated = false;
      try {
        const document = await supabase.from('obras_documentos').insert({
          id: documentId,
          workspace_id: workspaceId,
          obra_id: obraId,
          titulo: file.name,
          categoria: 'outro',
          notas: 'Original carregado para importação de orçamento.',
        });
        if (document.error) throw document.error;

        const version = await supabase.rpc('create_obras_documento_versao', {
          _documento_id: documentId,
          _storage_path: path,
          _nome_ficheiro: file.name,
          _mime_type: FORMATS[format],
          _tamanho_bytes: file.size,
        });
        if (version.error) throw version.error;
        if (!version.data) throw new Error('O arquivo documental não devolveu a versão criada.');
        documentVersionCreated = true;

        const imported = await supabase.from('obras_orcamento_importacoes').insert({
          workspace_id: workspaceId,
          obra_id: obraId,
          documento_versao_id: version.data,
          formato_origem: format,
          estado: 'recebido',
        });
        if (imported.error) throw imported.error;
      } catch (error) {
        // Once the document version exists, keep its original binary and metadata intact.
        // A failed import-row insert must not leave a document version pointing to a deleted object.
        if (!documentVersionCreated) {
          const removed = await supabase.storage.from(BUCKET).remove([path]);
          if (!removed.error) await supabase.from('obras_documentos').delete().eq('id', documentId);
        }
        throw error;
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['works-budgets', workspaceId, obraId] });
      void queryClient.invalidateQueries({ queryKey: ['works-budget-imports', workspaceId, obraId] });
      toast({
        title: 'Ficheiro original arquivado',
        description: 'O original ficou associado a um registo de importação. A extracção e validação ainda não estão disponíveis.',
      });
    },
    onError: (error: Error) => toast({
      title: 'Não foi possível carregar o orçamento',
      description: error.message,
      variant: 'destructive',
    }),
  });

  if (!canWrite) return null;

  return (
    <section className="space-y-2 rounded-md border border-border p-3">
      <div>
        <h3 className="text-sm font-semibold">Importar orçamento existente</h3>
        <p className="text-xs text-muted-foreground">
          Arquive o original em Excel (.xlsx) ou PDF, até 25 MB. Este passo não cria um orçamento nem extrai linhas.
        </p>
      </div>
      <form className="flex flex-col gap-2 sm:flex-row sm:items-center" onSubmit={(event) => {
        event.preventDefault();
        const input = event.currentTarget.elements.namedItem('budget-import-file') as HTMLInputElement;
        const file = input.files?.[0];
        if (file) upload.mutate(file);
      }}>
        <Input
          name="budget-import-file"
          type="file"
          accept=".xlsx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          required
          disabled={upload.isPending}
        />
        <Button type="submit" size="sm" disabled={upload.isPending}>
          {upload.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}
          {upload.isPending ? 'A arquivar…' : 'Arquivar original'}
        </Button>
      </form>
    </section>
  );
}

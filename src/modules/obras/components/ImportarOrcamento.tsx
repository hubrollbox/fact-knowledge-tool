import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { FileUp, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { extractXlsxPreview, type XlsxPreview } from '../utils/extractXlsxPreview';
import { validateImportedBudgetRows } from '../utils/validateImportedBudgetRows';

const BUCKET = 'obras-documentos';
const MAX_SIZE = 25 * 1024 * 1024;
const FORMATS = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
} as const;

type ImportFormat = keyof typeof FORMATS;
type ImportField = 'descricao' | 'quantidade' | 'unidade' | 'preco_unitario' | 'subtotal' | 'rubrica' | 'modo_iva' | 'taxa_iva';
const IMPORT_FIELDS: Array<{ key: ImportField; label: string }> = [
  { key: 'descricao', label: 'Descrição' },
  { key: 'quantidade', label: 'Quantidade' },
  { key: 'unidade', label: 'Unidade' },
  { key: 'preco_unitario', label: 'Preço unitário' },
  { key: 'subtotal', label: 'Subtotal' },
  { key: 'rubrica', label: 'Rubrica' },
  { key: 'modo_iva', label: 'Modo de IVA (incluído/excluído)' },
  { key: 'taxa_iva', label: 'Taxa de IVA' },
];

export function ImportarOrcamento({ obraId, workspaceId, canWrite }: {
  obraId: string;
  workspaceId: string;
  canWrite: boolean;
}) {
  const queryClient = useQueryClient();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<XlsxPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [headerRow, setHeaderRow] = useState(0);
  const [columnMap, setColumnMap] = useState<Partial<Record<ImportField, string>>>({});
  const validatedRows = useMemo(
    () => preview ? validateImportedBudgetRows(preview.rows, headerRow, columnMap) : [],
    [preview, headerRow, columnMap],
  );
  const invalidRows = validatedRows.filter((row) => row.errors.length > 0);
  const warningCount = validatedRows.reduce((total, row) => total + row.warnings.length, 0);

  const handleFileChange = async (file?: File) => {
    setSelectedFile(file ?? null);
    setPreview(null);
    setPreviewError(null);
    setHeaderRow(0);
    setColumnMap({});
    if (!file || !file.name.toLowerCase().endsWith('.xlsx')) return;
    setReading(true);
    try {
      setPreview(await extractXlsxPreview(file));
    } catch (error) {
      setPreviewError(error instanceof Error ? error.message : 'Não foi possível ler o XLSX.');
    } finally {
      setReading(false);
    }
  };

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
        description: 'O original ficou associado a um registo de importação. A leitura XLSX e a validação preliminar são locais; a confirmação e criação do orçamento continuam indisponíveis.',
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
          Arquive o original em Excel (.xlsx) ou PDF, até 25 MB. No Excel, pode pré-visualizar, mapear e validar preliminarmente os dados; ainda não cria linhas de orçamento.
        </p>
      </div>
      <form className="flex flex-col gap-2 sm:flex-row sm:items-center" onSubmit={(event) => {
        event.preventDefault();
        if (selectedFile && !reading && !previewError) upload.mutate(selectedFile);
      }}>
        <Input
          name="budget-import-file"
          type="file"
          accept=".xlsx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          required
          disabled={upload.isPending || reading}
          onChange={(event) => void handleFileChange(event.target.files?.[0])}
        />
        <Button type="submit" size="sm" disabled={upload.isPending || reading || !selectedFile || Boolean(previewError)}>
          {upload.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}
          {upload.isPending ? 'A arquivar…' : 'Arquivar original'}
        </Button>
      </form>
      {reading && <p className="text-xs text-muted-foreground">A ler a primeira folha do Excel localmente…</p>}
      {previewError && <p role="alert" className="text-xs text-destructive">{previewError}</p>}
      {preview && (
        <div className="space-y-3 rounded-md border p-3">
          <div className="space-y-1">
            <h4 className="text-sm font-semibold">Mapeamento manual de colunas</h4>
            <p className="text-xs text-muted-foreground">Escolha a linha que contém os cabeçalhos e associe cada campo à coluna correspondente. Nenhuma taxa de IVA será inferida. O mapeamento e a validação ainda não gravam linhas no orçamento.</p>
          </div>
          <div className="max-w-xs space-y-1">
            <Label htmlFor="budget-import-header-row">Linha dos cabeçalhos</Label>
            <select id="budget-import-header-row" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={headerRow} onChange={(event) => setHeaderRow(Number(event.target.value))}>
              {preview.rows.slice(0, 20).map((_, index) => <option key={index} value={index}>Linha {index + 1}</option>)}
            </select>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {IMPORT_FIELDS.map((field) => {
              const header = preview.rows[headerRow] ?? [];
              return (
                <div key={field.key} className="space-y-1">
                  <Label htmlFor={`budget-map-${field.key}`}>{field.label}</Label>
                  <select
                    id={`budget-map-${field.key}`}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={columnMap[field.key] ?? ''}
                    onChange={(event) => setColumnMap((current) => ({ ...current, [field.key]: event.target.value || undefined }))}
                  >
                    <option value="">Não associar</option>
                    {Array.from({ length: Math.max(header.length, ...preview.rows.map((row) => row.length)) }, (_, index) => (
                      <option key={index} value={String(index)}>Coluna {String.fromCharCode(65 + (index % 26))}{index >= 26 ? Math.floor(index / 26) : ''} — {header[index]?.trim() || 'sem cabeçalho'}</option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
          {(() => {
            const mapped = Object.entries(columnMap).filter(([, value]) => value !== undefined).map(([key, value]) => ({ key, value }));
            const duplicates = mapped.filter((item, index) => mapped.some((other, otherIndex) => other.value === item.value && otherIndex !== index));
            const descriptionMapped = Boolean(columnMap.descricao);
            return (
              <div className="space-y-1 text-xs">
                {duplicates.length > 0 && <p role="alert" className="text-destructive">A mesma coluna está associada a vários campos. Reveja o mapeamento.</p>}
                {!descriptionMapped && <p className="text-amber-600">A descrição não está associada. Não será possível identificar linhas de orçamento.</p>}
                {columnMap.taxa_iva && <p className="text-amber-600">A taxa indicada na origem será lida como texto/número; terá de ser validada contra as taxas disponíveis. Não será convertida automaticamente.</p>}
                {!columnMap.taxa_iva && <p className="text-amber-600">A origem ainda não tem uma coluna de taxa de IVA associada. A taxa ficará por confirmar.</p>}
                <div className="rounded border p-2">
                  <p className="font-medium">Validação preliminar das linhas</p>
                  <p>{validatedRows.length} linhas com conteúdo · {invalidRows.length} com erros · {warningCount} avisos</p>
                  {validatedRows.length === 0 && <p className="text-amber-600">Não foram encontradas linhas de dados depois do cabeçalho seleccionado.</p>}
                  {validatedRows.slice(0, 100).map((row) => (
                    <div key={row.sourceRow} className="border-t py-1">
                      <p className="font-medium">Linha de origem {row.sourceRow}: {row.descricao || 'Sem descrição'}</p>
                      {row.errors.map((message, index) => <p key={index} role="alert" className="text-destructive">Erro: {message}</p>)}
                      {row.warnings.map((message, index) => <p key={index} className="text-amber-600">Aviso: {message}</p>)}
                    </div>
                  ))}
                  {validatedRows.length > 100 && <p className="text-muted-foreground">A apresentação foi limitada às primeiras 100 linhas; a validação abrange {validatedRows.length} linhas.</p>}
                  <p className="text-muted-foreground">Esta validação é preliminar e local. Não cria orçamento, não valida a taxa contra a tabela legal nem substitui a confirmação humana.</p>
                </div>
                <p className="text-muted-foreground">Mapeamento em memória, sem gravação. Linhas de dados de exemplo:</p>
                <div className="max-h-32 overflow-auto rounded border p-2">
                  {preview.rows.slice(headerRow + 1, headerRow + 4).map((row, index) => (
                    <p key={index}>Linha {headerRow + index + 2}: {columnMap.descricao ? row[Number(columnMap.descricao)] || '—' : 'Descrição por mapear'} · {columnMap.quantidade ? row[Number(columnMap.quantidade)] || '—' : 'Quantidade por mapear'} · {columnMap.preco_unitario ? row[Number(columnMap.preco_unitario)] || '—' : 'Preço por mapear'}</p>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      )}
      {preview && (
        <div className="space-y-2">
          <p className="text-xs font-medium">Pré-visualização: {preview.sheetName} · {preview.rows.length} linhas</p>
          <p className="text-xs text-muted-foreground">Apenas a primeira folha é apresentada. Confirme manualmente os dados; ainda não são convertidos em linhas de orçamento.</p>
          {preview.truncated && <p className="text-xs text-amber-600">A pré-visualização foi limitada às primeiras 5 000 linhas.</p>}
          <div className="max-h-64 overflow-auto rounded border">
            <table className="w-full text-xs">
              <tbody>{preview.rows.slice(0, 20).map((row, rowIndex) => (
                <tr key={rowIndex} className="border-b last:border-0">
                  <th className="sticky left-0 bg-muted px-2 py-1 text-left font-medium">{rowIndex + 1}</th>
                  {row.slice(0, 12).map((value, cellIndex) => <td key={cellIndex} className="max-w-48 truncate px-2 py-1">{value}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      )}
      {selectedFile?.name.toLowerCase().endsWith('.pdf') && <p className="text-xs text-muted-foreground">A pré-visualização e extracção de texto PDF ainda não estão implementadas. O PDF será apenas arquivado.</p>}
    </section>
  );
}

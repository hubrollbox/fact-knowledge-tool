import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { FileUp, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { extractXlsxPreview, type XlsxPreview } from '../utils/extractXlsxPreview';
import { extractPdfPreview, type PdfPreview } from '../utils/extractPdfPreview';
import { parsePdfBudgetRows, type PdfBudgetCandidate } from '../utils/parsePdfBudgetRows';
import { preparePdfBudgetLines } from '../utils/preparePdfBudgetLines';
import { validateImportedBudgetRows } from '../utils/validateImportedBudgetRows';

const db = supabase as unknown as {
  rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ data: string | null; error: Error | null }>;
};
const BUCKET = 'obras-documentos';
const MAX_SIZE = 25 * 1024 * 1024;
const FORMATS = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
} as const;

type ImportFormat = keyof typeof FORMATS;
type ImportField = 'descricao' | 'quantidade' | 'unidade' | 'preco_unitario' | 'subtotal' | 'rubrica' | 'modo_iva' | 'taxa_iva';
type VatRate = { id: string; pais: string; regiao: string; designacao: string; taxa: number | string; vigente_desde: string; vigente_ate: string | null };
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
  const [preview, setPreview] = useState<(XlsxPreview | PdfPreview) | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [headerRow, setHeaderRow] = useState(0);
  const [columnMap, setColumnMap] = useState<Partial<Record<ImportField, string>>>({});
  const [importId, setImportId] = useState<string | null>(null);
  const [budgetTitle, setBudgetTitle] = useState('');
  const [budgetEntity, setBudgetEntity] = useState('');
  const [budgetMode, setBudgetMode] = useState<'com_iva' | 'sem_iva'>('sem_iva');
  const [vatRateId, setVatRateId] = useState('');
  const [manualSubtotalMode, setManualSubtotalMode] = useState<'com_iva' | 'sem_iva' | ''>('');
  const [humanConfirmed, setHumanConfirmed] = useState(false);
  const [pdfReview, setPdfReview] = useState<Record<number, { included: boolean; descricao: string; quantidade?: number; unidade?: string; precoUnitario?: number; subtotal?: number; taxaIvaId?: string }>>({});
  const isPdfSelected = selectedFile?.name.toLowerCase().endsWith('.pdf') ?? false;
  const today = new Date().toISOString().slice(0, 10);
  const vatRatesQuery = useQuery({
    queryKey: ['works-import-vat-rates', workspaceId, today],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await supabase.from('obras_taxas_iva')
        .select('id,pais,regiao,designacao,taxa,vigente_desde,vigente_ate')
        .eq('pais', 'PT').eq('activa', true).lte('vigente_desde', today)
        .order('regiao').order('taxa');
      if (error) throw error;
      return (data ?? []).filter((rate: VatRate) => !rate.vigente_ate || rate.vigente_ate >= today) as VatRate[];
    },
  });
  const validatedRows = useMemo(
    () => preview ? validateImportedBudgetRows(preview.rows, headerRow, columnMap) : [],
    [preview, headerRow, columnMap],
  );
  const invalidRows = validatedRows.filter((row) => row.errors.length > 0);
  const warningCount = validatedRows.reduce((total, row) => total + row.warnings.length, 0);
  const pdfCandidates = useMemo<PdfBudgetCandidate[]>(
    () => isPdfSelected && preview ? parsePdfBudgetRows(preview.rows) : [],
    [isPdfSelected, preview],
  );
  const pdfPreparation = useMemo(
    () => preparePdfBudgetLines(pdfCandidates, pdfReview, vatRateId, budgetMode, manualSubtotalMode, vatRatesQuery.data ?? []),
    [pdfCandidates, pdfReview, vatRateId, budgetMode, manualSubtotalMode, vatRatesQuery.data],
  );

  const handleFileChange = async (file?: File) => {
    setSelectedFile(file ?? null);
    setPreview(null);
    setPreviewError(null);
    setHeaderRow(0);
    setColumnMap({});
    setPdfReview({});
    if (!file || (!file.name.toLowerCase().endsWith('.xlsx') && !file.name.toLowerCase().endsWith('.pdf'))) return;
    setReading(true);
    try {
      setPreview(file.name.toLowerCase().endsWith('.pdf')
        ? await extractPdfPreview(file)
        : await extractXlsxPreview(file));
    } catch (error) {
      setPreviewError(error instanceof Error ? error.message : 'Não foi possível ler o ficheiro.');
    } finally {
      setReading(false);
    }
  };

  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (!canWrite) throw new Error('Não tem permissões para importar orçamentos.');
      if (!workspaceId || !obraId) throw new Error('Não foi possível identificar a obra e o espaço de trabalho.');
      const extension = file.name.toLowerCase().split('.').pop();
      if (extension !== 'xlsx' && extension !== 'pdf') throw new Error('Formato não suportado. Seleccione um ficheiro .xlsx ou .pdf.');
      const format = extension as ImportFormat;
      if (file.type && file.type !== FORMATS[format] && file.type !== 'application/octet-stream') throw new Error('O tipo de ficheiro não corresponde à extensão seleccionada.');
      if (file.size <= 0 || file.size > MAX_SIZE) throw new Error('O ficheiro tem de ter conteúdo e não pode exceder 25 MB.');
      const signature = new Uint8Array(await file.slice(0, 4).arrayBuffer());
      const validSignature = format === 'pdf'
        ? signature[0] === 0x25 && signature[1] === 0x50 && signature[2] === 0x44 && signature[3] === 0x46
        : signature[0] === 0x50 && signature[1] === 0x4b && signature[2] === 0x03 && signature[3] === 0x04;
      if (!validSignature) throw new Error('O conteúdo do ficheiro não corresponde a um PDF ou XLSX válido.');

      const form = new FormData();
      form.set('obra_id', obraId);
      form.set('titulo', file.name);
      form.set('categoria', 'outro');
      form.set('notas', 'Original carregado para importação de orçamento.');
      form.set('file', file, file.name);
      const { data: uploaded, error: uploadError } = await supabase.functions.invoke('upload-works-document', { body: form });
      if (uploadError) throw uploadError;
      if (!uploaded?.id || !uploaded?.version_id || uploaded.security_status !== 'clean') {
        throw new Error(uploaded?.error ?? 'O original não foi aprovado pela análise de segurança.');
      }
      const imported = await supabase.from('obras_orcamento_importacoes').insert({
        workspace_id: workspaceId,
        obra_id: obraId,
        documento_versao_id: uploaded.version_id,
        formato_origem: format,
        estado: 'recebido',
      }).select('id').single();
      if (imported.error) throw imported.error;
      return imported.data.id as string;
    },
    onSuccess: (createdImportId: string) => {
      setImportId(createdImportId);
      setHumanConfirmed(false);
      void queryClient.invalidateQueries({ queryKey: ['works-budgets', workspaceId, obraId] });
      void queryClient.invalidateQueries({ queryKey: ['works-budget-imports', workspaceId, obraId] });
      toast({
        title: 'Ficheiro original arquivado',
        description: 'O original ficou associado ao registo de importação. Reveja os dados e confirme explicitamente a criação do orçamento.',
      });
    },
    onError: (error: Error) => toast({
      title: 'Não foi possível carregar o orçamento',
      description: error.message,
      variant: 'destructive',
    }),
  });

  const confirmImport = useMutation({
    mutationFn: async () => {
      if (!importId) throw new Error('O original ainda não foi arquivado.');
      if (isPdfSelected) throw new Error('Em produção, o PDF permanece arquivado para análise manual; a confirmação automática só suporta XLSX.');
      if (!humanConfirmed) throw new Error('É necessária confirmação humana explícita.');
      if (!budgetTitle.trim()) throw new Error('Indique o título do orçamento.');
      if (!vatRateId) throw new Error('Seleccione uma taxa de IVA vigente.');
      let lines;
      if (isPdfSelected) {
        if (pdfPreparation.errors.length) throw new Error('Corrija os bloqueios da preparação PDF antes de confirmar.');
        if (!pdfPreparation.lines.length) throw new Error('Seleccione pelo menos uma linha PDF válida.');
        lines = pdfPreparation.lines.map(({ source_row: _sourceRow, ...line }) => line);
      } else {
        if (invalidRows.length) throw new Error('Corrija os erros de todas as linhas antes de confirmar.');
        const mappedColumns = Object.values(columnMap).filter((value) => value !== undefined);
        if (new Set(mappedColumns).size !== mappedColumns.length) throw new Error('A mesma coluna está associada a vários campos. Corrija o mapeamento.');
        lines = validatedRows.map((row) => {
          const quantityLine = row.quantidade !== undefined && row.precoUnitario !== undefined && Boolean(row.unidade);
          const globalLine = !quantityLine && row.subtotal !== undefined;
          if (!quantityLine && !globalLine) throw new Error('A linha ' + row.sourceRow + ' não pode ser convertida num tipo de linha suportado.');
          const sourceVatMode = row.modoIva ?? (row.subtotal !== undefined ? manualSubtotalMode : undefined);
          const linePriceMode = sourceVatMode ?? budgetMode;
          if (row.subtotal !== undefined && !sourceVatMode) throw new Error('Indique se o subtotal da linha ' + row.sourceRow + ' inclui ou exclui IVA.');
          return {
            descricao: row.descricao,
            rubrica: row.rubrica ?? null,
            tipo_linha: quantityLine ? 'quantidade' : 'verba_global',
            quantidade: quantityLine ? row.quantidade : null,
            unidade: quantityLine ? row.unidade : null,
            preco_unitario: quantityLine ? row.precoUnitario : null,
            valor_global: globalLine ? row.subtotal : null,
            taxa_iva_id: vatRateId,
            modo_preco: linePriceMode,
            subtotal_origem: row.subtotal ?? null,
            modo_iva_origem: sourceVatMode ?? null,
            taxa_iva_origem: row.taxaIvaPercent ?? null,
          };
        });
      }
      const extractedData = isPdfSelected
        ? { format: 'pdf', page_count: preview && 'pageCount' in preview ? preview.pageCount : null, rows: preview?.rows.length ?? 0, candidates: pdfCandidates, source_total: pdfPreparation.sourceTotal }
        : { sheet: preview?.sheetName, header_row: headerRow, rows: preview?.rows.length ?? 0, column_map: columnMap };
      const validationReport = isPdfSelected
        ? { errors: pdfPreparation.errors.length, warnings: pdfPreparation.warnings.length, source_rows: pdfPreparation.includedCount, source_total: pdfPreparation.sourceTotal }
        : { errors: invalidRows.length, warnings: warningCount, source_rows: validatedRows.length };
      const { data, error } = await db.rpc('works_confirm_budget_import', {
        p_workspace_id: workspaceId,
        p_obra_id: obraId,
        p_importacao_id: importId,
        p_confirmacao_humana: true,
        p_titulo: budgetTitle.trim(),
        p_tipo: 'inicial',
        p_entidade_proponente: budgetEntity.trim() || null,
        p_modo_preco: budgetMode,
        p_taxa_iva_predefinida_id: vatRateId,
        p_linhas: lines,
        p_dados_extraidos: extractedData,
        p_relatorio_validacao: validationReport,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => {
      toast({ title: 'Orçamento importado', description: 'O orçamento foi criado em rascunho e associado ao original, com cálculos efectuados no servidor.' });
      setImportId(null); setSelectedFile(null); setPreview(null); setColumnMap({}); setBudgetTitle(''); setBudgetEntity(''); setVatRateId(''); setHumanConfirmed(false);
      void queryClient.invalidateQueries({ queryKey: ['works-budgets', workspaceId, obraId] });
      void queryClient.invalidateQueries({ queryKey: ['works-budget-imports', workspaceId, obraId] });
    },
    onError: (error: Error) => toast({ title: 'Não foi possível confirmar a importação', description: error.message, variant: 'destructive' }),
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
        if (selectedFile && !reading && !previewError && !importId) upload.mutate(selectedFile);
      }}>
        <Input
          name="budget-import-file"
          type="file"
          accept=".xlsx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          required
          disabled={upload.isPending || reading || Boolean(importId)}
          onChange={(event) => void handleFileChange(event.target.files?.[0])}
        />
        <Button type="submit" size="sm" disabled={upload.isPending || reading || !selectedFile || Boolean(previewError) || Boolean(importId)}>
          {upload.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}
          {upload.isPending ? 'A arquivar…' : importId ? 'Original arquivado' : 'Arquivar original'}
        </Button>
      </form>
      {reading && <p className="text-xs text-muted-foreground">A ler o ficheiro localmente…</p>}
      {previewError && <p role="alert" className="text-xs text-destructive">{previewError}</p>}
      {preview && (
        <div className="space-y-3 rounded-md border p-3">
          <div className="space-y-1">
            <h4 className="text-sm font-semibold">{selectedFile?.name.toLowerCase().endsWith('.pdf') ? 'Texto extraído do PDF' : 'Mapeamento manual de colunas'}</h4>
            <p className="text-xs text-muted-foreground">{selectedFile?.name.toLowerCase().endsWith('.pdf')
              ? 'O texto seleccionável é extraído localmente. Um parser heurístico identifica candidatos a linhas em formatos limitados; não executa OCR nem interpreta de forma fiável tabelas arbitrárias.'
              : 'Escolha a linha que contém os cabeçalhos e associe cada campo à coluna correspondente. Nenhuma taxa de IVA será inferida. O mapeamento e a validação ainda não gravam linhas no orçamento.'}</p>
          </div>
          {!selectedFile?.name.toLowerCase().endsWith('.pdf') && <div className="max-w-xs space-y-1">
            <Label htmlFor="budget-import-header-row">Linha dos cabeçalhos</Label>
            <select id="budget-import-header-row" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={headerRow} onChange={(event) => setHeaderRow(Number(event.target.value))}>
              {preview.rows.slice(0, 20).map((_, index) => <option key={index} value={index}>Linha {index + 1}</option>)}
            </select>
          </div>}
          {!selectedFile?.name.toLowerCase().endsWith('.pdf') && <div className="grid gap-2 sm:grid-cols-2">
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
          </div>}
          {!isPdfSelected && (() => {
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
          {isPdfSelected && (
            <div className="space-y-2 rounded border p-2">
              <div>
                <p className="text-xs font-medium">Candidatos a linhas de orçamento</p>
                <p className="text-xs text-muted-foreground">Seleccione as linhas que pretende levar para a próxima etapa e corrija a descrição quando necessário. Linhas com divergências ficam sempre marcadas para revisão.</p>
              </div>
              {pdfCandidates.map((candidate) => {
                const review = pdfReview[candidate.sourceRow];
                const included = review?.included ?? (candidate.quantidade !== undefined || candidate.subtotal !== undefined);
                return (
                  <div key={candidate.sourceRow} className="space-y-1 border-t pt-2 text-xs">
                    <div className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        aria-label={`Incluir linha PDF ${candidate.sourceRow}`}
                        checked={included}
                        onChange={(event) => setPdfReview((current) => ({
                          ...current,
                          [candidate.sourceRow]: { ...current[candidate.sourceRow], included: event.target.checked, descricao: review?.descricao ?? candidate.descricao },
                        }))}
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <Label htmlFor={`pdf-candidate-${candidate.sourceRow}`}>Linha PDF {candidate.sourceRow}</Label>
                        <Input
                          id={`pdf-candidate-${candidate.sourceRow}`}
                          value={review?.descricao ?? candidate.descricao}
                          onChange={(event) => setPdfReview((current) => ({
                            ...current,
                            [candidate.sourceRow]: { ...current[candidate.sourceRow], included, descricao: event.target.value },
                          }))}
                        />
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          <div className="space-y-1"><Label htmlFor={`pdf-qty-${candidate.sourceRow}`}>Quantidade</Label><Input id={`pdf-qty-${candidate.sourceRow}`} type="number" min="0.0001" step="any" value={review?.quantidade ?? candidate.quantidade ?? ''} onChange={(event) => setPdfReview((current) => ({ ...current, [candidate.sourceRow]: { ...current[candidate.sourceRow], included, descricao: review?.descricao ?? candidate.descricao, quantidade: event.target.value === '' ? undefined : Number(event.target.value) } }))} /></div>
                          <div className="space-y-1"><Label htmlFor={`pdf-unit-${candidate.sourceRow}`}>Unidade</Label><Input id={`pdf-unit-${candidate.sourceRow}`} value={review?.unidade ?? candidate.unidade ?? ''} onChange={(event) => setPdfReview((current) => ({ ...current, [candidate.sourceRow]: { ...current[candidate.sourceRow], included, descricao: review?.descricao ?? candidate.descricao, unidade: event.target.value } }))} /></div>
                          <div className="space-y-1"><Label htmlFor={`pdf-price-${candidate.sourceRow}`}>Preço unitário</Label><Input id={`pdf-price-${candidate.sourceRow}`} type="number" min="0" step="any" value={review?.precoUnitario ?? candidate.precoUnitario ?? ''} onChange={(event) => setPdfReview((current) => ({ ...current, [candidate.sourceRow]: { ...current[candidate.sourceRow], included, descricao: review?.descricao ?? candidate.descricao, precoUnitario: event.target.value === '' ? undefined : Number(event.target.value) } }))} /></div>
                          <div className="space-y-1"><Label htmlFor={`pdf-subtotal-${candidate.sourceRow}`}>Subtotal</Label><Input id={`pdf-subtotal-${candidate.sourceRow}`} type="number" min="0" step="any" value={review?.subtotal ?? candidate.subtotal ?? ''} onChange={(event) => setPdfReview((current) => ({ ...current, [candidate.sourceRow]: { ...current[candidate.sourceRow], included, descricao: review?.descricao ?? candidate.descricao, subtotal: event.target.value === '' ? undefined : Number(event.target.value) } }))} /></div>
                          <div className="space-y-1"><Label htmlFor={`pdf-vat-${candidate.sourceRow}`}>Taxa de IVA da linha</Label><select id={`pdf-vat-${candidate.sourceRow}`} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={review?.taxaIvaId ?? vatRateId} onChange={(event) => setPdfReview((current) => ({ ...current, [candidate.sourceRow]: { ...current[candidate.sourceRow], included, descricao: review?.descricao ?? candidate.descricao, taxaIvaId: event.target.value } }))}><option value="">Seleccione a taxa</option>{(vatRatesQuery.data ?? []).map((rate) => <option key={rate.id} value={rate.id}>{rate.regiao || 'Região não indicada'} · {rate.designacao} · {Number(rate.taxa)}%</option>)}</select></div>
                        </div>
                        <p className="text-muted-foreground">Origem: {candidate.rawText}</p>
                        <p className={candidate.confidence === 'alta' ? 'text-emerald-600' : 'text-amber-600'}>
                          {candidate.confidence === 'alta' ? 'Estrutura provável' : 'Revisão necessária'}
                          {candidate.reasons.length > 0 ? ` — ${candidate.reasons.join(' ')}` : ''}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
              <div className="space-y-1 border-t pt-2">
                <p className="font-medium">Preparação da importação</p>
                <p>{pdfPreparation.includedCount} linhas seleccionadas · total de origem {pdfPreparation.sourceTotal.toFixed(2)} · {pdfPreparation.lines.length} linhas preparadas</p>
                {pdfPreparation.errors.map((message) => <p key={message} role="alert" className="text-destructive">Erro: {message}</p>)}
                {pdfPreparation.warnings.map((message) => <p key={message} className="text-amber-600">Aviso: {message}</p>)}
                {pdfPreparation.errors.length === 0 && <p className="text-amber-600">Os candidatos servem apenas de apoio à análise manual. Em produção, a confirmação automática de PDF não está disponível; o ficheiro original permanece arquivado e não será convertido num orçamento.</p>}
              </div>
              <p className="text-xs text-muted-foreground">A selecção e a revisão ficam em memória. Corrija os valores e confirme a taxa de IVA aplicável a cada linha. A selecção é explícita e não é inferida do PDF.</p>
            </div>
          )}
        </div>
      )}
      {importId && isPdfSelected && (
        <div role="status" className="rounded-md border border-amber-500/40 p-3 text-sm">
          <p className="font-medium">PDF arquivado para análise manual</p>
          <p className="text-xs text-muted-foreground">A versão actualmente instalada em produção só permite confirmar importações XLSX. O PDF e o texto extraído ficam disponíveis para consulta, mas não podem criar um orçamento automaticamente.</p>
        </div>
      )}
      {importId && preview && !isPdfSelected && (
        <div className="space-y-3 rounded-md border border-primary/30 p-3">
          <h4 className="text-sm font-semibold">Confirmar criação do orçamento</h4>
          <p className="text-xs text-muted-foreground">O original já está arquivado. A confirmação cria um orçamento em rascunho, recalculado no servidor e ligado ao documento original. A operação é atómica: se qualquer validação falhar, nada é confirmado.</p>
          {isPdfSelected && <p className="text-xs text-amber-600">PDF: a RPC volta a reconciliar cada subtotal com os cálculos do servidor. Esta confirmação exige que reveja as linhas seleccionadas, o modo de IVA e a taxa vigente.</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="import-budget-title">Título do orçamento</Label>
              <Input id="import-budget-title" value={budgetTitle} onChange={(event) => setBudgetTitle(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="import-budget-entity">Entidade proponente (opcional)</Label>
              <Input id="import-budget-entity" value={budgetEntity} onChange={(event) => setBudgetEntity(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="import-budget-mode">Modo de preço do orçamento</Label>
              <select id="import-budget-mode" className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={budgetMode} onChange={(event) => setBudgetMode(event.target.value as 'com_iva' | 'sem_iva')}>
                <option value="sem_iva">Preços sem IVA</option>
                <option value="com_iva">Preços com IVA</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="import-budget-vat">Taxa de IVA predefinida (confirmação explícita)</Label>
              <select id="import-budget-vat" className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={vatRateId} onChange={(event) => setVatRateId(event.target.value)}>
                <option value="">Seleccione uma taxa vigente</option>
                {(vatRatesQuery.data ?? []).map((rate) => <option key={rate.id} value={rate.id}>{rate.regiao || 'Região não indicada'} · {rate.designacao} · {Number(rate.taxa)}%</option>)}
              </select>
              {vatRatesQuery.isLoading && <p className="text-xs text-muted-foreground">A carregar taxas vigentes…</p>}
              {vatRatesQuery.isError && <p role="alert" className="text-xs text-destructive">Não foi possível carregar as taxas de IVA.</p>}
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="import-subtotal-mode">Interpretação de subtotais sem modo de IVA indicado na origem</Label>
              <select id="import-subtotal-mode" className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={manualSubtotalMode} onChange={(event) => setManualSubtotalMode(event.target.value as 'com_iva' | 'sem_iva' | '')}>
                <option value="">Não interpretar automaticamente</option>
                <option value="com_iva">Confirmo que os subtotais sem indicação são com IVA</option>
                <option value="sem_iva">Confirmo que os subtotais sem indicação são sem IVA</option>
              </select>
            </div>
          </div>
          {validatedRows.some((row) => row.taxaIvaPercent === undefined) && <p className="text-xs text-amber-600">Há linhas sem taxa indicada na origem. A taxa seleccionada será aplicada apenas após esta confirmação explícita; não é uma taxa inferida do ficheiro.</p>}
          <label className="flex items-start gap-2 text-xs">
            <input type="checkbox" checked={humanConfirmed} onChange={(event) => setHumanConfirmed(event.target.checked)} />
            <span>Confirmo que revi as linhas, as divergências, o modo de IVA e a taxa seleccionada. Autorizo a criação do orçamento em rascunho.</span>
          </label>
          <Button type="button" size="sm" disabled={confirmImport.isPending || !humanConfirmed || !budgetTitle.trim() || !vatRateId || (isPdfSelected ? pdfPreparation.errors.length > 0 : invalidRows.length > 0) || (isPdfSelected ? pdfPreparation.lines.length === 0 : validatedRows.length === 0) || vatRatesQuery.isError} onClick={() => confirmImport.mutate()}>
            {confirmImport.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {confirmImport.isPending ? 'A confirmar…' : 'Confirmar e criar orçamento'}
          </Button>
        </div>
      )}
      {preview && (
        <div className="space-y-2">
          <p className="text-xs font-medium">Pré-visualização: {preview.sheetName} · {preview.rows.length} linhas</p>
          <p className="text-xs text-muted-foreground">{selectedFile?.name.toLowerCase().endsWith('.pdf')
            ? 'O texto é extraído por página e linha; o parser procura padrões limitados de linhas de orçamento. Não existe OCR para PDFs digitalizados nem suporte garantido para layouts tabulares arbitrários.'
            : 'Apenas a primeira folha é apresentada. Confirme manualmente os dados; ainda não são convertidos em linhas de orçamento.'}</p>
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
      {selectedFile?.name.toLowerCase().endsWith('.pdf') && <p className="text-xs text-muted-foreground">O PDF pode ser arquivado e o texto seleccionável é extraído para revisão. A criação de linhas usa heurísticas limitadas; OCR, PDFs digitalizados e interpretação robusta de layouts arbitrários não estão suportados.</p>}
    </section>
  );
}

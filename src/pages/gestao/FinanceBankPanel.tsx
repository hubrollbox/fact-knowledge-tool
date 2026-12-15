import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileSpreadsheet, RefreshCw, ShieldCheck, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

type Account = { id: string; name: string; asset_code: string; is_active: boolean };
type Asset = { code: string; decimal_places: number };
type Item = { id: string; item_type: string; description: string; asset_code: string; amount: number; due_date: string | null; status: string };
type Transaction = { id: string; account_id: string; transaction_type: string; description: string; transaction_date: string; asset_code: string; amount: number; item_id: string | null };
type Allocation = { transaction_id: string; item_id: string; amount: number };
type ImportBatch = { id: string; source_file_name: string; status: string; total_rows: number; invalid_rows: number; imported_rows: number; duplicate_rows: number; created_at: string };

type ImportRow = {
  row_number: number;
  transaction_date: string;
  description: string;
  transaction_type: 'income' | 'expense';
  amount: number;
  external_reference: string | null;
};

const parseCsv = (source: string, delimiter: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field.length === 0) quoted = true;
    else if (char === delimiter) { row.push(field); field = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i += 1;
      row.push(field); field = '';
      if (row.some(value => value.trim() !== '')) rows.push(row);
      row = [];
    } else field += char;
  }
  row.push(field);
  if (row.some(value => value.trim() !== '')) rows.push(row);
  if (quoted) throw new Error('O ficheiro contém uma célula CSV com aspas por fechar.');
  return rows;
};

const detectDelimiter = (line: string) => {
  const counts = [';', ',', '\t'].map(delimiter => {
    let count = 0; let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      if (line[i] === '"' && line[i + 1] === '"' && quoted) i += 1;
      else if (line[i] === '"') quoted = !quoted;
      else if (!quoted && line[i] === delimiter) count += 1;
    }
    return { delimiter, count };
  });
  return counts.sort((a, b) => b.count - a.count)[0].delimiter;
};

const parseDate = (raw: string, order: 'dmy' | 'ymd') => {
  const value = raw.trim();
  let year = 0; let month = 0; let day = 0;
  if (order === 'ymd') {
    const match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(value);
    if (!match) return null;
    year = Number(match[1]); month = Number(match[2]); day = Number(match[3]);
  } else {
    const match = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(value);
    if (!match) return null;
    day = Number(match[1]); month = Number(match[2]); year = Number(match[3]);
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
};

const parseMoney = (raw: string, decimalSeparator: ',' | '.') => {
  let value = raw.trim().replace(/[€$£\s\u00a0]/g, '');
  if (!value) return null;
  const negative = value.startsWith('-') || (value.startsWith('(') && value.endsWith(')'));
  value = value.replace(/[()]/g, '').replace(/^[+-]/, '');
  if (decimalSeparator === ',') value = value.replace(/\./g, '').replace(',', '.');
  else value = value.replace(/,/g, '');
  if (!/^\d+(\.\d+)?$/.test(value)) return null;
  const number = Number(value);
  return Number.isFinite(number) ? (negative ? -number : number) : null;
};

const remaining = (item: Item, allocations: Allocation[]) =>
  Math.max(0, Number(item.amount) - allocations.filter(a => a.item_id === item.id).reduce((sum, a) => sum + Number(a.amount), 0));

const formatMoney = (amount: number, asset: string) => {
  try { return new Intl.NumberFormat('pt-PT', { style: 'currency', currency: asset }).format(amount); }
  catch { return `${new Intl.NumberFormat('pt-PT').format(amount)} ${asset}`; }
};

export function FinanceBankPanel({
  workspaceId, accounts, assets, items, transactions, allocations,
}: {
  workspaceId: string;
  accounts: Account[];
  assets: Asset[];
  items: Item[];
  transactions: Transaction[];
  allocations: Allocation[];
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [sourceRows, setSourceRows] = useState<string[][]>([]);
  const [delimiter, setDelimiter] = useState(';');
  const [decimalSeparator, setDecimalSeparator] = useState<',' | '.'>(',');
  const [dateOrder, setDateOrder] = useState<'dmy' | 'ymd'>('dmy');
  const [amountMode, setAmountMode] = useState<'signed' | 'columns'>('signed');
  const [mapping, setMapping] = useState({ date: 'none', description: 'none', amount: 'none', debit: 'none', credit: 'none', reference: 'none' });
  const [preparedRows, setPreparedRows] = useState<ImportRow[]>([]);
  const [invalidRows, setInvalidRows] = useState(0);
  const [invalidExamples, setInvalidExamples] = useState<string[]>([]);
  const [accountId, setAccountId] = useState('');
  const [selectedTransactionId, setSelectedTransactionId] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [reconcileAmount, setReconcileAmount] = useState('');

  const permissionsQuery = useQuery({
    queryKey: ['finance-bank-permissions', workspaceId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_finance_bank_permissions', { _workspace_id: workspaceId });
      if (error) throw error;
      return data?.[0] ?? { can_import: false, can_reconcile: false };
    },
  });
  const canImport = !!permissionsQuery.data?.can_import;
  const canReconcile = !!permissionsQuery.data?.can_reconcile;

  const batchesQuery = useQuery({
    queryKey: ['finance-import-batches', workspaceId],
    enabled: canImport,
    queryFn: async () => {
      const { data, error } = await supabase.from('finance_import_batches').select('*')
        .eq('workspace_id', workspaceId).order('created_at', { ascending: false }).limit(10);
      if (error) throw error;
      return (data ?? []) as ImportBatch[];
    },
  });

  const selectedTransaction = transactions.find(tx => tx.id === selectedTransactionId) ?? null;
  const candidateItems = useMemo(() => {
    if (!selectedTransaction) return [];
    const expectedType = selectedTransaction.transaction_type === 'income' ? 'receivable' : 'payable';
    const tokens = selectedTransaction.description.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(token => token.length > 2);
    return items.filter(item => item.status === 'open' && item.item_type === expectedType
      && item.asset_code === selectedTransaction.asset_code && remaining(item, allocations) > 0)
      .map(item => {
        const open = remaining(item, allocations);
        const dueDistance = item.due_date
          ? Math.abs(new Date(`${item.due_date}T00:00:00Z`).getTime() - new Date(`${selectedTransaction.transaction_date}T00:00:00Z`).getTime()) / 86400000
          : 999;
        const itemTokens = item.description.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(token => token.length > 2);
        const overlap = tokens.filter(token => itemTokens.includes(token)).length;
        const score = (Math.abs(open - Number(selectedTransaction.amount)) < 0.00000001 ? 5 : 0)
          + (dueDistance <= 7 ? 3 : dueDistance <= 30 ? 1 : 0) + Math.min(overlap, 2);
        return { item, open, score };
      }).sort((a, b) => b.score - a.score || a.open - b.open);
  }, [selectedTransaction, items, allocations]);

  const stageMutation = useMutation({
    mutationFn: async () => {
      if (!accountId || !file) throw new Error('Seleccione a conta e o ficheiro.');
      if (preparedRows.length === 0) throw new Error('Não existem linhas válidas para importar.');
      const { data, error } = await supabase.rpc('fkt_finance_stage_import', {
        _workspace_id: workspaceId,
        _account_id: accountId,
        _source_file_name: file.name.slice(0, 180),
        _rows: preparedRows,
        _invalid_rows: invalidRows,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: async () => {
      setPreparedRows([]); setInvalidRows(0); setInvalidExamples([]);
      await queryClient.invalidateQueries({ queryKey: ['finance-import-batches', workspaceId] });
      toast({ title: 'Extrato preparado para revisão', description: 'Ainda não foram criados movimentos.' });
    },
    onError: error => toast({ title: 'Não foi possível preparar o extrato', description: error.message, variant: 'destructive' }),
  });

  const confirmMutation = useMutation({
    mutationFn: async (batchId: string) => {
      const { data, error } = await supabase.rpc('fkt_finance_confirm_import', { _workspace_id: workspaceId, _batch_id: batchId });
      if (error) throw error;
      return data as { imported: number; duplicates: number; invalid: number };
    },
    onSuccess: async result => {
      setFile(null); setHeaders([]); setSourceRows([]); setPreparedRows([]); setInvalidRows(0); setInvalidExamples([]);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['finance-import-batches', workspaceId] }),
        queryClient.invalidateQueries({ queryKey: ['finance-transactions', workspaceId] }),
      ]);
      toast({ title: 'Importação confirmada', description: `${result.imported} movimentos criados; ${result.duplicates} duplicados ignorados; ${result.invalid} linhas inválidas.` });
    },
    onError: error => toast({ title: 'Não foi possível confirmar a importação', description: error.message, variant: 'destructive' }),
  });

  const cancelMutation = useMutation({
    mutationFn: async (batchId: string) => {
      const { error } = await supabase.rpc('fkt_finance_cancel_import', { _workspace_id: workspaceId, _batch_id: batchId });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['finance-import-batches', workspaceId] });
      toast({ title: 'Lote de importação cancelado.' });
    },
    onError: error => toast({ title: 'Não foi possível cancelar o lote', description: error.message, variant: 'destructive' }),
  });

  const reconcileMutation = useMutation({
    mutationFn: async () => {
      if (!selectedTransaction || !selectedItemId) throw new Error('Seleccione o movimento e o compromisso.');
      const amount = Number(reconcileAmount.replace(',', '.'));
      if (!Number.isFinite(amount) || amount <= 0) throw new Error('Indique um montante válido.');
      const { error } = await supabase.rpc('fkt_finance_reconcile_transaction', {
        _workspace_id: workspaceId,
        _transaction_id: selectedTransaction.id,
        _item_id: selectedItemId,
        _amount: amount,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setSelectedTransactionId(''); setSelectedItemId(''); setReconcileAmount('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['finance-transactions', workspaceId] }),
        queryClient.invalidateQueries({ queryKey: ['finance-allocations', workspaceId] }),
        queryClient.invalidateQueries({ queryKey: ['finance-items', workspaceId] }),
      ]);
      toast({ title: 'Reconciliação confirmada.' });
    },
    onError: error => toast({ title: 'Não foi possível reconciliar o movimento', description: error.message, variant: 'destructive' }),
  });

  const handleFile = async (nextFile: File | null) => {
    setFile(nextFile); setPreparedRows([]); setInvalidRows(0); setInvalidExamples([]);
    if (!nextFile) return;
    if (nextFile.size > 10 * 1024 * 1024) {
      setFile(null);
      toast({ title: 'Ficheiro demasiado grande', description: 'O limite desta importação é 10 MB.', variant: 'destructive' });
      return;
    }
    try {
      const bytes = await nextFile.arrayBuffer();
      let content: string;
      try { content = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
      catch { content = new TextDecoder('windows-1252').decode(bytes); }
      const detected = detectDelimiter(content.split(/\r?\n/, 1)[0] ?? '');
      setDelimiter(detected);
      const parsed = parseCsv(content.replace(/^\uFEFF/, ''), detected);
      if (parsed.length < 2) throw new Error('O CSV tem de incluir cabeçalho e pelo menos uma linha.');
      if (parsed.length - 1 > 1000) throw new Error('O limite é de 1000 linhas por importação.');
      const nextHeaders = parsed[0].map((value, index) => value.trim() || `Coluna ${index + 1}`);
      setHeaders(nextHeaders); setSourceRows(parsed.slice(1));
      const normalized = nextHeaders.map(value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
      const find = (terms: string[]) => {
        const index = normalized.findIndex(value => terms.some(term => value.includes(term)));
        return index < 0 ? 'none' : String(index);
      };
      setMapping({
        date: find(['data','date']),
        description: find(['descricao','description','detalhe','detail','movimento']),
        amount: find(['valor','amount','montante']),
        debit: find(['debito','debit']),
        credit: find(['credito','credit']),
        reference: find(['referencia','reference','documento','document']),
      });
      setAmountMode(find(['debito','debit']) !== 'none' || find(['credito','credit']) !== 'none' ? 'columns' : 'signed');
    } catch (error) {
      setFile(null); setHeaders([]); setSourceRows([]);
      toast({ title: 'Não foi possível ler o CSV', description: error instanceof Error ? error.message : 'Formato inválido.', variant: 'destructive' });
    }
  };

  const prepareRows = () => {
    const required = amountMode === 'signed'
      ? [mapping.date, mapping.description, mapping.amount]
      : [mapping.date, mapping.description, mapping.debit, mapping.credit];
    if (required.some(value => value === 'none') || (amountMode === 'signed' && mapping.amount === 'none')) {
      toast({ title: 'Mapeamento incompleto', description: 'Associe as colunas de data, descrição e valor.' , variant: 'destructive' });
      return;
    }
    const valid: ImportRow[] = [];
    const errors: string[] = [];
    const assetCode = accounts.find(account => account.id === accountId)?.asset_code;
    const precision = assets.find(asset => asset.code === assetCode)?.decimal_places ?? 2;
    sourceRows.forEach((row, index) => {
      const get = (key: string) => key === 'none' ? '' : (row[Number(key)] ?? '').trim();
      const date = parseDate(get(mapping.date), dateOrder);
      const description = get(mapping.description);
      let amount = 0;
      let transactionType: 'income' | 'expense' = 'expense';
      let amountValid = false;
      if (amountMode === 'signed') {
        const parsed = parseMoney(get(mapping.amount), decimalSeparator);
        if (parsed !== null && parsed !== 0) {
          amount = Math.abs(parsed);
          transactionType = parsed > 0 ? 'income' : 'expense';
          amountValid = true;
        }
      } else {
        const debit = get(mapping.debit) ? parseMoney(get(mapping.debit), decimalSeparator) : 0;
        const credit = get(mapping.credit) ? parseMoney(get(mapping.credit), decimalSeparator) : 0;
        if (debit !== null && credit !== null && (debit > 0 || credit > 0) && !(debit > 0 && credit > 0)) {
          amount = debit > 0 ? debit : credit;
          transactionType = debit > 0 ? 'expense' : 'income';
          amountValid = true;
        }
      }
      const reference = get(mapping.reference) || null;
      const precisionValid = amountValid && Number(amount.toFixed(precision)) === amount;
      const reason = !date ? 'Data inválida' : !description ? 'Descrição em falta' : description.length > 240 ? 'Descrição excede 240 caracteres' : reference && reference.length > 180 ? 'Referência excede 180 caracteres' : !amountValid ? 'Valor inválido ou débito/crédito ambíguo' : !precisionValid ? 'Valor excede a precisão permitida para o activo da conta' : null;
      if (reason) { if (errors.length < 5) errors.push(`Linha ${index + 2}: ${reason}`); return; }
      valid.push({ row_number: index + 2, transaction_date: date!, description, transaction_type: transactionType, amount, external_reference: reference });
    });
    setPreparedRows(valid); setInvalidRows(sourceRows.length - valid.length); setInvalidExamples(errors);
    if (valid.length === 0) toast({ title: 'Nenhuma linha válida', description: 'Corrija o mapeamento ou o formato dos dados.', variant: 'destructive' });
  };

  const unallocatedTransactions = useMemo(() => {
    const linked = new Set(allocations.map(allocation => allocation.transaction_id));
    return transactions.filter(tx => ['income','expense'].includes(tx.transaction_type)
      && !tx.item_id && !linked.has(tx.id));
  }, [transactions, allocations]);

  const activeAccounts = accounts.filter(account => account.is_active);
  useEffect(() => {
    if (!selectedTransaction) { setSelectedItemId(''); setReconcileAmount(''); return; }
    const suggestion = candidateItems[0];
    const confidentSuggestion = suggestion && suggestion.score >= 3 ? suggestion : null;
    setSelectedItemId(confidentSuggestion?.item.id ?? '');
    setReconcileAmount(confidentSuggestion ? String(Math.min(Number(selectedTransaction.amount), confidentSuggestion.open)) : String(selectedTransaction.amount));
  }, [selectedTransaction?.id, candidateItems]);

  if (permissionsQuery.isLoading) return null;
  if (!canImport && !canReconcile) return null;

  return (
    <div className="space-y-4">
      {canImport && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><FileSpreadsheet className="h-5 w-5" /> Importar extrato bancário</CardTitle>
            <CardDescription>Importação manual de CSV. O ficheiro é lido no navegador; o FKT guarda apenas as linhas normalizadas e os metadados do lote. Nada é lançado na conta antes da confirmação.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Conta de destino</Label>
                <Select value={accountId} onValueChange={setAccountId}>
                  <SelectTrigger><SelectValue placeholder="Seleccione a conta bancária" /></SelectTrigger>
                  <SelectContent>{activeAccounts.map(account => <SelectItem key={account.id} value={account.id}>{account.name} · {account.asset_code}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Ficheiro CSV</Label>
                <Input type="file" accept=".csv,text/csv" onChange={event => {
                  const selected = event.currentTarget.files?.[0] ?? null;
                  event.currentTarget.value = '';
                  void handleFile(selected);
                }} />
                <p className="text-xs text-muted-foreground">Até 10 MB e 1000 linhas de dados por lote.</p>
              </div>
            </div>
            {headers.length > 0 && (
              <div className="space-y-3 rounded-md border p-3">
                <p className="text-sm font-medium">Mapeamento das colunas</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1"><Label>Separador detectado</Label><p className="rounded-md border px-3 py-2 text-sm">{delimiter === "\t" ? "Tabulação" : delimiter}</p></div>
                  <div className="space-y-1"><Label>Separador decimal</Label><Select value={decimalSeparator} onValueChange={v => setDecimalSeparator(v as ',' | '.') }><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value=",">Vírgula (1.234,56)</SelectItem><SelectItem value=".">Ponto (1,234.56)</SelectItem></SelectContent></Select></div>
                  <div className="space-y-1"><Label>Formato da data</Label><Select value={dateOrder} onValueChange={v => setDateOrder(v as 'dmy' | 'ymd')}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="dmy">Dia / mês / ano</SelectItem><SelectItem value="ymd">Ano / mês / dia</SelectItem></SelectContent></Select></div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1"><Label>Coluna da data</Label><Select value={mapping.date} onValueChange={v => setMapping(p => ({ ...p, date: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Não seleccionado</SelectItem>{headers.map((h,i) => <SelectItem key={i} value={String(i)}>{h}</SelectItem>)}</SelectContent></Select></div>
                  <div className="space-y-1"><Label>Coluna da descrição</Label><Select value={mapping.description} onValueChange={v => setMapping(p => ({ ...p, description: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Não seleccionado</SelectItem>{headers.map((h,i) => <SelectItem key={i} value={String(i)}>{h}</SelectItem>)}</SelectContent></Select></div>
                  <div className="space-y-1"><Label>Referência (opcional)</Label><Select value={mapping.reference} onValueChange={v => setMapping(p => ({ ...p, reference: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Sem referência</SelectItem>{headers.map((h,i) => <SelectItem key={i} value={String(i)}>{h}</SelectItem>)}</SelectContent></Select></div>
                </div>
                <div className="space-y-1"><Label>Estrutura do valor</Label><Select value={amountMode} onValueChange={v => setAmountMode(v as 'signed' | 'columns')}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="signed">Uma coluna com sinal (+ receita / - despesa)</SelectItem><SelectItem value="columns">Colunas separadas de débito e crédito</SelectItem></SelectContent></Select></div>
                {amountMode === 'signed' ? (
                  <div className="space-y-1"><Label>Coluna do valor</Label><Select value={mapping.amount} onValueChange={v => setMapping(p => ({ ...p, amount: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Não seleccionado</SelectItem>{headers.map((h,i) => <SelectItem key={i} value={String(i)}>{h}</SelectItem>)}</SelectContent></Select></div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1"><Label>Coluna do débito</Label><Select value={mapping.debit} onValueChange={v => setMapping(p => ({ ...p, debit: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Não seleccionado</SelectItem>{headers.map((h,i) => <SelectItem key={i} value={String(i)}>{h}</SelectItem>)}</SelectContent></Select></div>
                    <div className="space-y-1"><Label>Coluna do crédito</Label><Select value={mapping.credit} onValueChange={v => setMapping(p => ({ ...p, credit: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Não seleccionado</SelectItem>{headers.map((h,i) => <SelectItem key={i} value={String(i)}>{h}</SelectItem>)}</SelectContent></Select></div>
                  </div>
                )}
                <p className="text-xs text-muted-foreground">A primeira linha é tratada como cabeçalho. Datas e valores têm de ser interpretáveis com o formato seleccionado.</p>
                <Button variant="outline" onClick={prepareRows}>Validar e pré-visualizar</Button>
                {preparedRows.length > 0 && (
                  <div className="space-y-2 rounded-md bg-muted/40 p-3">
                    <p className="text-sm font-medium">{preparedRows.length} linhas válidas · {invalidRows} linhas inválidas</p>
                    <div className="max-h-44 overflow-auto text-xs">
                      {preparedRows.slice(0,5).map(row => <p key={row.row_number}>Linha {row.row_number}: {row.transaction_date} · {row.description} · {row.transaction_type === 'income' ? '+' : '-'}{formatMoney(row.amount, activeAccounts.find(a => a.id === accountId)?.asset_code ?? 'EUR')}</p>)}
                    </div>
                    {invalidExamples.map(error => <p key={error} className="text-xs text-destructive">{error}</p>)}
                    <Button onClick={() => stageMutation.mutate()} disabled={stageMutation.isPending || !accountId}><Upload className="mr-2 h-4 w-4" /> Preparar importação</Button>
                  </div>
                )}
              </div>
            )}
            {preparedRows.length === 0 && invalidExamples.length > 0 && (
              <div className="rounded-md border border-destructive/30 p-3 text-sm">
                <p className="font-medium">{invalidRows} linhas inválidas; não existe nenhuma linha pronta para importar.</p>
                {invalidExamples.map(error => <p key={error} className="text-xs text-destructive">{error}</p>)}
              </div>
            )}
            {batchesQuery.data && batchesQuery.data.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">Importações recentes</p>
                {batchesQuery.data.map(batch => <div key={batch.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2 text-sm">
                  <div><p className="font-medium">{batch.source_file_name}</p><p className="text-xs text-muted-foreground">{new Date(batch.created_at).toLocaleString('pt-PT')} · {batch.status === 'confirmed' ? 'Confirmado' : batch.status === 'staged' ? 'Por confirmar' : 'Cancelado'}</p></div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs text-muted-foreground">{batch.imported_rows} importados · {batch.duplicate_rows} duplicados · {batch.invalid_rows} inválidos</p>
                    {batch.status === 'staged' && <Button size="sm" onClick={() => confirmMutation.mutate(batch.id)} disabled={confirmMutation.isPending || cancelMutation.isPending}><ShieldCheck className="mr-1 h-4 w-4" /> Confirmar</Button>}
                    {batch.status === 'staged' && <Button size="sm" variant="outline" onClick={() => cancelMutation.mutate(batch.id)} disabled={confirmMutation.isPending || cancelMutation.isPending}>Cancelar</Button>}
                  </div>
                </div>)}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {canReconcile && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><RefreshCw className="h-5 w-5" /> Reconciliação assistida</CardTitle>
            <CardDescription>O FKT sugere compromissos por activo, sentido do movimento, valor, data e semelhança da descrição. A correspondência só é gravada após confirmação humana.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1">
              <Label>Movimento por reconciliar</Label>
              <Select value={selectedTransactionId} onValueChange={value => setSelectedTransactionId(value)}>
                <SelectTrigger><SelectValue placeholder="Seleccione um movimento" /></SelectTrigger>
                <SelectContent>{unallocatedTransactions.slice(0,200).map(tx => <SelectItem key={tx.id} value={tx.id}>{tx.transaction_date} · {tx.description} · {formatMoney(Number(tx.amount),tx.asset_code)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {selectedTransaction && (
              <>
                <div className="rounded-md bg-muted/40 p-3 text-sm">
                  <p className="font-medium">{selectedTransaction.description}</p>
                  <p className="text-xs text-muted-foreground">{selectedTransaction.transaction_date} · {selectedTransaction.transaction_type === 'income' ? 'Receita' : 'Despesa'} · {formatMoney(Number(selectedTransaction.amount),selectedTransaction.asset_code)}</p>
                  {candidateItems[0]?.score >= 3 ? <p className="mt-2 text-xs">Sugestão principal: {candidateItems[0].item.description} · saldo em aberto {formatMoney(candidateItems[0].open,selectedTransaction.asset_code)}. A sugestão não é aplicada automaticamente.</p> : <p className="mt-2 text-xs text-muted-foreground">Sem correspondência suficientemente forte. Seleccione manualmente o compromisso correcto.</p>}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1"><Label>Compromisso a associar</Label><Select value={selectedItemId} onValueChange={value => {
                    setSelectedItemId(value);
                    const item = items.find(entry => entry.id === value);
                    if (item && selectedTransaction) setReconcileAmount(String(Math.min(Number(selectedTransaction.amount),remaining(item,allocations))));
                  }}><SelectTrigger><SelectValue placeholder="Seleccionar compromisso" /></SelectTrigger><SelectContent>{items.filter(item => item.status === 'open' && item.asset_code === selectedTransaction.asset_code && item.item_type === (selectedTransaction.transaction_type === 'income' ? 'receivable' : 'payable') && remaining(item,allocations)>0).map(item => <SelectItem key={item.id} value={item.id}>{item.description} · em aberto {formatMoney(remaining(item,allocations),item.asset_code)}</SelectItem>)}</SelectContent></Select></div>
                  <div className="space-y-1"><Label>Montante a reconciliar</Label><Input inputMode="decimal" value={reconcileAmount} onChange={event => setReconcileAmount(event.target.value)} /></div>
                </div>
                <Button onClick={() => reconcileMutation.mutate()} disabled={reconcileMutation.isPending || !selectedItemId || !reconcileAmount}>Confirmar correspondência</Button>
              </>
            )}
            {!selectedTransaction && <p className="text-sm text-muted-foreground">{unallocatedTransactions.length} movimentos disponíveis para reconciliação.</p>}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownToLine, ArrowUpFromLine, ListTodo, Wallet } from 'lucide-react';
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardWidgetHeader } from '@/components/dashboard/DashboardWidgetHeader';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { supabase } from '@/integrations/supabase/client';
import { sumOutstandingByType } from '@/pages/gestao/financeCalculations';

type FinanceCapabilityClient = {
  rpc: (fn: 'fkt_finance_can', args: { _workspace_id: string; _capability: 'view_finance' }) =>
    PromiseLike<{ data: boolean | null; error: { message: string } | null }>;
};
const financeCapabilityDb = supabase as unknown as FinanceCapabilityClient;

type Account = {
  id: string;
  asset_code: string;
  opening_balance: number;
  opening_balance_date: string;
};
type Item = { id: string; item_type: string; amount: number; asset_code: string };
type Allocation = { item_id: string; amount: number };
type Transaction = {
  account_id: string;
  transaction_type: string;
  transaction_date: string;
  amount: number;
  asset_code: string;
};

function localDateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function todayKey() {
  return localDateKey(new Date());
}

async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const pageSize = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

function formatAmount(value: number, asset: string) {
  try {
    return new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: asset,
      maximumFractionDigits: asset === 'BTC' ? 8 : undefined,
    }).format(value);
  } catch {
    return `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 8 }).format(value)} ${asset}`;
  }
}

export function CoreFinanceSummary() {
  const [periodMonths, setPeriodMonths] = useState<3 | 6 | 12>(6);
  const { workspace, isLoading: workspaceLoading, isError: workspaceError } = useModuloActivo();
  const workspaceId = workspace?.id ?? null;

  const financeCapabilityQuery = useQuery({
    queryKey: ['core-dashboard-finance-capability', workspaceId, 'view_finance'],
    enabled: !!workspaceId && !workspaceError,
    queryFn: async () => {
      const { data, error } = await financeCapabilityDb.rpc('fkt_finance_can', {
        _workspace_id: workspaceId!,
        _capability: 'view_finance',
      });
      if (error) throw error;
      return data === true;
    },
    staleTime: 30_000,
  });
  const canViewFinance = financeCapabilityQuery.data === true;

  const overdueTasksQuery = useQuery({
    queryKey: ['core-dashboard-overdue-tasks', workspaceId],
    enabled: !!workspaceId && !workspaceError,
    queryFn: async () => {
      const { count, error } = await supabase.from('core_tasks')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', workspaceId!)
        .neq('status', 'done')
        .lt('due_date', todayKey());
      if (error) throw error;
      return count ?? 0;
    },
    staleTime: 30_000,
  });

  const financeQuery = useQuery({
    queryKey: ['core-dashboard-finance-summary', workspaceId],
    enabled: !!workspaceId && !workspaceError && canViewFinance,
    queryFn: async () => {
      const [accounts, items, allocations, transactions] = await Promise.all([
        fetchAllPages<Account>((from, to) => supabase.from('finance_accounts')
          .select('id,asset_code,opening_balance,opening_balance_date')
          .eq('workspace_id', workspaceId!)
          .range(from, to)),
        fetchAllPages<Item>((from, to) => supabase.from('finance_items')
          .select('id,item_type,amount,asset_code')
          .eq('workspace_id', workspaceId!)
          .eq('status', 'open')
          .range(from, to)),
        fetchAllPages<Allocation>((from, to) => supabase.from('finance_allocations')
          .select('item_id,amount')
          .eq('workspace_id', workspaceId!)
          .range(from, to)),
        fetchAllPages<Transaction>((from, to) => supabase.from('finance_transactions')
          .select('account_id,transaction_type,transaction_date,amount,asset_code')
          .eq('workspace_id', workspaceId!)
          .range(from, to)),
      ]);

      return { accounts, items, allocations, transactions };
    },
    staleTime: 30_000,
  });

  const summary = useMemo(() => {
    if (!financeQuery.data) return [];
    const { accounts, items, allocations, transactions } = financeQuery.data;
    const today = todayKey();
    const assets = [...new Set([...accounts.map(row => row.asset_code), ...items.map(row => row.asset_code)])].sort();

    return assets.map(assetCode => {
      const assetAccounts = accounts.filter(account => account.asset_code === assetCode);
      const assetItems = items.filter(item => item.asset_code === assetCode);
      const balance = assetAccounts.length === 0 ? null : assetAccounts.reduce((total, account) => {
        const movementTotal = transactions
          .filter(tx => tx.account_id === account.id &&
            tx.transaction_date >= account.opening_balance_date &&
            tx.transaction_date <= today)
          .reduce((sum, tx) => {
            if (tx.transaction_type === 'income' || tx.transaction_type === 'transfer_in') return sum + Number(tx.amount);
            if (tx.transaction_type === 'expense' || tx.transaction_type === 'transfer_out') return sum - Number(tx.amount);
            return sum;
          }, 0);
        return total + Number(account.opening_balance) + movementTotal;
      }, 0);

      return {
        assetCode,
        balance,
        receivable: sumOutstandingByType(assetItems, allocations, 'receivable'),
        payable: sumOutstandingByType(assetItems, allocations, 'payable'),
      };
    });
  }, [financeQuery.data]);

  const cashflow = useMemo(() => {
    if (!financeQuery.data) return [];
    const { accounts, transactions } = financeQuery.data;
    const today = todayKey();
    const current = new Date();
    const firstMonth = new Date(current.getFullYear(), current.getMonth() - periodMonths + 1, 1);
    const monthKeys = Array.from({ length: periodMonths }, (_, index) => {
      const date = new Date(firstMonth.getFullYear(), firstMonth.getMonth() + index, 1);
      return { key: date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0'), label: new Intl.DateTimeFormat('pt-PT', { month: 'short', year: '2-digit' }).format(date) };
    });
    const assetCodes = [...new Set(accounts.map(account => account.asset_code))].sort();

    return assetCodes.map(assetCode => {
      const assetAccounts = accounts.filter(account => account.asset_code === assetCode);
      const rows = monthKeys.map(month => {
        const monthEnd = month.key === today.slice(0, 7)
          ? today
          : localDateKey(new Date(Number(month.key.slice(0, 4)), Number(month.key.slice(5, 7)), 0));
        let inflows = 0;
        let outflows = 0;
        let balance = 0;
        assetAccounts.forEach(account => {
          if (account.opening_balance_date > monthEnd) return;
          balance += Number(account.opening_balance);
          transactions.forEach(tx => {
            if (tx.account_id !== account.id || tx.transaction_date < account.opening_balance_date || tx.transaction_date > monthEnd) return;
            if (tx.transaction_type === 'income' || tx.transaction_type === 'transfer_in') balance += Number(tx.amount);
            else if (tx.transaction_type === 'expense' || tx.transaction_type === 'transfer_out') balance -= Number(tx.amount);
            if (tx.transaction_date.startsWith(month.key)) {
              // Internal transfers affect account balances, but are not external cash inflows/outflows.
              if (tx.transaction_type === 'income') inflows += Number(tx.amount);
              else if (tx.transaction_type === 'expense') outflows += Number(tx.amount);
            }
          });
        });
        return { ...month, inflows, outflows, balance };
      });
      return { assetCode, rows };
    });
  }, [financeQuery.data, periodMonths]);

  return (
    <section className="min-w-0 space-y-3" aria-label="Resumo financeiro">
      <DashboardWidgetHeader title="Resumo financeiro" icon={<Wallet className="h-4 w-4" />} />
      <p className="text-xs text-muted-foreground">A receber e A pagar mostram compromissos abertos e respectivos saldos remanescentes, sem filtro temporal. O período seleccionado abaixo aplica-se apenas aos movimentos de caixa.</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {workspaceLoading || financeCapabilityQuery.isLoading || (canViewFinance && financeQuery.isLoading) ? (
          <div role="status" aria-label="A carregar resumo financeiro" aria-live="polite" aria-busy="true" className="contents">
            {[0, 1, 2, 3].map(value => <div key={value} aria-hidden="true" className="h-28 animate-pulse rounded-lg bg-muted" />)}
          </div>
        ) : workspaceError ? (
          <Card role="alert" aria-live="assertive"><CardContent className="p-4 text-sm text-muted-foreground">Não foi possível confirmar o workspace activo.</CardContent></Card>
        ) : !workspaceId ? (
          <Card><CardContent className="p-4 text-sm text-muted-foreground">Seleccione um workspace para consultar os indicadores financeiros.</CardContent></Card>
        ) : financeCapabilityQuery.isError ? (
          <Card role="alert" aria-live="assertive"><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4"><p className="text-sm text-muted-foreground">Não foi possível confirmar as permissões da Tesouraria.</p><button type="button" className="text-sm font-medium underline" onClick={() => void financeCapabilityQuery.refetch()} disabled={financeCapabilityQuery.isFetching}>Tentar novamente</button></CardContent></Card>
        ) : !canViewFinance ? (
          <Card><CardContent className="p-4 text-sm text-muted-foreground">Sem permissão para consultar os indicadores financeiros.</CardContent></Card>
        ) : financeQuery.isError ? (
          <Card role="alert" aria-live="assertive">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="text-sm text-muted-foreground">Não foi possível consultar os dados financeiros. Confirme o acesso à Tesouraria.</p>
              <button type="button" className="text-sm font-medium underline" onClick={() => void financeQuery.refetch()} disabled={financeQuery.isFetching}>Tentar novamente</button>
            </CardContent>
          </Card>
        ) : summary.length === 0 ? (
          <Card><CardContent className="p-4 text-sm text-muted-foreground">Ainda não existem contas ou compromissos financeiros neste workspace.</CardContent></Card>
        ) : (
          <>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><ArrowDownToLine className="h-4 w-4" />A receber</CardTitle></CardHeader>
              <CardContent className="space-y-1">
                {summary.map(row => <div key={row.assetCode} className="flex justify-between gap-2 text-sm"><span className="text-muted-foreground">{row.assetCode}</span><strong className="tabular-nums">{formatAmount(row.receivable, row.assetCode)}</strong></div>)}
                <Link to="/finance" className="inline-block pt-2 text-xs font-medium underline underline-offset-4">Abrir Tesouraria</Link>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><ArrowUpFromLine className="h-4 w-4" />A pagar</CardTitle></CardHeader>
              <CardContent className="space-y-1">
                {summary.map(row => <div key={row.assetCode} className="flex justify-between gap-2 text-sm"><span className="text-muted-foreground">{row.assetCode}</span><strong className="tabular-nums">{formatAmount(row.payable, row.assetCode)}</strong></div>)}
                <Link to="/finance" className="inline-block pt-2 text-xs font-medium underline underline-offset-4">Abrir Tesouraria</Link>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Wallet className="h-4 w-4" />Saldo calculado</CardTitle></CardHeader>
              <CardContent className="space-y-1">
                {summary.map(row => <div key={row.assetCode} className="flex justify-between gap-2 text-sm"><span className="text-muted-foreground">{row.assetCode}</span><strong className="tabular-nums">{row.balance === null ? '—' : formatAmount(row.balance, row.assetCode)}</strong></div>)}
                <Link to="/finance" className="inline-block pt-2 text-xs font-medium underline underline-offset-4">Abrir Tesouraria</Link>
              </CardContent>
            </Card>
          </>
        )}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><ListTodo className="h-4 w-4" />Tarefas Core atrasadas</CardTitle></CardHeader>
          <CardContent className="flex items-center justify-between gap-3">
            {workspaceLoading || overdueTasksQuery.isLoading ? <span className="text-sm text-muted-foreground" role="status" aria-live="polite">A carregar…</span> : !workspaceId ? <span className="text-sm text-muted-foreground">Sem workspace.</span> : workspaceError || overdueTasksQuery.isError ? (
              <div className="space-y-1">
                <p className="text-sm text-destructive" role="alert" aria-live="assertive">Não foi possível confirmar a contagem.</p>
                <button type="button" className="text-xs font-medium underline" onClick={() => void overdueTasksQuery.refetch()} disabled={overdueTasksQuery.isFetching}>Tentar novamente</button>
              </div>
            ) : <strong className="text-2xl tabular-nums">{overdueTasksQuery.data}</strong>}
            <Link to="/tarefas" className="text-xs font-medium underline underline-offset-4">Abrir tarefas</Link>
          </CardContent>
        </Card>
      </div>
      <section className="space-y-3" aria-label="Resumo do período seleccionado">
        <DashboardWidgetHeader title="Movimento líquido do período" icon={<Wallet className="h-4 w-4" />} />
        {workspaceLoading || financeCapabilityQuery.isLoading || (canViewFinance && financeQuery.isLoading) ? (
          <div role="status" aria-label="A carregar movimentos financeiros" aria-live="polite" aria-busy="true" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map(value => <div key={value} aria-hidden="true" className="h-24 animate-pulse rounded-lg bg-muted" />)}
          </div>
        ) : workspaceError ? (
          <Card role="alert" aria-live="assertive"><CardContent className="p-4 text-sm text-muted-foreground">Não foi possível confirmar o workspace activo.</CardContent></Card>
        ) : !workspaceId ? (
          <Card><CardContent className="p-4 text-sm text-muted-foreground">Seleccione um workspace para consultar os movimentos.</CardContent></Card>
        ) : financeCapabilityQuery.isError ? (
          <Card role="alert" aria-live="assertive"><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4"><p className="text-sm text-muted-foreground">Não foi possível confirmar as permissões financeiras.</p><button type="button" className="text-sm font-medium underline" onClick={() => void financeCapabilityQuery.refetch()} disabled={financeCapabilityQuery.isFetching}>Tentar novamente</button></CardContent></Card>
        ) : !canViewFinance ? (
          <Card><CardContent className="p-4 text-sm text-muted-foreground">Sem permissão para consultar os movimentos financeiros.</CardContent></Card>
        ) : financeQuery.isError ? (
          <Card role="alert" aria-live="assertive">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="text-sm text-muted-foreground">Não foi possível calcular os movimentos do período.</p>
              <button type="button" className="text-sm font-medium underline" onClick={() => void financeQuery.refetch()} disabled={financeQuery.isFetching}>Tentar novamente</button>
            </CardContent>
          </Card>
        ) : cashflow.length === 0 ? (
          <Card><CardContent className="p-4 text-sm text-muted-foreground">Sem contas para calcular movimentos.</CardContent></Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {cashflow.map(series => {
              const inflows = series.rows.reduce((total, row) => total + row.inflows, 0);
              const outflows = series.rows.reduce((total, row) => total + row.outflows, 0);
              const net = inflows - outflows;
              return (
                <Card key={series.assetCode}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">{series.assetCode} · {periodMonths} meses</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex justify-between gap-2 text-sm"><span className="text-muted-foreground">Entradas</span><strong className="tabular-nums">{formatAmount(inflows, series.assetCode)}</strong></div>
                    <div className="flex justify-between gap-2 text-sm"><span className="text-muted-foreground">Saídas</span><strong className="tabular-nums">{formatAmount(outflows, series.assetCode)}</strong></div>
                    <div className="flex justify-between gap-2 border-t pt-2 text-sm"><span className="text-muted-foreground">Variação líquida</span><strong className="tabular-nums">{formatAmount(net, series.assetCode)}</strong></div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
        <p className="text-xs text-muted-foreground">Valores calculados a partir de movimentos externos registados no período seleccionado. Não representam receitas/despesas contabilísticas; transferências internas são excluídas. Cada activo é apresentado separadamente.</p>
      </section>
      <section className="space-y-3" aria-label="Fluxo de caixa efectivo">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <DashboardWidgetHeader title="Fluxo de caixa efectivo" icon={<Wallet className="h-4 w-4" />} />
          <label className="flex items-center gap-2 text-sm text-muted-foreground">Período
            <select aria-label="Período do fluxo de caixa" className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground" value={periodMonths} onChange={event => setPeriodMonths(Number(event.target.value) as 3 | 6 | 12)}>
              <option value={3}>3 meses</option><option value={6}>6 meses</option><option value={12}>12 meses</option>
            </select>
          </label>
        </div>
        {workspaceLoading || financeCapabilityQuery.isLoading || (canViewFinance && financeQuery.isLoading) ? <div role="status" aria-label="A carregar fluxo de caixa" aria-live="polite" aria-busy="true" className="h-64 animate-pulse rounded-lg bg-muted" /> : workspaceError ? <Card role="alert" aria-live="assertive"><CardContent className="p-4 text-sm text-muted-foreground">Não foi possível confirmar o workspace activo; o fluxo de caixa não pode ser apresentado.</CardContent></Card> : !workspaceId ? <Card><CardContent className="p-4 text-sm text-muted-foreground">Seleccione um workspace para consultar o fluxo de caixa.</CardContent></Card> : financeCapabilityQuery.isError ? <Card role="alert" aria-live="assertive"><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4"><p className="text-sm text-muted-foreground">Não foi possível confirmar as permissões financeiras.</p><button type="button" className="text-sm font-medium underline" onClick={() => void financeCapabilityQuery.refetch()} disabled={financeCapabilityQuery.isFetching}>Tentar novamente</button></CardContent></Card> : !canViewFinance ? <Card><CardContent className="p-4 text-sm text-muted-foreground">Sem permissão para consultar o fluxo de caixa.</CardContent></Card> : financeQuery.isError ? <Card role="alert" aria-live="assertive"><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4"><p className="text-sm text-muted-foreground">Não foi possível carregar os movimentos financeiros.</p><button type="button" className="text-sm font-medium underline" onClick={() => void financeQuery.refetch()} disabled={financeQuery.isFetching}>Tentar novamente</button></CardContent></Card> : cashflow.length === 0 ? <Card><CardContent className="p-4 text-sm text-muted-foreground">Ainda não existem contas para apresentar o fluxo de caixa.</CardContent></Card> : cashflow.map(series => (
          <Card key={series.assetCode}>
            <CardHeader className="pb-1"><CardTitle className="text-sm">{series.assetCode}</CardTitle></CardHeader>
            <CardContent>
              <div className="h-64 w-full" role="img" aria-label={`Entradas, saídas e evolução do saldo em ${series.assetCode}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={series.rows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={value => new Intl.NumberFormat('pt-PT', { notation: 'compact', maximumFractionDigits: 1 }).format(Number(value))} />
                    <Tooltip formatter={(value, name) => [formatAmount(Number(value), series.assetCode), name === 'inflows' ? 'Entradas' : name === 'outflows' ? 'Saídas' : 'Saldo final']} />
                    <Legend formatter={value => value === 'inflows' ? 'Entradas' : value === 'outflows' ? 'Saídas' : 'Saldo final'} />
                    <Bar dataKey="inflows" name="inflows" fill="hsl(var(--chart-2))" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="outflows" name="outflows" fill="hsl(var(--chart-4))" radius={[3, 3, 0, 0]} />
                    <Line dataKey="balance" name="balance" type="monotone" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Entradas e saídas representam movimentos externos; transferências entre contas afectam o saldo, mas não são contadas como entradas ou saídas. O saldo final resulta dos saldos iniciais e dos movimentos registados até ao fim de cada mês. Cada activo é apresentado separadamente.</p>
            </CardContent>
          </Card>
        ))}
      </section>

    </section>
  );
}

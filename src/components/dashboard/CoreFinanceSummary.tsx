import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownToLine, ArrowUpFromLine, ListTodo, Wallet } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardWidgetHeader } from '@/components/dashboard/DashboardWidgetHeader';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { supabase } from '@/integrations/supabase/client';
import { sumOutstandingByType } from '@/pages/gestao/financeCalculations';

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

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function localTodayKey() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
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
  const { workspace, isLoading: workspaceLoading, isError: workspaceError } = useModuloActivo();
  const workspaceId = workspace?.id ?? null;

  const overdueTasksQuery = useQuery({
    queryKey: ['core-dashboard-overdue-tasks', workspaceId],
    enabled: !!workspaceId && !workspaceError,
    queryFn: async () => {
      const { count, error } = await supabase.from('core_tasks')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', workspaceId!)
        .neq('status', 'done')
        .lt('due_date', localTodayKey());
      if (error) throw error;
      return count ?? 0;
    },
    staleTime: 30_000,
  });

  const financeQuery = useQuery({
    queryKey: ['core-dashboard-finance-summary', workspaceId],
    enabled: !!workspaceId && !workspaceError,
    queryFn: async () => {
      const [accountsResult, itemsResult, allocationsResult, transactionsResult] = await Promise.all([
        supabase.from('finance_accounts')
          .select('id,asset_code,opening_balance,opening_balance_date')
          .eq('workspace_id', workspaceId!),
        supabase.from('finance_items')
          .select('id,item_type,amount,asset_code')
          .eq('workspace_id', workspaceId!)
          .eq('status', 'open'),
        supabase.from('finance_allocations')
          .select('item_id,amount')
          .eq('workspace_id', workspaceId!),
        supabase.from('finance_transactions')
          .select('account_id,transaction_type,transaction_date,amount,asset_code')
          .eq('workspace_id', workspaceId!),
      ]);

      const error = accountsResult.error || itemsResult.error || allocationsResult.error || transactionsResult.error;
      if (error) throw error;

      return {
        accounts: (accountsResult.data ?? []) as Account[],
        items: (itemsResult.data ?? []) as Item[],
        allocations: (allocationsResult.data ?? []) as Allocation[],
        transactions: (transactionsResult.data ?? []) as Transaction[],
      };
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
      const balance = assetAccounts.reduce((total, account) => {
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

  return (
    <section className="col-span-full space-y-3" aria-label="Resumo financeiro">
      <DashboardWidgetHeader title="Resumo financeiro" icon={<Wallet className="h-4 w-4" />} />
      {workspaceLoading || financeQuery.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map(value => <div key={value} className="h-28 animate-pulse rounded-lg bg-muted" />)}
        </div>
      ) : workspaceError ? (
        <Card role="alert"><CardContent className="p-4 text-sm text-muted-foreground">Não foi possível confirmar o workspace activo.</CardContent></Card>
      ) : financeQuery.isError ? (
        <Card role="alert">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="text-sm text-muted-foreground">Não foi possível consultar os dados financeiros. Confirme o acesso à Tesouraria.</p>
            <button type="button" className="text-sm font-medium underline" onClick={() => void financeQuery.refetch()} disabled={financeQuery.isFetching}>Tentar novamente</button>
          </CardContent>
        </Card>
      ) : summary.length === 0 ? (
        <Card><CardContent className="p-4 text-sm text-muted-foreground">Ainda não existem contas ou compromissos financeiros neste workspace.</CardContent></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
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
              {summary.map(row => <div key={row.assetCode} className="flex justify-between gap-2 text-sm"><span className="text-muted-foreground">{row.assetCode}</span><strong className="tabular-nums">{formatAmount(row.balance, row.assetCode)}</strong></div>)}
              <Link to="/finance" className="inline-block pt-2 text-xs font-medium underline underline-offset-4">Abrir Tesouraria</Link>
            </CardContent>
          </Card>
        </div>
      )}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <ListTodo className="h-4 w-4" />Tarefas Core atrasadas
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          {workspaceLoading || overdueTasksQuery.isLoading ? (
            <span className="text-sm text-muted-foreground">A carregar…</span>
          ) : !workspaceId ? (
            <span className="text-sm text-muted-foreground">Configure um workspace para consultar as tarefas.</span>
          ) : workspaceError || overdueTasksQuery.isError ? (
            <span className="text-sm text-muted-foreground">Não foi possível confirmar a contagem.</span>
          ) : (
            <strong className="text-2xl tabular-nums">{overdueTasksQuery.data}</strong>
          )}
          <Link to="/tarefas" className="text-xs font-medium underline underline-offset-4">Abrir tarefas</Link>
        </CardContent>
      </Card>
    </section>
  );
}

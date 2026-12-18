import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { AppLayout } from '@/components/layout/AppLayout';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { FinanceDocumentsPanel } from './FinanceDocumentsPanel';
import { FinanceBankPanel } from './FinanceBankPanel';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowDownCircle, ArrowLeftRight, ArrowUpCircle, Download, Landmark, Plus, Wallet, Users } from 'lucide-react';

type Asset = { code: string; asset_type: string; decimal_places: number; is_active: boolean };
type Account = {
  id: string; workspace_id: string; name: string; account_type: string; asset_code: string;
  opening_balance: number; opening_balance_date: string; is_active: boolean;
};
type Item = {
  id: string; workspace_id: string; item_type: string; description: string; entity_id: string | null; asset_code: string;
  amount: number; due_date: string | null; status: string;
};
type CoreEntity = { id: string; name: string; entity_type: 'person' | 'organization'; tax_id: string | null };
type Allocation = { id: string; workspace_id: string; item_id: string; transaction_id: string; amount: number };
type Transaction = {
  id: string; workspace_id: string; account_id: string; item_id: string | null;
  transaction_type: string; description: string; transaction_date: string;
  asset_code: string; amount: number;
};

const today = () => new Date().toISOString().slice(0, 10);
const numberValue = (value: string) => Number(value.replace(',', '.'));

const remainingForItem = (item: Item, allocations: Allocation[]) =>
  Math.max(0, Number(item.amount) - allocations
    .filter(allocation => allocation.item_id === item.id)
    .reduce((sum, allocation) => sum + Number(allocation.amount), 0));

const forecastDate = (days: number) => {
  const date = new Date(today() + 'T00:00:00.000Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const csvCell = (value: string | number | null | undefined) => {
  let text = value == null ? '' : String(value);
  if (typeof value === 'string' && /^[=+@-]/.test(text.trimStart())) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

function formatAmount(value: number, asset: string) {
  if (asset === 'BTC') return `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 8 }).format(value)} BTC`;
  try {
    return new Intl.NumberFormat('pt-PT', { style: 'currency', currency: asset }).format(value);
  } catch {
    return `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 2 }).format(value)} ${asset}`;
  }
}

export default function Tesouraria() {
  const { user } = useAuth();
  const { workspace } = useModuloActivo();
  const { hasOwnerAccess, isOwner, isLoading: roleLoading } = useWorkspaceRole();
  const workspaceId = workspace?.id ?? null;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [accountForm, setAccountForm] = useState({ name: '', account_type: 'bank', asset_code: 'EUR', opening_balance: '0' });
  const [itemForm, setItemForm] = useState({ item_type: 'payable', description: '', entity_id: '', asset_code: 'EUR', amount: '', due_date: '' });
  const [transactionForm, setTransactionForm] = useState({ account_id: '', transaction_type: 'expense', description: '', amount: '', transaction_date: today() });
  const [transferForm, setTransferForm] = useState({ from_account_id: '', to_account_id: '', from_amount: '', to_amount: '', exchange_rate: '', fee_amount: '0', transfer_date: today(), description: '' });
  const [settlementForm, setSettlementForm] = useState({ item_id: '', account_id: '', amount: '', transaction_date: today() });

  const financeMembersQuery = useQuery({
    queryKey: ['finance-workspace-members', workspaceId],
    enabled: !!workspaceId && hasOwnerAccess && !roleLoading,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('core-workspace-invitations', {
        body: { action: 'list_members', workspace_id: workspaceId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data as {
        owner: { user_id: string; email: string | null };
        members: Array<{ user_id: string; email: string | null; role: string; editable: boolean }>;
      };
    },
  });
  const financeCapabilitiesQuery = useQuery({
    queryKey: ['finance-member-capabilities', workspaceId],
    enabled: !!workspaceId && hasOwnerAccess && !roleLoading,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_finance_list_capabilities', { _workspace_id: workspaceId! });
      if (error) throw error;
      return (data ?? []) as Array<{ user_id: string; capability: string; note: string | null; granted_at: string }>;
    },
  });
  const financeCapabilityMutation = useMutation({
    mutationFn: async ({ userId, capability, granted }: { userId: string; capability: string; granted: boolean }) => {
      if (!workspaceId) throw new Error('Workspace não disponível.');
      const result = granted
        ? await supabase.rpc('fkt_finance_revoke_capability', { _workspace_id: workspaceId, _user_id: userId, _capability: capability })
        : await supabase.rpc('fkt_finance_grant_capability', { _workspace_id: workspaceId, _user_id: userId, _capability: capability, _note: null });
      if (result.error) throw result.error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['finance-member-capabilities', workspaceId] });
      toast({ title: 'Permissões Finance actualizadas.' });
    },
    onError: error => toast({ title: 'Não foi possível actualizar as permissões', description: error.message, variant: 'destructive' }),
  });
  const financePermissionOptions = [
    { key: 'view_finance', label: 'Consultar Finance' },
    { key: 'manage_accounts', label: 'Gerir contas' },
    { key: 'manage_items', label: 'Gerir compromissos' },
    { key: 'manage_transactions', label: 'Registar movimentos e transferências' },
    { key: 'view_documents', label: 'Consultar anexos financeiros' },
    { key: 'manage_documents', label: 'Anexar documentos financeiros' },
    { key: 'manage_imports', label: 'Importar extratos bancários (requer Consultar Finance)' },
    { key: 'reconcile_transactions', label: 'Reconciliar movimentos bancários (requer Consultar Finance)' },
  ];

  const assetsQuery = useQuery({
    queryKey: ['finance-assets'],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await supabase.from('finance_assets').select('*').eq('is_active', true).order('code');
      if (error) throw error;
      return data as Asset[];
    },
  });
  const entitiesQuery = useQuery({
    queryKey: ['core-entities-finance', workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await supabase.from('core_entities').select('id,name,entity_type,tax_id').eq('workspace_id', workspaceId!).order('name');
      if (error) throw error;
      return data as CoreEntity[];
    },
  });
  const accountsQuery = useQuery({
    queryKey: ['finance-accounts', workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await supabase.from('finance_accounts').select('*').eq('workspace_id', workspaceId!).order('name');
      if (error) throw error;
      return data as Account[];
    },
  });
  const itemsQuery = useQuery({
    queryKey: ['finance-items', workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await supabase.from('finance_items').select('*').eq('workspace_id', workspaceId!).eq('status', 'open').order('due_date', { ascending: true });
      if (error) throw error;
      return data as Item[];
    },
  });
  const allocationsQuery = useQuery({
    queryKey: ['finance-allocations', workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await supabase.from('finance_allocations').select('*').eq('workspace_id', workspaceId!);
      if (error) throw error;
      return data as Allocation[];
    },
  });
  const transactionsQuery = useQuery({
    queryKey: ['finance-transactions', workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await supabase.from('finance_transactions').select('*').eq('workspace_id', workspaceId!).order('transaction_date', { ascending: false });
      if (error) throw error;
      return data as Transaction[];
    },
  });

  const accounts = accountsQuery.data ?? [];
  const items = itemsQuery.data ?? [];
  const entities = entitiesQuery.data ?? [];
  const transactions = transactionsQuery.data ?? [];
  const allocations = allocationsQuery.data ?? [];
  const assets = assetsQuery.data ?? [];
  const busy = accountsQuery.isLoading || itemsQuery.isLoading || transactionsQuery.isLoading || assetsQuery.isLoading || allocationsQuery.isLoading || entitiesQuery.isLoading;
  const loadError = accountsQuery.error || itemsQuery.error || transactionsQuery.error || assetsQuery.error || allocationsQuery.error;

  const currentAccounts = useMemo(() => {
    const grouped = new Map<string, { entityId: string; assetCode: string; receivable: number; payable: number; openItems: number; settledItems: number }>();
    items.forEach(item => {
      if (!item.entity_id) return;
      const remaining = remainingForItem(item, allocations);
      const itemAllocations = allocations.filter(allocation => allocation.item_id === item.id);
      if (remaining <= 0 && itemAllocations.length === 0) return;
      const key = `${item.entity_id}:${item.asset_code}`;
      const row = grouped.get(key) ?? { entityId: item.entity_id, assetCode: item.asset_code, receivable: 0, payable: 0, openItems: 0, settledItems: 0 };
      if (remaining > 0) {
        if (item.item_type === 'receivable') row.receivable += remaining;
        else row.payable += remaining;
        row.openItems += 1;
      } else {
        row.settledItems += 1;
      }
      grouped.set(key, row);
    });
    return [...grouped.values()].map(row => ({
      ...row,
      entity: entities.find(entity => entity.id === row.entityId),
      items: items.filter(item => item.entity_id === row.entityId && item.asset_code === row.assetCode &&
        (remainingForItem(item, allocations) > 0 || allocations.some(allocation => allocation.item_id === item.id)))
        .sort((a, b) => (a.due_date ?? '9999-12-31').localeCompare(b.due_date ?? '9999-12-31'))
        .map(item => {
          const itemAllocations = allocations.filter(allocation => allocation.item_id === item.id);
          const linkedTransactions = transactions.filter(transaction => transaction.item_id === item.id);
          const transactionIds = new Set([...itemAllocations.map(allocation => allocation.transaction_id), ...linkedTransactions.map(transaction => transaction.id)]);
          return {
            ...item,
            movements: [...transactionIds].flatMap(transactionId => {
              const transaction = transactions.find(entry => entry.id === transactionId);
              if (!transaction) return [];
              const allocation = itemAllocations.find(entry => entry.transaction_id === transactionId);
              return [{ ...transaction, allocatedAmount: allocation ? Number(allocation.amount) : Number(transaction.amount) }];
            }).sort((a, b) => b.transaction_date.localeCompare(a.transaction_date)),
          };
        }),
    }));
  }, [items, allocations, entities, transactions]);

  const accountBalances = useMemo(() => accounts.map(account => {
    const balance = transactions.filter(tx => tx.account_id === account.id && tx.transaction_date >= account.opening_balance_date && tx.transaction_date <= today()).reduce((sum, tx) => {
      if (tx.transaction_type === 'income' || tx.transaction_type === 'transfer_in') return sum + Number(tx.amount);
      if (tx.transaction_type === 'expense' || tx.transaction_type === 'transfer_out') return sum - Number(tx.amount);
      return sum;
    }, Number(account.opening_balance));
    return { ...account, balance };
  }), [accounts, transactions]);

  const financeSummary = useMemo(() => {
    const codes = [...new Set([
      ...accountBalances.map(account => account.asset_code),
      ...items.map(item => item.asset_code),
    ])].sort();
    return codes.map(assetCode => {
      const accountsForAsset = accountBalances.filter(account => account.asset_code === assetCode);
      const itemsForAsset = items.filter(item => item.asset_code === assetCode);
      const balance = accountsForAsset.reduce((sum, account) => sum + account.balance, 0);
      const receivable = itemsForAsset.filter(item => item.item_type === 'receivable').reduce((sum, item) => sum + Number(item.amount), 0);
      const payable = itemsForAsset.filter(item => item.item_type === 'payable').reduce((sum, item) => sum + Number(item.amount), 0);
      const overdue = itemsForAsset.filter(item => item.due_date && item.due_date < today()).length;
      return { assetCode, balance, receivable, payable, overdue };
    });
  }, [accountBalances, items]);

  const cashflowForecast = useMemo(() => {
    const assetCodes = [...new Set([
      ...accountBalances.map(account => account.asset_code),
      ...items.map(item => item.asset_code),
    ])].sort();
    const currentDate = today();
    const horizon30 = forecastDate(30);
    const horizon60 = forecastDate(60);
    const horizon90 = forecastDate(90);

    return assetCodes.map(assetCode => {
      const currentBalance = accountBalances
        .filter(account => account.asset_code === assetCode)
        .reduce((sum, account) => sum + account.balance, 0);
      const datedItems = items.filter(item => item.asset_code === assetCode && item.due_date);
      const futureTransactions = transactions.filter(transaction => transaction.asset_code === assetCode && transaction.transaction_date > currentDate);
      const undatedCount = items.filter(item => item.asset_code === assetCode && !item.due_date && remainingForItem(item, allocations) > 0).length;
      const overdueCount = datedItems.filter(item => item.due_date! < currentDate && remainingForItem(item, allocations) > 0).length;
      const projectedBalance = (cutoff: string) => currentBalance
        + futureTransactions.filter(transaction => transaction.transaction_date <= cutoff).reduce((sum, transaction) => {
          const incoming = transaction.transaction_type === 'income' || transaction.transaction_type === 'transfer_in';
          const outgoing = transaction.transaction_type === 'expense' || transaction.transaction_type === 'transfer_out';
          return sum + (incoming ? Number(transaction.amount) : outgoing ? -Number(transaction.amount) : 0);
        }, 0)
        + datedItems.filter(item => item.due_date! <= cutoff).reduce((sum, item) => {
          const remaining = remainingForItem(item, allocations);
          return sum + (item.item_type === 'receivable' ? remaining : -remaining);
        }, 0);

      return {
        assetCode,
        currentBalance,
        at30Days: projectedBalance(horizon30),
        at60Days: projectedBalance(horizon60),
        at90Days: projectedBalance(horizon90),
        overdueCount,
        undatedCount,
      };
    });
  }, [accountBalances, items, allocations, transactions]);

  const invalidateFinance = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['finance-accounts', workspaceId] }),
      queryClient.invalidateQueries({ queryKey: ['finance-items', workspaceId] }),
      queryClient.invalidateQueries({ queryKey: ['finance-transactions', workspaceId] }),
      queryClient.invalidateQueries({ queryKey: ['finance-allocations', workspaceId] }),
      queryClient.invalidateQueries({ queryKey: ['core-entities-finance', workspaceId] }),
    ]);
  };

  const createAccount = useMutation({
    mutationFn: async () => {
      if (!workspaceId || !user) throw new Error('Workspace não disponível.');
      if (!accountForm.name.trim()) throw new Error('Indique o nome da conta.');
      const opening = numberValue(accountForm.opening_balance);
      if (!Number.isFinite(opening)) throw new Error('Saldo inicial inválido.');
      const { error } = await supabase.from('finance_accounts').insert({
        workspace_id: workspaceId, name: accountForm.name.trim(), account_type: accountForm.account_type,
        asset_code: accountForm.asset_code, opening_balance: opening, created_by: user.id,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setAccountForm({ name: '', account_type: 'bank', asset_code: 'EUR', opening_balance: '0' });
      await invalidateFinance();
      toast({ title: 'Conta criada.' });
    },
    onError: error => toast({ title: 'Não foi possível criar a conta', description: error.message, variant: 'destructive' }),
  });

  const createItem = useMutation({
    mutationFn: async () => {
      if (!workspaceId || !user) throw new Error('Workspace não disponível.');
      const amount = numberValue(itemForm.amount);
      if (!itemForm.description.trim() || !Number.isFinite(amount) || amount <= 0) throw new Error('Indique uma descrição e um valor válido.');
      const { error } = await supabase.from('finance_items').insert({
        workspace_id: workspaceId, item_type: itemForm.item_type, description: itemForm.description.trim(),
        entity_id: itemForm.entity_id || null, asset_code: itemForm.asset_code, amount, due_date: itemForm.due_date || null, created_by: user.id,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setItemForm(prev => ({ ...prev, description: '', entity_id: '', amount: '', due_date: '' }));
      await invalidateFinance();
      toast({ title: 'Compromisso registado.' });
    },
    onError: error => toast({ title: 'Não foi possível registar o compromisso', description: error.message, variant: 'destructive' }),
  });

  const createTransaction = useMutation({
    mutationFn: async () => {
      if (!workspaceId || !user) throw new Error('Workspace não disponível.');
      const account = accounts.find(item => item.id === transactionForm.account_id);
      const amount = numberValue(transactionForm.amount);
      if (!account) throw new Error('Selecione uma conta.');
      if (!transactionForm.description.trim() || !Number.isFinite(amount) || amount <= 0) throw new Error('Indique uma descrição e um valor válido.');
      const { error } = await supabase.from('finance_transactions').insert({
        workspace_id: workspaceId, account_id: account.id, transaction_type: transactionForm.transaction_type,
        description: transactionForm.description.trim(), transaction_date: transactionForm.transaction_date,
        asset_code: account.asset_code, amount, created_by: user.id,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setTransactionForm(prev => ({ ...prev, description: '', amount: '' }));
      await invalidateFinance();
      toast({ title: 'Movimento registado.' });
    },
    onError: error => toast({ title: 'Não foi possível registar o movimento', description: error.message, variant: 'destructive' }),
  });

  const settleItem = useMutation({
    mutationFn: async () => {
      if (!workspaceId) throw new Error('Workspace não disponível.');
      const item = items.find(entry => entry.id === settlementForm.item_id);
      const account = accounts.find(entry => entry.id === settlementForm.account_id);
      const amount = numberValue(settlementForm.amount);
      if (!item || !account) throw new Error('Selecione o compromisso e a conta.');
      if (!Number.isFinite(amount) || amount <= 0 || amount > remainingForItem(item, allocations)) throw new Error('O valor tem de ser positivo e não pode exceder o saldo em aberto.');
      if (item.asset_code !== account.asset_code) throw new Error('A conta tem de usar o mesmo ativo do compromisso.');
      const { error } = await supabase.rpc('fkt_finance_settle_item', {
        _workspace_id: workspaceId, _item_id: item.id, _account_id: account.id,
        _amount: amount, _transaction_date: settlementForm.transaction_date, _description: null,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setSettlementForm(prev => ({ ...prev, amount: '' }));
      await invalidateFinance();
      toast({ title: 'Liquidação registada.' });
    },
    onError: error => toast({ title: 'Não foi possível liquidar o compromisso', description: error.message, variant: 'destructive' }),
  });

  const createTransfer = useMutation({
    mutationFn: async () => {
      if (!workspaceId) throw new Error('Workspace não disponível.');
      const from = accounts.find(item => item.id === transferForm.from_account_id);
      const to = accounts.find(item => item.id === transferForm.to_account_id);
      const fromAmount = numberValue(transferForm.from_amount);
      const toAmount = numberValue(transferForm.to_amount);
      const fee = numberValue(transferForm.fee_amount || '0');
      if (!from || !to) throw new Error('Selecione as duas contas.');
      if (!Number.isFinite(fromAmount) || !Number.isFinite(toAmount) || !Number.isFinite(fee)) throw new Error('Montantes inválidos.');
      const rate = transferForm.exchange_rate.trim() ? numberValue(transferForm.exchange_rate) : null;
      const { error } = await supabase.rpc('fkt_finance_create_transfer', {
        _workspace_id: workspaceId, _from_account_id: from.id, _to_account_id: to.id,
        _transfer_date: transferForm.transfer_date, _from_amount: fromAmount, _to_amount: toAmount,
        _exchange_rate: rate, _fee_amount: fee, _fee_asset_code: to.asset_code,
        _description: transferForm.description.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setTransferForm(prev => ({ ...prev, from_amount: '', to_amount: '', exchange_rate: '', fee_amount: '0', description: '' }));
      await invalidateFinance();
      toast({ title: 'Transferência registada.' });
    },
    onError: error => toast({ title: 'Não foi possível registar a transferência', description: error.message, variant: 'destructive' }),
  });

  const exportFinanceCsv = () => {
    if (!isOwner || busy || loadError) return;
    const generatedAt = new Date().toISOString();
    const columns = ['tipo_registo', 'data', 'descricao', 'entidade', 'conta', 'activo', 'montante', 'montante_liquidado', 'saldo', 'vencimento', 'estado', 'previsao_30_dias', 'previsao_60_dias', 'previsao_90_dias'];
    const rows: Array<Array<string | number | null>> = [
      ['relatorio', generatedAt, 'FKT Finance — relatório operacional; não substitui contabilidade nem documentos fiscais.', '', '', '', '', '', '', '', 'snapshot', '', '', ''],
      columns,
      ...accountBalances.map(account => ['conta', account.opening_balance_date, account.name, '', account.name, account.asset_code, account.opening_balance, '', account.balance, '', account.is_active ? 'activa' : 'inactiva', null, null, null]),
      ...transactions.map(transaction => ['movimento', transaction.transaction_date, transaction.description, '', accounts.find(account => account.id === transaction.account_id)?.name ?? '', transaction.asset_code, transaction.amount, '', '', '', transaction.transaction_type, null, null, null]),
      ...items.map(item => {
        const settled = Math.max(0, Number(item.amount) - remainingForItem(item, allocations));
        return ['compromisso', item.due_date ?? '', item.description, entities.find(entity => entity.id === item.entity_id)?.name ?? '', '', item.asset_code, item.amount, settled, remainingForItem(item, allocations), item.due_date, 'em_aberto', null, null, null];
      }),
      ...cashflowForecast.map(forecast => ['previsao', generatedAt.slice(0, 10), 'Projecção operacional', '', '', forecast.assetCode, '', '', '', '', 'estimativa', forecast.at30Days, forecast.at60Days, forecast.at90Days]),
    ];
    const csv = String.fromCharCode(0xFEFF) + rows.map(row => row.map(csvCell).join(';')).join(String.fromCharCode(13, 10));
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fkt-finance-${today()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast({ title: 'Relatório Finance exportado.' });
  };


  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const activeTab = requestedTab === 'contas' || requestedTab === 'banco' ? requestedTab : 'operacao';
  const selectTab = (tab: 'operacao' | 'contas' | 'banco') => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    setSearchParams(next);
  };

  if (!workspaceId) {
    return <AppLayout><div className="space-y-4"><PageHeader title="Finance" /><p className="text-sm text-muted-foreground">Não existe um workspace selecionado.</p></div></AppLayout>;
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="Finance" />
        <p className="text-sm text-muted-foreground">Valores operacionais. Não substitui contabilidade nem emite documentos fiscais. A exportação inclui os dados carregados neste workspace e identifica previsões como estimativas.</p>
                {loadError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar os dados financeiros: {(loadError as Error).message}</p>}
        {busy && <p className="text-sm text-muted-foreground">A carregar dados financeiros…</p>}
        <nav className="flex flex-wrap gap-2 border-b" aria-label="Secções de Tesouraria">
          {([
            ['operacao', 'Operação'],
            ['contas', 'Contas e posição'],
            ['banco', 'Banco e documentos'],
          ] as const).map(([tab, label]) => (
            <button key={tab} type="button" onClick={() => selectTab(tab)} aria-current={activeTab === tab ? 'page' : undefined}
              className={`border-b-2 px-3 py-2 text-sm font-medium transition-colors ${activeTab === tab ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
              {label}
            </button>
          ))}
        </nav>

        {activeTab === 'operacao' && (
          <section className="space-y-4">
                    <Card>
          <CardHeader>
            <CardTitle>Resumo financeiro</CardTitle>
            <CardDescription>Valores por ativo, sem conversão cambial. Os compromissos em aberto não alteram os saldos das contas.</CardDescription>
          </CardHeader>
          <CardContent>
            {financeSummary.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ainda não existem dados financeiros para resumir.</p>
            ) : (
              <div className="space-y-3">
                {financeSummary.map(summary => (
                  <div key={summary.assetCode} className="grid gap-2 rounded-md border p-3 sm:grid-cols-4">
                    <div><p className="text-xs text-muted-foreground">Saldo registado</p><p className="font-semibold tabular-nums">{formatAmount(summary.balance, summary.assetCode)}</p></div>
                    <div><p className="text-xs text-muted-foreground">A receber</p><p className="font-semibold tabular-nums">{formatAmount(summary.receivable, summary.assetCode)}</p></div>
                    <div><p className="text-xs text-muted-foreground">A pagar</p><p className="font-semibold tabular-nums">{formatAmount(summary.payable, summary.assetCode)}</p></div>
                    <div><p className="text-xs text-muted-foreground">Compromissos vencidos</p><p className="font-semibold tabular-nums">{summary.overdue}</p></div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
                    <Card>
          <CardHeader><CardTitle>Compromissos em aberto</CardTitle><CardDescription>Valores previstos, separados dos movimentos já registados.</CardDescription></CardHeader>
          <CardContent>
            {items.length === 0 ? <p className="text-sm text-muted-foreground">Sem compromissos em aberto.</p> : <div className="space-y-2">{items.filter(item => remainingForItem(item, allocations) > 0).map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"><div><p className="font-medium">{item.description}</p><p className="text-xs text-muted-foreground">{item.item_type === 'receivable' ? 'A receber' : 'A pagar'}{item.due_date ? ` · Vence em ${new Date(item.due_date).toLocaleDateString('pt-PT')}` : ''}</p><p className="text-xs text-muted-foreground">Liquidado: {formatAmount(Number(item.amount) - remainingForItem(item, allocations), item.asset_code)}</p></div><div className="text-right"><p className="font-semibold tabular-nums">{formatAmount(remainingForItem(item, allocations), item.asset_code)}</p><p className="text-xs text-muted-foreground">por liquidar</p></div></div>)}</div>}
          </CardContent>
        </Card>

            <details className="rounded-lg border p-4">
              <summary className="cursor-pointer font-medium">Registar ou liquidar</summary>
              <div className="mt-4 space-y-4">
                        <section className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Wallet className="h-5 w-5" /> Nova conta</CardTitle><CardDescription>Registe uma conta bancária, caixa ou outra conta operacional.</CardDescription></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2"><Label>Nome</Label><Input value={accountForm.name} onChange={e => setAccountForm(p => ({ ...p, name: e.target.value }))} placeholder="Ex.: Conta principal" /></div>
              <div className="space-y-1"><Label>Tipo</Label><Select value={accountForm.account_type} onValueChange={v => setAccountForm(p => ({ ...p, account_type: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="bank">Banco</SelectItem><SelectItem value="cash">Caixa</SelectItem><SelectItem value="other">Outra</SelectItem></SelectContent></Select></div>
              <div className="space-y-1"><Label>Ativo</Label><Select value={accountForm.asset_code} onValueChange={v => setAccountForm(p => ({ ...p, asset_code: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{assets.map(a => <SelectItem key={a.code} value={a.code}>{a.code}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Saldo inicial</Label><Input inputMode="decimal" value={accountForm.opening_balance} onChange={e => setAccountForm(p => ({ ...p, opening_balance: e.target.value }))} /></div>
              <div className="flex items-end"><Button onClick={() => createAccount.mutate()} disabled={createAccount.isPending || !accountForm.name.trim()}><Plus className="mr-2 h-4 w-4" /> Criar conta</Button></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><ArrowUpCircle className="h-5 w-5" /> Novo movimento</CardTitle><CardDescription>Registe uma entrada ou saída efetiva de dinheiro.</CardDescription></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2"><Label>Descrição</Label><Input value={transactionForm.description} onChange={e => setTransactionForm(p => ({ ...p, description: e.target.value }))} placeholder="Descrição do movimento" /></div>
              <div className="space-y-1"><Label>Conta</Label><Select value={transactionForm.account_id} onValueChange={v => setTransactionForm(p => ({ ...p, account_id: v }))}><SelectTrigger><SelectValue placeholder="Selecionar conta" /></SelectTrigger><SelectContent>{accounts.filter(a => a.is_active).map(a => <SelectItem key={a.id} value={a.id}>{a.name} · {a.asset_code}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Tipo</Label><Select value={transactionForm.transaction_type} onValueChange={v => setTransactionForm(p => ({ ...p, transaction_type: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="income">Receita</SelectItem><SelectItem value="expense">Despesa</SelectItem></SelectContent></Select></div>
              <div className="space-y-1"><Label>Valor</Label><Input inputMode="decimal" value={transactionForm.amount} onChange={e => setTransactionForm(p => ({ ...p, amount: e.target.value }))} /></div>
              <div className="space-y-1"><Label>Data</Label><Input type="date" value={transactionForm.transaction_date} onChange={e => setTransactionForm(p => ({ ...p, transaction_date: e.target.value }))} /></div>
              <div className="sm:col-span-2"><Button onClick={() => createTransaction.mutate()} disabled={createTransaction.isPending || !accounts.length || !transactionForm.account_id || !transactionForm.description.trim()}><Plus className="mr-2 h-4 w-4" /> Registar movimento</Button></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><ArrowDownCircle className="h-5 w-5" /> Novo compromisso</CardTitle><CardDescription>Valores a receber ou a pagar. Não alteram o saldo das contas.</CardDescription></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2"><Label>Descrição</Label><Input value={itemForm.description} onChange={e => setItemForm(p => ({ ...p, description: e.target.value }))} placeholder="Ex.: Serviço a pagar" /></div>
              <div className="space-y-1 sm:col-span-2"><Label>Cliente / fornecedor</Label><Select value={itemForm.entity_id || 'none'} onValueChange={v => setItemForm(p => ({ ...p, entity_id: v === 'none' ? '' : v }))}><SelectTrigger><SelectValue placeholder="Associar entidade (opcional)" /></SelectTrigger><SelectContent><SelectItem value="none">Sem entidade associada</SelectItem>{entities.map(entity => <SelectItem key={entity.id} value={entity.id}>{entity.name}{entity.tax_id ? ` · ${entity.tax_id}` : ''}</SelectItem>)}</SelectContent></Select><p className="text-xs text-muted-foreground">A entidade é gerida no Core e reutilizada aqui; não é criado um cadastro duplicado.</p></div>
              <div className="space-y-1"><Label>Tipo</Label><Select value={itemForm.item_type} onValueChange={v => setItemForm(p => ({ ...p, item_type: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="receivable">A receber</SelectItem><SelectItem value="payable">A pagar</SelectItem></SelectContent></Select></div>
              <div className="space-y-1"><Label>Ativo</Label><Select value={itemForm.asset_code} onValueChange={v => setItemForm(p => ({ ...p, asset_code: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{assets.map(a => <SelectItem key={a.code} value={a.code}>{a.code}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Valor</Label><Input inputMode="decimal" value={itemForm.amount} onChange={e => setItemForm(p => ({ ...p, amount: e.target.value }))} /></div>
              <div className="space-y-1"><Label>Vencimento</Label><Input type="date" value={itemForm.due_date} onChange={e => setItemForm(p => ({ ...p, due_date: e.target.value }))} /></div>
              <div className="sm:col-span-2"><Button onClick={() => createItem.mutate()} disabled={createItem.isPending || !itemForm.description.trim()}><Plus className="mr-2 h-4 w-4" /> Registar compromisso</Button></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><ArrowLeftRight className="h-5 w-5" /> Transferência entre contas</CardTitle><CardDescription>As duas pernas são registadas atomicamente e não contam como receita ou despesa.</CardDescription></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label>Conta de origem</Label><Select value={transferForm.from_account_id} onValueChange={v => setTransferForm(p => ({ ...p, from_account_id: v }))}><SelectTrigger><SelectValue placeholder="Origem" /></SelectTrigger><SelectContent>{accounts.filter(a => a.is_active).map(a => <SelectItem key={a.id} value={a.id}>{a.name} · {a.asset_code}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Conta de destino</Label><Select value={transferForm.to_account_id} onValueChange={v => setTransferForm(p => ({ ...p, to_account_id: v }))}><SelectTrigger><SelectValue placeholder="Destino" /></SelectTrigger><SelectContent>{accounts.filter(a => a.is_active && a.id !== transferForm.from_account_id).map(a => <SelectItem key={a.id} value={a.id}>{a.name} · {a.asset_code}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Valor de saída</Label><Input inputMode="decimal" value={transferForm.from_amount} onChange={e => setTransferForm(p => ({ ...p, from_amount: e.target.value }))} /></div>
              <div className="space-y-1"><Label>Valor de entrada</Label><Input inputMode="decimal" value={transferForm.to_amount} onChange={e => setTransferForm(p => ({ ...p, to_amount: e.target.value }))} /></div>
              <div className="space-y-1"><Label>Taxa (destino por unidade de origem)</Label><Input inputMode="decimal" value={transferForm.exchange_rate} onChange={e => setTransferForm(p => ({ ...p, exchange_rate: e.target.value }))} placeholder="Só para conversão" /></div>
              <div className="space-y-1"><Label>Comissão no ativo de destino</Label><Input inputMode="decimal" value={transferForm.fee_amount} onChange={e => setTransferForm(p => ({ ...p, fee_amount: e.target.value }))} /></div>
              <div className="space-y-1"><Label>Data</Label><Input type="date" value={transferForm.transfer_date} onChange={e => setTransferForm(p => ({ ...p, transfer_date: e.target.value }))} /></div>
              <div className="space-y-1"><Label>Descrição</Label><Input value={transferForm.description} onChange={e => setTransferForm(p => ({ ...p, description: e.target.value }))} /></div>
              <div className="sm:col-span-2"><Button onClick={() => createTransfer.mutate()} disabled={createTransfer.isPending || !transferForm.from_account_id || !transferForm.to_account_id}><ArrowLeftRight className="mr-2 h-4 w-4" /> Registar transferência</Button></div>
            </CardContent>
          </Card>
        </section>
                        <Card>
          <CardHeader><CardTitle>Liquidar compromisso</CardTitle><CardDescription>Registe um recebimento ou pagamento total ou parcial. O movimento e a liquidação ficam ligados numa única operação.</CardDescription></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2"><Label>Compromisso</Label><Select value={settlementForm.item_id} onValueChange={v => setSettlementForm(p => ({ ...p, item_id: v, account_id: '', amount: '' }))}><SelectTrigger><SelectValue placeholder="Selecionar compromisso" /></SelectTrigger><SelectContent>{items.filter(item => remainingForItem(item, allocations) > 0).map(item => <SelectItem key={item.id} value={item.id}>{item.description} · Em aberto: {formatAmount(remainingForItem(item, allocations), item.asset_code)}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1"><Label>Conta</Label><Select value={settlementForm.account_id} onValueChange={v => setSettlementForm(p => ({ ...p, account_id: v }))}><SelectTrigger><SelectValue placeholder="Selecionar conta" /></SelectTrigger><SelectContent>{accounts.filter(account => account.is_active && (!settlementForm.item_id || account.asset_code === items.find(item => item.id === settlementForm.item_id)?.asset_code)).map(account => <SelectItem key={account.id} value={account.id}>{account.name} · {account.asset_code}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1"><Label>Valor a liquidar</Label><Input inputMode="decimal" value={settlementForm.amount} onChange={e => setSettlementForm(p => ({ ...p, amount: e.target.value }))} /></div>
            <div className="space-y-1"><Label>Data</Label><Input type="date" value={settlementForm.transaction_date} onChange={e => setSettlementForm(p => ({ ...p, transaction_date: e.target.value }))} /></div>
            <div className="flex items-end"><Button onClick={() => settleItem.mutate()} disabled={settleItem.isPending || !settlementForm.item_id || !settlementForm.account_id || !settlementForm.amount}>Registar liquidação</Button></div>
          </CardContent>
        </Card>
              </div>
            </details>
            <details className="rounded-lg border p-4">
              <summary className="cursor-pointer font-medium">Movimentos recentes</summary>
              <div className="mt-4">
                        <Card>
          <CardHeader><CardTitle>Movimentos recentes</CardTitle><CardDescription>Até 100 movimentos mais recentes deste workspace.</CardDescription></CardHeader>
          <CardContent>
            {transactions.length === 0 ? <p className="text-sm text-muted-foreground">Sem movimentos registados.</p> : <div className="space-y-2">{transactions.slice(0, 100).map(tx => {
              const incoming = tx.transaction_type === 'income' || tx.transaction_type === 'transfer_in';
              const transfer = tx.transaction_type === 'transfer_in' || tx.transaction_type === 'transfer_out';
              return <div key={tx.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"><div><p className="font-medium">{tx.description}</p><p className="text-xs text-muted-foreground">{new Date(tx.transaction_date).toLocaleDateString('pt-PT')} · {accounts.find(a => a.id === tx.account_id)?.name ?? 'Conta'} · {transfer ? 'Transferência interna' : incoming ? 'Receita' : 'Despesa'}</p></div><p className={`font-semibold tabular-nums ${incoming ? 'text-emerald-600' : 'text-red-600'}`}>{incoming ? '+' : '-'}{formatAmount(Number(tx.amount), tx.asset_code)}</p></div>;
            })}</div>}
          </CardContent>
        </Card>
              </div>
            </details>
          </section>
        )}

        {activeTab === 'contas' && (
          <section className="space-y-4">
                    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {accountBalances.map(account => (
            <Card key={account.id}>
              <CardHeader className="pb-2"><CardTitle className="flex items-center justify-between text-base"><span>{account.name}</span><Landmark className="h-4 w-4 text-muted-foreground" /></CardTitle><CardDescription>{account.account_type === 'bank' ? 'Conta bancária' : account.account_type === 'cash' ? 'Caixa' : 'Outra conta'} · {account.asset_code}</CardDescription></CardHeader>
              <CardContent><p className="text-2xl font-semibold tabular-nums">{formatAmount(account.balance, account.asset_code)}</p><p className="mt-1 text-xs text-muted-foreground">Saldo calculado a partir do saldo inicial e dos movimentos registados.</p></CardContent>
            </Card>
          ))}
          {accountBalances.length === 0 && !busy && <Card><CardContent className="py-6 text-sm text-muted-foreground">Ainda não existem contas financeiras neste workspace.</CardContent></Card>}
        </section>
                    <Card>
          <CardHeader><CardTitle>Contas correntes de clientes e fornecedores</CardTitle><CardDescription>Saldos em aberto e histórico de compromissos liquidados associados às entidades do Core. Os saldos são apresentados por ativo e não são somados entre moedas diferentes.</CardDescription></CardHeader>
          <CardContent className="space-y-2">
            {entitiesQuery.isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar as entidades: {entitiesQuery.error.message}</p>}
            {currentAccounts.length === 0 ? <p className="text-sm text-muted-foreground">Ainda não existem compromissos associados a clientes ou fornecedores. Associe uma entidade ao criar um compromisso.</p> : currentAccounts.map(row => (
              <div key={`${row.entityId}:${row.assetCode}`} className="space-y-3 rounded-md border p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0"><p className="font-medium">{row.entity?.name ?? 'Entidade não encontrada'}</p><p className="text-xs text-muted-foreground">{row.entity?.entity_type === 'person' ? 'Pessoa' : 'Organização'} · {row.openItems} em aberto · {row.settledItems} liquidados · {row.assetCode}</p></div>
                  <div className="flex gap-4 text-right text-sm"><div><p className="text-xs text-muted-foreground">A receber</p><p className="font-semibold tabular-nums">{formatAmount(row.receivable, row.assetCode)}</p></div><div><p className="text-xs text-muted-foreground">A pagar</p><p className="font-semibold tabular-nums">{formatAmount(row.payable, row.assetCode)}</p></div></div>
                </div>
                <div className="space-y-2 border-t pt-3">
                  {row.items.map(item => {
                    const remaining = remainingForItem(item, allocations);
                    const settled = Math.max(0, Number(item.amount) - remaining);
                    return (
                      <div key={item.id} className="grid gap-2 rounded-md bg-muted/40 p-3 text-sm sm:grid-cols-[minmax(0,1fr)_repeat(3,minmax(110px,auto))] sm:items-center">
                        <div className="min-w-0"><p className="font-medium">{item.description}</p><p className="text-xs text-muted-foreground">{item.item_type === 'receivable' ? 'A receber' : 'A pagar'} · {item.due_date ? `Vencimento: ${new Date(item.due_date).toLocaleDateString('pt-PT')}` : 'Sem vencimento'}</p></div>
                        <div><p className="text-xs text-muted-foreground">Valor original</p><p className="font-medium tabular-nums">{formatAmount(Number(item.amount), row.assetCode)}</p></div>
                        <div><p className="text-xs text-muted-foreground">Liquidado</p><p className="font-medium tabular-nums">{formatAmount(settled, row.assetCode)}</p></div>
                        <div><p className="text-xs text-muted-foreground">Por liquidar</p><p className="font-semibold tabular-nums">{formatAmount(remaining, row.assetCode)}</p></div>
                        {item.movements.length > 0 && (
                          <div className="space-y-2 border-t pt-2 sm:col-span-full">
                            <p className="text-xs font-medium text-muted-foreground">Histórico de liquidações</p>
                            {item.movements.map(movement => (
                              <div key={movement.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div><p className="font-medium">{movement.description}</p><p className="text-muted-foreground">{new Date(movement.transaction_date).toLocaleDateString('pt-PT')} · {accounts.find(account => account.id === movement.account_id)?.name ?? 'Conta'}</p></div>
                                <p className="font-semibold tabular-nums">{formatAmount(movement.allocatedAmount, row.assetCode)}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
                    <Card>
          <CardHeader>
            <CardTitle>Previsão de tesouraria</CardTitle>
            <CardDescription>
              Projecção por activo a 30, 60 e 90 dias. Parte dos saldos actuais e considera movimentos já registados com data futura e compromissos ainda em aberto pela data de vencimento; valores sem vencimento ficam excluídos.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {cashflowForecast.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ainda não existem contas ou compromissos para calcular uma previsão.</p>
            ) : cashflowForecast.map(forecast => (
              <div key={forecast.assetCode} className="rounded-md border p-3">
                <p className="mb-3 font-semibold">{forecast.assetCode}</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div><p className="text-xs text-muted-foreground">Saldo actual</p><p className="font-semibold tabular-nums">{formatAmount(forecast.currentBalance, forecast.assetCode)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Em 30 dias</p><p className="font-semibold tabular-nums">{formatAmount(forecast.at30Days, forecast.assetCode)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Em 60 dias</p><p className="font-semibold tabular-nums">{formatAmount(forecast.at60Days, forecast.assetCode)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Em 90 dias</p><p className="font-semibold tabular-nums">{formatAmount(forecast.at90Days, forecast.assetCode)}</p></div>
                </div>
                {(forecast.overdueCount > 0 || forecast.undatedCount > 0) && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    {forecast.overdueCount > 0 ? forecast.overdueCount + ' compromisso(s) vencido(s) incluído(s) como fluxo imediato. ' : ''}
                    {forecast.undatedCount > 0 ? forecast.undatedCount + ' compromisso(s) sem vencimento excluído(s) da previsão.' : ''}
                  </p>
                )}
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              Estimativa operacional, não uma garantia de recebimento ou pagamento. Não agrega activos diferentes nem utiliza cotações cambiais.
            </p>
          </CardContent>
        </Card>
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Wallet className="h-5 w-5" /> Nova conta</CardTitle><CardDescription>Registe uma conta bancária, caixa ou outra conta operacional.</CardDescription></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2"><Label>Nome</Label><Input value={accountForm.name} onChange={e => setAccountForm(p => ({ ...p, name: e.target.value }))} placeholder="Ex.: Conta principal" /></div>
              <div className="space-y-1"><Label>Tipo</Label><Select value={accountForm.account_type} onValueChange={v => setAccountForm(p => ({ ...p, account_type: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="bank">Banco</SelectItem><SelectItem value="cash">Caixa</SelectItem><SelectItem value="other">Outra</SelectItem></SelectContent></Select></div>
              <div className="space-y-1"><Label>Ativo</Label><Select value={accountForm.asset_code} onValueChange={v => setAccountForm(p => ({ ...p, asset_code: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{assets.map(a => <SelectItem key={a.code} value={a.code}>{a.code}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Saldo inicial</Label><Input inputMode="decimal" value={accountForm.opening_balance} onChange={e => setAccountForm(p => ({ ...p, opening_balance: e.target.value }))} /></div>
              <div className="flex items-end"><Button onClick={() => createAccount.mutate()} disabled={createAccount.isPending || !accountForm.name.trim()}><Plus className="mr-2 h-4 w-4" /> Criar conta</Button></div>
            </CardContent>
          </Card>
            </section>
            <details className="rounded-lg border p-4">
              <summary className="cursor-pointer font-medium">Acessos Finance da equipa</summary>
              <div className="mt-4">
                        {hasOwnerAccess && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" /> Acessos Finance da equipa</CardTitle>
              <CardDescription>O Owner concede e revoga capacidades Finance aos membros deste workspace. Estas permissões não substituem o acesso global à conta nem permitem acesso a contas rejeitadas.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {financeMembersQuery.isLoading || financeCapabilitiesQuery.isLoading ? (
                <p className="text-sm text-muted-foreground">A carregar membros e permissões…</p>
              ) : financeMembersQuery.isError ? (
                <p role="alert" className="text-sm text-destructive">{financeMembersQuery.error.message}</p>
              ) : financeCapabilitiesQuery.isError ? (
                <p role="alert" className="text-sm text-destructive">{financeCapabilitiesQuery.error.message}</p>
              ) : (financeMembersQuery.data?.members.length ?? 0) === 0 ? (
                <p className="text-sm text-muted-foreground">Ainda não existem membros adicionais no workspace. Convide membros em Gestão para lhes poder conceder acesso Finance.</p>
              ) : financeMembersQuery.data?.members.map(member => (
                <div key={member.user_id} className="rounded-md border p-3">
                  <p className="mb-3 break-all text-sm font-medium">{member.email ?? member.user_id}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {financePermissionOptions.map(permission => {
                      const granted = (financeCapabilitiesQuery.data ?? []).some(item => item.user_id === member.user_id && item.capability === permission.key);
                      return (
                        <label key={permission.key} className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={granted}
                            disabled={financeCapabilityMutation.isPending || !member.editable}
                            onChange={() => financeCapabilityMutation.mutate({ userId: member.user_id, capability: permission.key, granted })}
                            className="h-4 w-4 rounded border-input"
                          />
                          {permission.label}
                        </label>
                      );
                    })}
                  </div>
                  {!member.editable && <p className="mt-2 text-xs text-muted-foreground">Este membro tem um papel legado não editável; as concessões estão bloqueadas.</p>}
                </div>
              ))}
            </CardContent>
          </Card>
        )}
              </div>
            </details>
          </section>
        )}

        {activeTab === 'banco' && (
          <section className="space-y-4">
            <div className="flex flex-wrap justify-end">
              {isOwner && <Button type="button" variant="outline" onClick={exportFinanceCsv} disabled={busy || !!loadError}>
                <Download className="mr-2 h-4 w-4" /> Exportar relatório CSV
              </Button>}
            </div>
                    <FinanceBankPanel workspaceId={workspaceId!} accounts={accounts} assets={assets} items={items} transactions={transactions} allocations={allocations} />
                    <FinanceDocumentsPanel workspaceId={workspaceId!} items={items} transactions={transactions} />
          </section>
        )}
      </div>
    </AppLayout>
  );
}

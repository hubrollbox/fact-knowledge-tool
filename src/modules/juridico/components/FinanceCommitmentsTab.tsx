import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { usePartes } from '../hooks/useFIRAC';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { fetchAllPages } from '@/lib/fetchAllPages';
import { Loader2, Plus } from 'lucide-react';

type CommitmentType = 'honorario' | 'avenca' | 'despesa';
type Commitment = {
  id: string;
  workspace_id: string;
  processo_id: string;
  entity_id: string | null;
  commitment_type: CommitmentType;
  description: string;
  amount: number;
  asset_code: string;
  due_date: string | null;
  created_at: string;
};
type CommitmentQuery = {
  eq: (column: string, value: string) => CommitmentQuery;
  order: (column: string, options?: { ascending?: boolean }) => CommitmentQuery;
  range: (from: number, to: number) => PromiseLike<{
    data: Commitment[] | null;
    error: { message: string } | null;
  }>;
};
type CommitmentDb = {
  from: (table: 'juridico_finance_commitments') => {
    select: (columns: string) => CommitmentQuery;
    insert: (values: {
      workspace_id: string;
      processo_id: string;
      entity_id: string | null;
      commitment_type: CommitmentType;
      description: string;
      amount: number;
      asset_code: string;
      due_date: string | null;
    }) => PromiseLike<{ error: { message: string } | null }>;
  };
};
type FinanceCapabilityDb = {
  rpc: (fn: 'fkt_finance_can', args: {
    _workspace_id: string;
    _capability: 'view_finance' | 'manage_items';
  }) => PromiseLike<{ data: boolean | null; error: { message: string } | null }>;
};
type Asset = { code: string; is_active: boolean };

const commitmentDb = supabase as unknown as CommitmentDb;
const financeCapabilityDb = supabase as unknown as FinanceCapabilityDb;
const typeLabels: Record<CommitmentType, string> = {
  honorario: 'Honorários',
  avenca: 'Prestação de avença',
  despesa: 'Despesa',
};

export function FinanceCommitmentsTab({ processoId }: { processoId: string }) {
  const { workspace, activeModules } = useModuloActivo();
  const { canWrite } = useWorkspaceRole();
  const queryClient = useQueryClient();
  const { data: partes = [] } = usePartes(processoId);
  const [type, setType] = useState<CommitmentType>('honorario');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [assetCode, setAssetCode] = useState('EUR');
  const [entityId, setEntityId] = useState('none');
  const [dueDate, setDueDate] = useState('');

  const moduleActive = activeModules.includes('juridico');
  const viewCapability = useQuery({
    queryKey: ['finance-capability', workspace?.id, 'view_finance'],
    enabled: !!workspace?.id && moduleActive,
    queryFn: async () => {
      const { data, error } = await financeCapabilityDb.rpc('fkt_finance_can', {
        _workspace_id: workspace!.id,
        _capability: 'view_finance',
      });
      if (error) throw error;
      return data === true;
    },
  });
  const manageCapability = useQuery({
    queryKey: ['finance-capability', workspace?.id, 'manage_items'],
    enabled: !!workspace?.id && moduleActive,
    queryFn: async () => {
      const { data, error } = await financeCapabilityDb.rpc('fkt_finance_can', {
        _workspace_id: workspace!.id,
        _capability: 'manage_items',
      });
      if (error) throw error;
      return data === true;
    },
  });
  const canViewFinance = viewCapability.data === true;
  const canManageItems = manageCapability.data === true && canWrite;

  const assets = useQuery({
    queryKey: ['juridico-finance-assets'],
    enabled: canViewFinance,
    queryFn: async () => {
      const { data, error } = await supabase.from('finance_assets')
        .select('code,is_active').eq('is_active', true).order('code');
      if (error) throw error;
      return data as Asset[];
    },
  });
  const commitments = useQuery({
    queryKey: ['juridico-finance-commitments', workspace?.id, processoId],
    enabled: !!workspace?.id && canViewFinance,
    queryFn: async () => {
      return fetchAllPages<Commitment>((from, to) => commitmentDb.from('juridico_finance_commitments')
        .select('id,workspace_id,processo_id,entity_id,commitment_type,description,amount,asset_code,due_date,created_at')
        .eq('processo_id', processoId)
        .order('created_at', { ascending: false })
        .order('id')
        .range(from, to));
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!workspace?.id) throw new Error('Sem workspace activo.');
      const parsedAmount = Number(amount.replace(',', '.'));
      if (!description.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        throw new Error('Indique uma descrição e um valor superior a zero.');
      }
      if (!assets.data?.some(asset => asset.code === assetCode)) {
        throw new Error('Seleccione uma moeda activa.');
      }
      const { error } = await commitmentDb.from('juridico_finance_commitments').insert({
        workspace_id: workspace.id,
        processo_id: processoId,
        entity_id: entityId === 'none' ? null : entityId,
        commitment_type: type,
        description: description.trim(),
        amount: parsedAmount,
        asset_code: assetCode,
        due_date: dueDate || null,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['juridico-finance-commitments', workspace?.id, processoId] }),
        queryClient.invalidateQueries({ queryKey: ['finance_items'] }),
      ]);
      setDescription('');
      setAmount('');
      setDueDate('');
      setEntityId('none');
      toast.success('Compromisso registado e enviado para a Tesouraria.');
    },
    onError: error => toast.error(error instanceof Error ? error.message : 'Não foi possível registar o compromisso.'),
  });

  const parties = useMemo(() => partes.filter(part => !!part.core_entity_id), [partes]);
  if (viewCapability.isLoading || manageCapability.isLoading) {
    return <Card><CardContent className="flex items-center gap-2 p-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />A verificar permissões da Tesouraria…</CardContent></Card>;
  }
  if (!canViewFinance) {
    return <Card><CardHeader><CardTitle className="text-base">Honorários e despesas</CardTitle><CardDescription>A consulta destes valores exige a capacidade «Consultar Tesouraria» no workspace.</CardDescription></CardHeader></Card>;
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Honorários, avenças e despesas</CardTitle>
          <CardDescription>Registos operacionais deste dossier ligados à Tesouraria Core. Criar um compromisso não regista um pagamento, recebimento ou documento fiscal.</CardDescription>
        </CardHeader>
        {canManageItems && <CardContent>
          <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={event => { event.preventDefault(); create.mutate(); }}>
            <div className="space-y-1"><Label htmlFor="lex-commitment-type">Tipo</Label>
              <Select value={type} onValueChange={value => setType(value as CommitmentType)}>
                <SelectTrigger id="lex-commitment-type"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="honorario">Honorários</SelectItem><SelectItem value="avenca">Prestação de avença</SelectItem><SelectItem value="despesa">Despesa</SelectItem></SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label htmlFor="lex-commitment-description">Descrição</Label><Input id="lex-commitment-description" value={description} onChange={event => setDescription(event.target.value)} maxLength={240} required /></div>
            <div className="space-y-1"><Label htmlFor="lex-commitment-amount">Valor</Label><Input id="lex-commitment-amount" inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} placeholder="0,00" required /></div>
            <div className="space-y-1"><Label htmlFor="lex-commitment-asset">Moeda</Label>
              <Select value={assetCode} onValueChange={setAssetCode}><SelectTrigger id="lex-commitment-asset"><SelectValue /></SelectTrigger><SelectContent>{(assets.data ?? []).map(asset => <SelectItem key={asset.code} value={asset.code}>{asset.code}</SelectItem>)}</SelectContent></Select>
            </div>
            <div className="space-y-1"><Label htmlFor="lex-commitment-party">Entidade associada</Label>
              <Select value={entityId} onValueChange={setEntityId}><SelectTrigger id="lex-commitment-party"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Sem entidade associada</SelectItem>{parties.map(part => <SelectItem key={part.id} value={part.core_entity_id!}>{part.nome} · {part.tipo}</SelectItem>)}</SelectContent></Select>
            </div>
            <div className="space-y-1"><Label htmlFor="lex-commitment-due">Data de vencimento</Label><Input id="lex-commitment-due" type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} /></div>
            <div className="sm:col-span-2 lg:col-span-3"><Button type="submit" size="sm" disabled={create.isPending || !assets.data?.length}><Plus className="mr-1 h-4 w-4" />Registar compromisso</Button></div>
          </form>
        </CardContent>}
        {!canManageItems && <CardContent><p className="text-sm text-muted-foreground">Não tem simultaneamente permissão de escrita no Jurídico e capacidade «Gerir compromissos» na Tesouraria.</p></CardContent>}
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Registos financeiros deste dossier</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {commitments.isLoading ? <p className="text-sm text-muted-foreground">A carregar compromissos…</p>
            : commitments.isError ? <p role="alert" className="text-sm text-destructive">Não foi possível carregar os compromissos.</p>
            : !commitments.data?.length ? <p className="text-sm text-muted-foreground">Ainda não existem compromissos jurídicos neste dossier.</p>
            : commitments.data.map(item => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
                <div className="min-w-0"><p className="text-sm font-medium">{item.description}</p><p className="text-xs text-muted-foreground">{typeLabels[item.commitment_type]} · {item.due_date ? `Vencimento: ${item.due_date.split('-').reverse().join('/')}` : 'Sem vencimento'}</p></div>
                <div className="flex items-center gap-2"><Badge variant={item.commitment_type === 'despesa' ? 'secondary' : 'outline'}>{item.commitment_type === 'despesa' ? 'A pagar' : 'A receber'}</Badge><span className="text-sm font-semibold tabular-nums">{Number(item.amount).toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {item.asset_code}</span></div>
              </div>
            ))}
        </CardContent>
      </Card>
    </div>
  );
}

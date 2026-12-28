import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { CoreCatalogItemSelector } from '@/components/core/CoreCatalogItemSelector';
import type { Database } from '@/integrations/supabase/types';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { toast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Trash2, Loader2, FileText, Send, Check, X, UserCheck, Pencil, GitBranch, Printer, Copy } from 'lucide-react';

type Tables = Database['public']['Tables'];
type BudgetSummary = Pick<Tables['obras_orcamentos']['Row'], 'id' | 'titulo' | 'tipo' | 'entidade_proponente' | 'created_at' | 'current_version_id' | 'approved_version_id'>;
type BudgetVersionRecord = Pick<Tables['obras_orcamento_versoes']['Row'], 'id' | 'orcamento_id' | 'numero_versao' | 'estado' | 'base_tributavel' | 'total_iva' | 'total_com_iva' | 'created_at'> &
  Partial<Pick<Tables['obras_orcamento_versoes']['Row'], 'versao_anterior_id' | 'aprovacao_herdada_de_versao_id' | 'titulo' | 'entidade_proponente'>>;
type BudgetLineRecord = Pick<Tables['obras_orcamento_linhas']['Row'], 'id' | 'orcamento_versao_id' | 'ordem' | 'referencia' | 'rubrica' | 'descricao' | 'tipo_linha' | 'quantidade' | 'unidade' | 'preco_unitario' | 'valor_global' | 'desconto_tipo' | 'desconto_valor' | 'modo_preco' | 'taxa_iva' | 'base_tributavel' | 'valor_iva' | 'total_com_iva'>;
type BudgetApprovalRecord = Pick<Tables['obras_orcamento_aprovacoes']['Row'], 'id' | 'orcamento_id' | 'versao_id' | 'estado' | 'decidido_por' | 'decidido_em' | 'observacao' | 'created_at'>;
type BudgetVersionWithLines = BudgetVersionRecord & { linhas: BudgetLineRecord[]; aprovacao: BudgetApprovalRecord | null };
type BudgetWithVersions = BudgetSummary & {
  versioningAvailable: boolean;
  versao: BudgetVersionWithLines | null;
  versoes: BudgetVersionWithLines[];
  aprovacao: BudgetApprovalRecord | null;
};
type BudgetCostRecord = Pick<Tables['obras_orcamento_custos']['Row'], 'linha_id' | 'categoria' | 'descricao' | 'quantidade' | 'unidade' | 'custo_unitario' | 'ordem'>;
type SavedBudgetLine = {
  id: string;
  catalog_item_id?: string | null;
  ordem: number;
  referencia?: string | null;
  rubrica?: string | null;
  descricao: string;
  tipo_linha: string;
  quantidade: number | null;
  unidade: string | null;
  preco_unitario: number | null;
  valor_global: number | null;
  desconto_tipo: string | null;
  desconto_valor: number | null;
  taxa_iva_id: string | null;
  modo_preco: string | null;
};
type WorkspaceMemberSummary = Pick<Tables['workspace_members']['Row'], 'user_id' | 'role'>;
type ProfessionalProfileSummary = Pick<Tables['obras_perfis_profissionais']['Row'], 'user_id' | 'perfil' | 'updated_at'>;
type BudgetNotification = Pick<Tables['obras_orcamento_notificacoes']['Row'], 'id' | 'orcamento_id' | 'versao_id' | 'titulo' | 'mensagem' | 'created_at' | 'lida_em'>;
type VariationDocument = Pick<Tables['obras_documento_versoes']['Row'], 'id' | 'nome_ficheiro' | 'numero_versao' | 'documento_id' | 'created_at'>;

type TaxRate = {
  id: string;
  pais: string;
  regiao: string;
  codigo: string;
  designacao: string;
  taxa: number | string;
  vigente_desde: string;
  vigente_ate: string | null;
};

type InternalCost = { key: string; categoria: 'materiais' | 'mao_de_obra' | 'equipamentos' | 'outros'; descricao: string; quantidade: string; unidade: string; custoUnitario: string; };

type BudgetLine = {
  key: string;
  catalog_item_id: string | null;
  descricao: string;
  referencia?: string;
  rubrica?: string;
  tipo: 'quantidade' | 'verba_global';
  quantidade: string;
  unidade: string;
  precoUnitario: string;
  valorGlobal: string;
  descontoTipo: 'nenhum' | 'percentagem' | 'valor';
  descontoValor: string;
  taxaId: string;
  modo: 'predefinido' | 'com_iva' | 'sem_iva';
  custos: InternalCost[];
};

const normalizePriceMode = (value: string): 'sem_iva' | 'com_iva' => value === 'com_iva' ? 'com_iva' : 'sem_iva';
const normalizeLineType = (value: string): BudgetLine['tipo'] => value === 'verba_global' ? 'verba_global' : 'quantidade';
const normalizeDiscountType = (value: string | null): BudgetLine['descontoTipo'] =>
  value === 'percentagem' || value === 'valor' ? value : 'nenhum';
const normalizeLinePriceMode = (value: string | null): BudgetLine['modo'] =>
  value === 'sem_iva' || value === 'com_iva' ? value : 'predefinido';
const normalizeCostCategory = (value: string): InternalCost['categoria'] =>
  value === 'materiais' || value === 'mao_de_obra' || value === 'equipamentos' ? value : 'outros';

const novaLinha = (): BudgetLine => ({
  key: crypto.randomUUID(),
  catalog_item_id: null,
  descricao: '',
  tipo: 'quantidade',
  quantidade: '1',
  unidade: 'un',
  precoUnitario: '',
  valorGlobal: '',
  descontoTipo: 'nenhum',
  descontoValor: '',
  taxaId: 'predefinida',
  modo: 'predefinido',
  custos: [],
});

const db = supabase;

function buildBudgetLinesPayload(linhas: BudgetLine[]) {
  if (!linhas.length) throw new Error('Adicione pelo menos uma linha.');
  return linhas.map((line, index) => {
    if (!line.descricao.trim()) throw new Error('Indique a descrição da linha ' + (index + 1) + '.');
    if (line.tipo === 'quantidade') {
      if (!line.quantidade || Number(line.quantidade) <= 0 || !line.unidade.trim() || line.precoUnitario === '' || Number(line.precoUnitario) < 0) throw new Error('Complete quantidade, unidade e preço unitário da linha ' + (index + 1) + '.');
    } else if (line.valorGlobal === '' || Number(line.valorGlobal) < 0) throw new Error('Indique o valor da verba global na linha ' + (index + 1) + '.');
    if (line.descontoTipo !== 'nenhum' && (line.descontoValor === '' || Number(line.descontoValor) < 0)) throw new Error('Indique um desconto válido na linha ' + (index + 1) + '.');
    return { ordem: index, catalog_item_id: line.catalog_item_id, referencia: line.referencia ?? null, descricao: line.descricao.trim(), rubrica: line.rubrica ?? null, tipo_linha: line.tipo,
      quantidade: line.tipo === 'quantidade' ? line.quantidade : null,
      unidade: line.tipo === 'quantidade' ? line.unidade.trim() : null,
      preco_unitario: line.tipo === 'quantidade' ? line.precoUnitario : null,
      valor_global: line.tipo === 'verba_global' ? line.valorGlobal : null,
      desconto_tipo: line.descontoTipo === 'nenhum' ? null : line.descontoTipo,
      desconto_valor: line.descontoTipo === 'nenhum' ? null : line.descontoValor,
      taxa_iva_id: line.taxaId === 'predefinida' ? null : line.taxaId,
      modo_preco: line.modo === 'predefinido' ? null : line.modo,
      custos: line.custos.map((cost) => ({ categoria: normalizeCostCategory(cost.categoria), descricao: cost.descricao.trim(), quantidade: cost.quantidade || null, unidade: cost.unidade.trim() || null, custo_unitario: cost.custoUnitario })) };
  });
}
function money(value: number | string | null | undefined) {
  return new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(Number(value ?? 0));
}


function getBudgetVatBreakdown(lines: BudgetLineRecord[]) {
  const totals = new Map<number, { baseCents: number; vatCents: number; grossCents: number }>();
  for (const line of lines ?? []) {
    const rate = Number(line.taxa_iva ?? 0);
    const current = totals.get(rate) ?? { baseCents: 0, vatCents: 0, grossCents: 0 };
    current.baseCents += Math.round(Number(line.base_tributavel ?? 0) * 100);
    current.vatCents += Math.round(Number(line.valor_iva ?? 0) * 100);
    current.grossCents += Math.round(Number(line.total_com_iva ?? 0) * 100);
    totals.set(rate, current);
  }
  return Array.from(totals.entries()).sort((a, b) => a[0] - b[0]).map(([rate, values]) => ({
    rate, base: values.baseCents / 100, vat: values.vatCents / 100, gross: values.grossCents / 100,
  }));
}

function compareBudgetVersions(previous: BudgetVersionWithLines, current: BudgetVersionWithLines): string[] {
  const changes: string[] = [];
  for (const [field, label] of [['titulo', 'Título'], ['entidade_proponente', 'Entidade proponente']] as Array<[string, string]>) {
    const oldValue = previous[field] == null ? '' : String(previous[field]);
    const newValue = current[field] == null ? '' : String(current[field]);
    if (oldValue !== newValue) changes.push(label + ': ' + (oldValue || '—') + ' → ' + (newValue || '—'));
  }
  const fields: Array<[keyof BudgetLineRecord, string]> = [
    ['referencia', 'Referência'], ['rubrica', 'Rubrica'], ['descricao', 'Descrição'], ['tipo_linha', 'Tipo de linha'], ['quantidade', 'Quantidade'],
    ['unidade', 'Unidade'], ['preco_unitario', 'Preço unitário'], ['valor_global', 'Verba global'],
    ['desconto_tipo', 'Tipo de desconto'], ['desconto_valor', 'Desconto'], ['taxa_iva', 'Taxa de IVA'],
    ['modo_preco', 'Modo de preço'], ['base_tributavel', 'Base tributável'], ['valor_iva', 'IVA'], ['total_com_iva', 'Total com IVA'],
  ];
  const before = previous.linhas ?? [];
  const after = current.linhas ?? [];
  for (let index = 0; index < Math.max(before.length, after.length); index += 1) {
    const oldLine = before[index]; const newLine = after[index];
    if (!oldLine) { changes.push('Linha ' + (index + 1) + ' adicionada: ' + newLine.descricao); continue; }
    if (!newLine) { changes.push('Linha ' + (index + 1) + ' removida: ' + oldLine.descricao); continue; }
    for (const [field, label] of fields) {
      const oldValue = oldLine[field] == null ? '' : String(oldLine[field]);
      const newValue = newLine[field] == null ? '' : String(newLine[field]);
      if (oldValue !== newValue) changes.push('Linha ' + (index + 1) + ' · ' + label + ': ' + (oldValue || '—') + ' → ' + (newValue || '—'));
    }
  }
  if (String(previous.base_tributavel) !== String(current.base_tributavel)) changes.push('Base tributável total: ' + money(previous.base_tributavel) + ' → ' + money(current.base_tributavel));
  if (String(previous.total_iva) !== String(current.total_iva)) changes.push('IVA total: ' + money(previous.total_iva) + ' → ' + money(current.total_iva));
  if (String(previous.total_com_iva) !== String(current.total_com_iva)) changes.push('Total com IVA: ' + money(previous.total_com_iva) + ' → ' + money(current.total_com_iva));
  return changes;
}

export function OrcamentosObra({ obraId, workspaceId, canWrite }: { obraId: string; workspaceId: string; canWrite: boolean }) {
  const qc = useQueryClient();
  const { hasOwnerAccess: canManageApprover } = useWorkspaceRole();
  const [titulo, setTitulo] = useState('');
  const [entidade, setEntidade] = useState('');
  const [modo, setModo] = useState<'sem_iva' | 'com_iva'>('sem_iva');
  const [taxaId, setTaxaId] = useState('');
  const [linhas, setLinhas] = useState<BudgetLine[]>([novaLinha()]);
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [editingSourceState, setEditingSourceState] = useState<string | null>(null);
  const [tipoOrcamento, setTipoOrcamento] = useState<'inicial' | 'alternativo' | 'trabalhos_adicionais' | 'trabalhos_a_menos'>('inicial');
  const [variationBaseVersionId, setVariationBaseVersionId] = useState('');
  const [variationJustification, setVariationJustification] = useState('');
  const [variationDocumentIds, setVariationDocumentIds] = useState<string[]>([]);

  const hoje = new Date().toISOString().slice(0, 10);
  const taxasQuery = useQuery({
    queryKey: ['works-budget-vat-rates', workspaceId, hoje],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await db.from('obras_taxas_iva')
        .select('id,pais,regiao,codigo,designacao,taxa,vigente_desde,vigente_ate')
        .eq('pais', 'PT')
        .eq('activa', true)
        .lte('vigente_desde', hoje)
        .order('regiao', { ascending: true })
        .order('taxa', { ascending: true });
      if (error) throw error;
      return (data ?? []).filter((rate: TaxRate) => !rate.vigente_ate || rate.vigente_ate >= hoje) as TaxRate[];
    },
  });

  const budgetsQuery = useQuery({
    queryKey: ['works-budgets', workspaceId, obraId],
    enabled: !!workspaceId && !!obraId,
    queryFn: async () => {
      const { data: budgets, error } = await db.from('obras_orcamentos')
        .select('id,titulo,tipo,entidade_proponente,created_at,current_version_id,approved_version_id')
        .eq('workspace_id', workspaceId)
        .eq('obra_id', obraId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      const ids = (budgets ?? []).map((item: BudgetSummary) => item.id);
      if (!ids.length) return [];
      let versioningAvailable = true;
      const { data: initialVersions, error: versionsErrorInitial } = await db.from('obras_orcamento_versoes')
        .select('id,orcamento_id,versao_anterior_id,aprovacao_herdada_de_versao_id,numero_versao,estado,titulo,entidade_proponente,base_tributavel,total_iva,total_com_iva,created_at')
        .eq('workspace_id', workspaceId)
        .eq('obra_id', obraId)
        .in('orcamento_id', ids);
      let versions: BudgetVersionRecord[] = (initialVersions ?? []) as unknown as BudgetVersionRecord[];
      let versionsError = versionsErrorInitial;
      const missingSnapshotColumns = versionsError && (
        versionsError.code === '42703' || versionsError.code === 'PGRST204' ||
        /column .* does not exist|could not find .* column/i.test(versionsError.message ?? '')
      );
      if (missingSnapshotColumns) {
        versioningAvailable = false;
        const fallback = await db.from('obras_orcamento_versoes')
          .select('id,orcamento_id,numero_versao,estado,base_tributavel,total_iva,total_com_iva,created_at')
          .eq('workspace_id', workspaceId).eq('obra_id', obraId).in('orcamento_id', ids);
        versions = (fallback.data ?? []) as unknown as BudgetVersionRecord[];
        versionsError = fallback.error;
      }
      if (versionsError) throw versionsError;
      const versionIds = (versions ?? []).map((version: BudgetVersionRecord) => version.id);
      const { data: versionLines, error: linesError } = versionIds.length
        ? await db.from('obras_orcamento_linhas').select('id,orcamento_versao_id,ordem,referencia,rubrica,descricao,tipo_linha,quantidade,unidade,preco_unitario,valor_global,desconto_tipo,desconto_valor,modo_preco,taxa_iva,base_tributavel,valor_iva,total_com_iva').eq('workspace_id', workspaceId).eq('obra_id', obraId).in('orcamento_versao_id', versionIds).order('ordem')
        : { data: [], error: null };
      if (linesError) throw linesError;
      const linesByVersion = new Map<string, BudgetLineRecord[]>();
      for (const line of versionLines ?? []) linesByVersion.set(line.orcamento_versao_id, [...(linesByVersion.get(line.orcamento_versao_id) ?? []), line]);
      
      const { data: approvals, error: approvalsError } = await db.from('obras_orcamento_aprovacoes')
        .select('id,orcamento_id,versao_id,estado,decidido_por,decidido_em,observacao,created_at')
        .eq('workspace_id', workspaceId).eq('obra_id', obraId).in('orcamento_id', ids)
        .order('created_at', { ascending: false });
      if (approvalsError) throw approvalsError;
      const latestApprovalByVersion = new Map<string, BudgetApprovalRecord>();
      for (const approval of approvals ?? []) if (!latestApprovalByVersion.has(approval.versao_id)) latestApprovalByVersion.set(approval.versao_id, approval);
      return (budgets ?? []).map((budget: BudgetSummary) => {
        const budgetVersions = (versions ?? []).filter((version: BudgetVersionRecord) => version.orcamento_id === budget.id)
          .map((version: BudgetVersionRecord): BudgetVersionWithLines => ({ ...version, linhas: linesByVersion.get(version.id) ?? [], aprovacao: latestApprovalByVersion.get(version.id) ?? null }))
          .sort((a, b) => b.numero_versao - a.numero_versao);
        return {
          ...budget,
          versioningAvailable,
          versao: budgetVersions.find((version) => version.id === budget.current_version_id) ?? null,
          versoes: budgetVersions,
          aprovacao: latestApprovalByVersion.get(budget.current_version_id) ?? null,
        };
      });
    },
  });

  const variationDocumentsQuery = useQuery({
    queryKey: ['works-variation-evidence-documents', workspaceId, obraId],
    enabled: !!workspaceId && !!obraId && canWrite,
    queryFn: async () => {
      const { data, error } = await db.from('obras_documento_versoes')
        .select('id,nome_ficheiro,numero_versao,documento_id,created_at')
        .eq('workspace_id', workspaceId).eq('obra_id', obraId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const approverContextQuery = useQuery({
    queryKey: ['works-budget-approver-context', workspaceId, obraId],
    enabled: !!workspaceId && !!obraId,
    queryFn: async () => {
      const { data, error } = await db.rpc('works_get_budget_approver_context', {
        p_workspace_id: workspaceId,
        p_obra_id: obraId,
      });
      if (error) throw error;
      return data as {
        approver: { user_id: string; assigned_at: string } | null;
        members: Array<{ user_id: string; role: string }>;
      };
    },
  });

  const currentUserQuery = useQuery({
    queryKey: ['works-budget-current-user'],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      return data.user?.id ?? null;
    },
  });

  const professionalProfileMembersQuery = useQuery({
    queryKey: ['works-professional-profile-members', workspaceId],
    enabled: !!workspaceId && canManageApprover,
    queryFn: async () => {
      const { data, error } = await db.from('workspace_members')
        .select('user_id,role').eq('workspace_id', workspaceId).order('role');
      if (error) throw error;
      return data ?? [];
    },
  });
  const professionalProfilesQuery = useQuery({
    queryKey: ['works-professional-profiles', workspaceId, obraId],
    enabled: !!workspaceId && !!obraId && canManageApprover,
    queryFn: async () => {
      const { data, error } = await db.from('obras_perfis_profissionais')
        .select('user_id,perfil,updated_at').eq('workspace_id', workspaceId).eq('obra_id', obraId);
      if (error) throw error;
      return data ?? [];
    },
  });
  const assignProfessionalProfile = useMutation({
    mutationFn: async (value: string) => {
      const [userId, perfil] = value.split(':');
      if (userId === currentUserQuery.data) {
        throw new Error('Não pode atribuir um perfil profissional a si próprio.');
      }
      if (perfil === '__none__') {
        const { error } = await db.from('obras_perfis_profissionais').delete().eq('workspace_id', workspaceId).eq('obra_id', obraId).eq('user_id', userId);
        if (error) throw error;
        return;
      }
      const { error } = await db.from('obras_perfis_profissionais').upsert({
        workspace_id: workspaceId, obra_id: obraId, user_id: userId, perfil,
      }, { onConflict: 'obra_id,user_id' });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: 'Perfil profissional actualizado' });
      void qc.invalidateQueries({ queryKey: ['works-professional-profiles', workspaceId, obraId] });
      void qc.invalidateQueries({ queryKey: ['works-internal-cost-profile', workspaceId, obraId] });
    },
    onError: (error: Error) => toast({ title: 'Não foi possível actualizar o perfil', description: error.message, variant: 'destructive' }),
  });

  const internalCostProfileQuery = useQuery({
    queryKey: ['works-internal-cost-profile', workspaceId, obraId, currentUserQuery.data],
    enabled: !!workspaceId && !!obraId && !!currentUserQuery.data && canWrite,
    queryFn: async () => {
      const { data, error } = await db.from('obras_perfis_profissionais')
        .select('perfil').eq('workspace_id', workspaceId).eq('obra_id', obraId)
        .eq('user_id', currentUserQuery.data).maybeSingle();
      if (error) throw error;
      return data?.perfil === 'empreiteiro';
    },
  });
  const canManageInternalCosts = canWrite && internalCostProfileQuery.data === true;

  const notificationsQuery = useQuery({
    queryKey: ['works-budget-approval-notifications', workspaceId, obraId, currentUserQuery.data],
    enabled: !!workspaceId && !!obraId && !!currentUserQuery.data && approverContextQuery.data?.approver?.user_id === currentUserQuery.data,
    queryFn: async () => {
      const { data, error } = await db.from('obras_orcamento_notificacoes')
        .select('id,orcamento_id,versao_id,titulo,mensagem,created_at,lida_em')
        .eq('workspace_id', workspaceId)
        .eq('obra_id', obraId)
        .eq('destinatario_id', currentUserQuery.data)
        .order('created_at', { ascending: false })
        .limit(10);
      if (error) throw error;
      return data ?? [];
    },
  });

  const markNotificationRead = useMutation({
    mutationFn: async (notificationId: string) => {
      const { error } = await db.rpc('works_mark_budget_notification_read', { p_notification_id: notificationId });
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['works-budget-approval-notifications', workspaceId, obraId] }),
    onError: (error: Error) => toast({ title: 'Não foi possível actualizar a notificação', description: error.message, variant: 'destructive' }),
  });

  const assignApprover = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await db.rpc('works_assign_budget_approver', {
        p_workspace_id: workspaceId,
        p_obra_id: obraId,
        p_user_id: userId === '__none__' ? null : userId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: 'Aprovador actualizado' });
      void qc.invalidateQueries({ queryKey: ['works-budget-approver-context', workspaceId, obraId] });
    },
    onError: (error: Error) => toast({ title: 'Não foi possível actualizar o aprovador', description: error.message, variant: 'destructive' }),
  });

  const submitBudget = useMutation({
    mutationFn: async (budgetId: string) => {
      const { data, error } = await db.rpc('works_submit_budget', {
        p_workspace_id: workspaceId, p_obra_id: obraId, p_orcamento_id: budgetId,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast({ title: 'Orçamento submetido', description: 'O aprovador designado já pode decidir.' });
      void qc.invalidateQueries({ queryKey: ['works-budgets', workspaceId, obraId] });
    },
    onError: (error: Error) => toast({ title: 'Não foi possível submeter', description: error.message, variant: 'destructive' }),
  });

  const decideBudget = useMutation({
    mutationFn: async ({ budgetId, decision, observation }: { budgetId: string; decision: 'aprovado' | 'rejeitado'; observation: string }) => {
      const { data, error } = await db.rpc('works_decide_budget', {
        p_workspace_id: workspaceId, p_obra_id: obraId, p_orcamento_id: budgetId,
        p_decisao: decision, p_observacao: observation.trim() || null,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (_data, variables) => {
      toast({ title: variables.decision === 'aprovado' ? 'Orçamento aprovado' : 'Orçamento rejeitado' });
      void qc.invalidateQueries({ queryKey: ['works-budgets', workspaceId, obraId] });
    },
    onError: (error: Error) => toast({ title: 'Não foi possível registar a decisão', description: error.message, variant: 'destructive' }),
  });

  const selectedRate = useMemo(
    () => (taxasQuery.data ?? []).find((rate) => rate.id === taxaId),
    [taxasQuery.data, taxaId],
  );

  const createBudget = useMutation({
    mutationFn: async () => {
      if (!titulo.trim()) throw new Error('Indique um título para o orçamento.');
      if (!taxaId) throw new Error('Seleccione uma taxa de IVA predefinida.');
      const payload = buildBudgetLinesPayload(linhas);
      if (tipoOrcamento === 'trabalhos_adicionais' || tipoOrcamento === 'trabalhos_a_menos') {
        if (!variationBaseVersionId) throw new Error('Seleccione a versão contratual aprovada que esta variação altera.');
        if (!variationJustification.trim()) throw new Error('A justificação da variação é obrigatória.');
        if (!variationDocumentIds.length) throw new Error('Associe pelo menos um documento de evidência.');
        const { data, error } = await db.rpc('works_create_budget_variation', {
          p_workspace_id: workspaceId, p_obra_id: obraId,
          p_titulo: titulo.trim(), p_tipo: tipoOrcamento,
          p_entidade_proponente: entidade.trim() || null,
          p_modo_preco: modo, p_taxa_iva_predefinida_id: taxaId,
          p_linhas: payload, p_versao_contratual_base_id: variationBaseVersionId,
          p_justificacao: variationJustification.trim(),
          p_documento_versao_ids: variationDocumentIds,
        });
        if (error) throw error;
        return data as string;
      }
      const { data, error } = await db.rpc('works_create_budget', {
        p_workspace_id: workspaceId,
        p_obra_id: obraId,
        p_titulo: titulo.trim(),
        p_tipo: tipoOrcamento,
        p_entidade_proponente: entidade.trim() || null,
        p_modo_preco: modo,
        p_taxa_iva_predefinida_id: taxaId,
        p_linhas: payload,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => {
      toast({ title: 'Orçamento criado', description: 'O rascunho e os cálculos foram guardados no servidor.' });
      setTitulo('');
      setEntidade('');
      setTipoOrcamento('inicial');
      setVariationBaseVersionId(''); setVariationJustification(''); setVariationDocumentIds([]);
      setModo('sem_iva'); setTaxaId('');
      setLinhas([novaLinha()]);
      void qc.invalidateQueries({ queryKey: ['works-budgets', workspaceId, obraId] });
    },
    onError: (error: Error) => toast({ title: 'Não foi possível criar o orçamento', description: error.message, variant: 'destructive' }),
  });

  const updateLine = (key: string, changes: Partial<BudgetLine>) =>
    setLinhas((current) => current.map((line) => line.key === key ? { ...line, ...changes } : line));
  const updateInternalCost = (lineKey: string, costKey: string, changes: Partial<InternalCost>) =>
    setLinhas((current) => current.map((line) => line.key === lineKey ? { ...line, custos: line.custos.map((cost) => cost.key === costKey ? { ...cost, ...changes } : cost) } : line));


  const saveBudgetVersion = useMutation({
    mutationFn: async () => {
      if (!editingBudgetId) throw new Error('Seleccione um orçamento para editar.');
      if (!titulo.trim()) throw new Error('Indique um título para o orçamento.');
      if (!taxaId) throw new Error('Seleccione uma taxa de IVA predefinida.');
      const payload = buildBudgetLinesPayload(linhas);
      const { data, error } = await db.rpc('works_save_budget_version', {
        p_workspace_id: workspaceId, p_obra_id: obraId, p_orcamento_id: editingBudgetId,
        p_titulo: titulo.trim(), p_entidade_proponente: entidade.trim() || null,
        p_modo_preco: modo, p_taxa_iva_predefinida_id: taxaId, p_linhas: payload,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => {
      toast({ title: editingSourceState === 'rascunho' ? 'Rascunho actualizado' : 'Nova versão criada', description: editingSourceState === 'rascunho' ? 'As alterações foram guardadas no histórico.' : 'A versão anterior e a aprovação existente foram preservadas. A nova versão aguarda submissão e aprovação.' });
      setEditingBudgetId(null); setEditingSourceState(null);
      setTitulo(''); setEntidade(''); setTaxaId(''); setModo('sem_iva'); setLinhas([novaLinha()]);
      void qc.invalidateQueries({ queryKey: ['works-budgets', workspaceId, obraId] });
    },
    onError: (error: Error) => toast({ title: 'Não foi possível guardar a versão', description: error.message, variant: 'destructive' }),
  });

  const loadBudgetForEditing = async (budget: BudgetWithVersions) => {
    try {
      const versionId = budget.versao?.id;
      if (!versionId) throw new Error('O orçamento não tem uma versão actual.');
      const [{ data: version, error: versionError }, { data: savedLines, error: linesError }] = await Promise.all([
        db.from('obras_orcamento_versoes').select('id,estado,titulo,entidade_proponente,modo_preco,taxa_iva_predefinida_id').eq('id', versionId).eq('workspace_id', workspaceId).eq('obra_id', obraId).single(),
        db.from('obras_orcamento_linhas').select('id,catalog_item_id,ordem,referencia,descricao,rubrica,tipo_linha,quantidade,unidade,preco_unitario,valor_global,desconto_tipo,desconto_valor,taxa_iva_id,modo_preco').eq('orcamento_versao_id', versionId).eq('workspace_id', workspaceId).eq('obra_id', obraId).order('ordem'),
      ]);
      if (versionError) throw versionError;
      if (linesError) throw linesError;
      const costsResult = (savedLines ?? []).length
        ? await db.from('obras_orcamento_custos').select('linha_id,categoria,descricao,quantidade,unidade,custo_unitario,ordem').eq('workspace_id', workspaceId).eq('obra_id', obraId).in('linha_id', (savedLines ?? []).map((line: SavedBudgetLine) => line.id)).order('ordem')
        : { data: [], error: null };
      if (costsResult.error) throw costsResult.error;
      const costsByLine = new Map<string, BudgetCostRecord[]>();
      for (const cost of costsResult.data ?? []) costsByLine.set(cost.linha_id, [...(costsByLine.get(cost.linha_id) ?? []), cost]);
      setEditingBudgetId(budget.id); setEditingSourceState(version.estado); setTipoOrcamento('inicial');
      setTitulo(version.titulo ?? budget.titulo ?? ''); setEntidade(version.entidade_proponente ?? '');
      setModo(normalizePriceMode(version.modo_preco)); setTaxaId(version.taxa_iva_predefinida_id ?? '');
      setLinhas((savedLines ?? []).map((line: SavedBudgetLine) => ({
        key: line.id, catalog_item_id: line.catalog_item_id ?? null, referencia: line.referencia ?? '', descricao: line.descricao, rubrica: line.rubrica ?? '', tipo: normalizeLineType(line.tipo_linha),
        quantidade: line.quantidade == null ? '1' : String(line.quantidade), unidade: line.unidade ?? 'un',
        precoUnitario: line.preco_unitario == null ? '' : String(line.preco_unitario),
        valorGlobal: line.valor_global == null ? '' : String(line.valor_global),
        descontoTipo: normalizeDiscountType(line.desconto_tipo), descontoValor: line.desconto_valor == null ? '' : String(line.desconto_valor),
        taxaId: line.taxa_iva_id ?? 'predefinida', modo: normalizeLinePriceMode(line.modo_preco),
        custos: (costsByLine.get(line.id) ?? []).map((cost: BudgetCostRecord) => ({ key: crypto.randomUUID(), categoria: normalizeCostCategory(cost.categoria), descricao: cost.descricao, quantidade: cost.quantidade == null ? '' : String(cost.quantidade), unidade: cost.unidade ?? '', custoUnitario: String(cost.custo_unitario) })),
      })));
      document.getElementById('budget-title')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (error) {
      toast({ title: 'Não foi possível abrir o orçamento', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    }
  };
  const cancelBudgetEdit = () => {
    setEditingBudgetId(null); setEditingSourceState(null); setTipoOrcamento('inicial');
    setTitulo(''); setEntidade(''); setTaxaId(''); setModo('sem_iva'); setLinhas([novaLinha()]);
  };

  const loadBudgetForDuplication = async (budget: BudgetWithVersions) => {
    try {
      const versionId = budget.versao?.id;
      if (!versionId) throw new Error('O orçamento não tem uma versão actual.');
      const [{ data: version, error: versionError }, { data: savedLines, error: linesError }] = await Promise.all([
        db.from('obras_orcamento_versoes').select('id,modo_preco,taxa_iva_predefinida_id').eq('id', versionId).eq('workspace_id', workspaceId).eq('obra_id', obraId).single(),
        db.from('obras_orcamento_linhas').select('id,catalog_item_id,ordem,referencia,rubrica,descricao,tipo_linha,quantidade,unidade,preco_unitario,valor_global,desconto_tipo,desconto_valor,taxa_iva_id,modo_preco').eq('orcamento_versao_id', versionId).eq('workspace_id', workspaceId).eq('obra_id', obraId).order('ordem'),
      ]);
      if (versionError) throw versionError;
      if (linesError) throw linesError;
      const costsResult = canManageInternalCosts && (savedLines ?? []).length
        ? await db.from('obras_orcamento_custos').select('linha_id,categoria,descricao,quantidade,unidade,custo_unitario,ordem').eq('workspace_id', workspaceId).eq('obra_id', obraId).in('linha_id', (savedLines ?? []).map((line: SavedBudgetLine) => line.id)).order('ordem')
        : { data: [], error: null };
      if (costsResult.error) throw costsResult.error;
      const costsByLine = new Map<string, BudgetCostRecord[]>();
      for (const cost of costsResult.data ?? []) costsByLine.set(cost.linha_id, [...(costsByLine.get(cost.linha_id) ?? []), cost]);
      setEditingBudgetId(null); setEditingSourceState(null); setTipoOrcamento('alternativo');
      setTitulo((budget.titulo ?? 'Orçamento') + ' — alternativa');
      setEntidade(budget.entidade_proponente ?? '');
      setModo(normalizePriceMode(version.modo_preco)); setTaxaId(version.taxa_iva_predefinida_id ?? '');
      setLinhas((savedLines ?? []).map((line: SavedBudgetLine) => ({
        key: crypto.randomUUID(), catalog_item_id: line.catalog_item_id ?? null, referencia: line.referencia ?? '', descricao: line.descricao, rubrica: line.rubrica ?? '', tipo: normalizeLineType(line.tipo_linha),
        quantidade: line.quantidade == null ? '1' : String(line.quantidade), unidade: line.unidade ?? 'un',
        precoUnitario: line.preco_unitario == null ? '' : String(line.preco_unitario),
        valorGlobal: line.valor_global == null ? '' : String(line.valor_global),
        descontoTipo: normalizeDiscountType(line.desconto_tipo), descontoValor: line.desconto_valor == null ? '' : String(line.desconto_valor),
        taxaId: line.taxa_iva_id ?? 'predefinida', modo: normalizeLinePriceMode(line.modo_preco),
        custos: (costsByLine.get(line.id) ?? []).map((cost: BudgetCostRecord) => ({ key: crypto.randomUUID(), categoria: normalizeCostCategory(cost.categoria), descricao: cost.descricao, quantidade: cost.quantidade == null ? '' : String(cost.quantidade), unidade: cost.unidade ?? '', custoUnitario: String(cost.custo_unitario) })),
      })));
      document.getElementById('budget-title')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (error) {
      toast({ title: 'Não foi possível duplicar o orçamento', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    }
  };


  if (taxasQuery.isLoading || budgetsQuery.isLoading || approverContextQuery.isLoading || currentUserQuery.isLoading || (canWrite && (approverContextQuery.isLoading || internalCostProfileQuery.isLoading || professionalProfilesQuery.isLoading || professionalProfileMembersQuery.isLoading))) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />;
  if (taxasQuery.isError || budgetsQuery.isError || approverContextQuery.isError || currentUserQuery.isError || (canWrite && (approverContextQuery.isError || internalCostProfileQuery.isError || professionalProfilesQuery.isError || professionalProfileMembersQuery.isError))) return <p className="text-sm text-destructive">Não foi possível carregar os dados de orçamentação. Confirme as permissões e tente novamente.</p>;

  const taxas = taxasQuery.data ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Orçamentos</h2>
        <p className="text-sm text-muted-foreground">Crie propostas simples ou detalhadas. Os valores finais são calculados no servidor.</p>
      </div>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Orçamentos desta obra</h3>
        {budgetsQuery.isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        {!budgetsQuery.data?.length ? <p className="text-sm text-muted-foreground">Ainda não existem orçamentos nesta obra.</p> : (
          <div className="space-y-2">
            {budgetsQuery.data.map((budget: BudgetWithVersions) => (
              <Card key={budget.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <div className="font-medium">{budget.titulo}</div>
                    <div className="text-xs text-muted-foreground">Criado em {new Date(budget.created_at).toLocaleDateString('pt-PT')} · Versão {budget.versao?.numero_versao ?? '—'}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{budget.versao?.estado ?? 'Sem versão'}</Badge>
                    {budget.versao && <Button asChild size="sm" variant="outline"><Link to={'/obras/' + obraId + '/orcamentos/' + budget.id + '/versao/' + budget.versao.id + '/relatorio'}><Printer className="mr-1 h-3.5 w-3.5" />PDF A4</Link></Button>}
                    {canWrite && budget.versao && <Button size="sm" variant="outline" onClick={() => void loadBudgetForDuplication(budget)}><Copy className="mr-1 h-3.5 w-3.5" />Duplicar alternativa</Button>}
                    {budget.versao && <div className="min-w-[170px] text-right text-sm tabular-nums">
                      <div className="text-xs text-muted-foreground">Base tributável {money(budget.versao.base_tributavel)}</div>
                      <div className="text-xs text-muted-foreground">IVA {money(budget.versao.total_iva)}</div>
                      <div className="font-semibold">Total {money(budget.versao.total_com_iva)}</div>
                      <details className="mt-1 text-left text-xs">
                        <summary className="cursor-pointer text-muted-foreground">IVA por taxa</summary>
                        <div className="mt-1 space-y-1">
                          {getBudgetVatBreakdown(budget.versao.linhas ?? []).map((item) => <div key={item.rate} className="flex justify-between gap-3"><span>{item.rate.toLocaleString('pt-PT')}% · Base {money(item.base)}</span><span>IVA {money(item.vat)} · Total {money(item.gross)}</span></div>)}
                        </div>
                      </details>
                    </div>}
                    {canWrite && budget.versioningAvailable && ['rascunho','aprovado','rejeitado'].includes(budget.versao?.estado) && <Button size="sm" variant="outline" disabled={saveBudgetVersion.isPending} onClick={() => void loadBudgetForEditing(budget)}><Pencil className="mr-1 h-3.5 w-3.5" />{budget.versao?.estado === 'rascunho' ? 'Editar rascunho' : 'Criar nova versão'}</Button>}
                    {canWrite && budget.versao?.estado === 'rascunho' && <Button size="sm" variant="outline" disabled={!approverContextQuery.data?.approver?.user_id || submitBudget.isPending} onClick={() => submitBudget.mutate(budget.id)}><Send className="mr-1 h-3.5 w-3.5" />Submeter</Button>}
                    {canWrite && budget.versao?.estado === 'pendente_aprovacao' && approverContextQuery.data?.approver?.user_id === currentUserQuery.data && <div className="w-full space-y-3 rounded-md border border-primary/30 p-3">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold">Resumo das alterações para decisão</p>
                        <p className="text-xs text-muted-foreground">Compare esta versão com a anterior antes de aprovar ou rejeitar. A versão anteriormente aprovada permanece disponível no histórico.</p>
                      </div>
                      {(() => {
                        const previous = budget.versoes?.find((version: BudgetVersionWithLines) => version.id === budget.versao.versao_anterior_id)
                          ?? budget.versoes?.find((version: BudgetVersionWithLines) => version.numero_versao === budget.versao.numero_versao - 1);
                        const changes = previous ? compareBudgetVersions(previous, budget.versao) : [];
                        return previous ? (
                          <div className="space-y-2 rounded-md bg-muted/40 p-3 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-medium">v{previous.numero_versao} → v{budget.versao.numero_versao}</span>
                              <span className="tabular-nums">Total: {money(previous.total_com_iva)} → {money(budget.versao.total_com_iva)}</span>
                            </div>
                            {changes.length ? <ul className="max-h-56 list-disc space-y-1 overflow-y-auto pl-5">{changes.map((change: string, index: number) => <li key={index}>{change}</li>)}</ul> : <p className="text-muted-foreground">Não foram detectadas diferenças nos campos comparados.</p>}
                          </div>
                        ) : <p role="status" className="text-xs text-amber-700">A versão anterior não está disponível para comparação. Consulte o histórico antes de decidir.</p>;
                      })()}
                      <div className="flex flex-wrap items-center gap-2">
                        <Input className="h-8 min-w-[180px] flex-1" placeholder="Observação (opcional)" aria-label="Observação da decisão" id={`approval-note-${budget.id}`} value={decisionNotes[budget.id] ?? ''} onChange={(event) => setDecisionNotes((current) => ({ ...current, [budget.id]: event.target.value }))} />
                        <Button size="sm" disabled={decideBudget.isPending} onClick={() => decideBudget.mutate({ budgetId: budget.id, decision: 'aprovado', observation: decisionNotes[budget.id] ?? '' })}><Check className="mr-1 h-3.5 w-3.5" />Aprovar alterações</Button>
                        <Button size="sm" variant="destructive" disabled={decideBudget.isPending} onClick={() => decideBudget.mutate({ budgetId: budget.id, decision: 'rejeitado', observation: decisionNotes[budget.id] ?? '' })}><X className="mr-1 h-3.5 w-3.5" />Rejeitar alterações</Button>
                      </div>
                    </div>}
                    {budget.aprovacao && <span className="text-xs text-muted-foreground">Decisão: {budget.aprovacao.estado}</span>}
                    {budget.versoes?.length > 1 && <details className="w-full text-xs"><summary className="cursor-pointer text-muted-foreground">Histórico e comparação de versões ({budget.versoes.length})</summary><div className="mt-2 space-y-3 rounded-md bg-muted/40 p-3">{budget.versoes.slice().sort((a, b) => a.numero_versao - b.numero_versao).map((version: BudgetVersionWithLines, index: number, all: BudgetVersionWithLines[]) => <div key={version.id} className="space-y-1"><div className="flex flex-wrap items-center gap-2"><Badge variant="outline">v{version.numero_versao} · {version.estado}</Badge><span>{money(version.total_com_iva)}</span>{budget.approved_version_id === version.id && <Badge>Última aprovada</Badge>}{version.aprovacao_herdada_de_versao_id && <Badge variant="secondary">Aprovação herdada de v{all.find((item) => item.id === version.aprovacao_herdada_de_versao_id)?.numero_versao ?? 'anterior'}</Badge>}</div><Link className="text-primary underline underline-offset-2" to={'/obras/' + obraId + '/orcamentos/' + budget.id + '/versao/' + version.id + '/relatorio'}>PDF A4</Link><div className="text-muted-foreground">{version.titulo ?? budget.titulo}{version.entidade_proponente ? ' · ' + version.entidade_proponente : ''}</div>{index > 0 && <ul className="list-disc space-y-1 pl-5 text-muted-foreground">{(compareBudgetVersions(all[index - 1], version).length ? compareBudgetVersions(all[index - 1], version) : ['Sem diferenças nos campos comparados.']).map((change: string, changeIndex: number) => <li key={changeIndex}>{change}</li>)}</ul>}</div>)}</div></details>}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><UserCheck className="h-4 w-4" />Aprovação da obra</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {canManageApprover ? (
            <>
              <Label>Aprovador designado</Label>
              <Select value={approverContextQuery.data?.approver?.user_id ?? '__none__'} onValueChange={(value) => assignApprover.mutate(value)} disabled={assignApprover.isPending}>
                <SelectTrigger><SelectValue placeholder="Seleccione outro membro do workspace" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Sem aprovador</SelectItem>
                  {(approverContextQuery.data?.members ?? []).filter((member: WorkspaceMemberSummary) => member.user_id !== currentUserQuery.data).map((member: WorkspaceMemberSummary) => <SelectItem key={member.user_id} value={member.user_id}>{member.role === 'editor' ? 'Editor' : member.role === 'viewer' ? 'Leitor' : member.role} · {member.user_id.slice(0, 8)}</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Apenas o proprietário do workspace ou o Administrador Global pode configurar o aprovador. A autorização e a proibição de auto-designação são impostas pela base de dados.</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Aprovador: {approverContextQuery.data?.approver?.user_id ? approverContextQuery.data.approver.user_id.slice(0, 8) : 'Ainda não designado'}.</p>
          )}
          {canManageApprover && (
            <div className="space-y-2 border-t pt-3">
              <h3 className="text-sm font-semibold">Perfis profissionais da obra</h3>
              <p className="text-xs text-muted-foreground">O perfil Empreiteiro permite gerir custos internos quando o membro também tem permissão de edição no workspace. O perfil Fiscal não tem acesso à decomposição.</p>
              {(professionalProfileMembersQuery.data ?? []).filter((member: WorkspaceMemberSummary) => member.user_id !== currentUserQuery.data).map((member: WorkspaceMemberSummary) => {
                const currentProfile = (professionalProfilesQuery.data ?? []).find((profile: ProfessionalProfileSummary) => profile.user_id === member.user_id);
                return <div key={member.user_id} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs">{member.role === 'owner' ? 'Proprietário' : member.role === 'editor' ? 'Editor' : member.role === 'viewer' ? 'Viewer' : 'Papel desconhecido'} · {member.user_id.slice(0, 8)}</span>
                  <Select value={currentProfile?.perfil ?? '__none__'} onValueChange={(perfil) => assignProfessionalProfile.mutate(member.user_id + ':' + perfil)} disabled={assignProfessionalProfile.isPending}>
                    <SelectTrigger className="w-44"><SelectValue placeholder="Sem perfil" /></SelectTrigger>
                    <SelectContent><SelectItem value="__none__">Sem perfil</SelectItem><SelectItem value="empreiteiro">Empreiteiro</SelectItem><SelectItem value="fiscal">Fiscal</SelectItem></SelectContent>
                  </Select>
                </div>;
              })}
            </div>
          )}
          {approverContextQuery.data?.approver?.user_id === currentUserQuery.data && (
            <div className="space-y-2 border-t pt-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Notificações de aprovação</h3>
                <Badge variant="outline">{notificationsQuery.data?.filter((item: BudgetNotification) => !item.lida_em).length ?? 0} por ler</Badge>
              </div>
              {notificationsQuery.isLoading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> :
                notificationsQuery.isError ? <p className="text-xs text-destructive">Não foi possível carregar as notificações.</p> :
                !notificationsQuery.data?.length ? <p className="text-xs text-muted-foreground">Não existem notificações de aprovação.</p> :
                <ul className="space-y-2">
                  {notificationsQuery.data.map((notification: BudgetNotification) => (
                    <li key={notification.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2">
                      <div className="min-w-0">
                        <p className="text-xs font-medium">{notification.titulo}{!notification.lida_em && <Badge className="ml-2" variant="secondary">Nova</Badge>}</p>
                        <p className="text-xs text-muted-foreground">{notification.mensagem}</p>
                        <p className="text-[11px] text-muted-foreground">{new Date(notification.created_at).toLocaleString('pt-PT')}</p>
                      </div>
                      <Button asChild size="sm" variant="outline">
                        <Link to={'/obras/' + obraId} onClick={() => { if (!notification.lida_em) markNotificationRead.mutate(notification.id); }}>Abrir obra</Link>
                      </Button>
                    </li>
                  ))}
                </ul>
              }
            </div>
          )}
        </CardContent>
      </Card>


      {canWrite && (
        <Card>
          <CardHeader><CardTitle className="text-base">{editingBudgetId ? (editingSourceState === 'rascunho' ? 'Editar rascunho' : 'Preparar nova versão') : tipoOrcamento === 'alternativo' ? 'Duplicar como alternativa' : tipoOrcamento === 'trabalhos_adicionais' ? 'Trabalhos adicionais' : tipoOrcamento === 'trabalhos_a_menos' ? 'Trabalhos a menos' : 'Novo orçamento'}</CardTitle>{editingBudgetId && <p className="text-sm text-muted-foreground">{editingSourceState === 'rascunho' ? 'A versão em rascunho será actualizada e o histórico ficará registado.' : 'Será criada uma nova versão em rascunho. A versão aprovada anterior não será alterada e a nova versão terá de ser novamente submetida e aprovada.'}</p>}{!editingBudgetId && tipoOrcamento === 'alternativo' && <p className="text-sm text-muted-foreground">Será criado um orçamento independente, com cópia das linhas actuais. O original e as suas aprovações não serão alterados.</p>}</CardHeader>
          <CardContent>
            {!taxas.length ? (
              <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                Não existem taxas de IVA portuguesas activas e vigentes configuradas. A criação fica indisponível até o Administrador Global configurar as taxas.
              </div>
            ) : (
              <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); if (editingBudgetId) { saveBudgetVersion.mutate(); } else { createBudget.mutate(); } }}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="budget-title">Título</Label>
                    <Input id="budget-title" value={titulo} onChange={(event) => setTitulo(event.target.value)} maxLength={180} required placeholder="Ex.: Reabilitação da fachada" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="budget-entity">Entidade proponente (opcional)</Label>
                    <Input id="budget-entity" value={entidade} onChange={(event) => setEntidade(event.target.value)} maxLength={180} placeholder="Empresa ou profissional" />
                  </div>
                  {!editingBudgetId && (
                    <div className="space-y-1.5">
                      <Label>Tipo de orçamento</Label>
                      <Select value={tipoOrcamento} onValueChange={(value: 'inicial' | 'alternativo' | 'trabalhos_adicionais' | 'trabalhos_a_menos') => { setTipoOrcamento(value); setVariationBaseVersionId(''); setVariationJustification(''); setVariationDocumentIds([]); }}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="inicial">Orçamento inicial</SelectItem>
                          <SelectItem value="alternativo">Alternativo</SelectItem>
                          <SelectItem value="trabalhos_adicionais">Trabalhos adicionais</SelectItem>
                          <SelectItem value="trabalhos_a_menos">Trabalhos a menos</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label>Modo de preço predefinido</Label>
                    <Select value={modo} onValueChange={(value: 'sem_iva' | 'com_iva') => setModo(value)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="sem_iva">Preços sem IVA</SelectItem><SelectItem value="com_iva">Preços com IVA incluído</SelectItem></SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Taxa de IVA predefinida</Label>
                    <Select value={taxaId} onValueChange={setTaxaId}>
                      <SelectTrigger><SelectValue placeholder="Seleccione a taxa" /></SelectTrigger>
                      <SelectContent>
                        {taxas.map((rate) => <SelectItem key={rate.id} value={rate.id}>{rate.designacao} · {rate.regiao || 'Portugal'} · {Number(rate.taxa).toLocaleString('pt-PT')}%</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {(tipoOrcamento === 'trabalhos_adicionais' || tipoOrcamento === 'trabalhos_a_menos') && !editingBudgetId && (
                  <section className="space-y-3 rounded-md border border-primary/30 p-3">
                    <div>
                      <h3 className="text-sm font-semibold">Ligação à versão contratual</h3>
                      <p className="text-xs text-muted-foreground">A variação só afecta o contrato depois da aprovação pelo circuito de orçamentos existente. A versão original não é alterada.</p>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Versão contratual aprovada *</Label>
                      <Select value={variationBaseVersionId} onValueChange={setVariationBaseVersionId}>
                        <SelectTrigger><SelectValue placeholder="Seleccione a versão contratual" /></SelectTrigger>
                        <SelectContent>
                          {(budgetsQuery.data ?? []).filter((budget: BudgetWithVersions) => ['inicial','revisao'].includes(budget.tipo) && budget.approved_version_id).flatMap((budget: BudgetWithVersions) =>
                            (budget.versoes ?? []).filter((version: BudgetVersionWithLines) => version.id === budget.approved_version_id && version.estado === 'aprovado').map((version: BudgetVersionWithLines) =>
                              <SelectItem key={version.id} value={version.id}>{budget.titulo} · v{version.numero_versao} · {money(version.total_com_iva)}</SelectItem>
                            )
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="variation-justification">Justificação *</Label>
                      <textarea id="variation-justification" value={variationJustification} onChange={(event) => setVariationJustification(event.target.value)} maxLength={4000} required rows={3} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="Explique a necessidade e a origem dos trabalhos adicionais/a menos." />
                    </div>
                    <div className="space-y-2">
                      <Label>Evidência documental * (seleccione pelo menos um documento)</Label>
                      {variationDocumentsQuery.isLoading ? <p className="text-xs text-muted-foreground">A carregar documentos…</p> :
                        variationDocumentsQuery.isError ? <p className="text-xs text-destructive">Não foi possível carregar os documentos da obra.</p> :
                        !(variationDocumentsQuery.data ?? []).length ? <p className="text-xs text-muted-foreground">Ainda não existem documentos arquivados nesta obra. Arquive primeiro a evidência no separador Documentos.</p> :
                        <div className="max-h-48 space-y-2 overflow-y-auto rounded-md border p-2">
                          {(variationDocumentsQuery.data ?? []).map((document: VariationDocument) => (
                            <label key={document.id} className="flex items-start gap-2 text-xs">
                              <input type="checkbox" checked={variationDocumentIds.includes(document.id)} onChange={(event) => setVariationDocumentIds((current) => event.target.checked ? [...current, document.id] : current.filter((id) => id !== document.id))} />
                              <span>{document.nome_ficheiro} · v{document.numero_versao} · {new Date(document.created_at).toLocaleDateString('pt-PT')}</span>
                            </label>
                          ))}
                        </div>
                      }
                    </div>
                  </section>
                )}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">Linhas do orçamento</h3>
                    <Button type="button" size="sm" variant="outline" onClick={() => setLinhas((current) => [...current, novaLinha()])}><Plus className="mr-1 h-4 w-4" />Adicionar linha</Button>
                  </div>
                  {linhas.map((line, index) => (
                    <section key={line.key} className="space-y-3 rounded-lg border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">Linha {index + 1}</span>
                        {linhas.length > 1 && <Button type="button" size="icon" variant="ghost" aria-label={`Remover linha ${index + 1}`} onClick={() => setLinhas((current) => current.filter((item) => item.key !== line.key))}><Trash2 className="h-4 w-4" /></Button>}
                      </div>
                      <div className="space-y-2">
                        <CoreCatalogItemSelector
                          value={line.catalog_item_id}
                          label="Artigo do catálogo Core (opcional)"
                          onSelect={snapshot => {
                            if (!snapshot) {
                              updateLine(line.key, { catalog_item_id: null });
                              return;
                            }
                            updateLine(line.key, {
                              catalog_item_id: snapshot.catalog_item_id,
                              descricao: snapshot.name,
                              referencia: snapshot.reference ?? '',
                              unidade: snapshot.unit_code,
                              ...(snapshot.currency_code === 'EUR' && snapshot.base_price !== null
                                ? { precoUnitario: String(snapshot.base_price) }
                                : {}),
                            });
                          }}
                        />
                        <p className="text-xs text-muted-foreground">A designação, referência, unidade e preço são copiados para esta linha. O IVA continua a ser definido pelo FKT Obras.</p>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5 sm:col-span-2"><Label>Descrição</Label><Input value={line.descricao} onChange={(event) => updateLine(line.key, { descricao: event.target.value })} maxLength={500} required placeholder="Descrição do trabalho ou fornecimento" /></div>
                        <div className="space-y-1.5"><Label>Tipo de linha</Label><Select value={line.tipo} onValueChange={(value: 'quantidade' | 'verba_global') => updateLine(line.key, { tipo: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="quantidade">Quantidade × preço unitário</SelectItem><SelectItem value="verba_global">Verba global</SelectItem></SelectContent></Select></div>
                        {line.tipo === 'quantidade' ? (
                          <>
                            <div className="space-y-1.5"><Label>Quantidade</Label><Input type="number" min="0.0001" step="0.0001" value={line.quantidade} onChange={(event) => updateLine(line.key, { quantidade: event.target.value })} required /></div>
                            <div className="space-y-1.5"><Label>Unidade</Label><Input value={line.unidade} onChange={(event) => updateLine(line.key, { unidade: event.target.value })} maxLength={24} required placeholder="m², un, h…" /></div>
                            <div className="space-y-1.5"><Label>Preço unitário (€)</Label><Input type="number" min="0" step="0.0001" value={line.precoUnitario} onChange={(event) => updateLine(line.key, { precoUnitario: event.target.value })} required /></div>
                          </>
                        ) : (
                          <div className="space-y-1.5"><Label>Valor global (€)</Label><Input type="number" min="0" step="0.01" value={line.valorGlobal} onChange={(event) => updateLine(line.key, { valorGlobal: event.target.value })} required /></div>
                        )}
                        <div className="space-y-1.5"><Label>Desconto</Label><Select value={line.descontoTipo} onValueChange={(value: BudgetLine['descontoTipo']) => updateLine(line.key, { descontoTipo: value, descontoValor: value === 'nenhum' ? '' : line.descontoValor })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="nenhum">Sem desconto</SelectItem><SelectItem value="percentagem">Percentagem</SelectItem><SelectItem value="valor">Valor fixo (€)</SelectItem></SelectContent></Select></div>
                        {line.descontoTipo !== 'nenhum' && <div className="space-y-1.5"><Label>{line.descontoTipo === 'percentagem' ? 'Desconto (%)' : 'Desconto (€)'}</Label><Input type="number" min="0" max={line.descontoTipo === 'percentagem' ? 100 : undefined} step="0.0001" value={line.descontoValor} onChange={(event) => updateLine(line.key, { descontoValor: event.target.value })} required /></div>}
                        <div className="space-y-1.5"><Label>IVA desta linha</Label><Select value={line.taxaId} onValueChange={(value) => updateLine(line.key, { taxaId: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="predefinida">Usar taxa predefinida</SelectItem>{taxas.map((rate) => <SelectItem key={rate.id} value={rate.id}>{rate.designacao} · {Number(rate.taxa).toLocaleString('pt-PT')}%</SelectItem>)}</SelectContent></Select></div>
                        <div className="space-y-1.5"><Label>Modo de preço</Label><Select value={line.modo} onValueChange={(value: BudgetLine['modo']) => updateLine(line.key, { modo: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="predefinido">Usar modo predefinido</SelectItem><SelectItem value="sem_iva">Sem IVA</SelectItem><SelectItem value="com_iva">Com IVA incluído</SelectItem></SelectContent></Select></div>
                      </div>
                      {canManageInternalCosts && (
                        <div className="space-y-2 rounded-md border border-dashed p-3">
                          <div className="flex items-center justify-between gap-2"><div><p className="text-sm font-medium">Custos internos</p><p className="text-xs text-muted-foreground">Privados do empreiteiro; não integram o orçamento comercial nem o PDF.</p></div>
                            <Button type="button" size="sm" variant="outline" onClick={() => updateLine(line.key, { custos: [...line.custos, { key: crypto.randomUUID(), categoria: 'materiais', descricao: '', quantidade: '1', unidade: 'un', custoUnitario: '' }] })}><Plus className="mr-1 h-3.5 w-3.5" />Adicionar custo</Button></div>
                          {line.custos.map((cost) => <div key={cost.key} className="grid gap-2 rounded-md bg-muted/30 p-2 sm:grid-cols-6">
                            <Select value={cost.categoria} onValueChange={(value: InternalCost['categoria']) => updateInternalCost(line.key, cost.key, { categoria: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="materiais">Materiais</SelectItem><SelectItem value="mao_de_obra">Mão-de-obra</SelectItem><SelectItem value="equipamentos">Equipamentos</SelectItem><SelectItem value="outros">Outros</SelectItem></SelectContent></Select>
                            <Input className="sm:col-span-2" placeholder="Descrição" value={cost.descricao} onChange={(event) => updateInternalCost(line.key, cost.key, { descricao: event.target.value })} maxLength={300} />
                            <Input type="number" min="0.0001" step="0.0001" placeholder="Qtd." value={cost.quantidade} onChange={(event) => updateInternalCost(line.key, cost.key, { quantidade: event.target.value })} />
                            <Input placeholder="Unidade" value={cost.unidade} onChange={(event) => updateInternalCost(line.key, cost.key, { unidade: event.target.value })} maxLength={24} />
                            <div className="flex gap-1"><Input type="number" min="0" step="0.0001" placeholder="Custo unit. €" value={cost.custoUnitario} onChange={(event) => updateInternalCost(line.key, cost.key, { custoUnitario: event.target.value })} /><Button type="button" size="icon" variant="ghost" aria-label="Remover custo interno" onClick={() => updateLine(line.key, { custos: line.custos.filter((item) => item.key !== cost.key) })}><Trash2 className="h-4 w-4" /></Button></div>
                          </div>)}
                        </div>
                      )}
                    </section>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                  <p className="text-xs text-muted-foreground">Os totais são calculados e arredondados por linha na base de dados. A taxa escolhida fica associada ao rascunho.</p>
                  <div className="flex flex-wrap gap-2">{editingBudgetId && <Button type="button" variant="outline" onClick={cancelBudgetEdit}>Cancelar</Button>}<Button type="submit" disabled={createBudget.isPending || saveBudgetVersion.isPending || !taxaId}>{createBudget.isPending || saveBudgetVersion.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : editingBudgetId && editingSourceState !== 'rascunho' ? <GitBranch className="mr-2 h-4 w-4" /> : <FileText className="mr-2 h-4 w-4" />}{editingBudgetId ? (editingSourceState === 'rascunho' ? 'Guardar alterações' : 'Criar nova versão') : tipoOrcamento === 'alternativo' ? 'Criar alternativa' : 'Criar rascunho'}</Button></div>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}

    </div>
  );
}

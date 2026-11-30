import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Trash2, Loader2, FileText } from 'lucide-react';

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

type BudgetLine = {
  key: string;
  descricao: string;
  tipo: 'quantidade' | 'verba_global';
  quantidade: string;
  unidade: string;
  precoUnitario: string;
  valorGlobal: string;
  descontoTipo: 'nenhum' | 'percentagem' | 'valor';
  descontoValor: string;
  taxaId: string;
  modo: 'predefinido' | 'com_iva' | 'sem_iva';
};

const novaLinha = (): BudgetLine => ({
  key: crypto.randomUUID(),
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
});

const db = supabase as any;

function money(value: number | string | null | undefined) {
  return new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(Number(value ?? 0));
}

export function OrcamentosObra({ obraId, workspaceId, canWrite }: { obraId: string; workspaceId: string; canWrite: boolean }) {
  const qc = useQueryClient();
  const [titulo, setTitulo] = useState('');
  const [entidade, setEntidade] = useState('');
  const [modo, setModo] = useState<'sem_iva' | 'com_iva'>('sem_iva');
  const [taxaId, setTaxaId] = useState('');
  const [linhas, setLinhas] = useState<BudgetLine[]>([novaLinha()]);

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
        .select('id,titulo,tipo,created_at,current_version_id')
        .eq('workspace_id', workspaceId)
        .eq('obra_id', obraId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      const ids = (budgets ?? []).map((item: any) => item.id);
      if (!ids.length) return [];
      const { data: versions, error: versionsError } = await db.from('obras_orcamento_versoes')
        .select('id,orcamento_id,numero_versao,estado,base_tributavel,total_iva,total_com_iva')
        .eq('workspace_id', workspaceId)
        .eq('obra_id', obraId)
        .in('orcamento_id', ids);
      if (versionsError) throw versionsError;
      const byId = new Map((versions ?? []).map((version: any) => [version.id, version]));
      return (budgets ?? []).map((budget: any) => ({ ...budget, versao: byId.get(budget.current_version_id) ?? null }));
    },
  });

  const selectedRate = useMemo(
    () => (taxasQuery.data ?? []).find((rate) => rate.id === taxaId),
    [taxasQuery.data, taxaId],
  );

  const createBudget = useMutation({
    mutationFn: async () => {
      if (!titulo.trim()) throw new Error('Indique um título para o orçamento.');
      if (!taxaId) throw new Error('Seleccione uma taxa de IVA predefinida.');
      if (!linhas.length) throw new Error('Adicione pelo menos uma linha.');
      const payload = linhas.map((line, index) => {
        if (!line.descricao.trim()) throw new Error(`Indique a descrição da linha ${index + 1}.`);
        if (line.tipo === 'quantidade') {
          if (!line.quantidade || Number(line.quantidade) <= 0 || !line.unidade.trim() || line.precoUnitario === '' || Number(line.precoUnitario) < 0) {
            throw new Error(`Complete quantidade, unidade e preço unitário da linha ${index + 1}.`);
          }
        } else if (line.valorGlobal === '' || Number(line.valorGlobal) < 0) {
          throw new Error(`Indique o valor da verba global na linha ${index + 1}.`);
        }
        if (line.descontoTipo !== 'nenhum' && (line.descontoValor === '' || Number(line.descontoValor) < 0)) {
          throw new Error(`Indique um desconto válido na linha ${index + 1}.`);
        }
        return {
          ordem: index,
          descricao: line.descricao.trim(),
          tipo_linha: line.tipo,
          quantidade: line.tipo === 'quantidade' ? line.quantidade : null,
          unidade: line.tipo === 'quantidade' ? line.unidade.trim() : null,
          preco_unitario: line.tipo === 'quantidade' ? line.precoUnitario : null,
          valor_global: line.tipo === 'verba_global' ? line.valorGlobal : null,
          desconto_tipo: line.descontoTipo === 'nenhum' ? null : line.descontoTipo,
          desconto_valor: line.descontoTipo === 'nenhum' ? null : line.descontoValor,
          taxa_iva_id: line.taxaId === 'predefinida' ? null : line.taxaId,
          modo_preco: line.modo === 'predefinido' ? null : line.modo,
        };
      });
      const { data, error } = await db.rpc('works_create_budget', {
        p_workspace_id: workspaceId,
        p_obra_id: obraId,
        p_titulo: titulo.trim(),
        p_tipo: 'inicial',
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
      setLinhas([novaLinha()]);
      void qc.invalidateQueries({ queryKey: ['works-budgets', workspaceId, obraId] });
    },
    onError: (error: Error) => toast({ title: 'Não foi possível criar o orçamento', description: error.message, variant: 'destructive' }),
  });

  const updateLine = (key: string, changes: Partial<BudgetLine>) =>
    setLinhas((current) => current.map((line) => line.key === key ? { ...line, ...changes } : line));

  if (taxasQuery.isLoading || budgetsQuery.isLoading) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />;
  if (taxasQuery.isError || budgetsQuery.isError) return <p className="text-sm text-destructive">Não foi possível carregar os dados de orçamentação. Confirme as permissões e tente novamente.</p>;

  const taxas = taxasQuery.data ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Orçamentos</h2>
        <p className="text-sm text-muted-foreground">Crie propostas simples ou detalhadas. Os valores finais são calculados no servidor.</p>
      </div>

      {canWrite && (
        <Card>
          <CardHeader><CardTitle className="text-base">Novo orçamento</CardTitle></CardHeader>
          <CardContent>
            {!taxas.length ? (
              <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                Não existem taxas de IVA portuguesas activas e vigentes configuradas. A criação fica indisponível até o Administrador Global configurar as taxas.
              </div>
            ) : (
              <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); createBudget.mutate(); }}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="budget-title">Título</Label>
                    <Input id="budget-title" value={titulo} onChange={(event) => setTitulo(event.target.value)} maxLength={180} required placeholder="Ex.: Reabilitação da fachada" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="budget-entity">Entidade proponente (opcional)</Label>
                    <Input id="budget-entity" value={entidade} onChange={(event) => setEntidade(event.target.value)} maxLength={180} placeholder="Empresa ou profissional" />
                  </div>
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
                    </section>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                  <p className="text-xs text-muted-foreground">Os totais são calculados e arredondados por linha na base de dados. A taxa escolhida fica associada ao rascunho.</p>
                  <Button type="submit" disabled={createBudget.isPending || !taxaId}>{createBudget.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileText className="mr-2 h-4 w-4" />}Criar rascunho</Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Orçamentos desta obra</h3>
        {budgetsQuery.isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        {!budgetsQuery.data?.length ? <p className="text-sm text-muted-foreground">Ainda não existem orçamentos nesta obra.</p> : (
          <div className="space-y-2">
            {budgetsQuery.data.map((budget: any) => (
              <Card key={budget.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <div className="font-medium">{budget.titulo}</div>
                    <div className="text-xs text-muted-foreground">Criado em {new Date(budget.created_at).toLocaleDateString('pt-PT')} · Versão {budget.versao?.numero_versao ?? '—'}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{budget.versao?.estado ?? 'Sem versão'}</Badge>
                    {budget.versao && <div className="text-right text-sm tabular-nums"><div className="font-semibold">{money(budget.versao.total_com_iva)}</div><div className="text-xs text-muted-foreground">IVA {money(budget.versao.total_iva)}</div></div>}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

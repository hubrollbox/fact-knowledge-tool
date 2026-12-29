import { useState } from 'react';
import { format } from 'date-fns';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { QueryState } from '@/components/common/QueryState';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { toast } from '@/hooks/use-toast';
import { useNinhada, useCachorrosDaNinhada, useCreateCachorro, useUpdateCachorro, useUpdateNinhada, usePesagensDaNinhada, useCreatePesagem, useHistoricoDaNinhada, useConverterCachorro } from '../hooks/useGestaoNinhadas';
import type { CachorroUpdate } from '../types/canil';
import { useAnimais } from '../hooks/useAnimais';

export function NinhadaDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { canWrite } = useWorkspaceRole();
  const { data: ninhada, isLoading, isError: ninhadaError, refetch: refetchNinhada } = useNinhada(id);
  const { data: cachorros, isLoading: loadingCachorros, isError: cachorrosError, refetch: refetchCachorros } = useCachorrosDaNinhada(id);
  const { data: pesagens, isLoading: loadingPesagens, isError: pesagensError, refetch: refetchPesagens } = usePesagensDaNinhada(id);
  const { data: historico, isLoading: loadingHistorico, isError: historicoError, refetch: refetchHistorico } = useHistoricoDaNinhada(id);
  const { data: animais, isLoading: loadingAnimais, isError: animaisError, refetch: refetchAnimais } = useAnimais();
  const create = useCreateCachorro();
  const updatePup = useUpdateCachorro();
  const updateLitter = useUpdateNinhada();
  const addPesagem = useCreatePesagem();
  const converter = useConverterCachorro();
  const [editingLitter, setEditingLitter] = useState(false);
  const [litterForm, setLitterForm] = useState({ mae_id: '', pai_id: '', data_cobertura: '', data_parto: '', observacoes: '' });
  const [editingCounts, setEditingCounts] = useState(false);
  const [counts, setCounts] = useState({ numero_cachorros: '', numero_sobreviventes: '' });
  const [adding, setAdding] = useState(false);
  const [pupForm, setPupForm] = useState({ sexo: '', cor: '', identificador_provisorio: '', observacoes: '' });
  const [pesagemForms, setPesagemForms] = useState<Record<string, { data_registo: string; peso_gramas: string; observacoes: string }>>({});

  const saveLitter = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!id) return;
    if (litterForm.mae_id && !animais?.some((animal) => animal.id === litterForm.mae_id && animal.sexo === 'femea')) {
      toast({ title: 'Mãe inválida', description: 'Seleccione uma fêmea existente no workspace.', variant: 'destructive' }); return;
    }
    if (litterForm.pai_id && !animais?.some((animal) => animal.id === litterForm.pai_id && animal.sexo === 'macho')) {
      toast({ title: 'Pai inválido', description: 'Seleccione um macho existente no workspace.', variant: 'destructive' }); return;
    }
    if (litterForm.mae_id && litterForm.mae_id === litterForm.pai_id) {
      toast({ title: 'Progenitores inválidos', description: 'A mãe e o pai têm de ser animais diferentes.', variant: 'destructive' }); return;
    }
    if (litterForm.data_cobertura && litterForm.data_parto && litterForm.data_parto < litterForm.data_cobertura) {
      toast({ title: 'Datas inválidas', description: 'A data de parto não pode ser anterior à data de cobertura.', variant: 'destructive' }); return;
    }
    try {
      await updateLitter.mutateAsync({
        id,
        mae_id: litterForm.mae_id || null,
        pai_id: litterForm.pai_id || null,
        data_cobertura: litterForm.data_cobertura || null,
        data_parto: litterForm.data_parto || null,
        observacoes: litterForm.observacoes.trim() || null,
      });
      setEditingLitter(false);
      toast({ title: 'Ninhada actualizada' });
    } catch (error) {
      toast({ title: 'Não foi possível actualizar a ninhada', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    }
  };

  const saveCounts = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!id) return;
    const total = counts.numero_cachorros === '' ? null : Number(counts.numero_cachorros);
    const survivors = counts.numero_sobreviventes === '' ? null : Number(counts.numero_sobreviventes);
    if (total !== null && (!Number.isInteger(total) || total < 0) || survivors !== null && (!Number.isInteger(survivors) || survivors < 0 || total !== null && survivors > total)) {
      toast({ title: 'Totais inválidos', description: 'Os sobreviventes não podem exceder o total.', variant: 'destructive' }); return;
    }
    try {
      await updateLitter.mutateAsync({ id, numero_cachorros: total, numero_sobreviventes: survivors });
      setEditingCounts(false);
      toast({ title: 'Totais actualizados' });
    } catch (error) {
      toast({ title: 'Não foi possível actualizar os totais', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    }
  };

  const addPuppy = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!id) return;
    try {
      await create.mutateAsync({
        ninhada_id: id,
        sexo: pupForm.sexo || null,
        cor: pupForm.cor.trim() || null,
        identificador_provisorio: pupForm.identificador_provisorio.trim() || null,
        observacoes: pupForm.observacoes.trim() || null,
        estado: 'disponivel',
        comprador_nome: null,
        comprador_contacto: null,
        preco_venda: null,
        data_saida: null,
        animal_id: null,
      });
      setPupForm({ sexo: '', cor: '', identificador_provisorio: '', observacoes: '' });
      setAdding(false);
      toast({ title: 'Cachorro registado' });
    } catch (error) {
      toast({ title: 'Não foi possível registar o cachorro', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    }
  };

  const savePesagem = async (pupId: string) => {
    if (!id) return;
    const today = format(new Date(), 'yyyy-MM-dd');
    const values = pesagemForms[pupId] ?? { data_registo: today, peso_gramas: '', observacoes: '' };
    const weight = Number(values.peso_gramas);
    if (!Number.isInteger(weight) || weight <= 0) {
      toast({ title: 'Peso inválido', description: 'Indique o peso em gramas, como número inteiro positivo.', variant: 'destructive' }); return;
    }
    try {
      await addPesagem.mutateAsync({ cachorro_id: pupId, ninhada_id: id, data_registo: values.data_registo, peso_gramas: weight, observacoes: values.observacoes.trim() || null });
      setPesagemForms((current) => ({ ...current, [pupId]: { data_registo: format(new Date(), 'yyyy-MM-dd'), peso_gramas: '', observacoes: '' } }));
      toast({ title: 'Pesagem registada' });
    } catch (error) {
      toast({ title: 'Não foi possível registar a pesagem', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    }
  };

  const converterCachorro = async (pupId: string) => {
    const nome = window.prompt('Nome a atribuir à ficha individual:')?.trim();
    if (!nome || !id) return;
    try {
      const result = await converter.mutateAsync({ cachorro_id: pupId, nome, ninhada_id: id });
      toast({ title: 'Ficha individual criada', description: 'A ligação à ninhada foi preservada.' });
      navigate(`/canil/animal/${result.animalId}`);
    } catch (error) {
      toast({ title: 'Não foi possível converter o cachorro', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    }
  };

  const savePuppy = async (pup: NonNullable<typeof cachorros>[number], patch: Partial<CachorroUpdate>) => {
    if (!id) return;
    try {
      await updatePup.mutateAsync({ id: pup.id, ninhada_id: id, ...patch });
      toast({ title: 'Registo do cachorro actualizado' });
    } catch (error) {
      toast({ title: 'Não foi possível actualizar o cachorro', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    }
  };

  if (isLoading) return <QueryState loading skeletonRows={3}>{null}</QueryState>;
  if (ninhadaError) return <div role="alert" className="space-y-2"><p className="text-sm text-destructive">Não foi possível carregar a ninhada. O registo não está confirmado como inexistente.</p><Button variant="outline" onClick={() => void refetchNinhada()}>Tentar novamente</Button></div>;
  if (!ninhada) return <p className="text-sm text-muted-foreground">Ninhada não encontrada.</p>;

  const actualCount = cachorros?.length ?? 0;
  const aliveCount = (cachorros ?? []).filter((p) => p.estado !== 'obito').length;
  const mismatch = !loadingCachorros && !cachorrosError && ((ninhada.numero_cachorros !== null && ninhada.numero_cachorros !== actualCount) || (ninhada.numero_sobreviventes !== null && ninhada.numero_sobreviventes !== aliveCount));

  return (
    <div className="space-y-6">
      <PageHeader title="Ninhada" description={`Mãe: ${ninhada.mae?.nome ?? '—'} · Pai: ${ninhada.pai?.nome ?? '—'}`} backTo="/canil/ninhadas" breadcrumbs={[{ label: 'FKT Veterinária', href: '/canil' }, { label: 'Ninhadas', href: '/canil/ninhadas' }, { label: 'Detalhe' }]} />
      <Card><CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><div className="font-medium">Resumo da ninhada</div>{canWrite && <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => { setLitterForm({ mae_id: ninhada.mae_id ?? '', pai_id: ninhada.pai_id ?? '', data_cobertura: ninhada.data_cobertura ?? '', data_parto: ninhada.data_parto ?? '', observacoes: ninhada.observacoes ?? '' }); setEditingLitter((v) => !v); }}>Editar ninhada</Button><Button size="sm" variant="outline" onClick={() => { setCounts({ numero_cachorros: ninhada.numero_cachorros?.toString() ?? '', numero_sobreviventes: ninhada.numero_sobreviventes?.toString() ?? '' }); setEditingCounts((v) => !v); }}>Editar totais</Button></div>}</div>
        {editingLitter && <form onSubmit={saveLitter} className="grid gap-3 sm:grid-cols-2">
          {animaisError && <div role="alert" className="sm:col-span-2 flex flex-wrap items-center gap-2 text-sm text-destructive"><span>Não foi possível carregar os animais para seleccionar os progenitores.</span><Button type="button" size="sm" variant="outline" onClick={() => void refetchAnimais()}>Tentar novamente</Button></div>}
          {loadingAnimais && <p className="sm:col-span-2 text-sm text-muted-foreground">A carregar animais…</p>}
          <div><Label>Mãe</Label><Select disabled={loadingAnimais || animaisError} value={litterForm.mae_id || 'none'} onValueChange={(v) => setLitterForm((f) => ({ ...f, mae_id: v === 'none' ? '' : v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Não indicada</SelectItem>{(animais ?? []).filter((a) => a.sexo === 'femea').map((a) => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}</SelectContent></Select></div>
          <div><Label>Pai</Label><Select disabled={loadingAnimais || animaisError} value={litterForm.pai_id || 'none'} onValueChange={(v) => setLitterForm((f) => ({ ...f, pai_id: v === 'none' ? '' : v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Não indicado</SelectItem>{(animais ?? []).filter((a) => a.sexo === 'macho').map((a) => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}</SelectContent></Select></div>
          <div><Label>Data de cobertura</Label><Input type="date" value={litterForm.data_cobertura} onChange={(e) => setLitterForm((f) => ({ ...f, data_cobertura: e.target.value }))} /></div>
          <div><Label>Data de parto</Label><Input type="date" value={litterForm.data_parto} onChange={(e) => setLitterForm((f) => ({ ...f, data_parto: e.target.value }))} /></div>
          <div className="sm:col-span-2"><Label>Observações</Label><Input value={litterForm.observacoes} onChange={(e) => setLitterForm((f) => ({ ...f, observacoes: e.target.value }))} maxLength={4000} /></div>
          <div className="sm:col-span-2 flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setEditingLitter(false)}>Cancelar</Button><Button type="submit" disabled={updateLitter.isPending || loadingAnimais || animaisError}>Guardar ninhada</Button></div>
        </form>}
        <div className="grid gap-2 text-sm sm:grid-cols-4"><div>Cobertura: {ninhada.data_cobertura ?? '—'}</div><div>Parto: {ninhada.data_parto ?? '—'}</div><div>Total declarado: {ninhada.numero_cachorros ?? '—'}</div><div>Sobreviventes declarados: {ninhada.numero_sobreviventes ?? '—'}</div></div>
        {mismatch && <p className="text-sm text-amber-700">Atenção: os totais declarados não coincidem com os registos individuais ({actualCount} registados, {aliveCount} não assinalados como óbito). Reveja os valores antes de fechar o registo.</p>}
        {editingCounts && <form onSubmit={saveCounts} className="grid gap-3 sm:grid-cols-2"><div><Label>Total de cachorros</Label><Input type="number" min="0" step="1" value={counts.numero_cachorros} onChange={(e) => setCounts((v) => ({ ...v, numero_cachorros: e.target.value }))} /></div><div><Label>Sobreviventes</Label><Input type="number" min="0" step="1" value={counts.numero_sobreviventes} onChange={(e) => setCounts((v) => ({ ...v, numero_sobreviventes: e.target.value }))} /></div><div className="sm:col-span-2 flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setEditingCounts(false)}>Cancelar</Button><Button type="submit" disabled={updateLitter.isPending}>Guardar</Button></div></form>}
      </CardContent></Card>
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Cachorros ({cachorrosError ? '—' : actualCount})</h2>{canWrite && <Button onClick={() => setAdding((v) => !v)} disabled={cachorrosError}>{adding ? 'Fechar' : 'Registar cachorro'}</Button>}</div>
        {adding && <Card><CardContent className="p-4"><form onSubmit={addPuppy} className="grid gap-3 sm:grid-cols-2"><div><Label>Sexo</Label><Select value={pupForm.sexo || 'nao_definido'} onValueChange={(v) => setPupForm((f) => ({ ...f, sexo: v === 'nao_definido' ? '' : v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="nao_definido">Não indicado</SelectItem><SelectItem value="macho">Macho</SelectItem><SelectItem value="femea">Fêmea</SelectItem></SelectContent></Select></div><div><Label>Cor</Label><Input value={pupForm.cor} onChange={(e) => setPupForm((f) => ({ ...f, cor: e.target.value }))} maxLength={100} /></div><div><Label>Identificador provisório</Label><Input value={pupForm.identificador_provisorio} onChange={(e) => setPupForm((f) => ({ ...f, identificador_provisorio: e.target.value }))} maxLength={80} /></div><div className="sm:col-span-2"><Label>Observações</Label><Input value={pupForm.observacoes} onChange={(e) => setPupForm((f) => ({ ...f, observacoes: e.target.value }))} maxLength={2000} /></div><div className="sm:col-span-2 flex justify-end"><Button type="submit" disabled={create.isPending}>Guardar cachorro</Button></div></form></CardContent></Card>}
        {loadingCachorros ? <p className="text-sm text-muted-foreground">A carregar cachorros…</p> : cachorrosError ? <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive"><span>Não foi possível carregar os cachorros; a lista não está confirmada como vazia.</span><Button size="sm" variant="outline" onClick={() => void refetchCachorros()}>Tentar novamente</Button></div> : !cachorros?.length ? <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Ainda não foram registados cachorros nesta ninhada.</CardContent></Card> : <div className="grid gap-3 md:grid-cols-2">
          {cachorros.map((p, index) => <Card key={p.id}><CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between"><div className="font-medium">{p.identificador_provisorio || `Cachorro ${index + 1}`}</div><span className="text-xs text-muted-foreground">{p.animal_id ? 'Ficha individual associada' : 'Registo provisório'}</span></div>
            {p.observacoes && <p className="text-sm text-muted-foreground">{p.observacoes}</p>}
            <div className="space-y-2 rounded-md border p-3">
              <div className="text-sm font-medium">Crescimento e peso</div>
              {loadingPesagens ? <p className="text-xs text-muted-foreground">A carregar pesagens…</p> : pesagensError ? <div className="flex flex-wrap items-center gap-2 text-xs text-destructive"><span>Não foi possível carregar as pesagens.</span><Button type="button" size="sm" variant="outline" onClick={() => void refetchPesagens()}>Repetir</Button></div> : (pesagens ?? []).filter((x) => x.cachorro_id === p.id).slice(0, 5).map((x) => <div key={x.id} className="flex justify-between gap-2 text-xs text-muted-foreground"><span>{x.data_registo}{x.observacoes ? ` · ${x.observacoes}` : ''}</span><span>{(x.peso_gramas / 1000).toFixed(3)} kg</span></div>)}
              <div className="grid gap-2 sm:grid-cols-2">
                <Input type="date" aria-label="Data da pesagem" value={(pesagemForms[p.id]?.data_registo ?? format(new Date(), 'yyyy-MM-dd'))} onChange={(e) => setPesagemForms((f) => ({ ...f, [p.id]: { data_registo: e.target.value, peso_gramas: f[p.id]?.peso_gramas ?? '', observacoes: f[p.id]?.observacoes ?? '' } }))} />
                <Input type="number" min="1" step="1" aria-label="Peso em gramas" placeholder="Peso (g)" value={pesagemForms[p.id]?.peso_gramas ?? ''} onChange={(e) => setPesagemForms((f) => ({ ...f, [p.id]: { data_registo: f[p.id]?.data_registo ?? format(new Date(), 'yyyy-MM-dd'), peso_gramas: e.target.value, observacoes: f[p.id]?.observacoes ?? '' } }))} />
                <Input aria-label="Observações da pesagem" placeholder="Observações (opcional)" value={pesagemForms[p.id]?.observacoes ?? ''} onChange={(e) => setPesagemForms((f) => ({ ...f, [p.id]: { data_registo: f[p.id]?.data_registo ?? new Date().toISOString().slice(0, 10), peso_gramas: f[p.id]?.peso_gramas ?? '', observacoes: e.target.value } }))} />
                <Button type="button" size="sm" variant="outline" onClick={() => void savePesagem(p.id)} disabled={addPesagem.isPending}>Registar peso</Button>
              </div>
            </div>
            <div className="grid gap-2 text-sm sm:grid-cols-2"><div>Sexo: {p.sexo ?? '—'}</div><div>Cor: {p.cor ?? '—'}</div><div>Comprador: {p.comprador_nome ?? '—'}</div><div>Contacto: {p.comprador_contacto ?? '—'}</div><div>Preço: {p.preco_venda == null ? '—' : `${p.preco_venda} €`}</div><div>Saída: {p.data_saida ?? '—'}</div></div>
            {canWrite && <div className="grid gap-2 sm:grid-cols-2">
              <div><Label className="text-xs">Estado</Label><Select value={p.estado} onValueChange={(v) => void savePuppy(p, { estado: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="disponivel">Disponível</SelectItem><SelectItem value="reservado">Reservado</SelectItem><SelectItem value="vendido">Vendido</SelectItem><SelectItem value="obito">Óbito</SelectItem></SelectContent></Select></div>
              <div><Label className="text-xs">Sexo</Label><Select value={p.sexo ?? 'nao_definido'} onValueChange={(v) => void savePuppy(p, { sexo: v === 'nao_definido' ? null : v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="nao_definido">Não indicado</SelectItem><SelectItem value="macho">Macho</SelectItem><SelectItem value="femea">Fêmea</SelectItem></SelectContent></Select></div>
              <div><Label className="text-xs">Cor</Label><Input key={`${p.id}-color-${p.cor ?? ''}`} defaultValue={p.cor ?? ''} maxLength={100} onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== p.cor) void savePuppy(p, { cor: v }); }} /></div>
              <div><Label className="text-xs">Identificador provisório</Label><Input key={`${p.id}-identifier-${p.identificador_provisorio ?? ''}`} defaultValue={p.identificador_provisorio ?? ''} maxLength={80} onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== p.identificador_provisorio) void savePuppy(p, { identificador_provisorio: v }); }} /></div>
              <div><Label className="text-xs">Observações</Label><Input key={`${p.id}-notes-${p.observacoes ?? ''}`} defaultValue={p.observacoes ?? ''} maxLength={2000} onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== p.observacoes) void savePuppy(p, { observacoes: v }); }} /></div>
              <div><Label className="text-xs">Comprador</Label><Input key={`${p.id}-buyer-${p.comprador_nome ?? ''}`} defaultValue={p.comprador_nome ?? ''} maxLength={160} onBlur={(e) => { if (e.target.value !== (p.comprador_nome ?? '')) void savePuppy(p, { comprador_nome: e.target.value.trim() || null }); }} /></div>
              <div><Label className="text-xs">Contacto</Label><Input key={`${p.id}-contact-${p.comprador_contacto ?? ''}`} defaultValue={p.comprador_contacto ?? ''} maxLength={80} onBlur={(e) => { if (e.target.value !== (p.comprador_contacto ?? '')) void savePuppy(p, { comprador_contacto: e.target.value.trim() || null }); }} /></div>
              <div><Label className="text-xs">Preço (€)</Label><Input key={`${p.id}-price-${p.preco_venda ?? ''}`} type="number" min="0" step="0.01" defaultValue={p.preco_venda ?? ''} onBlur={(e) => { const v = e.target.value === '' ? null : Number(e.target.value); if (v !== p.preco_venda) void savePuppy(p, { preco_venda: v }); }} /></div>
              <div><Label className="text-xs">Data de saída</Label><Input key={`${p.id}-exit-${p.data_saida ?? ''}`} type="date" defaultValue={p.data_saida ?? ''} onBlur={(e) => { const v = e.target.value || null; if (v !== p.data_saida) void savePuppy(p, { data_saida: v }); }} /></div>
              {p.animal_id && <div className="flex items-end"><Button asChild variant="outline" size="sm" className="w-full"><Link to={`/canil/animal/${p.animal_id}`}>Abrir ficha individual</Link></Button></div>}
              {!p.animal_id && <div className="flex items-end"><Button type="button" size="sm" className="w-full" variant="outline" disabled={converter.isPending} onClick={() => void converterCachorro(p.id)}>Criar ficha individual</Button></div>}
              {!p.animal_id && <div><Label className="text-xs">Associar ficha existente</Label><Select onValueChange={(v) => void savePuppy(p, { animal_id: v })}><SelectTrigger><SelectValue placeholder="Seleccionar animal" /></SelectTrigger><SelectContent>{(animais ?? []).map((a) => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}</SelectContent></Select></div>}
            </div>}
          </CardContent></Card>)}
        </div>}
      </section>
      {loadingHistorico && <p className="text-sm text-muted-foreground">A carregar histórico de alterações…</p>}
      {historicoError && <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive"><span>Não foi possível carregar o histórico de alterações.</span><Button size="sm" variant="outline" onClick={() => void refetchHistorico()}>Tentar novamente</Button></div>}
      {!!historico?.length && <section className="space-y-2"><h2 className="text-lg font-semibold">Histórico de alterações</h2><Card><CardContent className="divide-y p-4">{historico.slice(0, 20).map((event) => {
        const puppy = cachorros?.find((item) => item.id === event.cachorro_id);
        return <div key={event.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm"><span>{puppy?.identificador_provisorio || 'Cachorro'} · {event.evento === 'created' ? 'Registo criado' : 'Dados alterados'}</span><span className="text-xs text-muted-foreground">{new Date(event.created_at).toLocaleString('pt-PT')}</span></div>;
      })}</CardContent></Card></section>}
    </div>
  );
}

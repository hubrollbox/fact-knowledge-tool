import { useState } from 'react';
import { format } from 'date-fns';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { QueryState } from '@/components/common/QueryState';
import { toast } from '@/hooks/use-toast';
import { useTodosAnimais } from '../hooks/useAnimais';
import { useCreateEventoReprodutivo, useEventosReprodutivos, useHistoricoEventoReprodutivo, useUpdateEventoReprodutivo } from '../hooks/useEventosReprodutivos';
import type { EventoReprodutivo } from '../types/canil';

const EVENT_TYPES = [
  { value: 'cio_inicio', label: 'Início de cio' },
  { value: 'cio_fim', label: 'Fim de cio' },
  { value: 'acasalamento', label: 'Acasalamento' },
  { value: 'gestacao_confirmada', label: 'Gestação confirmada' },
  { value: 'nao_gestante', label: 'Não gestante' },
  { value: 'acompanhamento_terminado', label: 'Acompanhamento terminado' },
] as const;

const eventLabel = (value: string) => EVENT_TYPES.find((item) => item.value === value)?.label ?? value;
const dateLabel = (value: string | null) => value ? new Date(`${value}T12:00:00`).toLocaleDateString('pt-PT') : '—';

type EventForm = {
  animal_id: string;
  parceiro_animal_id: string;
  tipo: string;
  data_evento: string;
  data_prevista: string;
  observacoes: string;
};

const emptyForm = (): EventForm => ({
  animal_id: '', parceiro_animal_id: '', tipo: 'cio_inicio',
  data_evento: format(new Date(), 'yyyy-MM-dd'),
  data_prevista: '', observacoes: '',
});

export function Reproducao() {
  const { canWrite } = useWorkspaceRole();
  const { data: animais, isLoading: animaisLoading, isError: animaisError, refetch: refetchAnimais } = useTodosAnimais();
  const { data: eventos, isLoading, isError, refetch } = useEventosReprodutivos();
  const create = useCreateEventoReprodutivo();
  const update = useUpdateEventoReprodutivo();
  const [form, setForm] = useState<EventForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [historyId, setHistoryId] = useState<string | undefined>();
  const [tipoFiltro, setTipoFiltro] = useState('todos');
  const [animalFiltro, setAnimalFiltro] = useState('todos');
  const { data: history, isLoading: historyLoading, isError: historyError, refetch: refetchHistory } = useHistoricoEventoReprodutivo(historyId);
  const eventoEmEdicao = eventos?.find((evento) => evento.id === editingId);
  const females = (animais ?? []).filter((animal) => animal.sexo === 'femea' && (animal.activo || animal.id === eventoEmEdicao?.animal_id));
  const males = (animais ?? []).filter((animal) => animal.sexo === 'macho' && (animal.activo || animal.id === eventoEmEdicao?.parceiro_animal_id));
  const eventosFiltrados = (eventos ?? []).filter((event) => (tipoFiltro === 'todos' || event.tipo === tipoFiltro) && (animalFiltro === 'todos' || event.animal_id === animalFiltro || event.parceiro_animal_id === animalFiltro));
  const eventosComDataPrevista = (eventos ?? [])
    .filter((event) => event.data_prevista)
    .sort((a, b) => (a.data_prevista ?? '').localeCompare(b.data_prevista ?? ''));
  const hoje = format(new Date(), 'yyyy-MM-dd');
  const tiposDeAcompanhamento = new Set(['gestacao_confirmada', 'nao_gestante', 'acompanhamento_terminado']);
  const alertasEstimativasUltrapassadas = eventosComDataPrevista.filter((event) =>
    !!event.data_prevista &&
    event.data_prevista < hoje &&
    !(eventos ?? []).some((seguimento) =>
      seguimento.animal_id === event.animal_id &&
      tiposDeAcompanhamento.has(seguimento.tipo) &&
      seguimento.data_evento >= event.data_prevista!
    )
  );

  const set = (key: keyof EventForm, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const reset = () => { setForm(emptyForm()); setEditingId(null); };

  const startEdit = (event: EventoReprodutivo & { animal?: { id: string; nome: string } | null; parceiro?: { id: string; nome: string } | null }) => {
    setEditingId(event.id);
    setForm({
      animal_id: event.animal_id,
      parceiro_animal_id: event.parceiro_animal_id ?? '',
      tipo: event.tipo,
      data_evento: event.data_evento,
      data_prevista: event.data_prevista ?? '',
      observacoes: event.observacoes ?? '',
    });
    setHistoryId(event.id);
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const animalSeleccionado = animais?.find((animal) => animal.id === form.animal_id);
    const parceiroSeleccionado = animais?.find((animal) => animal.id === form.parceiro_animal_id);
    const podeManterAnimalArquivado = !!editingId && eventoEmEdicao?.animal_id === form.animal_id;
    const podeManterParceiroArquivado = !!editingId && eventoEmEdicao?.parceiro_animal_id === form.parceiro_animal_id;
    if (!animalSeleccionado || animalSeleccionado.sexo !== 'femea' || (!animalSeleccionado.activo && !podeManterAnimalArquivado)) {
      toast({ title: 'Animal principal inválido', description: 'Seleccione uma fêmea activa do workspace; numa correcção, pode manter-se o animal arquivado já associado.', variant: 'destructive' });
      return;
    }
    if (form.tipo === 'acasalamento' && (!parceiroSeleccionado || parceiroSeleccionado.sexo !== 'macho' || (!parceiroSeleccionado.activo && !podeManterParceiroArquivado))) {
      toast({ title: 'Parceiro inválido', description: 'O acasalamento exige um macho activo do workspace; numa correcção, pode manter-se o parceiro arquivado já associado.', variant: 'destructive' });
      return;
    }
    if (form.tipo !== 'acasalamento' && form.parceiro_animal_id) {
      toast({ title: 'Parceiro não aplicável', description: 'Só os eventos de acasalamento admitem um segundo animal.', variant: 'destructive' });
      return;
    }
    if (form.data_prevista && form.data_prevista < form.data_evento) {
      toast({ title: 'Data prevista inválida', description: 'A data prevista não pode anteceder o acontecimento registado.', variant: 'destructive' });
      return;
    }
    const payload = {
      animal_id: form.animal_id,
      parceiro_animal_id: form.tipo === 'acasalamento' ? form.parceiro_animal_id : null,
      tipo: form.tipo,
      data_evento: form.data_evento,
      data_prevista: form.data_prevista || null,
      observacoes: form.observacoes.trim() || null,
    };
    try {
      if (editingId) {
        await update.mutateAsync({ id: editingId, ...payload });
        toast({ title: 'Evento reprodutivo actualizado', description: 'A alteração ficou registada no histórico.' });
      } else {
        const created = await create.mutateAsync(payload);
        toast({ title: 'Evento reprodutivo registado' });
        setHistoryId(created.id);
      }
      reset();
    } catch (error) {
      toast({ title: 'Não foi possível guardar o evento', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Reprodução" description="Registo factual de cio, acasalamentos e acompanhamento reprodutivo. Um acasalamento não confirma uma gestação nem cria uma ninhada." backTo="/canil" breadcrumbs={[{ label: 'FKT Veterinária', href: '/canil' }, { label: 'Reprodução' }]} />
      {canWrite && (
        <Card><CardContent className="p-5">
          <h2 className="mb-4 font-semibold">{editingId ? 'Corrigir evento reprodutivo' : 'Registar acontecimento'}</h2>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="repro-femea">Fêmea</Label><Select value={form.animal_id || 'none'} disabled={animaisLoading || animaisError} onValueChange={(v) => set('animal_id', v === 'none' ? '' : v)}><SelectTrigger id="repro-femea"><SelectValue placeholder="Seleccionar fêmea" /></SelectTrigger><SelectContent><SelectItem value="none">Seleccionar</SelectItem>{females.map((animal) => <SelectItem key={animal.id} value={animal.id}>{animal.nome}{!animal.activo ? ' (arquivado)' : ''}</SelectItem>)}</SelectContent></Select></div>
            <div><Label htmlFor="repro-tipo">Tipo de acontecimento</Label><Select value={form.tipo} onValueChange={(v) => { set('tipo', v); if (v !== 'acasalamento') set('parceiro_animal_id', ''); }}><SelectTrigger id="repro-tipo"><SelectValue /></SelectTrigger><SelectContent>{EVENT_TYPES.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select></div>
            {form.tipo === 'acasalamento' && <div><Label htmlFor="repro-macho">Macho</Label><Select value={form.parceiro_animal_id || 'none'} disabled={animaisLoading || animaisError} onValueChange={(v) => set('parceiro_animal_id', v === 'none' ? '' : v)}><SelectTrigger id="repro-macho"><SelectValue placeholder="Seleccionar macho" /></SelectTrigger><SelectContent><SelectItem value="none">Seleccionar</SelectItem>{males.map((animal) => <SelectItem key={animal.id} value={animal.id}>{animal.nome}{!animal.activo ? ' (arquivado)' : ''}</SelectItem>)}</SelectContent></Select></div>}
            <div><Label htmlFor="repro-data">Data do acontecimento</Label><Input id="repro-data" type="date" required value={form.data_evento} onChange={(e) => set('data_evento', e.target.value)} /></div>
            <div><Label htmlFor="repro-prevista">Data prevista (estimativa)</Label><Input id="repro-prevista" type="date" min={form.data_evento || undefined} value={form.data_prevista} onChange={(e) => set('data_prevista', e.target.value)} /></div>
            <div className="sm:col-span-2"><Label htmlFor="repro-obs">Observações</Label><Textarea id="repro-obs" rows={3} value={form.observacoes} onChange={(e) => set('observacoes', e.target.value)} /></div>
            {animaisError && <div role="alert" className="sm:col-span-2 flex flex-wrap items-center gap-2 text-sm text-destructive"><span>Não foi possível carregar os animais.</span><Button type="button" size="sm" variant="outline" onClick={() => void refetchAnimais()}>Tentar novamente</Button></div>}
            {animaisLoading && <p className="sm:col-span-2 text-sm text-muted-foreground">A carregar animais…</p>}
            <div className="sm:col-span-2 flex justify-end gap-2">{editingId && <Button type="button" variant="outline" onClick={reset}>Cancelar edição</Button>}<Button type="submit" disabled={animaisLoading || animaisError || create.isPending || update.isPending || !form.data_evento || !form.animal_id || (form.tipo === 'acasalamento' && !form.parceiro_animal_id)}>{editingId ? 'Guardar correcção' : 'Registar acontecimento'}</Button></div>
          </form>
        </CardContent></Card>
      )}
      {alertasEstimativasUltrapassadas.length > 0 && (
        <section className="space-y-3" aria-labelledby="repro-alertas-estimativas">
          <h2 id="repro-alertas-estimativas" className="text-lg font-semibold">Estimativas que exigem revisão</h2>
          <Card><CardContent className="space-y-3 p-4">
            <p className="text-sm text-muted-foreground">A data prevista já passou e não existe um acontecimento posterior de acompanhamento registado para o animal. Confirme o estado e actualize o registo; a data, por si só, não confirma qualquer resultado.</p>
            {alertasEstimativasUltrapassadas.map((event) => (
              <div key={event.id} className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                <div className="min-w-0"><p className="font-medium">{event.animal?.nome ?? 'Animal indisponível'} · {eventLabel(event.tipo)}</p><p className="text-xs text-muted-foreground">Data prevista ultrapassada: {dateLabel(event.data_prevista)}</p></div>
                {canWrite && <Button size="sm" variant="outline" onClick={() => startEdit(event)}>Rever registo</Button>}
              </div>
            ))}
          </CardContent></Card>
        </section>
      )}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Datas previstas registadas</h2>
        {!eventosComDataPrevista.length ? (
          <Card><CardContent className="py-5 text-sm text-muted-foreground">Não existem datas previstas associadas aos acontecimentos registados.</CardContent></Card>
        ) : (
          <div className="space-y-2">{eventosComDataPrevista.map((event) => (
            <Card key={event.id}><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0"><div className="font-medium">{eventLabel(event.tipo)} · {event.animal?.nome ?? 'Animal indisponível'}{event.parceiro?.nome ? ` × ${event.parceiro.nome}` : ''}</div>
                <p className="text-xs text-muted-foreground">Estimativa registada · {dateLabel(event.data_prevista)}</p>
              </div>
              {canWrite && <Button size="sm" variant="outline" onClick={() => startEdit(event)}>Corrigir registo</Button>}
            </CardContent></Card>
          ))}</div>
        )}
        <p className="text-xs text-muted-foreground">Estas datas são estimativas introduzidas no registo. Não confirmam gestação, parto ou qualquer resultado clínico.</p>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Histórico reprodutivo</h2>
        <Card><CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-48 flex-1 space-y-1"><Label htmlFor="repro-filtro-tipo">Tipo de acontecimento</Label><Select value={tipoFiltro} onValueChange={setTipoFiltro}><SelectTrigger id="repro-filtro-tipo"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="todos">Todos os tipos</SelectItem>{EVENT_TYPES.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select></div>
          <div className="min-w-48 flex-1 space-y-1"><Label htmlFor="repro-filtro-animal">Animal envolvido</Label><Select value={animalFiltro} onValueChange={setAnimalFiltro}><SelectTrigger id="repro-filtro-animal"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="todos">Todos os animais</SelectItem>{(animais ?? []).map((animal) => <SelectItem key={animal.id} value={animal.id}>{animal.nome}</SelectItem>)}</SelectContent></Select></div>
          {(tipoFiltro !== "todos" || animalFiltro !== "todos") && <Button type="button" size="sm" variant="ghost" onClick={() => { setTipoFiltro("todos"); setAnimalFiltro("todos"); }}>Limpar filtros</Button>}
        </CardContent></Card>
        {isLoading ? <QueryState loading skeletonRows={3}>{null}</QueryState> : isError ? <Card><CardContent className="flex flex-wrap items-center justify-between gap-3 p-5"><p className="text-sm text-destructive">Não foi possível carregar os acontecimentos reprodutivos.</p><Button variant="outline" onClick={() => void refetch()}>Tentar novamente</Button></CardContent></Card> : !eventos?.length ? <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Ainda não existem acontecimentos reprodutivos registados.</CardContent></Card> : <div className="space-y-3">{eventosFiltrados.length === 0 ? <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Não existem acontecimentos que correspondam aos filtros seleccionados.</CardContent></Card> : eventosFiltrados.map((event) => <Card key={event.id}><CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0 space-y-1"><div className="font-medium">{eventLabel(event.tipo)} · {dateLabel(event.data_evento)}</div><p className="text-sm text-muted-foreground">{event.animal?.nome ?? 'Animal indisponível'}{event.parceiro?.nome ? ` × ${event.parceiro.nome}` : ''}</p>{event.data_prevista && <p className="text-xs text-muted-foreground">Data prevista (estimativa): {dateLabel(event.data_prevista)}</p>}{event.observacoes && <p className="whitespace-pre-wrap text-sm">{event.observacoes}</p>}</div><div className="flex shrink-0 flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => setHistoryId(event.id)}>Histórico</Button>{canWrite && <Button size="sm" variant="outline" onClick={() => startEdit(event)}>Corrigir</Button>}</div></CardContent></Card>)}</div>}
      </section>
      {historyId && <Card><CardContent className="space-y-3 p-4"><div className="flex items-center justify-between gap-2"><h3 className="font-semibold">Histórico de correcções</h3><Button size="sm" variant="ghost" onClick={() => setHistoryId(undefined)}>Fechar</Button></div>{historyLoading ? <p className="text-sm text-muted-foreground">A carregar histórico…</p> : historyError ? <div className="flex flex-wrap items-center gap-2 text-sm text-destructive"><span>Não foi possível carregar o histórico.</span><Button size="sm" variant="outline" onClick={() => void refetchHistory()}>Tentar novamente</Button></div> : !history?.length ? <p className="text-sm text-muted-foreground">Sem correcções registadas.</p> : <ul className="space-y-2">{history.map((item) => <li key={item.id} className="border-l-2 pl-3 text-sm"><div>{new Date(item.occurred_at).toLocaleString('pt-PT')} · {item.actor_id ? 'Utilizador identificado' : 'Autor não identificado'}</div><div className="text-muted-foreground">Alteração registada; os valores anteriores e novos foram preservados.</div></li>)}</ul>}</CardContent></Card>}
    </div>
  );
}

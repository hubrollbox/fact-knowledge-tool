import { useMemo, useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { pt } from 'date-fns/locale';
import { CalendarRange, Plus, AlertTriangle, Home } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { toast } from '@/hooks/use-toast';
import { useCreateEspaco, useCreateInstalacao, useEspacos, useHistoricoReserva, useInstalacoes, useUpdateEspaco, useUpdateInstalacao } from '../hooks/useAlojamento';
import { useReservasPeriodo } from '../hooks/useReservasPeriodo';

const today = () => format(new Date(), 'yyyy-MM-dd');
const inThirtyDays = () => format(addDays(new Date(), 30), 'yyyy-MM-dd');
const dateLabel = (value: string) => format(parseISO(value), 'd MMM yyyy', { locale: pt });

type ReservaOcupacao = {
  id: string;
  animal_id: string;
  data_entrada: string;
  data_saida: string;
  box: string | null;
  espaco_id: string | null;
  estado: string;
  animal: { id: string; nome: string; raca: string | null } | null;
  espaco: { id: string; nome: string; capacidade: number; estado: string; instalacao: { id: string; nome: string } | null } | null;
};

export function Ocupacao() {
  const navigate = useNavigate();
  const { canWrite } = useWorkspaceRole();
  const { data: instalacoes, isLoading: instalacoesLoading, isError: instalacoesError, refetch: refetchInstalacoes } = useInstalacoes();
  const { data: espacos, isLoading: espacosLoading, isError: espacosError, refetch: refetchEspacos } = useEspacos();
  const createInstalacao = useCreateInstalacao();
  const createEspaco = useCreateEspaco();
  const updateEspaco = useUpdateEspaco();
  const updateInstalacao = useUpdateInstalacao();
  const [nomeInstalacao, setNomeInstalacao] = useState('');
  const [descricaoInstalacao, setDescricaoInstalacao] = useState('');
  const [instalacaoId, setInstalacaoId] = useState('');
  const [filtroInstalacaoId, setFiltroInstalacaoId] = useState('todas');
  const [nomeEspaco, setNomeEspaco] = useState('');
  const [capacidadeEspaco, setCapacidadeEspaco] = useState('1');
  const [historicoReservaId, setHistoricoReservaId] = useState<string | undefined>();
  const { data: historicoReserva, isLoading: historicoLoading, isError: historicoError, refetch: refetchHistorico } = useHistoricoReserva(historicoReservaId);
  const [desde, setDesde] = useState(today);
  const [ate, setAte] = useState(inThirtyDays);
  const { data, isLoading, isError, refetch } = useReservasPeriodo(desde, ate);
  const reservas = (data ?? []) as ReservaOcupacao[];

  const grupos = useMemo(() => {
    const map = new Map<string, ReservaOcupacao[]>();
    (espacos ?? []).forEach((espaco) => map.set(`espaco:${espaco.id}`, []));
    reservas.forEach((reserva) => {
      const key = reserva.espaco_id ? `espaco:${reserva.espaco_id}` : reserva.box?.trim() ? `legado:${reserva.box.trim()}` : '__sem_box__';
      map.set(key, [...(map.get(key) ?? []), reserva]);
    });
    return [...map.entries()].map(([key, items]) => {
      const eventos = items
        .filter((item) => item.estado !== 'cancelada')
        .flatMap((item) => [{ data: item.data_entrada, delta: 1 }, { data: item.data_saida, delta: -1 }])
        .sort((a, b) => a.data.localeCompare(b.data) || a.delta - b.delta);
      let ocupacao = 0;
      let ocupacaoMaxima = 0;
      eventos.forEach((evento) => {
        ocupacao += evento.delta;
        ocupacaoMaxima = Math.max(ocupacaoMaxima, ocupacao);
      });
      const conflitos = new Set<string>();
      items.forEach((item, index) => {
        if (item.estado === 'cancelada' || item.estado === 'checkout') return;
        items.slice(0, index).forEach((other) => {
          if (other.estado === 'cancelada' || other.estado === 'checkout') return;
          if (item.data_entrada < other.data_saida && item.data_saida > other.data_entrada) {
            conflitos.add(item.id);
            conflitos.add(other.id);
          }
        });
      });
      const espaco = (espacos ?? []).find((item) => key === `espaco:${item.id}`) ?? items.find((item) => item.espaco)?.espaco ?? null;
      const label = espaco
        ? `${espaco.instalacao?.nome ?? 'Instalação'} · ${espaco.nome}`
        : key === '__sem_box__' ? 'Sem espaço atribuído' : key.replace('legado:', '');
      return { key, box: label, items, conflitos: [...conflitos], capacidade: espaco?.capacidade ?? null, ocupacaoMaxima };
    });
  }, [reservas, espacos]);

  const alternarInstalacao = async (id: string, activo: boolean) => {
    try {
      await updateInstalacao.mutateAsync({ id, activo: !activo });
      toast({ title: activo ? 'Instalação desactivada' : 'Instalação activada' });
    } catch (error) {
      toast({ title: 'Não foi possível alterar a instalação', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    }
  };

  const alterarEstadoEspaco = async (id: string, estado: 'operacional' | 'manutencao' | 'inactivo') => {
    try {
      await updateEspaco.mutateAsync({ id, estado });
      toast({ title: 'Estado do espaço actualizado' });
    } catch (error) {
      toast({ title: 'Não foi possível alterar o espaço', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    }
  };

  const ajustarCapacidade = async (id: string, capacidade: number) => {
    if (capacidade < 1) return;
    try {
      await updateEspaco.mutateAsync({ id, capacidade });
      toast({ title: 'Capacidade actualizada' });
    } catch (error) {
      toast({ title: 'Não foi possível alterar a capacidade', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    }
  };

  const gruposFiltrados = grupos.filter((grupo) => filtroInstalacaoId === 'todas' || grupo.key.startsWith('espaco:') && (espacos ?? []).some((espaco) => espaco.id === grupo.key.slice('espaco:'.length) && espaco.instalacao_id === filtroInstalacaoId));
  const reservasVisiveis = gruposFiltrados.reduce((total, grupo) => total + grupo.items.length, 0);
  const espacosVisiveis = filtroInstalacaoId === 'todas' ? (espacos?.length ?? 0) : (espacos ?? []).filter((espaco) => espaco.instalacao_id === filtroInstalacaoId).length;

  const invalidRange = !desde || !ate || desde > ate;

  return (
    <div className="space-y-6">
      <PageHeader title="Ocupação" description="Consulta a ocupação por instalação e espaço, incluindo reservas legadas sem espaço formal associado." breadcrumbs={[{ label: 'FKT Veterinária', href: '/canil' }, { label: 'Ocupação' }]} />
      <section className="grid gap-4 lg:grid-cols-2">
        {canWrite && <Card>
          <CardHeader><CardTitle className="text-base">Nova instalação</CardTitle></CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={async (event) => {
              event.preventDefault();
              if (!nomeInstalacao.trim()) return;
              try {
                const created = await createInstalacao.mutateAsync({ nome: nomeInstalacao.trim(), descricao: descricaoInstalacao.trim() || null });
                setNomeInstalacao('');
                setDescricaoInstalacao('');
                setInstalacaoId(created.id);
                toast({ title: 'Instalação criada' });
              } catch (error) {
                toast({ title: 'Não foi possível criar a instalação', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
              }
            }}>
              <div className="space-y-1"><Label htmlFor="instalacao-nome">Nome</Label><Input id="instalacao-nome" value={nomeInstalacao} onChange={(event) => setNomeInstalacao(event.target.value)} required /></div>
              <div className="space-y-1"><Label htmlFor="instalacao-descricao">Descrição (opcional)</Label><Input id="instalacao-descricao" value={descricaoInstalacao} onChange={(event) => setDescricaoInstalacao(event.target.value)} /></div>
              <Button type="submit" disabled={createInstalacao.isPending || !nomeInstalacao.trim()}>Criar instalação</Button>
            </form>
          </CardContent>
        </Card>}
        {canWrite && <Card>
          <CardHeader><CardTitle className="text-base">Novo espaço de alojamento</CardTitle></CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={async (event) => {
              event.preventDefault();
              const capacidade = Number(capacidadeEspaco);
              if (!instalacaoId || !nomeEspaco.trim() || !Number.isInteger(capacidade) || capacidade < 1) return;
              try {
                await createEspaco.mutateAsync({ instalacao_id: instalacaoId, nome: nomeEspaco.trim(), capacidade });
                setNomeEspaco('');
                setCapacidadeEspaco('1');
                toast({ title: 'Espaço criado' });
              } catch (error) {
                toast({ title: 'Não foi possível criar o espaço', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
              }
            }}>
              <div className="space-y-1"><Label htmlFor="espaco-instalacao">Instalação</Label><Select value={instalacaoId} onValueChange={setInstalacaoId} disabled={instalacoesLoading || instalacoesError || !instalacoes?.length}><SelectTrigger id="espaco-instalacao"><SelectValue placeholder="Seleccionar instalação" /></SelectTrigger><SelectContent>{instalacoes?.filter((item) => item.activo).map((item) => <SelectItem key={item.id} value={item.id}>{item.nome}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label htmlFor="espaco-nome">Nome do espaço</Label><Input id="espaco-nome" value={nomeEspaco} onChange={(event) => setNomeEspaco(event.target.value)} required /></div>
              <div className="space-y-1"><Label htmlFor="espaco-capacidade">Capacidade (animais em simultâneo)</Label><Input id="espaco-capacidade" type="number" min="1" step="1" value={capacidadeEspaco} onChange={(event) => setCapacidadeEspaco(event.target.value)} required /></div>
              <Button type="submit" disabled={createEspaco.isPending || !instalacaoId || !nomeEspaco.trim() || !Number.isInteger(Number(capacidadeEspaco)) || Number(capacidadeEspaco) < 1}>Criar espaço</Button>
            </form>
          </CardContent>
        </Card>}
      </section>
      <Card>
        <CardHeader><CardTitle className="text-base">Instalações e espaços registados</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {instalacoesLoading || espacosLoading ? <p className="text-sm text-muted-foreground">A carregar instalações e espaços…</p>
            : instalacoesError || espacosError ? <div className="flex flex-wrap items-center gap-2 text-sm text-destructive"><span>Não foi possível carregar a estrutura de alojamento.</span><Button size="sm" variant="outline" onClick={() => { void refetchInstalacoes(); void refetchEspacos(); }}>Tentar novamente</Button></div>
            : !instalacoes?.length ? <p className="text-sm text-muted-foreground">Ainda não existem instalações configuradas.</p>
            : instalacoes.map((instalacao) => <div key={instalacao.id} className="rounded-md border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-medium">{instalacao.nome}{!instalacao.activo ? ' · Inactiva' : ''}</div>
                {canWrite && <Button size="sm" variant="outline" disabled={updateInstalacao.isPending} onClick={() => void alternarInstalacao(instalacao.id, instalacao.activo)}>{instalacao.activo ? 'Desactivar' : 'Activar'}</Button>}
              </div>
              {instalacao.descricao && <p className="text-sm text-muted-foreground">{instalacao.descricao}</p>}
              <div className="mt-2 space-y-2">
                {(espacos ?? []).filter((espaco) => espaco.instalacao_id === instalacao.id).map((espaco) => <div key={espaco.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 p-2">
                  <div className="min-w-0"><div className="text-sm font-medium">{espaco.nome}</div><div className="text-xs text-muted-foreground">{espaco.capacidade} lugares · {espaco.estado}</div></div>
                  {canWrite && <div className="flex flex-wrap items-center gap-1">
                    <Button size="sm" variant="outline" disabled={updateEspaco.isPending} onClick={() => void ajustarCapacidade(espaco.id, espaco.capacidade - 1)} aria-label={`Diminuir capacidade de ${espaco.nome}`}>−</Button>
                    <Button size="sm" variant="outline" disabled={updateEspaco.isPending} onClick={() => void ajustarCapacidade(espaco.id, espaco.capacidade + 1)} aria-label={`Aumentar capacidade de ${espaco.nome}`}>+</Button>
                    <Button size="sm" variant="outline" disabled={updateEspaco.isPending} onClick={() => void alterarEstadoEspaco(espaco.id, espaco.estado === 'operacional' ? 'manutencao' : espaco.estado === 'manutencao' ? 'inactivo' : 'operacional')}>{espaco.estado === 'operacional' ? 'Manutenção' : espaco.estado === 'manutencao' ? 'Inactivar' : 'Activar'}</Button>
                  </div>}
                </div>)}
                {!(espacos ?? []).some((espaco) => espaco.instalacao_id === instalacao.id) && <span className="text-xs text-muted-foreground">Sem espaços registados.</span>}
              </div>
            </div>)}
        </CardContent>
      </Card>
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-48 space-y-1"><Label htmlFor="ocupacao-instalacao">Instalação</Label><Select value={filtroInstalacaoId} onValueChange={setFiltroInstalacaoId}><SelectTrigger id="ocupacao-instalacao"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="todas">Todas as instalações</SelectItem>{(instalacoes ?? []).map((instalacao) => <SelectItem key={instalacao.id} value={instalacao.id}>{instalacao.nome}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1"><Label htmlFor="ocupacao-desde">Desde</Label><Input id="ocupacao-desde" type="date" max={ate || undefined} value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
          <div className="space-y-1"><Label htmlFor="ocupacao-ate">Até</Label><Input id="ocupacao-ate" type="date" min={desde || undefined} value={ate} onChange={(e) => setAte(e.target.value)} /></div>
          <Button variant="outline" onClick={() => { setDesde(today()); setAte(inThirtyDays()); }}><CalendarRange className="mr-2 h-4 w-4" />Próximos 30 dias</Button>
          <div className="flex-1" />
          <Button onClick={() => navigate('/canil/reserva/nova')}><Plus className="mr-2 h-4 w-4" />Nova reserva</Button>
          {invalidRange && <p className="w-full text-sm text-destructive">O início do período tem de ser anterior ou igual ao fim.</p>}
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Reservas no período</div><div className="mt-1 text-2xl font-semibold tabular-nums">{reservasVisiveis}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Espaços configurados</div><div className="mt-1 text-2xl font-semibold tabular-nums">{espacosVisiveis}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Possíveis sobreposições</div><div className="mt-1 text-2xl font-semibold tabular-nums">{grupos.reduce((total, g) => total + g.conflitos.length, 0)}</div></CardContent></Card>
      </div>

      {isLoading ? <Card><CardContent className="p-6 text-sm text-muted-foreground">A carregar ocupação…</CardContent></Card>
        : isError ? <Card><CardContent className="flex flex-wrap items-center justify-between gap-3 p-5"><p className="text-sm text-destructive">Não foi possível carregar as reservas deste período.</p><Button variant="outline" onClick={() => void refetch()}>Tentar novamente</Button></CardContent></Card>
        : invalidRange ? null
        : !reservasVisiveis && !espacosVisiveis ? <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">{filtroInstalacaoId === 'todas' ? 'Não existem reservas nem espaços configurados neste período.' : 'Esta instalação não tem espaços configurados nem reservas no período seleccionado.'}</CardContent></Card>
        : <div className="space-y-4">{gruposFiltrados.map((grupo) => (
          <Card key={grupo.key}>
            <CardHeader className="pb-3"><CardTitle className="flex items-center justify-between gap-3 text-base"><span className="flex items-center gap-2"><Home className="h-4 w-4" />{grupo.box}</span><div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{grupo.items.length} {grupo.items.length === 1 ? 'reserva' : 'reservas'}</Badge>{grupo.capacidade !== null && <Badge variant={grupo.ocupacaoMaxima > grupo.capacidade ? 'destructive' : 'secondary'}>Pico {grupo.ocupacaoMaxima}/{grupo.capacidade}</Badge>}</div></CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {grupo.items.length === 0 && <p className="text-sm text-muted-foreground">Sem reservas neste período.</p>}
              {grupo.items.map((reserva) => {
                const conflito = grupo.conflitos.includes(reserva.id);
                return <div key={reserva.id} className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="font-medium">{reserva.animal?.nome ?? 'Animal indisponível'}{reserva.animal?.raca ? <span className="ml-2 text-sm font-normal text-muted-foreground">{reserva.animal.raca}</span> : null}</div>
                    <div className="text-sm text-muted-foreground">{dateLabel(reserva.data_entrada)} – {dateLabel(reserva.data_saida)}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {conflito && <Badge variant="destructive"><AlertTriangle className="mr-1 h-3 w-3" />Sobreposição a confirmar</Badge>}
                    <Badge variant={reserva.estado === 'checkout' ? 'secondary' : 'outline'}>{reserva.estado}</Badge>
                    <Button size="sm" variant="outline" onClick={() => setHistoricoReservaId(reserva.id)}>Histórico</Button><Button size="sm" variant="outline" onClick={() => navigate('/canil/agenda?reserva=' + reserva.id)}>Abrir</Button>
                  </div>
                </div>;
              })}
            </CardContent>
          </Card>
        ))}</div>}

      {historicoReservaId && <Card>
        <CardHeader><CardTitle className="flex items-center justify-between gap-3 text-base"><span>Histórico da reserva</span><Button size="sm" variant="ghost" onClick={() => setHistoricoReservaId(undefined)}>Fechar</Button></CardTitle></CardHeader>
        <CardContent>
          {historicoLoading ? <p className="text-sm text-muted-foreground">A carregar histórico…</p>
            : historicoError ? <div className="flex flex-wrap items-center gap-2 text-sm text-destructive"><span>Não foi possível carregar o histórico.</span><Button size="sm" variant="outline" onClick={() => void refetchHistorico()}>Tentar novamente</Button></div>
            : !historicoReserva?.length ? <p className="text-sm text-muted-foreground">Sem alterações registadas.</p>
            : <ul className="space-y-2">{historicoReserva.map((item) => <li key={item.id} className="border-l-2 pl-3 text-sm"><div className="font-medium">{item.evento === 'criada' ? 'Reserva criada' : 'Reserva alterada'}</div><div className="text-muted-foreground">{new Date(item.occurred_at).toLocaleString('pt-PT')} · {item.actor_id ? 'Utilizador identificado' : 'Autor não identificado'}</div></li>)}</ul>}
        </CardContent>
      </Card>}
      <p className="text-xs text-muted-foreground">A ocupação de espaços formais é validada na base de dados. Reservas antigas sem espaço associado continuam identificadas pelo campo textual legado e não entram no controlo automático de capacidade.</p>
    </div>
  );
}

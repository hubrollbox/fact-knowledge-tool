import { PageHeader } from '@/modules/experience/components/PageHeader';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Calendar, LogIn, LogOut, Syringe, Stethoscope } from 'lucide-react';
import { addDays, format, parseISO } from 'date-fns';
import { pt } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useReservasHoje } from '../hooks/useReservas';
import { useAlterarEstadoReserva } from '../hooks/useAlterarEstadoReserva';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { toast } from '@/hooks/use-toast';
import { useAlertasCuidados, useUpdateRegistoClinico } from '../hooks/useClinico';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspaceId } from '../hooks/useWorkspaceId';
import { canilAnimalPath } from '../utils/routes';
import type { RegistoClinicoComAnimal, ReservaComAnimal } from '../types/canil';

function useConsultasHoje() {
  const workspaceId = useWorkspaceId();
  const { canWrite } = useWorkspaceRole();
  const alterarEstado = useAlterarEstadoReserva();
  return useQuery({
    queryKey: ['canil_consultas_hoje', workspaceId],
    queryFn: async () => {
      const hoje = format(new Date(), 'yyyy-MM-dd');
      const { data, error } = await supabase
        .from('canil_registos_clinicos')
        .select('*, animal:canil_animais(id, nome)')
        .eq('workspace_id', workspaceId!)
        .eq('tipo', 'consulta')
        .eq('data_registo', hoje);
      if (error) throw error;
      return data;
    },
    enabled: !!workspaceId,
  });
}

export function AgendaDiaria() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const reservaId = searchParams.get('reserva');
  const workspaceId = useWorkspaceId();
  const { data: reservaSelecionada, isLoading: reservaSelecionadaLoading, isError: reservaSelecionadaError, refetch: refetchReservaSelecionada } = useQuery({
    queryKey: ['canil_reserva_detalhe', workspaceId, reservaId],
    enabled: !!workspaceId && !!reservaId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('canil_reservas')
        .select('*, animal:canil_animais(id, nome, raca)')
        .eq('workspace_id', workspaceId!)
        .eq('id', reservaId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const { data: reservas, isLoading: reservasLoading, isError: reservasError, refetch: refetchReservas } = useReservasHoje();
  const { data: alertas, isLoading: alertasLoading, isError: alertasError, refetch: refetchAlertas } = useAlertasCuidados();
  const { data: consultas, isLoading: consultasLoading, isError: consultasError, refetch: refetchConsultas } = useConsultasHoje();
  const { canWrite } = useWorkspaceRole();
  const updateClinico = useUpdateRegistoClinico();
  const hoje = new Date();
  const hojeStr = format(hoje, 'yyyy-MM-dd');
  const limiteSeteDias = format(addDays(hoje, 7), 'yyyy-MM-dd');
  const vencidos = (alertas ?? []).filter((a) => !!a.data_proxima && a.data_proxima < hojeStr);
  const proximos = (alertas ?? []).filter((a) => !!a.data_proxima && a.data_proxima >= hojeStr);
  const alterarAcompanhamento = async (registo: RegistoClinicoComAnimal, estado: 'completed' | 'cancelled') => {
    try {
      await updateClinico.mutateAsync({
        id: registo.id,
        tipo: registo.tipo,
        descricao: registo.descricao,
        data_registo: registo.data_registo,
        data_proxima: registo.data_proxima,
        produto: registo.produto,
        veterinario: registo.veterinario,
        custo: registo.custo,
        estado_acompanhamento: estado,
        data_conclusao: estado === 'completed' ? hojeStr : null,
      });
      toast({ title: estado === 'completed' ? 'Acompanhamento concluído' : 'Acompanhamento cancelado' });
    } catch (error) {
      toast({ title: 'Não foi possível actualizar o acompanhamento', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Agenda diária" description={<>
          {format(hoje, "EEEE, d 'de' MMMM yyyy", { locale: pt })}
        </>} descriptionClassName="capitalize" />

      {reservaId && (
        <Card id="reserva-selecionada">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center justify-between gap-3 text-base">
              <span>Detalhe da estadia</span>
              <Button variant="ghost" size="sm" onClick={() => navigate('/canil/agenda', { replace: true })}>Fechar detalhe</Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {reservaSelecionadaLoading ? <p className="text-sm text-muted-foreground">A carregar reserva…</p>
              : reservaSelecionadaError ? <div className="flex flex-wrap items-center gap-2"><p className="text-sm text-destructive">Não foi possível carregar esta reserva.</p><Button size="sm" variant="outline" onClick={() => void refetchReservaSelecionada()}>Tentar novamente</Button></div>
              : !reservaSelecionada ? <p className="text-sm text-muted-foreground">Reserva não encontrada ou sem acesso neste workspace.</p>
              : <div className="grid gap-3 text-sm sm:grid-cols-2">
                <div><div className="text-xs text-muted-foreground">Animal</div><div className="font-medium">{reservaSelecionada.animal?.nome ?? '—'}</div>{reservaSelecionada.animal?.raca && <div className="text-xs text-muted-foreground">{reservaSelecionada.animal.raca}</div>}</div>
                <div><div className="text-xs text-muted-foreground">Estado</div><Badge variant={reservaSelecionada.estado === 'cancelada' ? 'secondary' : 'outline'}>{reservaSelecionada.estado}</Badge></div>
                <div><div className="text-xs text-muted-foreground">Entrada</div><div>{format(parseISO(reservaSelecionada.data_entrada), 'd MMM yyyy', { locale: pt })}</div></div>
                <div><div className="text-xs text-muted-foreground">Saída</div><div>{format(parseISO(reservaSelecionada.data_saida), 'd MMM yyyy', { locale: pt })}</div></div>
                <div><div className="text-xs text-muted-foreground">Box</div><div>{reservaSelecionada.box || '—'}</div></div>
                <div><div className="text-xs text-muted-foreground">Preço por dia</div><div>{reservaSelecionada.preco_dia != null ? new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(reservaSelecionada.preco_dia) : '—'}</div></div>
                <div><div className="text-xs text-muted-foreground">Total</div><div>{reservaSelecionada.total != null ? new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(reservaSelecionada.total) : '—'}</div></div>
                <div><div className="text-xs text-muted-foreground">Pagamento</div><div>{reservaSelecionada.pago ? 'Pago' : 'Por pagar'}</div></div>
                <div className="sm:col-span-2"><div className="text-xs text-muted-foreground">Instruções</div><div className="whitespace-pre-wrap">{reservaSelecionada.instrucoes || '—'}</div></div>
                <div className="sm:col-span-2"><div className="text-xs text-muted-foreground">Observações da estadia</div><div className="whitespace-pre-wrap">{reservaSelecionada.observacoes_estadia || '—'}</div></div>
                <div className="sm:col-span-2"><Button variant="outline" size="sm" onClick={() => reservaSelecionada.animal?.id && navigate(canilAnimalPath(reservaSelecionada.animal.id))}>Abrir ficha do animal</Button></div>
                {canWrite && reservaSelecionada.estado === 'confirmada' && <div className="sm:col-span-2 flex flex-wrap gap-2">
                  <Button size="sm" disabled={alterarEstado.isPending} onClick={async () => { try { await alterarEstado.mutateAsync({ id: reservaSelecionada.id, estadoActual: 'confirmada', novoEstado: 'checkin' }); toast({ title: 'Entrada registada' }); } catch (error) { toast({ title: 'Não foi possível registar a entrada', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' }); } }}>Registar entrada</Button>
                  <Button size="sm" variant="destructive" disabled={alterarEstado.isPending} onClick={async () => { try { await alterarEstado.mutateAsync({ id: reservaSelecionada.id, estadoActual: 'confirmada', novoEstado: 'cancelada' }); toast({ title: 'Reserva cancelada' }); } catch (error) { toast({ title: 'Não foi possível cancelar a reserva', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' }); } }}>Cancelar reserva</Button>
                </div>}
                {canWrite && reservaSelecionada.estado === 'checkin' && <div className="sm:col-span-2">
                  <Button size="sm" disabled={alterarEstado.isPending} onClick={async () => { try { await alterarEstado.mutateAsync({ id: reservaSelecionada.id, estadoActual: 'checkin', novoEstado: 'checkout' }); toast({ title: 'Saída registada' }); } catch (error) { toast({ title: 'Não foi possível registar a saída', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' }); } }}>Registar saída</Button>
                </div>}
              </div>}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Calendar className="h-4 w-4" />
            Hotel — entradas e saídas
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {reservasLoading ? <p className="text-sm text-muted-foreground">A carregar movimentos…</p> : reservasError ? (
            <div className="flex flex-wrap items-center gap-2"><p className="text-sm text-destructive">Não foi possível carregar os movimentos.</p><Button size="sm" variant="outline" onClick={() => void refetchReservas()}>Tentar novamente</Button></div>
          ) : !reservas?.length ? (
            <p className="text-sm text-muted-foreground">Sem movimentos</p>
          ) : (
            reservas.map((r: ReservaComAnimal) => {
              const isEntrada = r.data_entrada === hojeStr;
              return (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-md border p-2.5 text-sm"
                >
                  <div className="flex items-center gap-2">
                    {isEntrada ? (
                      <LogIn className="h-4 w-4 text-green-600" />
                    ) : (
                      <LogOut className="h-4 w-4 text-orange-600" />
                    )}
                    <span className="font-medium">{r.animal?.nome ?? '—'}</span>
                    {r.box && <Badge variant="outline">Box {r.box}</Badge>}
                  </div>
                  <span className="text-xs uppercase tracking-wide text-muted-foreground">
                    {isEntrada ? 'Entrada' : 'Saída'}
                  </span>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Stethoscope className="h-4 w-4" />
            Consultas agendadas
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {consultasLoading ? <p className="text-sm text-muted-foreground">A carregar consultas…</p> : consultasError ? (
            <div className="flex flex-wrap items-center gap-2"><p className="text-sm text-destructive">Não foi possível carregar as consultas.</p><Button size="sm" variant="outline" onClick={() => void refetchConsultas()}>Tentar novamente</Button></div>
          ) : !consultas?.length ? (
            <p className="text-sm text-muted-foreground">Sem consultas</p>
          ) : (
            consultas.map((c: RegistoClinicoComAnimal) => (
              <div
                key={c.id}
                onClick={() => c.animal && navigate(canilAnimalPath(c.animal.id))}
                className="flex cursor-pointer items-center justify-between rounded-md border p-2.5 text-sm hover:bg-accent"
              >
                <div>
                  <div className="font-medium">{c.animal?.nome ?? '—'}</div>
                  {c.descricao && (
                    <div className="text-xs text-muted-foreground">{c.descricao}</div>
                  )}
                </div>
                {c.veterinario && (
                  <span className="text-xs text-muted-foreground">{c.veterinario}</span>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="border-destructive/30">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Syringe className="h-4 w-4 text-destructive" />
            Cuidados vencidos
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {alertasLoading ? <p className="text-sm text-muted-foreground">A carregar cuidados…</p> : alertasError ? (
            <div className="flex flex-wrap items-center gap-2"><p className="text-sm text-destructive">Não foi possível carregar os cuidados.</p><Button size="sm" variant="outline" onClick={() => void refetchAlertas()}>Tentar novamente</Button></div>
          ) : !vencidos.length ? (
            <p className="text-sm text-muted-foreground">Sem cuidados vencidos</p>
          ) : (
            vencidos.map((a) => (
              <div
                key={a.id}
                onClick={() => a.animal && navigate(canilAnimalPath(a.animal.id))}
                className="flex cursor-pointer items-center justify-between rounded-md border p-2.5 text-sm hover:bg-accent"
              >
                <div>
                  <div className="font-medium">{a.animal?.nome ?? '—'}</div>
                  <div className="text-xs text-muted-foreground capitalize">
                    {a.tipo}{a.produto && ` · ${a.produto}`}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="destructive">Vencido · {format(parseISO(a.data_proxima), 'd MMM yyyy', { locale: pt })}</Badge>
                  {canWrite && <Button size="sm" variant="outline" disabled={updateClinico.isPending} onClick={(event) => { event.stopPropagation(); void alterarAcompanhamento(a as RegistoClinicoComAnimal, 'completed'); }}>Concluir</Button>}
                  {canWrite && <Button size="sm" variant="ghost" disabled={updateClinico.isPending} onClick={(event) => { event.stopPropagation(); void alterarAcompanhamento(a as RegistoClinicoComAnimal, 'cancelled'); }}>Cancelar</Button>}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Syringe className="h-4 w-4" />
            Cuidados próximos (30 dias)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {alertasLoading ? <p className="text-sm text-muted-foreground">A carregar cuidados…</p> : alertasError ? (
            <div className="flex flex-wrap items-center gap-2"><p className="text-sm text-destructive">Não foi possível carregar os cuidados.</p><Button size="sm" variant="outline" onClick={() => void refetchAlertas()}>Tentar novamente</Button></div>
          ) : !proximos.length ? (
            <p className="text-sm text-muted-foreground">Sem cuidados previstos nos próximos 30 dias</p>
          ) : (
            proximos.map((a) => (
              <div
                key={a.id}
                onClick={() => a.animal && navigate(canilAnimalPath(a.animal.id))}
                className="flex cursor-pointer items-center justify-between rounded-md border p-2.5 text-sm hover:bg-accent"
              >
                <div>
                  <div className="font-medium">{a.animal?.nome ?? '—'}</div>
                  <div className="text-xs text-muted-foreground capitalize">
                    {a.tipo}{a.produto && ` · ${a.produto}`}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={a.data_proxima && a.data_proxima <= limiteSeteDias ? 'destructive' : 'outline'}>
                    {a.data_proxima && a.data_proxima <= limiteSeteDias ? 'Até 7 dias · ' : ''}
                    {a.data_proxima && format(parseISO(a.data_proxima), 'd MMM yyyy', { locale: pt })}
                  </Badge>
                  {canWrite && <Button size="sm" variant="outline" disabled={updateClinico.isPending} onClick={(event) => { event.stopPropagation(); void alterarAcompanhamento(a as RegistoClinicoComAnimal, 'completed'); }}>Concluir</Button>}
                  {canWrite && <Button size="sm" variant="ghost" disabled={updateClinico.isPending} onClick={(event) => { event.stopPropagation(); void alterarAcompanhamento(a as RegistoClinicoComAnimal, 'cancelled'); }}>Cancelar</Button>}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

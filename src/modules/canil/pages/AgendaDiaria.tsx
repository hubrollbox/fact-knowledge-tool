import { PageHeader } from '@/modules/experience/components/PageHeader';
import { useNavigate } from 'react-router-dom';
import { Calendar, LogIn, LogOut, Syringe, Stethoscope } from 'lucide-react';
import { addDays, format, parseISO } from 'date-fns';
import { pt } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useReservasHoje } from '../hooks/useReservas';
import { useAlertasCuidados } from '../hooks/useClinico';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspaceId } from '../hooks/useWorkspaceId';
import { canilAnimalPath } from '../utils/routes';
import type { RegistoClinicoComAnimal, ReservaComAnimal } from '../types/canil';

function useConsultasHoje() {
  const workspaceId = useWorkspaceId();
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
  const { data: reservas } = useReservasHoje();
  const { data: alertas } = useAlertasCuidados();
  const { data: consultas } = useConsultasHoje();
  const hoje = new Date();
  const hojeStr = format(hoje, 'yyyy-MM-dd');
  const limiteSeteDias = format(addDays(hoje, 7), 'yyyy-MM-dd');
  const vencidos = (alertas ?? []).filter((a) => !!a.data_proxima && a.data_proxima < hojeStr);
  const proximos = (alertas ?? []).filter((a) => !!a.data_proxima && a.data_proxima >= hojeStr);
  const urgentes = proximos.filter((a) => !!a.data_proxima && a.data_proxima <= limiteSeteDias);

  return (
    <div className="space-y-6">
      <PageHeader title="Agenda diária" description={<>
          {format(hoje, "EEEE, d 'de' MMMM yyyy", { locale: pt })}
        </>} descriptionClassName="capitalize" />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Calendar className="h-4 w-4" />
            Hotel — entradas e saídas
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {!reservas?.length ? (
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
          {!consultas?.length ? (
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
          {!vencidos.length ? (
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
                <Badge variant="destructive">
                  Vencido · {format(parseISO(a.data_proxima), 'd MMM yyyy', { locale: pt })}
                </Badge>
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
          {!proximos.length ? (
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
                <Badge variant={a.data_proxima && a.data_proxima <= limiteSeteDias ? 'destructive' : 'outline'}>
                  {a.data_proxima && a.data_proxima <= limiteSeteDias ? 'Até 7 dias · ' : ''}
                  {a.data_proxima && format(parseISO(a.data_proxima), 'd MMM yyyy', { locale: pt })}
                </Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

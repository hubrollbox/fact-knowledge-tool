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
  estado: string;
  animal: { id: string; nome: string; raca: string | null } | null;
};

export function Ocupacao() {
  const navigate = useNavigate();
  const [desde, setDesde] = useState(today);
  const [ate, setAte] = useState(inThirtyDays);
  const { data, isLoading, isError, refetch } = useReservasPeriodo(desde, ate);
  const reservas = (data ?? []) as ReservaOcupacao[];

  const grupos = useMemo(() => {
    const map = new Map<string, ReservaOcupacao[]>();
    reservas.forEach((reserva) => {
      const key = reserva.box?.trim() || '__sem_box__';
      map.set(key, [...(map.get(key) ?? []), reserva]);
    });
    return [...map.entries()].map(([key, items]) => ({
      box: key === '__sem_box__' ? 'Sem espaço atribuído' : key,
      items,
      conflitos: key === '__sem_box__' ? [] : items.filter((item, index) => items.slice(0, index).some((other) =>
        item.data_entrada < other.data_saida && item.data_saida > other.data_entrada
      )).map((item) => item.id),
    }));
  }, [reservas]);

  const invalidRange = !desde || !ate || desde > ate;

  return (
    <div className="space-y-6">
      <PageHeader title="Ocupação" description="Consulta de reservas por período e pela identificação de box actualmente registada." breadcrumbs={[{ label: 'FKT Veterinária', href: '/canil' }, { label: 'Ocupação' }]} />
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="space-y-1"><Label htmlFor="ocupacao-desde">Desde</Label><Input id="ocupacao-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
          <div className="space-y-1"><Label htmlFor="ocupacao-ate">Até</Label><Input id="ocupacao-ate" type="date" value={ate} onChange={(e) => setAte(e.target.value)} /></div>
          <Button variant="outline" onClick={() => { setDesde(today()); setAte(inThirtyDays()); }}><CalendarRange className="mr-2 h-4 w-4" />Próximos 30 dias</Button>
          <div className="flex-1" />
          <Button onClick={() => navigate('/canil/reserva/nova')}><Plus className="mr-2 h-4 w-4" />Nova reserva</Button>
          {invalidRange && <p className="w-full text-sm text-destructive">O início do período tem de ser anterior ou igual ao fim.</p>}
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Reservas no período</div><div className="mt-1 text-2xl font-semibold tabular-nums">{reservas.length}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Boxes identificados</div><div className="mt-1 text-2xl font-semibold tabular-nums">{grupos.filter((g) => g.box !== 'Sem espaço atribuído').length}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Possíveis sobreposições</div><div className="mt-1 text-2xl font-semibold tabular-nums">{grupos.reduce((total, g) => total + g.conflitos.length, 0)}</div></CardContent></Card>
      </div>

      {isLoading ? <Card><CardContent className="p-6 text-sm text-muted-foreground">A carregar ocupação…</CardContent></Card>
        : isError ? <Card><CardContent className="flex flex-wrap items-center justify-between gap-3 p-5"><p className="text-sm text-destructive">Não foi possível carregar as reservas deste período.</p><Button variant="outline" onClick={() => void refetch()}>Tentar novamente</Button></CardContent></Card>
        : invalidRange ? null
        : !reservas.length ? <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Não existem reservas neste período.</CardContent></Card>
        : <div className="space-y-4">{grupos.map((grupo) => (
          <Card key={grupo.box}>
            <CardHeader className="pb-3"><CardTitle className="flex items-center justify-between gap-3 text-base"><span className="flex items-center gap-2"><Home className="h-4 w-4" />{grupo.box}</span><Badge variant="outline">{grupo.items.length} {grupo.items.length === 1 ? 'reserva' : 'reservas'}</Badge></CardTitle></CardHeader>
            <CardContent className="space-y-2">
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
                    <Button size="sm" variant="outline" onClick={() => navigate('/canil/agenda?reserva=' + reserva.id)}>Abrir</Button>
                  </div>
                </div>;
              })}
            </CardContent>
          </Card>
        ))}</div>}

      <p className="text-xs text-muted-foreground">Este mapa usa o campo textual legado «box». Não representa capacidade física validada nem impede reservas concorrentes. A gestão formal de instalações e capacidade depende da aprovação do respectivo modelo de dados.</p>
    </div>
  );
}

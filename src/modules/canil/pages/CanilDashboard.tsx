import { useMemo, useState } from 'react';
import { QueryState } from '@/components/common/QueryState';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { useNavigate } from 'react-router-dom';
import { Dog, Syringe, Calendar, LogIn, LogOut, Search } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { pt } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAnimais, useAnimaisArquivados } from '../hooks/useAnimais';
import { useReservasHoje } from '../hooks/useReservas';
import { useAlertasCuidados } from '../hooks/useClinico';
import { AnimalCard } from '../components/AnimalCard';
import type { Animal, ReservaComAnimal, RegistoClinicoComAnimal } from '../types/canil';

type EstadoAnimais = 'todos' | 'activos' | 'arquivados';

function correspondePesquisa(animal: Animal, termo: string) {
  if (!termo) return true;
  return [animal.nome, animal.numero_chip, animal.numero_lop]
    .some((valor) => valor?.toLocaleLowerCase('pt-PT').includes(termo));
}

export function CanilDashboard() {
  const navigate = useNavigate();
  const { data: animais, isLoading: loadingA } = useAnimais();
  const { data: animaisArquivados, isLoading: loadingArquivados } = useAnimaisArquivados();
  const { data: reservas } = useReservasHoje();
  const { data: alertas } = useAlertasCuidados();
  const [pesquisa, setPesquisa] = useState('');
  const [estado, setEstado] = useState<EstadoAnimais>('todos');
  const hoje = format(new Date(), 'yyyy-MM-dd');
  const termo = pesquisa.trim().toLocaleLowerCase('pt-PT');

  const activosFiltrados = useMemo(
    () => (animais ?? []).filter((animal) => correspondePesquisa(animal, termo)),
    [animais, termo],
  );
  const arquivadosFiltrados = useMemo(
    () => (animaisArquivados ?? []).filter((animal) => correspondePesquisa(animal, termo)),
    [animaisArquivados, termo],
  );
  const mostrarActivos = estado !== 'arquivados';
  const mostrarArquivados = estado !== 'activos';
  const semResultados = (!mostrarActivos || activosFiltrados.length === 0)
    && (!mostrarArquivados || arquivadosFiltrados.length === 0);

  const grelhaAnimais = (lista: typeof activosFiltrados) => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {lista.map((animal) => (
        <AnimalCard
          key={animal.id}
          animal={animal}
          onClick={() => navigate(`/canil/animal/${animal.id}`)}
        />
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="FKT Vet" description={<>Gestão de animais, reservas e alertas clínicos</>} />

      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => navigate('/canil/animal/novo')}>
          <Dog className="mr-2 h-4 w-4" />Novo animal
        </Button>
        <Button type="button" variant="outline" onClick={() => navigate('/canil/reserva/nova')}>
          <Calendar className="mr-2 h-4 w-4" />Nova reserva
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-4 w-4" />
              Reservas hoje
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {!reservas?.length ? (
              <p className="text-sm text-muted-foreground">Sem movimentos hoje</p>
            ) : (
              reservas.map((r: ReservaComAnimal) => {
                const isEntrada = r.data_entrada === hoje;
                return (
                  <div key={r.id} className="flex items-center justify-between gap-2 rounded-md border p-2 text-sm">
                    <div className="flex min-w-0 items-center gap-2">
                      {isEntrada ? <LogIn className="h-4 w-4 shrink-0 text-green-600" /> : <LogOut className="h-4 w-4 shrink-0 text-orange-600" />}
                      <span className="truncate font-medium">{r.animal?.nome ?? '—'}</span>
                      {r.box && <Badge variant="outline">Box {r.box}</Badge>}
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">{isEntrada ? 'Entrada' : 'Saída'}</span>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Syringe className="h-4 w-4" />
              Cuidados vencidos e próximos (30 dias)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {!alertas?.length ? (
              <p className="text-sm text-muted-foreground">Sem alertas</p>
            ) : (
              alertas.map((a: RegistoClinicoComAnimal) => (
                <div
                  key={a.id}
                  onClick={() => a.animal && navigate(`/canil/animal/${a.animal.id}`)}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-md border p-2 text-sm hover:bg-accent"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{a.animal?.nome ?? '—'}</div>
                    <div className="text-xs text-muted-foreground capitalize">
                      {a.tipo}{a.produto && ` · ${a.produto}`}
                    </div>
                  </div>
                  {a.data_proxima && <Badge variant={a.data_proxima < hoje ? 'destructive' : 'outline'}>{a.data_proxima < hoje ? 'Vencido · ' : ''}{format(parseISO(a.data_proxima), 'd MMM', { locale: pt })}</Badge>}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <section className="space-y-4">
        <div>
          <h2 className="mb-3 text-lg font-semibold">Animais</h2>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem]">
            <div className="relative min-w-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={pesquisa}
                onChange={(event) => setPesquisa(event.target.value)}
                placeholder="Pesquisar por nome, microchip ou LOP"
                aria-label="Pesquisar animais por nome, microchip ou LOP"
                className="pl-9"
              />
            </div>
            <Select value={estado} onValueChange={(value) => setEstado(value as EstadoAnimais)}>
              <SelectTrigger aria-label="Filtrar animais por estado">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os estados</SelectItem>
                <SelectItem value="activos">Activos</SelectItem>
                <SelectItem value="arquivados">Arquivados</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {loadingA || loadingArquivados ? (
          <div className="flex items-center justify-center py-12">
            <QueryState loading skeletonRows={3}>{null}</QueryState>
          </div>
        ) : (
          <div className="space-y-6">
            {mostrarActivos && activosFiltrados.length > 0 && (
              <div>
                <h3 className="mb-3 font-medium">Activos ({activosFiltrados.length})</h3>
                {grelhaAnimais(activosFiltrados)}
              </div>
            )}
            {mostrarArquivados && arquivadosFiltrados.length > 0 && (
              <div>
                <h3 className="mb-2 font-medium">Arquivados ({arquivadosFiltrados.length})</h3>
                <p className="mb-3 text-sm text-muted-foreground">Os registos foram preservados. Abra a ficha para restaurar um animal.</p>
                {grelhaAnimais(arquivadosFiltrados)}
              </div>
            )}
            {semResultados && (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Dog className="mb-3 h-10 w-10 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">
                  {termo ? 'Não foram encontrados animais para esta pesquisa.' : 'Não existem animais neste estado.'}
                </p>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { QueryState } from '@/components/common/QueryState';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { DashboardMetricCard } from '@/modules/experience/components/DashboardMetricCard';
import { DashboardPageContainer } from '@/modules/experience/components/DashboardPageContainer';
import { useNavigate } from 'react-router-dom';
import { Dog, Calendar, Search, Archive } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAnimais, useAnimaisArquivados } from '../hooks/useAnimais';
import { AnimalCard } from '../components/AnimalCard';
import type { Animal } from '../types/canil';

type EstadoAnimais = 'todos' | 'activos' | 'arquivados';

function correspondePesquisa(animal: Animal, termo: string) {
  if (!termo) return true;
  return [animal.nome, animal.numero_chip, animal.numero_lop]
    .some((valor) => valor?.toLocaleLowerCase('pt-PT').includes(termo));
}

export function CanilDashboard() {
  const navigate = useNavigate();
  const { data: animais, isLoading: loadingA, isError: erroAnimais, refetch: refetchAnimais } = useAnimais();
  const { data: animaisArquivados, isLoading: loadingArquivados, isError: erroArquivados, refetch: refetchArquivados } = useAnimaisArquivados();
  const [pesquisa, setPesquisa] = useState('');
  const [estado, setEstado] = useState<EstadoAnimais>('todos');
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
    <DashboardPageContainer>
      <PageHeader
        title="FKT Veterinária"
        description="Gestão e consulta de animais."
        actions={
          <>
            <Button type="button" onClick={() => navigate('/canil/animal/novo')}>
              <Dog className="mr-2 h-4 w-4" />Novo animal
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate('/canil/reserva/nova')}>
              <Calendar className="mr-2 h-4 w-4" />Nova reserva
            </Button>
          </>
        }
      />

      <section aria-label="Indicadores Veterinária" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <DashboardMetricCard title="Animais activos" value={erroAnimais ? '—' : (animais?.length ?? 0)} description={erroAnimais ? 'Não foi possível carregar' : 'Registos activos'} icon={<Dog className="h-5 w-5" />} loading={loadingA} />
        <DashboardMetricCard title="Animais arquivados" value={erroArquivados ? '—' : (animaisArquivados?.length ?? 0)} description={erroArquivados ? 'Não foi possível carregar' : 'Registos arquivados'} icon={<Archive className="h-5 w-5" />} loading={loadingArquivados} />
        <DashboardMetricCard title="Total de animais" value={erroAnimais || erroArquivados ? '—' : (animais?.length ?? 0) + (animaisArquivados?.length ?? 0)} description="Activos e arquivados" icon={<Dog className="h-5 w-5" />} loading={loadingA || loadingArquivados} />
      </section>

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
        ) : erroAnimais || erroArquivados ? (
          <div role="alert" className="space-y-3 rounded-md border border-destructive/30 p-4">
            <p className="text-sm text-destructive">Não foi possível carregar todos os registos de animais. Os dados em falta não serão apresentados como uma lista vazia.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void Promise.all([refetchAnimais(), refetchArquivados()])}>
              Tentar novamente
            </Button>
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
    </DashboardPageContainer>
  );
}

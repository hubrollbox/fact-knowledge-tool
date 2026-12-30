import { useMemo, useState } from 'react';
import { QueryState } from '@/components/common/QueryState';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { DashboardPageContainer } from '@/modules/experience/components/DashboardPageContainer';
import { DashboardMetricCard } from '@/modules/experience/components/DashboardMetricCard';
import { DashboardMetricGrid } from '@/modules/experience/components/DashboardMetricGrid';
import { DashboardSectionTitle } from '@/modules/experience/components/DashboardSectionTitle';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { HardHat, MapPin, Building2, AlertCircle, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { useObras, useOcorrenciasAbertas } from '../hooks/useObras';
import { ESTADOS_OBRA, GRAVIDADES, gravidadeVariant } from '../types/obras';

export function ObrasDashboard() {
  const { data: obras, isLoading, isError, refetch: refetchObras } = useObras();
  const { data: abertas, isLoading: ocorrenciasLoading, isError: ocorrenciasError, refetch: refetchOcorrencias } = useOcorrenciasAbertas();
  const { canWrite } = useWorkspaceRole();
  const [pesquisa, setPesquisa] = useState('');
  const termo = pesquisa.trim().toLocaleLowerCase('pt-PT');
  const obrasFiltradas = useMemo(() => (obras ?? []).filter((obra) =>
    [obra.nome, obra.codigo, obra.morada, obra.dono_obra]
      .some((valor) => valor?.toLocaleLowerCase('pt-PT').includes(termo))
  ), [obras, termo]);

  return (
    <DashboardPageContainer>
      <PageHeader
        title="FKT Obras"
        description="Visitas, ocorrências, fotografias e acções no terreno."
      />

      <DashboardMetricGrid ariaLabel="Indicadores Works" columns={2}>

        <DashboardMetricCard title="Obras" value={isError ? "—" : (obras?.length ?? 0)} description={isError ? "Não foi possível carregar" : "Obras no workspace"} icon={<Building2 className="h-5 w-5" />} loading={isLoading} />
        <DashboardMetricCard title="Ocorrências por resolver" value={ocorrenciasError ? "—" : (abertas?.length ?? 0)} description={ocorrenciasError ? "Não foi possível carregar" : "Até 20 registos mais recentes"} icon={<AlertCircle className="h-5 w-5" />} loading={ocorrenciasLoading} />
      </DashboardMetricGrid>

      <section className="space-y-3">
        <DashboardSectionTitle>Ocorrências por resolver</DashboardSectionTitle>
        <QueryState
          loading={ocorrenciasLoading}
          error={ocorrenciasError ? 'Não foi possível carregar as ocorrências.' : null}
          empty={!ocorrenciasLoading && !ocorrenciasError && !abertas?.length}
          emptyMessage="Nenhuma ocorrência por resolver."
          onRetry={() => { void refetchOcorrencias(); }}
          skeletonRows={2}
        >
          <div className="space-y-2">
            {abertas.map((oc) => (
              <Link key={oc.id} to={`/obras/${oc.obra_id}/ocorrencia/${oc.id}`} className="flex items-center justify-between gap-2 border border-border rounded-md p-3 hover:bg-muted/50">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{oc.titulo}</div>
                  <div className="text-xs text-muted-foreground">{(oc.obras as { nome: string } | null)?.nome}</div>
                </div>
                <Badge variant={gravidadeVariant(oc.gravidade)}>{GRAVIDADES[oc.gravidade as keyof typeof GRAVIDADES]}</Badge>
              </Link>
            ))}
          </div>
        </QueryState>
      </section>

      <section className="space-y-3">
        <DashboardSectionTitle>Obras</DashboardSectionTitle>
        <QueryState
          loading={isLoading}
          error={isError ? 'Não foi possível carregar as obras.' : null}
          empty={!isLoading && !isError && !obras?.length}
          emptyMessage="Ainda não existem obras. Crie a primeira obra para começar a registar visitas, ocorrências e fotos."
          emptyAction={canWrite ? <Button asChild size="sm"><Link to="/obras/nova">Criar primeira obra</Link></Button> : null}
          onRetry={() => { void refetchObras(); }}
          skeletonRows={3}
        >
          {!obras?.length ? <div className="flex justify-center">{canWrite && <Button asChild size="sm"><Link to="/obras/nova">Criar primeira obra</Link></Button>}</div> : <>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={pesquisa} onChange={(event) => setPesquisa(event.target.value)} placeholder="Pesquisar nome, código, morada ou dono de obra" aria-label="Pesquisar obras" className="pl-9" />
              </div>
              <Badge variant="outline">{obrasFiltradas.length} de {obras.length} {obras.length === 1 ? 'obra' : 'obras'}</Badge>
            </div>
            {obrasFiltradas.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Não foram encontradas obras para esta pesquisa.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {obrasFiltradas.map((o) => (
              <Link key={o.id} to={`/obras/${o.id}`}>
                <Card className="hover:border-primary/50 transition-colors h-full">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-base flex items-center gap-2"><HardHat className="h-4 w-4 text-muted-foreground" />{o.nome}</CardTitle>
                      <Badge variant="outline">{ESTADOS_OBRA[o.estado as keyof typeof ESTADOS_OBRA]}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground space-y-1">
                    {o.codigo && <div>{o.codigo}</div>}
                    {o.morada && <div className="flex items-center gap-1"><MapPin className="h-3 w-3" />{o.morada}</div>}
                    {o.dono_obra && <div>Dono de obra: {o.dono_obra}</div>}
                  </CardContent>
                </Card>
              </Link>
            ))}
              </div>
            )}
          </>}
        </QueryState>
      </section>
    </DashboardPageContainer>
  );
}

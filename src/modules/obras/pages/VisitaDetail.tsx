import { QueryState } from '@/components/common/QueryState';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { Link, useParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, FileText, Loader2 } from 'lucide-react';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { useObra, useOcorrencias, useVisita } from '../hooks/useObras';
import { OcorrenciaDialog } from '../components/OcorrenciaDialog';
import { OcorrenciaItem } from '../components/OcorrenciaItem';
import { FotosGaleria } from '../components/FotosGaleria';
import { DocumentosAssociados } from '../components/DocumentosAssociados';
import { EditarRegistoDialog } from '../components/EditarRegistoDialog';
import { FormResponses } from '../components/FormResponses';
import { AcaoDialog } from '../components/AcaoDialog';

export function VisitaDetail() {
  const { id, visitaId } = useParams();
  const obraQuery = useObra(id);
  const { data: obra } = obraQuery;
  const visitaQuery = useVisita(visitaId);
  const { data: visita, isLoading } = visitaQuery;
  const ocorrenciasQuery = useOcorrencias(id);
  const { data: ocorrencias } = ocorrenciasQuery;
  const { canWrite } = useWorkspaceRole();
  if (isLoading) return <QueryState loading skeletonRows={3}>{null}</QueryState>;
  if (obraQuery.isError || visitaQuery.isError) return <div role="alert" className="space-y-3"><p className="text-sm text-destructive">Não foi possível carregar a obra ou a visita. Não é possível confirmar que o registo não existe.</p><div className="flex gap-2">{obraQuery.isError && <Button type="button" variant="outline" onClick={() => void obraQuery.refetch()} disabled={obraQuery.isFetching}>Repetir obra</Button>}{visitaQuery.isError && <Button type="button" variant="outline" onClick={() => void visitaQuery.refetch()} disabled={visitaQuery.isFetching}>Repetir visita</Button>}</div></div>;
  if (!visita) return <p className="text-sm text-muted-foreground">Visita não encontrada.</p>;
  const daVisita = ((ocorrencias ?? []) as import('../types/obras').Ocorrencia[]).filter((o) => o.visita_id === visita.id);

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Visita de ${new Date(visita.data_visita).toLocaleDateString('pt-PT')}`}
        backTo={`/obras/${visita.obra_id}`}
        breadcrumbs={[{ label: 'FKT Obras', href: '/obras' }, { label: obra?.nome ?? 'Obra', href: `/obras/${visita.obra_id}` }, { label: 'Visita' }]}
        description={[visita.hora_inicio?.slice(0, 5), visita.tecnico, visita.condicoes_meteo].filter(Boolean).join(' · ')}
        actions={<>{canWrite && <EditarRegistoDialog entity="visita" record={visita} obraId={visita.obra_id} />}<Button asChild size="sm"><Link to={`/obras/${visita.obra_id}/visita/${visita.id}/relatorio`}><FileText className="h-4 w-4 mr-2" />Gerar relatório PDF</Link></Button></>}
      >
        {visita.notas && <p className="text-sm mt-2 whitespace-pre-wrap">{visita.notas}</p>}
      </PageHeader>
      <FormResponses obraId={visita.obra_id} visitaId={visita.id} canWrite={canWrite} />
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-base">Ocorrências ({ocorrenciasQuery.isError ? "—" : daVisita.length})</CardTitle>
          {canWrite && <div className="flex flex-wrap gap-2">
            <OcorrenciaDialog obraId={visita.obra_id} visitaId={visita.id} />
            <AcaoDialog obraId={visita.obra_id} ocorrencias={daVisita} visitas={[visita]} visitaId={visita.id} triggerLabel="Nova acção desta visita" />
          </div>}
        </CardHeader>
        <CardContent className="space-y-2">
          {ocorrenciasQuery.isError ? <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive"><span>Não foi possível carregar as ocorrências. A lista não pode ser considerada vazia.</span><Button type="button" size="sm" variant="outline" onClick={() => void ocorrenciasQuery.refetch()} disabled={ocorrenciasQuery.isFetching}>Tentar novamente</Button></div> : !daVisita.length ? <p className="text-sm text-muted-foreground">Nenhuma ocorrência registada nesta visita.</p> : daVisita.map((o) => <OcorrenciaItem key={o.id} o={o} canWrite={canWrite} />)}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Fotos da visita</CardTitle></CardHeader>
        <CardContent><FotosGaleria visitaId={visita.id} canWrite={canWrite} /></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Documentos associados</CardTitle></CardHeader>
        <CardContent><DocumentosAssociados obraId={visita.obra_id} visitaId={visita.id} /></CardContent>
      </Card>
    </div>
  );
}

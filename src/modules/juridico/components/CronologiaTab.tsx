import { useMemo } from 'react';
import { CalendarClock, FileText, Scale, Clock, Loader2, ScrollText } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useFactos, useConclusaoEventos } from '../hooks/useFIRAC';
import { useDocumentos } from '../hooks/useDocumentos';
import { usePrazos } from '../hooks/usePrazos';
import { useActosProcessuais } from '../hooks/useActosProcessuais';

type TimelineItem = {
  id: string;
  date: string;
  dateLabel: string;
  kind: 'facto' | 'documento' | 'prazo' | 'revisao' | 'acto';
  title: string;
  detail?: string | null;
  status?: string | null;
};

function parseTimelineDate(value: string) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T12:00:00`)
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatTimelineDate(value: string) {
  const date = parseTimelineDate(value);
  return date ? new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: 'long', year: 'numeric' }).format(date) : 'Data inválida';
}

const kindLabels: Record<TimelineItem['kind'], string> = {
  facto: 'Facto',
  documento: 'Documento',
  prazo: 'Prazo',
  revisao: 'Revisão jurídica',
  acto: 'Acto processual',
};

const kindIcons = {
  facto: Scale,
  documento: FileText,
  prazo: Clock,
  revisao: CalendarClock,
  acto: ScrollText,
};

export function CronologiaTab({ processoId }: { processoId: string }) {
  const factosQuery = useFactos(processoId);
  const documentosQuery = useDocumentos(processoId);
  const prazosQuery = usePrazos(processoId);
  const eventosQuery = useConclusaoEventos(processoId);
  const actosQuery = useActosProcessuais(processoId);

  const queries = [factosQuery, documentosQuery, prazosQuery, eventosQuery, actosQuery];
  const items = useMemo(() => {
    const factos: TimelineItem[] = (factosQuery.data ?? []).map((item: any) => ({
      id: `facto-${item.id}`,
      date: item.data_facto ?? item.created_at,
      dateLabel: item.data_facto ? 'Data do acontecimento' : 'Data de registo — acontecimento sem data indicada',
      kind: 'facto',
      title: item.descricao,
      detail: item.origem,
      status: item.estado,
    }));

    const documentos: TimelineItem[] = (documentosQuery.data ?? []).map((item: any) => ({
      id: `documento-${item.id}`,
      date: item.data_documento ?? item.created_at,
      dateLabel: item.data_documento ? 'Data do documento' : 'Data de registo — data documental não indicada',
      kind: 'documento',
      title: item.nome,
      detail: item.categoria,
      status: item.versao ? `Versão ${item.versao}` : null,
    }));

    const prazos: TimelineItem[] = (prazosQuery.data ?? []).map((item: any) => ({
      id: `prazo-${item.id}`,
      date: item.data_limite,
      dateLabel: 'Data-limite',
      kind: 'prazo',
      title: item.descricao,
      detail: item.notas,
      status: item.estado,
    }));

    const revisoes: TimelineItem[] = (eventosQuery.data ?? []).map((item: any) => ({
      id: `revisao-${item.id}`,
      date: item.created_at,
      dateLabel: 'Data do registo de auditoria',
      kind: 'revisao',
      title: `Conclusão: ${item.evento.replaceAll('_', ' ')}`,
      detail: item.notas,
      status: item.estado_novo,
    }));

    const actos: TimelineItem[] = (actosQuery.data ?? []).map(item => ({
      id: `acto-${item.id}`,
      date: item.data_acto ?? item.created_at,
      dateLabel: item.data_acto ? 'Data do acto processual' : 'Data de registo — data do acto não indicada',
      kind: 'acto',
      title: `${item.tipo}: ${item.titulo}`,
      detail: item.referencia ?? item.descricao,
    }));

    return [...factos, ...documentos, ...prazos, ...revisoes, ...actos]
      .map(item => ({ ...item, parsedDate: parseTimelineDate(item.date) }))
      .sort((a, b) => (b.parsedDate?.getTime() ?? 0) - (a.parsedDate?.getTime() ?? 0));
  }, [factosQuery.data, documentosQuery.data, prazosQuery.data, eventosQuery.data, actosQuery.data]);

  if (queries.some(query => query.isLoading)) {
    return <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }

  if (queries.some(query => query.isError)) {
    return <Card><CardContent className="py-6 text-sm text-destructive">Não foi possível carregar todos os elementos da cronologia. Actualize a página; a cronologia parcial não é apresentada.</CardContent></Card>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base"><CalendarClock className="h-4 w-4" />Cronologia do processo</CardTitle>
        <p className="text-sm text-muted-foreground">Factos, documentos, actos processuais, prazos e eventos de revisão, ordenados pela data relevante. A data de registo não é apresentada como se fosse a data do acontecimento.</p>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="py-5 text-sm text-muted-foreground">Ainda não existem elementos datados para apresentar. Registe factos, documentos, actos processuais, prazos ou conclusões para iniciar a cronologia.</p>
        ) : (
          <ol className="space-y-3">
            {items.map(item => {
              const Icon = kindIcons[item.kind];
              return (
                <li key={item.id} className="relative flex gap-3 border-l pl-4 pb-3 last:pb-0">
                  <span className="absolute -left-[13px] top-0 flex h-6 w-6 items-center justify-center rounded-full border bg-background">
                    <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-muted-foreground">{formatTimelineDate(item.date)}</span>
                      <Badge variant="outline">{kindLabels[item.kind]}</Badge>
                      {item.status && <Badge variant="secondary">{item.status}</Badge>}
                    </div>
                    <p className="text-sm font-medium">{item.title}</p>
                    <p className="text-xs text-muted-foreground">{item.dateLabel}{item.detail ? ` · ${item.detail}` : ''}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <p className="mt-5 border-t pt-3 text-xs text-muted-foreground">Limitação actual: as intervenções das partes ainda não têm registo cronológico próprio. Não são inferidas a partir de outros dados.</p>
      </CardContent>
    </Card>
  );
}

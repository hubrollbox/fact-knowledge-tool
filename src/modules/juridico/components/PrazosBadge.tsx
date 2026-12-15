import { Badge } from '@/components/ui/badge';
import { Clock } from 'lucide-react';
import { differenceInCalendarDays, parseISO, startOfDay } from 'date-fns';

interface PrazosBadgeProps {
  prazos: Array<{ data_limite: string; estado: string }>;
}

export function PrazosBadge({ prazos }: PrazosBadgeProps) {
  // data_limite is a SQL date (calendar day), not a timestamp.
  const hoje = startOfDay(new Date());
  const diasAte = (data: string) => differenceInCalendarDays(parseISO(data), hoje);
  const urgentes = prazos.filter((p) => {
    if (p.estado !== 'pendente') return false;
    return diasAte(p.data_limite) <= 7;
  });

  if (urgentes.length === 0) return null;

  const maisUrgente = Math.min(...urgentes.map((p) => diasAte(p.data_limite)));
  const cor =
    maisUrgente < 3
      ? 'bg-destructive text-destructive-foreground'
      : 'bg-yellow-500 text-white';

  return (
    <Badge className={`${cor} gap-1`}>
      <Clock className="h-3 w-3" />
      {urgentes.length} prazo{urgentes.length !== 1 ? 's' : ''} urgente{urgentes.length !== 1 ? 's' : ''}
    </Badge>
  );
}

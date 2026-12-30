import type { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';

interface DashboardMetricCardProps {
  title: string;
  value: number | string;
  description: string;
  icon: ReactNode;
  loading?: boolean;
}

export function DashboardMetricCard({ title, value, description, icon, loading = false }: DashboardMetricCardProps) {
  const hasError = !loading && value === '—' && /não foi possível carregar/i.test(description);

  return (
    <Card aria-busy={loading} className="h-full min-w-0">
      <CardContent className="flex h-full items-start justify-between gap-3 p-4">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm leading-snug text-muted-foreground">{title}</p>
          {loading ? (
            <span role="status" aria-label={`A carregar: ${title}`} className="block h-8 w-16 animate-pulse rounded bg-muted" />
          ) : hasError ? (
            <div role="alert" aria-live="assertive" className="space-y-1">
              <p className="break-words text-xl font-semibold tabular-nums text-destructive sm:text-2xl">{value}</p>
              <p className="text-xs leading-relaxed text-destructive">{description}</p>
            </div>
          ) : (
            <>
              <p className="break-words text-xl font-semibold tabular-nums sm:text-2xl" aria-live="polite">
                {value}
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
            </>
          )}
        </div>
        <div className="shrink-0 rounded-md bg-muted p-2 text-muted-foreground" aria-hidden="true">{icon}</div>
      </CardContent>
    </Card>
  );
}

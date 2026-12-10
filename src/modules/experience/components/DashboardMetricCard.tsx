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
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0 space-y-1">
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="text-2xl font-semibold tabular-nums" aria-live="polite">{loading ? '—' : value}</p>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        <div className="rounded-md bg-muted p-2 text-muted-foreground" aria-hidden="true">{icon}</div>
      </CardContent>
    </Card>
  );
}

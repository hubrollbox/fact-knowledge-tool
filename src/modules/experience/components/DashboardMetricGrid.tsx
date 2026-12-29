import type { ReactNode } from 'react';

interface DashboardMetricGridProps {
  children: ReactNode;
  ariaLabel: string;
  columns?: 2 | 3;
}

export function DashboardMetricGrid({ children, ariaLabel, columns = 2 }: DashboardMetricGridProps) {
  return (
    <section aria-label={ariaLabel} className={columns === 3 ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3' : 'grid gap-3 sm:grid-cols-2'}>
      {children}
    </section>
  );
}

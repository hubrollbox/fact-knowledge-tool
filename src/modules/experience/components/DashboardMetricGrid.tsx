import type { ReactNode } from 'react';

interface DashboardMetricGridProps {
  children: ReactNode;
  ariaLabel: string;
  columns?: 2 | 3;
}

export function DashboardMetricGrid({ children, ariaLabel, columns = 2 }: DashboardMetricGridProps) {
  const columnLayout = columns === 3
    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
    : 'grid-cols-1 sm:grid-cols-2';

  return (
    <section
      aria-label={ariaLabel}
      className={`grid items-stretch gap-3 ${columnLayout}`}
    >
      {children}
    </section>
  );
}

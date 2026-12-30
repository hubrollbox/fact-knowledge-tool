import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface DashboardSectionTitleProps {
  children: ReactNode;
  level?: 2 | 3;
  className?: string;
}

export function DashboardSectionTitle({
  children,
  level = 2,
  className,
}: DashboardSectionTitleProps) {
  const Heading = level === 3 ? 'h3' : 'h2';
  const hierarchyClass = level === 3
    ? 'text-xs font-semibold tracking-wide text-muted-foreground'
    : 'text-sm font-semibold uppercase tracking-wide text-muted-foreground';

  return (
    <Heading className={cn(hierarchyClass, className)}>
      {children}
    </Heading>
  );
}

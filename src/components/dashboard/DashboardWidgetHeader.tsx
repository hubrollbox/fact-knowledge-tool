import type { ReactNode } from 'react';

interface DashboardWidgetHeaderProps {
  title: string;
  icon: ReactNode;
  trailing?: ReactNode;
}

export function DashboardWidgetHeader({ title, icon, trailing }: DashboardWidgetHeaderProps) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground" aria-hidden="true">
          {icon}
        </span>
        <h2 className="text-lg font-semibold">{title}</h2>
      </div>
      {trailing ? <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">{trailing}</div> : null}
    </div>
  );
}

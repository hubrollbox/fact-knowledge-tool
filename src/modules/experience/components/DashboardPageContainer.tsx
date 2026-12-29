import type { ReactNode } from 'react';

interface DashboardPageContainerProps {
  children: ReactNode;
  className?: string;
}

export function DashboardPageContainer({ children, className = '' }: DashboardPageContainerProps) {
  return <div className={`mx-auto w-full max-w-7xl space-y-6 ${className}`.trim()}>{children}</div>;
}

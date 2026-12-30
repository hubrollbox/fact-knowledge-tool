import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AlertCircle, Inbox } from 'lucide-react';
import type { ReactNode } from 'react';

interface QueryStateProps {
  loading?: boolean;
  error?: string | null;
  empty?: boolean;
  emptyMessage?: string;
  emptyAction?: ReactNode;
  onRetry?: () => void;
  skeletonRows?: number;
  children: ReactNode;
}

export function QueryState({
  loading,
  error,
  empty,
  emptyMessage = 'Nenhum registo encontrado.',
  emptyAction,
  onRetry,
  skeletonRows = 3,
  children,
}: QueryStateProps) {
  if (loading) {
    return (
      <div className="space-y-3" role="status" aria-label="A carregar" aria-live="polite" aria-busy="true">
        {Array.from({ length: skeletonRows }).map((_, i) => (
          <Skeleton key={i} aria-hidden="true" className="h-20 w-full" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive" role="alert">
        <AlertCircle aria-hidden="true" className="h-4 w-4" />
        <AlertTitle>Erro</AlertTitle>
        <AlertDescription className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="min-w-0 break-words">{error}</span>
          {onRetry && (
            <Button className="w-full shrink-0 sm:w-auto" size="sm" variant="outline" onClick={onRetry}>
              Tentar novamente
            </Button>
          )}
        </AlertDescription>
      </Alert>
    );
  }

  if (empty) {
    return (
      <div role="status" aria-live="polite" className="rounded-lg border-2 border-dashed border-border px-4 py-10 text-center sm:px-6 sm:py-16">
        <Inbox aria-hidden="true" className="mx-auto mb-4 h-10 w-10 text-muted-foreground sm:h-12 sm:w-12" />
        <p className="text-sm text-muted-foreground sm:text-base">{emptyMessage}</p>
        {emptyAction && <div className="mt-4">{emptyAction}</div>}
      </div>
    );
  }

  return <>{children}</>;
}

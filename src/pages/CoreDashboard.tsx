import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { Link } from 'react-router-dom';
import { Archive, ArrowUpRight, Plus, CheckSquare, Building2, BookOpen } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CoreAttentionBoard } from '@/components/dashboard/CoreAttentionBoard';
import { AppLayout } from '@/components/layout/AppLayout';
import { CountdownWidgetsBoard } from '@/components/dashboard/CountdownWidgetsBoard';
import { GlobalAdminSupportToday } from '@/components/dashboard/GlobalAdminSupportToday';

export default function CoreDashboard() {
  const { isLoading, isError, isModulesError } = useModuloActivo();
  const { canWrite } = useWorkspaceRole();

  return (
    <AppLayout>
      <div className="space-y-6">
        {isError && !isModulesError ? (
          <section role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-4">
            <h2 className="font-medium">Não foi possível carregar o espaço de trabalho</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              O dashboard não consegue confirmar os módulos e os dados deste workspace. Verifique a ligação e tente novamente.
            </p>
          </section>
        ) : isLoading ? (
          <div className="space-y-3" aria-label="A carregar o espaço de trabalho">
            <div className="h-28 animate-pulse rounded-lg bg-muted" />
            <div className="h-40 animate-pulse rounded-lg bg-muted" />
          </div>
        ) : (
          <>
            {canWrite && (
              <section aria-label="Criar rapidamente" className="flex flex-wrap gap-2">
                <Button asChild><Link to="/tarefas#nova-tarefa"><Plus className="mr-2 h-4 w-4" /><CheckSquare className="mr-2 h-4 w-4" />Nova tarefa</Link></Button>
                <Button asChild variant="outline"><Link to="/entidades#nova-entidade"><Building2 className="mr-2 h-4 w-4" />Nova entidade</Link></Button>
                <Button asChild variant="outline"><Link to="/assuntos#novo-assunto"><BookOpen className="mr-2 h-4 w-4" />Novo assunto</Link></Button>
              </section>
            )}
            <CoreAttentionBoard />
            <Card>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Archive className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-semibold">FKT Cofre</h2>
                    <p className="text-sm text-muted-foreground">Arquivo documental transversal do espaço de trabalho.</p>
                  </div>
                </div>
                <Link to="/cofre" className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  Abrir Cofre <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </CardContent>
            </Card>
            <GlobalAdminSupportToday />
            <CountdownWidgetsBoard />
          </>
        )}
      </div>
    </AppLayout>
  );
}

import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { HardHat, Loader2, ScanSearch, ShieldCheck } from 'lucide-react';

export default function CampoAndroidHome() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { workspace, activeModules, isLoading, isError, error } = useModuloActivo();
  const obrasActive = activeModules.includes('obras');
  const peritoActive = activeModules.includes('perito');
  const retryContext = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ['fkt-account-access'] }),
    queryClient.invalidateQueries({ queryKey: ['fkt-global-admin'] }),
    queryClient.invalidateQueries({ queryKey: ['workspace-context'] }),
    queryClient.invalidateQueries({ queryKey: ['workspace-modules'] }),
    queryClient.invalidateQueries({ queryKey: ['workspace-module-preference'] }),
    queryClient.invalidateQueries({ queryKey: ['workspace-work-mode'] }),
  ]);
  const peritoAssignments = useQuery({
    queryKey: ['campo-android-perito-assignment', workspace?.id, user?.id],
    enabled: !!workspace?.id && !!user?.id && peritoActive,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    queryFn: async () => {
      const { data, error } = await supabase.from('perito_inspections')
        .select('id').eq('workspace_id', workspace!.id).eq('lead_technician_id', user!.id).limit(1);
      if (error) throw error;
      return data ?? [];
    },
  });
  const obrasAssignments = useQuery({
    queryKey: ['campo-android-obras-assignment', workspace?.id, user?.id],
    enabled: !!workspace?.id && !!user?.id && obrasActive,
    refetchInterval: 30 * 1000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('obras_campo_minhas_acoes');
      if (error) throw error;
      return data ?? [];
    },
  });

  if (isLoading || (obrasActive && obrasAssignments.isLoading) || (peritoActive && peritoAssignments.isLoading)) {
    return <main className="flex min-h-[60vh] items-center justify-center px-4 text-sm text-muted-foreground">A carregar o trabalho disponível…</main>;
  }

  if (isError) {
    return <main role="alert" className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center gap-3 px-4 text-center"><p className="font-medium">Não foi possível carregar o contexto do Campo.</p><p className="text-sm text-muted-foreground">{error instanceof Error ? error.message : 'Verifique a ligação e tente novamente.'}</p><Button type="button" size="sm" variant="outline" onClick={() => void retryContext()}>Tentar novamente</Button></main>;
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl space-y-5 px-4 py-6">
      <header className="space-y-1">
        <p className="text-xs font-semibold tracking-widest text-muted-foreground">FKT · CAMPO</p>
        <h1 className="text-2xl font-bold tracking-tight">Hoje</h1>
        <p className="text-sm text-muted-foreground">A aplicação Android disponibiliza os fluxos de campo activos e autorizados. O acesso depende dos módulos activos e das permissões confirmadas pelo servidor.</p>
      </header>

      {obrasActive && obrasAssignments.isError ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-3 py-4">
            <p role="alert" className="text-sm text-destructive">Não foi possível confirmar as acções de Obras atribuídas. Esta área não será apresentada como disponível.</p>
            <Button type="button" size="sm" variant="outline" disabled={obrasAssignments.isFetching} onClick={() => void obrasAssignments.refetch()}>
              {obrasAssignments.isFetching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {obrasAssignments.isFetching ? 'A tentar novamente…' : 'Tentar novamente'}
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {obrasActive && !obrasAssignments.isError && (obrasAssignments.data?.length ?? 0) > 0 ? (
        <Link to="/obras/campo" className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 p-4">
              <span className="rounded-lg bg-primary/10 p-3"><HardHat className="h-5 w-5 text-primary" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">Obras</span>
                <span className="block text-sm text-muted-foreground">Acções de obra atribuídas</span>
              </span>
              <ShieldCheck className="h-4 w-4 shrink-0 text-muted-foreground" />
            </CardContent>
          </Card>
        </Link>
      ) : null}

      {peritoActive && peritoAssignments.isError ? (
        <Card><CardContent className="flex flex-col items-start gap-3 py-4">
          <p role="alert" className="text-sm text-destructive">Não foi possível confirmar as vistorias atribuídas. Esta área não será apresentada como disponível.</p>
          <Button type="button" size="sm" variant="outline" disabled={peritoAssignments.isFetching} onClick={() => void peritoAssignments.refetch()}>
            {peritoAssignments.isFetching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {peritoAssignments.isFetching ? 'A tentar novamente…' : 'Tentar novamente'}
          </Button>
        </CardContent></Card>
      ) : peritoActive && (peritoAssignments.data?.length ?? 0) > 0 ? (
        <Link to="/campo/perito" className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 p-4">
              <span className="rounded-lg bg-primary/10 p-3"><ShieldCheck className="h-5 w-5 text-primary" /></span>
              <span className="min-w-0 flex-1"><span className="block font-semibold">Vistorias</span><span className="block text-sm text-muted-foreground">Vistorias técnicas atribuídas</span></span>
              <ShieldCheck className="h-4 w-4 shrink-0 text-muted-foreground" />
            </CardContent>
          </Card>
        </Link>
      ) : null}

      {activeModules.includes('inspect') ? (
        <Link to="/inspect/campo" className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 p-4">
              <span className="rounded-lg bg-primary/10 p-3"><ScanSearch className="h-5 w-5 text-primary" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">Inspecção</span>
                <span className="block text-sm text-muted-foreground">Monitorizações e tarefas de higiene atribuídas</span>
              </span>
              <ShieldCheck className="h-4 w-4 shrink-0 text-muted-foreground" />
            </CardContent>
          </Card>
        </Link>
      ) : null}
    </main>
  );
}

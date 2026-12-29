import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardList, HardHat, ShieldCheck, ScanSearch } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { supabase } from '@/integrations/supabase/client';

// Perito schema is not yet included in generated Supabase types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const peritoDb = supabase as any;

const destinations = [
  { slug: 'obras', title: 'Obras', description: 'Acções de obra atribuídas', href: '/obras/campo', icon: HardHat },
  { slug: 'inspect', title: 'Inspecção', description: 'Monitorizações e tarefas de higiene atribuídas', href: '/inspect/campo', icon: ScanSearch },
  { slug: 'perito', title: 'Perito', description: 'Vistorias técnicas atribuídas', href: '/campo/perito', icon: ShieldCheck },
] as const;

export default function CampoHoje() {
  const { user } = useAuth();
  const { activeModules, isLoading, isError, error } = useModuloActivo();
  const obrasAssignments = useQuery({
    queryKey: ['campo-hoje-obras-assignment', user?.id],
    enabled: !!user?.id && !isLoading && activeModules.includes('obras'),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('obras_campo_minhas_acoes');
      if (error) throw error;
      return data ?? [];
    },
  });
  const peritoAssignments = useQuery({
    queryKey: ['campo-hoje-perito-assignment', user?.id],
    enabled: !!user?.id && !isLoading,
    queryFn: async () => {
      const { data, error } = await peritoDb.from('perito_inspections')
        .select('id')
        .eq('lead_technician_id', user!.id)
        .limit(1);
      if (error) throw error;
      return data ?? [];
    },
  });

  const available = destinations.filter((item) =>
    item.slug === 'perito'
      ? (peritoAssignments.data?.length ?? 0) > 0
      : item.slug === 'obras'
        ? activeModules.includes('obras') && (obrasAssignments.data?.length ?? 0) > 0
        : activeModules.includes(item.slug),
  );

  if (isLoading || peritoAssignments.isLoading || obrasAssignments.isLoading) {
    return <main className="mx-auto flex min-h-[60vh] max-w-2xl items-center justify-center px-4 text-sm text-muted-foreground">A carregar o trabalho disponível…</main>;
  }

  if (isError) {
    return <main role="alert" className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center gap-3 px-4 text-center"><p className="font-medium">Não foi possível carregar o contexto do FKT Campo.</p><p className="text-sm text-muted-foreground">{error instanceof Error ? error.message : 'Verifique a ligação e tente novamente.'}</p><button type="button" className="text-sm font-medium underline" onClick={() => window.location.reload()}>Tentar novamente</button></main>;
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl space-y-5 px-4 py-6">
      <header className="space-y-1">
        <p className="text-xs font-semibold tracking-widest text-muted-foreground">FKT · CAMPO</p>
        <h1 className="text-2xl font-bold tracking-tight">Hoje</h1>
        <p className="text-sm text-muted-foreground">Aceda ao trabalho dos módulos activos. Cada módulo apresenta apenas os registos que o servidor autoriza para a sua conta.</p>
      </header>

      {obrasAssignments.isError ? (
        <Card><CardContent className="space-y-2 py-4 text-sm"><p className="text-destructive">Não foi possível confirmar as acções de Obras atribuídas. Esta área não será apresentada como disponível.</p><button type="button" className="font-medium underline" disabled={obrasAssignments.isFetching} onClick={() => void obrasAssignments.refetch()}>{obrasAssignments.isFetching ? 'A tentar novamente…' : 'Tentar novamente'}</button></CardContent></Card>
      ) : null}

      {peritoAssignments.isError ? (
        <Card><CardContent className="space-y-2 py-4 text-sm"><p className="text-destructive">Não foi possível confirmar as atribuições de Perito. Essa área não será apresentada como disponível.</p><button type="button" className="font-medium underline" disabled={peritoAssignments.isFetching} onClick={() => void peritoAssignments.refetch()}>{peritoAssignments.isFetching ? 'A tentar novamente…' : 'Tentar novamente'}</button></CardContent></Card>
      ) : null}

      {available.length === 0 && !obrasAssignments.isError && !peritoAssignments.isError ? (
        <Card><CardContent className="space-y-2 py-8 text-center">
          <ClipboardList className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="font-medium">Não existem áreas de Campo disponíveis</p>
          <p className="text-sm text-muted-foreground">É necessário ter um módulo operacional activo ou uma vistoria atribuída à sua conta.</p>
        </CardContent></Card>
      ) : (
        <section aria-label="Módulos disponíveis em Campo" className="space-y-3">
          {available.map(({ slug, title, description, href, icon: Icon }) => (
            <Link key={slug} to={href} className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Card className="transition-colors hover:border-primary/50">
                <CardContent className="flex items-center gap-3 p-4">
                  <span className="rounded-lg bg-primary/10 p-3"><Icon className="h-5 w-5 text-primary" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{title}</span>
                    <span className="block text-sm text-muted-foreground">{description}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </CardContent>
              </Card>
            </Link>
          ))}
        </section>
      )}
    </main>
  );
}

import { Link } from 'react-router-dom';
import { ArrowUpRight, Layers } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { modulos } from '@/data/modulos';

export function ActiveModuleDashboardCards() {
  const { activeModules, isModulesError } = useModuloActivo();
  const active = modulos.filter(module => activeModules.includes(module.slug));

  if (isModulesError || active.length === 0) return null;

  return (
    <section className="space-y-3" aria-label="Módulos activos">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Módulos activos</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {active.map(module => (
          <Link key={module.slug} to={module.rotaPrincipal} className="group block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
            <Card className="h-full transition-colors group-hover:border-primary/50">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Layers className="h-4 w-4 shrink-0 text-muted-foreground" />
                  {module.nome}
                  <ArrowUpRight className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{module.descricao}</p>
                <span className="mt-3 inline-block text-xs font-medium text-primary">Abrir módulo</span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  );
}

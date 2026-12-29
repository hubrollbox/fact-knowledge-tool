import { Link } from 'react-router-dom';
import { ArrowUpRight, Building2, BriefcaseBusiness, CarFront, ClipboardCheck, Dog, Layers, ShieldCheck } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { supabase } from '@/integrations/supabase/client';
import { modulos } from '@/data/modulos';
import { DashboardSectionTitle } from '@/modules/experience/components/DashboardSectionTitle';

type ModuleMetrics = {
  primaryLabel: string;
  primaryValue: number;
  secondaryLabel: string;
  secondaryValue: number;
  unavailable?: boolean;
  notConfigured?: boolean;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Queries aggregate module tables whose generated client types differ by module.
const db = supabase as any;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Shared helper receives Supabase count queries from separate module schemas.
async function countRows(query: any): Promise<number> {
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

function useModuleMetrics(slug: string, workspaceId?: string) {
  return useQuery<ModuleMetrics>({
    queryKey: ['core-module-operational-metrics', workspaceId, slug],
    enabled: !!workspaceId,
    staleTime: 60_000,
    queryFn: async () => {
      if (!workspaceId) throw new Error('Workspace não seleccionado.');

      switch (slug) {
        case 'obras': {
          const [works, openOccurrences] = await Promise.all([
            countRows(db.from('obras').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId)),
            countRows(db.from('obras_ocorrencias').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).neq('estado', 'resolvida')),
          ]);
          return { primaryLabel: 'Obras registadas', primaryValue: works, secondaryLabel: 'Ocorrências por resolver', secondaryValue: openOccurrences };
        }
        case 'juridico': {
          const [processes, deadlines] = await Promise.all([
            countRows(db.from('juridico_processos').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId)),
            countRows(db.from('juridico_prazos').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('estado', 'pendente')),
          ]);
          return { primaryLabel: 'Processos', primaryValue: processes, secondaryLabel: 'Prazos pendentes', secondaryValue: deadlines };
        }
        case 'canil': {
          const [animals, clinicalFollowUps] = await Promise.all([
            countRows(db.from('canil_animais').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('activo', true)),
            countRows(db.from('canil_registos_clinicos').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('estado_acompanhamento', 'pending')),
          ]);
          return { primaryLabel: 'Animais activos', primaryValue: animals, secondaryLabel: 'Acompanhamentos pendentes', secondaryValue: clinicalFollowUps };
        }
        case 'perito': {
          const [activeCases, reviewCases] = await Promise.all([
            countRows(db.from('perito_cases').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).in('status', ['open', 'in_progress'])),
            countRows(db.from('perito_cases').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('status', 'under_review')),
          ]);
          return { primaryLabel: 'Processos em curso', primaryValue: activeCases, secondaryLabel: 'Em revisão', secondaryValue: reviewCases };
        }
        case 'compliance': {
          const [activeTreatments, drafts] = await Promise.all([
            countRows(db.from('compliance_treatments').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('status', 'active')),
            countRows(db.from('compliance_treatments').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('status', 'draft')),
          ]);
          return { primaryLabel: 'Tratamentos activos', primaryValue: activeTreatments, secondaryLabel: 'Rascunhos', secondaryValue: drafts };
        }
        case 'fleet': {
          const [{ data: canView, error: viewError }, { data: canManage, error: manageError }] = await Promise.all([
            db.rpc('fkt_fleet_can', { _workspace_id: workspaceId, _capability: 'view_fleet' }),
            db.rpc('fkt_fleet_can', { _workspace_id: workspaceId, _capability: 'manage_fleet' }),
          ]);
          if (viewError) throw viewError;
          if (manageError) throw manageError;
          if (canView !== true && canManage !== true) {
            return { primaryLabel: 'Dados operacionais', primaryValue: 0, secondaryLabel: 'Acesso', secondaryValue: 0, unavailable: true };
          }
          const [assets, maintenancePlans] = await Promise.all([
            countRows(db.from('fleet_assets').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId)),
            countRows(db.from('fleet_maintenance_plans').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId)),
          ]);
          return { primaryLabel: 'Activos registados', primaryValue: assets, secondaryLabel: 'Planos de manutenção', secondaryValue: maintenancePlans };
        }
        case 'inspect': {
          const { data: organisation, error } = await db.from('inspect_organisations')
            .select('id').eq('workspace_id', workspaceId).maybeSingle();
          if (error) throw error;
          if (!organisation) {
            return { primaryLabel: 'Estabelecimentos', primaryValue: 0, secondaryLabel: 'Clientes', secondaryValue: 0, notConfigured: true };
          }
          const [establishments, clients] = await Promise.all([
            countRows(db.from('inspect_establishments').select('id', { count: 'exact', head: true }).eq('inspect_organisation_id', organisation.id)),
            countRows(db.from('inspect_clients').select('id', { count: 'exact', head: true }).eq('inspect_organisation_id', organisation.id)),
          ]);
          return { primaryLabel: 'Estabelecimentos', primaryValue: establishments, secondaryLabel: 'Clientes', secondaryValue: clients };
        }
        default:
          throw new Error('Ainda não existe uma fonte operacional configurada para este módulo.');
      }
    },
  });
}

function ModuleOperationalCard({ module, workspaceId }: { module: (typeof modulos)[number]; workspaceId?: string }) {
  const { data, isLoading, isError, isFetching, refetch } = useModuleMetrics(module.slug, workspaceId);
  const Icon = module.slug === 'obras' ? Building2
    : module.slug === 'juridico' ? BriefcaseBusiness
    : module.slug === 'canil' ? Dog
    : module.slug === 'perito' ? ClipboardCheck
    : module.slug === 'compliance' ? ShieldCheck
    : module.slug === 'fleet' ? CarFront : Layers;

  return (
    <div className="flex h-full flex-col gap-2">
      <Link to={module.rotaPrincipal} className="group block flex-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
      <Card className="h-full transition-colors group-hover:border-primary/50">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
            {module.nome}
            <ArrowUpRight className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground" role="status">A carregar dados do módulo…</p>
          ) : isError ? (
            <p className="text-sm text-destructive" role="alert">Não foi possível consultar os dados deste módulo.</p>
          ) : data?.unavailable ? (
            <p className="text-sm text-muted-foreground">Sem permissões para consultar os dados operacionais.</p>
          ) : data?.notConfigured ? (
            <p className="text-sm text-muted-foreground">O módulo ainda não tem uma organização configurada.</p>
          ) : data ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <p className="text-2xl font-semibold tabular-nums">{data.primaryValue}</p>
                <p className="text-xs text-muted-foreground">{data.primaryLabel}</p>
              </div>
              <div className="min-w-0">
                <p className="text-2xl font-semibold tabular-nums">{data.secondaryValue}</p>
                <p className="text-xs text-muted-foreground">{data.secondaryLabel}</p>
              </div>
            </div>
          ) : null}
          <span className="mt-3 inline-block text-xs font-medium text-primary">Abrir módulo</span>
        </CardContent>
      </Card>
      </Link>
      {isError && (
        <button
          type="button"
          className="self-start text-xs font-medium underline underline-offset-4 disabled:opacity-50"
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          {isFetching ? 'A tentar novamente…' : 'Tentar novamente'}
        </button>
      )}
    </div>
  );
}

export function ActiveModuleDashboardCards() {
  const { workspace, activeModules, isModulesError, isLoading, refetchModules } = useModuloActivo();
  const active = modulos.filter(module => activeModules.includes(module.slug));

  if (isLoading) {
    return <section className="space-y-3" aria-label="Módulos activos"><DashboardSectionTitle>Actividade dos módulos</DashboardSectionTitle><p className="text-sm text-muted-foreground" role="status">A carregar módulos activos…</p></section>;
  }
  if (isModulesError) {
    return (
      <section className="space-y-3" aria-label="Módulos activos">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Actividade dos módulos</h2>
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 p-4">
          <p className="text-sm text-destructive">Não foi possível confirmar os módulos activos. Os indicadores operacionais não estão disponíveis.</p>
          <button type="button" className="text-sm font-medium underline underline-offset-4 disabled:opacity-50" onClick={() => void refetchModules()} disabled={isLoading}>
            Tentar novamente
          </button>
        </div>
      </section>
    );
  }
  if (active.length === 0) return null;

  return (
    <section className="space-y-3" aria-label="Actividade dos módulos">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Actividade dos módulos</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {active.map(module => <ModuleOperationalCard key={module.slug} module={module} workspaceId={workspace?.id} />)}
      </div>
    </section>
  );
}

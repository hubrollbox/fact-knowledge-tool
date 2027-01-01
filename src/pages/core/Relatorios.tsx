import { ClipboardCheck, FileText, HardHat, Scale, Wallet, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { ModuloSlug } from '@/types/modulos';

type ReportEntry = {
  slug: ModuloSlug;
  title: string;
  description: string;
  origin: string;
  href: string;
  action: string;
};

const moduleReports: ReportEntry[] = [
  {
    slug: 'obras',
    title: 'Relatórios de obra',
    description: 'Diário da obra, visita, orçamento, medição e execução. Cada relatório é gerado a partir do respectivo registo.',
    origin: 'Obras · dentro de cada obra, visita, orçamento ou registo de medição/execução',
    href: '/obras',
    action: 'Abrir Obras',
  },
  {
    slug: 'inspect',
    title: 'Relatórios de auditoria',
    description: 'Relatório PDF associado a uma submissão de auditoria. A geração e a consulta dependem da auditoria e das permissões atribuídas.',
    origin: 'Inspecção · Auditorias',
    href: '/inspect/auditorias',
    action: 'Abrir Auditorias',
  },
  {
    slug: 'juridico',
    title: 'Relatórios FIRAC',
    description: 'Relatório de análise FIRAC associado a um processo jurídico; não é um relatório transversal do Core.',
    origin: 'Jurídico · dentro de cada processo',
    href: '/juridico',
    action: 'Abrir Jurídico',
  },
];

export default function Relatorios() {
  const { activeModules, isModulesError } = useModuloActivo();
  const availableReports = moduleReports.filter(item => activeModules.includes(item.slug));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relatórios"
        description="Acesso aos relatórios e exportações existentes no FKT. Cada relatório mantém-se ligado ao registo e ao módulo que lhe dão origem."
      />

      <section className="space-y-3" aria-labelledby="relatorios-core-title">
        <div>
          <h2 id="relatorios-core-title" className="text-base font-semibold">Core · Tesouraria</h2>
          <p className="text-sm text-muted-foreground">Exportação operacional dos dados financeiros carregados no workspace.</p>
        </div>
        <Card>
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div className="min-w-0 space-y-1">
                <p className="font-medium">Relatório da Tesouraria (CSV)</p>
                <p className="text-sm text-muted-foreground">Inclui contas, movimentos, compromissos e previsão operacional. A exportação está disponível a utilizadores Owner.</p>
                <p className="text-xs text-muted-foreground">Tesouraria · Banco e documentos</p>
              </div>
            </div>
            <Button asChild size="sm" variant="outline" className="shrink-0">
              <Link to="/finance?tab=banco">Abrir exportação <ArrowUpRight className="ml-2 h-4 w-4" /></Link>
            </Button>
          </CardContent>
        </Card>
      </section>

      <section className="space-y-3" aria-labelledby="relatorios-modulos-title">
        <div>
          <h2 id="relatorios-modulos-title" className="text-base font-semibold">Relatórios dos módulos</h2>
          <p className="text-sm text-muted-foreground">Só são apresentados módulos activos que já têm um percurso de relatório identificado. A emissão continua sujeita às permissões do módulo e do registo.</p>
        </div>

        {isModulesError ? (
          <p role="alert" className="rounded-lg border border-destructive/40 p-4 text-sm text-muted-foreground">
            Não foi possível confirmar os módulos activos. Os relatórios dos módulos ficam ocultos até ser possível validar essa informação.
          </p>
        ) : availableReports.length === 0 ? (
          <Card><CardContent className="p-4 text-sm text-muted-foreground">Não existem relatórios de módulos activos identificados para esta organização.</CardContent></Card>
        ) : (
          <div className="divide-y rounded-lg border">
            {availableReports.map(item => (
              <div key={item.slug} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  {item.slug === 'obras' ? <HardHat className="mt-0.5 h-5 w-5 shrink-0 text-primary" /> : item.slug === 'inspect' ? <ClipboardCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" /> : <Scale className="mt-0.5 h-5 w-5 shrink-0 text-primary" />}
                  <div className="min-w-0 space-y-1">
                    <p className="font-medium">{item.title}</p>
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                    <p className="text-xs text-muted-foreground">{item.origin}</p>
                  </div>
                </div>
                <Button asChild size="sm" variant="outline" className="shrink-0">
                  <Link to={item.href}>{item.action} <ArrowUpRight className="ml-2 h-4 w-4" /></Link>
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="text-xs text-muted-foreground">
        Esta página organiza acessos; não cria relatórios genéricos nem duplica a lógica dos módulos. Os formatos e a emissão disponíveis são os que cada área disponibiliza efectivamente.
      </p>
    </div>
  );
}

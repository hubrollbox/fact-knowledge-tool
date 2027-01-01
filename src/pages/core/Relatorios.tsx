import { FileText, Printer, Scale, HardHat, ClipboardCheck, ClipboardList, Dog, ShieldCheck, CarFront, Wallet, ChartNoAxesCombined, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

type ReportArea = {
  slug: string;
  title: string;
  description: string;
  href: string;
  icon: React.ElementType;
  actions: string;
};

const moduleReports: ReportArea[] = [
  { slug: 'obras', title: 'Obras', description: 'Relatórios de diário, orçamento, visita, medição e execução, associados a cada obra.', href: '/obras', icon: HardHat, actions: 'Abrir obra e seleccionar o relatório' },
  { slug: 'inspect', title: 'Inspecção', description: 'Relatórios de auditoria, rastreabilidade e registos operacionais de inspecção.', href: '/inspect', icon: ClipboardCheck, actions: 'Abrir auditorias ou rastreabilidade' },
  { slug: 'juridico', title: 'Jurídico', description: 'Relatórios FIRAC consolidados ou por questão, associados a cada processo jurídico.', href: '/juridico', icon: Scale, actions: 'Abrir processo e gerar FIRAC' },
  { slug: 'perito', title: 'Vistoria', description: 'Registos e documentação de vistorias e processos de peritagem.', href: '/perito', icon: ClipboardList, actions: 'Abrir processo de vistoria' },
  { slug: 'canil', title: 'Veterinária', description: 'Informação operacional e registos do módulo de Veterinária.', href: '/canil', icon: Dog, actions: 'Abrir área de trabalho' },
  { slug: 'compliance', title: 'Conformidade', description: 'Registos e informação de conformidade da organização.', href: '/compliance', icon: ShieldCheck, actions: 'Abrir área de trabalho' },
  { slug: 'fleet', title: 'Frotas', description: 'Informação de viaturas, afectações, contratos, operação e manutenção.', href: '/fleet', icon: CarFront, actions: 'Abrir área de trabalho' },
];

export default function Relatorios() {
  const { activeModules, isModulesError } = useModuloActivo();
  const availableReports = moduleReports.filter(item => activeModules.includes(item.slug));

  return (
    <div className="space-y-6">
      <PageHeader title="Relatórios" description="Acesso central aos relatórios transversais do Core e aos relatórios dos módulos activos." />
      <section aria-labelledby="relatorios-core-title" className="space-y-3">
        <div>
          <h2 id="relatorios-core-title" className="text-lg font-semibold">Core</h2>
          <p className="text-sm text-muted-foreground">Relatórios transversais à organização e aos serviços comuns.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-start gap-3 space-y-0">
              <ChartNoAxesCombined className="mt-1 h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle className="text-base">Análise e indicadores</CardTitle>
                <CardDescription>Consultar a área de análise e indicadores globais disponíveis.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" size="sm"><Link to="/analytics">Abrir análise <ArrowUpRight className="ml-2 h-4 w-4" /></Link></Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-start gap-3 space-y-0">
              <Wallet className="mt-1 h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle className="text-base">Tesouraria</CardTitle>
                <CardDescription>Consultar movimentos e informação financeira transversal do Core.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" size="sm"><Link to="/finance">Abrir Tesouraria <ArrowUpRight className="ml-2 h-4 w-4" /></Link></Button>
            </CardContent>
          </Card>
        </div>
      </section>

      <section aria-labelledby="relatorios-modulos-title" className="space-y-3">
        <div>
          <h2 id="relatorios-modulos-title" className="text-lg font-semibold">Relatórios dos módulos</h2>
          <p className="text-sm text-muted-foreground">São apresentados apenas os módulos activos nesta organização. Os dados e operações continuam sujeitos às permissões atribuídas.</p>
        </div>
        {isModulesError ? (
          <p role="alert" className="rounded-lg border border-destructive/40 p-4 text-sm text-muted-foreground">Não foi possível confirmar os módulos activos. A lista de relatórios não é apresentada para evitar mostrar opções incorrectas.</p>
        ) : availableReports.length === 0 ? (
          <Card><CardContent className="p-5 text-sm text-muted-foreground">Não existem módulos activos com áreas de relatório.</CardContent></Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {availableReports.map(item => (
              <Card key={item.slug}>
                <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                  <item.icon className="mt-1 h-5 w-5 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-base">{item.title}</CardTitle>
                      <Badge variant="secondary">Activo</Badge>
                    </div>
                    <CardDescription>{item.description}</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-muted-foreground">{item.actions}</span>
                  <Button asChild size="sm" variant="outline"><Link to={item.href}>Abrir módulo <ArrowUpRight className="ml-2 h-4 w-4" /></Link></Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <div className="rounded-lg border bg-muted/30 p-4 text-sm text-muted-foreground">
        <div className="flex items-start gap-2"><Printer className="mt-0.5 h-4 w-4 shrink-0" /><p>Os relatórios específicos são gerados no respectivo módulo, junto dos registos a que dizem respeito. Quando o relatório disponibiliza impressão, pode imprimir numa impressora ou escolher «Guardar como PDF» no diálogo de impressão. Os formatos de exportação adicionais dependem de cada relatório.</p></div>
      </div>
    </div>
  );
}

import { BookOpen, ArrowRight, HardHat, ClipboardCheck, Scale, ClipboardList, Dog, ShieldCheck, CarFront } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { getModulo } from '@/data/modulos';

const modules = {
  obras: { title: 'Obras', description: 'Gestão e acompanhamento técnico de obras, actividades e evidências.', intro: 'A área de Obras organiza a informação e o acompanhamento da execução. Seleccione abaixo a operação que pretende realizar.', icon: HardHat, links: [{ title: 'Painel de obras', description: 'Consultar obras e aceder aos respectivos processos.', href: '/obras' }, { title: 'Fila de acções', description: 'Acompanhar acções e trabalho pendente.', href: '/orientacao-modulo/obras/acoes' }, { title: 'Modelos de formulários', description: 'Consultar e gerir modelos de registo.', href: '/orientacao-modulo/obras/formularios' }] },
  inspect: { title: 'Inspecção', description: 'Gestão de inspecções, auditorias, controlos e rastreabilidade.', intro: 'A Inspecção reúne os processos de controlo e verificação. Escolha a área de trabalho adequada.', icon: ClipboardCheck, links: [{ title: 'Painel de inspecção', description: 'Aceder à visão geral e aos processos.', href: '/inspect' }, { title: 'Auditorias', description: 'Consultar e gerir auditorias.', href: '/orientacao-modulo/inspect/auditorias' }, { title: 'Não conformidades', description: 'Acompanhar ocorrências e acções correctivas.', href: '/orientacao-modulo/inspect/nao-conformidades' }, { title: 'Rastreabilidade', description: 'Consultar registos de rastreabilidade.', href: '/orientacao-modulo/inspect/rastreabilidade' }, { title: 'Recepção', description: 'Registar e acompanhar recepções.', href: '/orientacao-modulo/inspect/recepcao' }, { title: 'Transformação', description: 'Registar operações de transformação.', href: '/orientacao-modulo/inspect/transformacao' }, { title: 'Campo', description: 'Executar operações de inspecção no terreno.', href: '/orientacao-modulo/inspect/campo' }] },
  juridico: { title: 'Jurídico', description: 'Organização e acompanhamento de processos jurídicos.', intro: 'A área Jurídica centraliza os processos e a documentação associada.', icon: Scale, links: [{ title: 'Processos jurídicos', description: 'Consultar e gerir processos.', href: '/juridico' }] },
  perito: { title: 'Vistoria', description: 'Gestão de processos, imóveis e vistorias técnicas.', intro: 'A área de Vistoria permite acompanhar processos e o histórico de imóveis.', icon: ClipboardList, links: [{ title: 'Processos de vistoria', description: 'Consultar e gerir processos.', href: '/perito' }, { title: 'Imóveis', description: 'Consultar o cadastro e o histórico dos imóveis.', href: '/orientacao-modulo/perito/imoveis' }] },
  canil: { title: 'Veterinária', description: 'Gestão de animais, ocupação, reprodução e actividade diária.', intro: 'A área de Veterinária organiza os registos e operações do estabelecimento.', icon: Dog, links: [{ title: 'Painel de veterinária', description: 'Aceder à visão geral.', href: '/canil' }, { title: 'Agenda', description: 'Consultar a actividade diária.', href: '/orientacao-modulo/canil/agenda' }, { title: 'Ocupação', description: 'Acompanhar ocupação.', href: '/orientacao-modulo/canil/ocupacao' }, { title: 'Ninhadas', description: 'Consultar ninhadas e registos associados.', href: '/orientacao-modulo/canil/ninhadas' }, { title: 'Reprodução', description: 'Acompanhar registos de reprodução.', href: '/orientacao-modulo/canil/reproducao' }] },
  compliance: { title: 'Conformidade', description: 'Gestão de actividades e registos de conformidade.', intro: 'A área de Conformidade apoia a organização e o acompanhamento das actividades de tratamento e dos respectivos registos.', icon: ShieldCheck, links: [{ title: 'Painel de conformidade', description: 'Consultar e gerir actividades de conformidade.', href: '/compliance' }] },
  fleet: { title: 'Frotas', description: 'Gestão de viaturas, activos, pessoas, contratos e operação.', intro: 'A área de Frotas reúne os registos e a operação da frota. As opções disponíveis dependem das permissões atribuídas.', icon: CarFront, links: [{ title: 'Painel de frotas', description: 'Consultar a visão geral da frota.', href: '/fleet' }, { title: 'Viaturas e activos', description: 'Consultar os activos da frota.', href: '/orientacao-modulo/fleet/assets' }, { title: 'Pessoas e afectações', description: 'Consultar pessoas e afectações.', href: '/orientacao-modulo/fleet/people' }, { title: 'Operação e histórico', description: 'Consultar a actividade e o histórico.', href: '/orientacao-modulo/fleet/operations' }, { title: 'Manutenção', description: 'Consultar a manutenção.', href: '/orientacao-modulo/fleet/maintenance' }, { title: 'Contratos', description: 'Consultar contratos.', href: '/orientacao-modulo/fleet/contracts' }, { title: 'Economia e Tesouraria', description: 'Consultar informação económica.', href: '/orientacao-modulo/fleet/finance' }, { title: 'Importações e fontes', description: 'Consultar opções de importação e fontes de dados.', href: '/orientacao-modulo/fleet/imports' }, { title: 'Portal do Motorista', description: 'Gerir o acesso ao contexto do motorista.', href: '/fleet/portal' }] },
} as const;

const areas: Record<string, { title: string; description: string; destination: string }> = {
  'obras-acoes': { title: 'Fila de acções', description: 'Consulte e acompanhe as acções registadas.', destination: '/obras/acoes' },
  'obras-formularios': { title: 'Modelos de formulários', description: 'Consulte e mantenha os modelos utilizados nos registos de obra.', destination: '/obras/formularios' },
  'inspect-auditorias': { title: 'Auditorias', description: 'Planeie e acompanhe auditorias e respectivos registos.', destination: '/inspect/auditorias' },
  'inspect-nao-conformidades': { title: 'Não conformidades', description: 'Registe e acompanhe não conformidades e acções associadas.', destination: '/inspect/nao-conformidades' },
  'inspect-rastreabilidade': { title: 'Rastreabilidade', description: 'Consulte os registos de rastreabilidade disponíveis.', destination: '/inspect/rastreabilidade' },
  'inspect-recepcao': { title: 'Recepção', description: 'Acompanhe os registos e operações de recepção.', destination: '/inspect/recepcao' },
  'inspect-transformacao': { title: 'Transformação', description: 'Consulte e registe operações de transformação.', destination: '/inspect/transformacao' },
  'inspect-campo': { title: 'Campo', description: 'Aceda às operações de inspecção realizadas no terreno.', destination: '/inspect/campo' },
  'canil-agenda': { title: 'Agenda', description: 'Consulte a actividade diária e os compromissos do estabelecimento.', destination: '/canil/agenda' },
  'canil-ocupacao': { title: 'Ocupação', description: 'Consulte a ocupação e a disponibilidade registada.', destination: '/canil/ocupacao' },
  'canil-ninhadas': { title: 'Ninhadas', description: 'Consulte e acompanhe os registos de ninhadas.', destination: '/canil/ninhadas' },
  'canil-reproducao': { title: 'Reprodução', description: 'Consulte os registos e o acompanhamento da reprodução.', destination: '/canil/reproducao' },
  'fleet-assets': { title: 'Viaturas e activos', description: 'Consulte os activos registados na frota.', destination: '/fleet/assets' },
  'fleet-people': { title: 'Pessoas e afectações', description: 'Consulte pessoas e respectivas afectações à frota.', destination: '/fleet/people' },
  'fleet-operations': { title: 'Operação e histórico', description: 'Consulte os registos de operação e o histórico da frota.', destination: '/fleet/operations' },
  'fleet-maintenance': { title: 'Manutenção', description: 'Consulte e acompanhe os registos de manutenção.', destination: '/fleet/maintenance' },
  'fleet-contracts': { title: 'Contratos', description: 'Consulte os contratos associados à frota.', destination: '/fleet/contracts' },
  'fleet-imports': { title: 'Importações e fontes', description: 'Consulte as opções de importação e as fontes de dados.', destination: '/fleet/imports' },
  'fleet-finance': { title: 'Economia e Tesouraria', description: 'Consulte a informação económica associada à frota.', destination: '/fleet/finance' },
  'perito-imoveis': { title: 'Imóveis', description: 'Consulte o cadastro dos imóveis e o histórico de vistorias associado a cada imóvel.', destination: '/perito/imoveis' },
};

export default function ModuleOrientationPage({ slug, area }: { slug: string; area?: string }) {
  const page = modules[slug as keyof typeof modules];
  const areaPage = area ? areas[slug + '-' + area] : undefined;
  if (!page) return null;
  const Icon = page.icon;
  const moduleDetails = getModulo(slug);
  if (areaPage) return <div className="space-y-6"><PageHeader title={areaPage.title} description={areaPage.description} /><div className="space-y-3"><div className="flex items-center gap-2"><BookOpen className="h-5 w-5" /><h2 className="font-semibold">Como funciona</h2></div><p className="text-sm text-muted-foreground">Siga este passo para consultar ou registar informação. As operações disponíveis dependem das permissões atribuídas no espaço de trabalho.</p><Link to={areaPage.destination} className="flex items-center gap-3 rounded-lg border p-4 text-sm font-medium transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">1</span><span className="flex-1">Abrir {areaPage.title}</span><ArrowRight className="h-4 w-4 text-muted-foreground" /></Link></div></div>;
  return <div className="space-y-6">
    <PageHeader title={page.title} description={page.description} />
    <section aria-label="Como funciona" className="space-y-2">
      <div className="flex items-center gap-2"><BookOpen className="h-5 w-5" /><h2 className="font-semibold">Como funciona</h2></div>
      <p className="text-sm text-muted-foreground">{page.intro}</p>
    </section>
    <section aria-label={`Áreas de ${page.title}`} className="divide-y rounded-lg border">
      {page.links.map((item, index) => <Link key={item.href} to={item.href} className="flex items-center gap-3 p-4 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">{index + 1}</span>
        <Icon className="h-5 w-5 shrink-0 text-primary" />
        <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{item.title}</span><span className="mt-1 block text-sm text-muted-foreground">{item.description}</span></span>
        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </Link>)}
    </section>
    {moduleDetails?.fluxo && moduleDetails.fluxo.length > 0 && <section aria-label={`Percurso de utilização de ${page.title}`} className="space-y-3">
      <h2 className="font-semibold">Percurso de utilização</h2>
      <ol className="divide-y rounded-lg border">
        {moduleDetails.fluxo.map((step, index) => <li key={step.titulo} className="flex items-start gap-3 p-4">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">{index + 1}</span>
          <span><span className="block text-sm font-medium">{step.titulo}</span><span className="mt-1 block text-sm text-muted-foreground">{step.descricao}</span></span>
        </li>)}
      </ol>
    </section>}
  </div>;
}

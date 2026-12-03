import { PublicHeader } from '@/components/layout/PublicHeader';
import { Link } from 'react-router-dom';
import { ArrowRight, Boxes, FolderKanban, ShieldCheck, Network, FileText, Dog, HardHat, ClipboardCheck, ClipboardSearch } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Footer } from '@/components/layout/Footer';

const principles = [
  {
    icon: FolderKanban,
    title: 'Um workspace principal',
    description: 'Cada conta trabalha num espaço de trabalho central, com a sua equipa e informação organizada.',
  },
  {
    icon: Boxes,
    title: 'Módulos especializados',
    description: 'O FKT reúne módulos distintos. Cada um responde às necessidades próprias da sua área.',
  },
  {
    icon: ShieldCheck,
    title: 'Acesso e permissões',
    description: 'A informação é disponibilizada de acordo com as permissões atribuídas a cada membro.',
  },
  {
    icon: Network,
    title: 'Estrutura e rastreabilidade',
    description: 'Registos, documentos, decisões e ações mantêm-se ligados ao respetivo contexto.',
  },
];

const modules = [
  {
    name: 'FKT Works',
    status: 'Piloto prioritário · validação operacional pendente',
    description: 'Organiza obras, visitas, Diário de obra e ocorrências, ligando fotografias e observações à análise, às decisões e às ações de fiscalização.',
    problem: 'Evita perder o contexto entre o registo no terreno e o seguimento no escritório.',
    icon: HardHat,
    themeClass: 'fkt-works-theme',
    href: '/modulos/obras',
  },
  {
    name: 'FKT Lex',
    status: 'Em preparação',
    description: 'Estrutura dossiers jurídicos com partes, factos, questões, fontes, documentos, prazos e análise FIRAC, preservando a ligação entre evidência e conclusão.',
    problem: 'Ajuda a perceber em que factos e fontes assenta cada análise e decisão.',
    icon: FileText,
    themeClass: 'fkt-lex-theme',
    href: '/modulos/juridico',
  },
  {
    name: 'FKT Vet',
    status: 'Em preparação',
    description: 'Reúne identificação, microchip, documentos e histórico sanitário por animal, articulando ninhadas, agenda, tarefas e alojamento.',
    problem: 'Reduz a fragmentação do historial de cada animal entre registos e documentos.',
    icon: Dog,
    themeClass: 'fkt-vet-theme',
    href: '/modulos/canil',
  },
  {
    name: 'FKT Inspect',
    status: 'Próximo MVP · em preparação',
    description: 'Âmbito previsto para relacionar o plano HACCP com temperaturas, higienização, receção de mercadorias, lotes, rastreabilidade, validades, desvios e ações corretivas.',
    problem: 'Procura reduzir a dispersão dos registos HACCP e facilitar o acompanhamento dos desvios e responsáveis.',
    icon: ClipboardCheck,
    themeClass: 'fkt-inspect-theme',
    href: '/modulos/inspect',
  },
  {
    name: 'FKT Perito',
    status: 'Em preparação',
    description: 'Prepara a organização de processos e vistorias técnicas imobiliárias, ligando observações, evidências, medições e relatórios.',
    problem: 'Procura manter o contexto entre o que é observado no imóvel, a evidência recolhida e a análise técnica.',
    icon: ClipboardSearch,
    themeClass: 'fkt-perito-theme',
    href: '/modulos/perito',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />

      <main className="flex-1">
        <section className="px-6 py-24 md:py-36">
          <div className="max-w-4xl mx-auto text-center space-y-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border text-xs text-muted-foreground">
              <ShieldCheck className="h-3 w-3" />
              Uma plataforma. Diferentes áreas de trabalho.
            </div>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight leading-tight">
              Factos organizados.
              <br />
              <span className="text-muted-foreground">Conhecimento estruturado.</span>
              <br />
              Decisões com contexto.
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
              O FKT é uma plataforma modular que ajuda profissionais e equipas a organizar informação, relacionar registos com as respetivas evidências e acompanhar decisões e ações. O Core fornece a base comum; cada módulo responde às necessidades de uma área de trabalho.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <a href="#modulos">Explorar módulos <ArrowRight className="h-4 w-4 ml-2" /></a>
              </Button>
              <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
                <a href="#core">Conhecer o FKT Core</a>
              </Button>
            </div>
          </div>
        </section>

        <section id="core" className="border-t border-border bg-secondary/30 px-6 py-20 md:py-24">
          <div className="max-w-6xl mx-auto space-y-12">
            <div className="max-w-3xl mx-auto text-center space-y-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">A plataforma</p>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight">O FKT Core</h2>
              <p className="text-muted-foreground leading-relaxed">
                O FKT Core é a estrutura comum da plataforma: organiza a conta e o workspace principal, gere os acessos e dá suporte aos módulos. Cada módulo mantém os seus próprios processos e dados, sem os misturar com os das restantes áreas.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {principles.map(({ icon: Icon, title, description }) => (
                <article key={title} className="rounded-lg border border-border bg-card p-6">
                  <div className="inline-flex items-center justify-center h-10 w-10 rounded-md bg-primary text-primary-foreground mb-4">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold mb-2">{title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="px-6 py-20 md:py-24">
          <div className="max-w-4xl mx-auto text-center space-y-5">
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Uma experiência comum, com módulos independentes</h2>
            <p className="text-muted-foreground leading-relaxed">
              Cada conta utiliza um workspace principal e tem um módulo ativo de cada vez. É possível mudar o módulo ativo, mas os dados e os processos específicos de cada área mantêm-se separados. A disponibilidade depende do estado de cada módulo e das permissões atribuídas.
            </p>
          </div>
        </section>

        <section id="modulos" className="border-t border-border bg-secondary/30 px-6 py-20 md:py-24">
          <div className="max-w-6xl mx-auto space-y-10">
            <div className="text-center space-y-3">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Áreas de aplicação</p>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Módulos FKT</h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Cada módulo responde a necessidades próprias e organiza informação, processos e decisões de acordo com a sua área de actividade.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {modules.map(({ name, status, description, problem, icon: Icon, href, themeClass }) => (
                <article key={name} className={`flex flex-col rounded-lg border border-border bg-card p-6 ${themeClass}`}>
                  <div className="inline-flex items-center justify-center h-10 w-10 rounded-md bg-primary text-primary-foreground mb-4">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold">{name}</h3>
                  <p className="text-xs font-medium text-muted-foreground mt-1">{status}</p>
                  <p className="text-sm text-muted-foreground leading-relaxed mt-2">{description}</p>
                  <p className="text-xs text-muted-foreground leading-relaxed mt-2 flex-1">{problem}</p>
                  <Button asChild variant="outline" className="mt-5 w-full">
                    <Link to={href}>Conhecer módulo <ArrowRight className="h-4 w-4 ml-2" /></Link>
                  </Button>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="px-6 py-20 md:py-24">
          <div className="max-w-3xl mx-auto text-center space-y-5">
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Uma base. Diferentes formas de trabalhar.</h2>
            <p className="text-muted-foreground leading-relaxed">
              O FKT procura reduzir a dispersão da informação e preservar o contexto que permite compreender, acompanhar e rever o trabalho realizado. O detalhe de cada processo pertence ao módulo correspondente.
            </p>
            <Button asChild size="lg">
              <Link to="/modulos">Ver todos os módulos <ArrowRight className="h-4 w-4 ml-2" /></Link>
            </Button>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

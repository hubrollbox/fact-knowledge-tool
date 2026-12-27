import { Link } from 'react-router-dom';
import { useEffect } from 'react';
import { setPublicPageMetadata } from '@/lib/seo';
import { ArrowRight, Check } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { getContactoMailto } from '@/constants/contactos';
import { getModuloPublicoPath, modulosPublicos } from '@/data/catalogoPublico';
import { ModuloEstadoPublico } from '@/components/modulos/ModuloEstadoPublico';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const coreBenefits = [
  'Gestão de espaços de trabalho, membros e permissões',
  'Entidades, projectos e assuntos relacionados',
  'Tarefas, agenda e acompanhamento da actividade',
  'Tesouraria integrada na plataforma',
  'Base comum para utilizar módulos especializados',
];

const plans = [
  {
    name: 'Solo',
    monthlyPrice: '19 €',
    annualPrice: '190 €',
    users: '1 utilizador',
    workspaces: '1 workspace',
    storage: '5 GB',
    audience: 'Para profissionais independentes',
    description: 'Uma utilização individual, simples e organizada, com foco na execução do trabalho.',
    points: [
      'Enquadramento para actividade individual',
      'Utilização transversal da plataforma',
      'Módulos especializados contratados à parte',
    ],
  },
  {
    name: 'Pro',
    monthlyPrice: '59 €',
    annualPrice: '590 €',
    users: 'Até 5 utilizadores',
    workspaces: 'Até 3 workspaces',
    storage: '50 GB',
    audience: 'Para equipas e PME',
    description: 'Colaboração, gestão de membros e acompanhamento da actividade de uma equipa.',
    points: [
      'Enquadramento para trabalho em equipa',
      'Papéis, permissões e colaboração',
      'Módulos especializados contratados à parte',
    ],
  },
  {
    name: 'Enterprise',
    monthlyPrice: 'Desde 199 €',
    annualPrice: 'Desde 1 990 €',
    users: 'Desde 10 utilizadores',
    workspaces: 'Definidos por contrato',
    storage: 'Definido por contrato',
    audience: 'Para organizações',
    description: 'Uma solução enquadrada nas necessidades operacionais e de governação da organização.',
    points: [
      'Levantamento de necessidades e desenho da solução',
      'Configuração enquadrada na proposta contratada',
      'Integrações e suporte mediante acordo',
    ],
  },
];

const founderBenefits = [
  '3 meses gratuitos na subscrição base',
  'Depois, 50% de desconto na subscrição base',
  'Desconto mantido enquanto essa subscrição se mantiver activa, sem interrupção',
];

export default function PrecosUtilizacao() {
  useEffect(() => {
    setPublicPageMetadata(
      'Planos e preços FKT — Core gratuito, Solo, Pro e Enterprise',
      'Conheça o FKT Core gratuito, os planos transversais Solo, Pro e Enterprise, os módulos add-on e os complementos disponíveis ou em preparação.',
    );
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="px-6 py-16 md:py-24">
          <div className="mx-auto max-w-4xl space-y-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Planos e preços</p>
            <h1 className="text-4xl font-bold tracking-tight md:text-6xl">Uma plataforma. O plano certo. Os módulos de que precisa.</h1>
            <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground">
              O FKT começa com uma base gratuita. Escolha depois o nível de utilização adequado à sua actividade e acrescente apenas os módulos e complementos de que necessita.
            </p>
            <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
              <Button asChild size="lg">
                <Link to="/login?mode=register">Criar conta gratuita <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/aplicacoes">Conhecer os módulos</Link>
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">Sem período experimental e sem conversão automática para um plano pago.</p>
          </div>
        </section>

        <section className="px-6 pb-16">
          <div className="mx-auto max-w-6xl">
            <div className="grid gap-6 rounded-2xl border border-primary/20 bg-card p-6 md:grid-cols-[0.85fr_1.15fr] md:items-center md:p-10">
              <div className="space-y-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Incluído para começar</p>
                <h2 className="text-3xl font-bold tracking-tight">FKT Core</h2>
                <p className="text-2xl font-semibold">Gratuito</p>
                <p className="leading-relaxed text-muted-foreground">
                  A base transversal da plataforma. Pode utilizar o Core sem contratar qualquer módulo especializado.
                </p>
                <Button asChild>
                  <Link to="/login?mode=register">Começar gratuitamente <ArrowRight className="ml-2 h-4 w-4" /></Link>
                </Button>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2">
                {coreBenefits.map((item) => (
                  <li key={item} className="flex gap-3 rounded-lg bg-secondary/50 p-4 text-sm leading-5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="mx-auto mt-4 max-w-4xl text-center text-sm leading-6 text-muted-foreground">
              O FKT Core inclui a Tesouraria e o serviço documental transversal FKT Cofre. A disponibilidade de operações documentais específicas depende dos percursos e integrações já validados.
            </p>
          </div>
        </section>

        <section className="border-y border-border bg-secondary/20 px-6 py-16">
          <div className="mx-auto max-w-6xl space-y-8">
            <div className="mx-auto max-w-3xl space-y-3 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Subscrição base</p>
              <h2 className="text-3xl font-bold tracking-tight">Três níveis. Uma só plataforma.</h2>
              <p className="leading-relaxed text-muted-foreground">
                Solo, Pro e Enterprise são planos transversais. Definem o enquadramento de utilização, colaboração, gestão e suporte — não correspondem a módulos diferentes.
              </p>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {plans.map((plan) => (
                <Card key={plan.name} className="flex h-full flex-col">
                  <CardHeader className="space-y-3">
                    <CardTitle className="text-2xl">{plan.name}</CardTitle>
                    <p className="text-sm font-medium text-foreground">{plan.audience}</p>
                    <p className="text-sm leading-6 text-muted-foreground">{plan.description}</p>
                    <div className="border-t border-border pt-4">
                      <p className="text-3xl font-bold tracking-tight">{plan.monthlyPrice}<span className="ml-1 text-sm font-normal text-muted-foreground">/ mês</span></p>
                      <p className="mt-1 text-sm text-muted-foreground">{plan.annualPrice} / ano</p>
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col justify-between gap-6">
                    <ul className="space-y-3">
                      <li className="flex gap-2 text-sm leading-5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{plan.users}</span></li>
                      <li className="flex gap-2 text-sm leading-5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{plan.workspaces}</span></li>
                      <li className="flex gap-2 text-sm leading-5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{plan.storage} de armazenamento base</span></li>
                      {plan.points.map((point) => (
                        <li key={point} className="flex gap-2 text-sm leading-5 text-muted-foreground">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                    <a
                      href={getContactoMailto(`Informação sobre o plano ${plan.name} — FKT`)}
                      className="inline-flex items-center text-sm font-semibold text-primary hover:underline"
                    >
                      Pedir informação <ArrowRight className="ml-2 h-4 w-4" />
                    </a>
                  </CardContent>
                </Card>
              ))}
            </div>
            <div className="mx-auto max-w-3xl space-y-2 text-center text-sm text-muted-foreground">
              <p>Os preços apresentados são mensais. Na modalidade anual, paga o equivalente a 10 mensalidades (2 meses sem cobrança).</p>
              <p>Valores sem IVA; acresce IVA à taxa legal em vigor. O plano Enterprise é ajustado às necessidades e ao âmbito contratado.</p>
              <p>Os módulos especializados são add-ons e têm contratação e preço próprios.</p>
            </div>
          </div>
        </section>

        <section className="px-6 py-16">
          <div className="mx-auto max-w-6xl space-y-8">
            <div className="mx-auto max-w-3xl space-y-3 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Módulos especializados</p>
              <h2 className="text-3xl font-bold tracking-tight">Acrescente apenas as ferramentas de que precisa.</h2>
              <p className="leading-relaxed text-muted-foreground">
                Todos os módulos especializados são add-ons à subscrição base. Contrata apenas os módulos relevantes para a sua actividade, quando estiverem disponíveis.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {modulosPublicos.map((module) => (
                <Link key={module.slug} to={getModuloPublicoPath(module.slug)} className="group">
                  <Card className="h-full transition-colors group-hover:border-primary/40">
                    <CardHeader className="space-y-3 pb-2">
                      <CardTitle className="text-lg">{module.nome}</CardTitle>
                      <ModuloEstadoPublico modulo={module} />
                    </CardHeader>
                    <CardContent className="flex flex-col justify-between gap-4 text-sm leading-6 text-muted-foreground">
                      <p>{module.tagline ?? module.descricao}</p>
                      <span className="inline-flex items-center font-medium text-foreground">
                        Conhecer módulo <ArrowRight className="ml-2 h-4 w-4" />
                      </span>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
            <p className="text-center text-sm text-muted-foreground">
              A página de cada módulo identifica o seu âmbito e o estado de disponibilidade. A apresentação no catálogo não significa que esteja operacional ou aberto a contratação.
            </p>
          </div>
        </section>

        <section className="border-y border-border bg-secondary/20 px-6 py-16">
          <div className="mx-auto max-w-5xl space-y-8">
            <div className="mx-auto max-w-3xl space-y-3 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Complementos</p>
              <h2 className="text-3xl font-bold tracking-tight">Capacidade e integrações, quando precisar.</h2>
              <p className="leading-relaxed text-muted-foreground">
                Os complementos não substituem o plano base nem os módulos. Acrescentam capacidades ou serviços específicos.
              </p>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Armazenamento adicional</CardTitle>
                  <p className="text-sm leading-6 text-muted-foreground">
                    A capacidade do FKT Cofre é partilhada pelo workspace e utilizada pelas aplicações e módulos autorizados. Pode ser reforçada através de um add-on, independentemente do plano.
                  </p>
                </CardHeader>
                <CardContent>
                  <p className="text-sm font-medium">A capacidade base depende do plano: Solo 5 GB; Pro 50 GB; Enterprise por contrato. Capacidade adicional: preço a definir.</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Google e iCloud</CardTitle>
                  <p className="text-sm leading-6 text-muted-foreground">
                    Integrações previstas como complementos gratuitos. Encontram-se em desenvolvimento e ainda não estão disponíveis para utilização.
                  </p>
                </CardHeader>
                <CardContent>
                  <p className="text-sm font-medium">Sem custo previsto; disponibilidade por anunciar.</p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        <section className="px-6 py-16">
          <div className="mx-auto max-w-5xl">
            <div className="grid gap-8 rounded-2xl border border-border bg-card p-6 md:grid-cols-[1fr_1fr] md:items-center md:p-10">
              <div className="space-y-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Condição para os primeiros clientes</p>
                <h2 className="text-3xl font-bold tracking-tight">Programa Fundador</h2>
                <p className="text-muted-foreground">Uma condição especial limitada aos primeiros 20 clientes elegíveis.</p>
                <Button asChild variant="outline">
                  <Link to="/precos/programa-fundador">Consultar condições <ArrowRight className="ml-2 h-4 w-4" /></Link>
                </Button>
              </div>
              <div className="space-y-4">
                {founderBenefits.map((item) => (
                  <div key={item} className="flex gap-3 text-sm leading-6">
                    <Check className="mt-1 h-4 w-4 shrink-0 text-primary" />
                    <span>{item}</span>
                  </div>
                ))}
                <p className="border-t border-border pt-4 text-sm leading-6 text-muted-foreground">
                  O benefício aplica-se apenas à subscrição base Solo, Pro ou Enterprise. Não abrange módulos, armazenamento ou outros complementos. A elegibilidade e as condições contratuais têm de ser formalizadas; manifestar interesse não reserva uma vaga nem activa um desconto.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-secondary/20 px-6 py-16">
          <div className="mx-auto max-w-3xl space-y-6">
            <div className="space-y-2 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Perguntas frequentes</p>
              <h2 className="text-3xl font-bold tracking-tight">Como funciona a contratação?</h2>
            </div>
            <div className="divide-y divide-border rounded-xl border border-border bg-card">
              <details className="p-5">
                <summary className="cursor-pointer font-medium">Tenho de pagar para utilizar o FKT Core?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Não. O FKT Core é gratuito e pode ser utilizado sem contratar módulos especializados.</p>
              </details>
              <details className="p-5">
                <summary className="cursor-pointer font-medium">Como funciona o pagamento anual?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">A modalidade anual corresponde ao pagamento de 10 mensalidades, ficando 2 mensalidades sem cobrança.</p>
              </details>
              <details className="p-5">
                <summary className="cursor-pointer font-medium">Os preços incluem IVA?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Não. Aos valores apresentados acresce IVA à taxa legal em vigor.</p>
              </details>
              <details className="p-5">
                <summary className="cursor-pointer font-medium">O plano inclui módulos especializados?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Não. Solo, Pro e Enterprise são a subscrição base. Cada módulo especializado é contratado separadamente, como add-on, quando estiver disponível.</p>
              </details>
              <details className="p-5">
                <summary className="cursor-pointer font-medium">Posso comprar armazenamento adicional em qualquer plano?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Sim. O armazenamento adicional é associado ao workspace e partilhado pelos módulos e aplicações autorizados desse espaço de trabalho.</p>
              </details>
              <details className="p-5">
                <summary className="cursor-pointer font-medium">Quanto custa o armazenamento adicional?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">O armazenamento adicional pode ser contratado em qualquer plano e é partilhado pelo workspace. Os escalões e preços deste complemento serão anunciados antes da contratação.</p>
              </details>
            </div>
            <div className="space-y-3 text-center">
              <h3 className="text-xl font-semibold">Precisa de esclarecer a solução adequada?</h3>
              <p className="text-sm text-muted-foreground">Descreva a sua actividade e peça informação comercial à equipa FKT.</p>
              <Button asChild>
                <a href={getContactoMailto('Pedido de informação comercial FKT')}>Falar com a equipa FKT <ArrowRight className="ml-2 h-4 w-4" /></a>
              </Button>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

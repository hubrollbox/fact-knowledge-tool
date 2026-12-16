import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { getContactoMailto } from '@/constants/contactos';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const plans = [
  {
    name: 'Solo',
    audience: 'Para profissionais individuais',
    description: 'Para quem trabalha individualmente e precisa de ferramentas claras para organizar e executar o seu trabalho.',
    details: 'Utilização individual, experiência simples e directa e capacidades adequadas ao trabalho autónomo.',
    price: '19 €', period: '/ mês', limits: '1 utilizador · 1 workspace · 5 GB',
    support: 'Apoio geral e suporte por email.',
  },
  {
    name: 'Pro',
    audience: 'Para profissionais em equipa, empresas e PME',
    description: 'Para equipas que precisam de colaborar, distribuir responsabilidades e acompanhar a actividade.',
    details: 'Gestão de membros, papéis e permissões, colaboração e acompanhamento da actividade.',
    price: '59 €', period: '/ mês', limits: 'Até 5 utilizadores · até 3 workspaces · 50 GB',
    support: 'Suporte prioritário por email.',
  },
  {
    name: 'Enterprise',
    audience: 'Para organizações de maior dimensão',
    description: 'Para organizações com necessidades operacionais, técnicas ou de governação específicas.',
    details: 'Gestão organizacional, múltiplas equipas, configuração acompanhada e suporte especializado acordado.',
    price: 'Desde 199 €', period: '/ mês', limits: 'A partir de 10 utilizadores · workspaces e armazenamento definidos em contrato',
    support: 'Suporte, configuração e condições definidos contratualmente.',
  },
];

const moduleAddons = [
  { slug: 'obras', name: 'Works', description: 'Gestão e acompanhamento de trabalhos e obras.' },
  { slug: 'inspect', name: 'Inspect', description: 'Processos de inspecção, controlo e conformidade operacional.' },
  { slug: 'perito', name: 'Perito', description: 'Ferramentas especializadas para actividade pericial.' },
  { slug: 'juridico', name: 'Lex', description: 'Apoio a processos de análise e trabalho jurídico.' },
  { slug: 'vet', name: 'Vet', description: 'Ferramentas especializadas para actividade veterinária.' },
  { slug: 'compliance', name: 'Compliance', description: 'Organização e acompanhamento de obrigações de conformidade.' },
];

const moduleThemeClasses: Record<string, string> = {
  obras: 'fkt-works-theme', inspect: 'fkt-inspect-theme', perito: 'fkt-perito-theme',
  juridico: 'fkt-lex-theme', vet: 'fkt-vet-theme', compliance: 'fkt-compliance-theme',
};

const plannedAddons = [
  { name: 'Capacidade adicional', description: 'Possibilidade de ampliar limites de utilização ou de membros, quando aplicável.' },
  { name: 'Armazenamento adicional', description: 'Capacidade suplementar para ficheiros e evidências.' },
  { name: 'Relatórios e análise avançada', description: 'Funcionalidades adicionais de análise e exportação.' },
  { name: 'Automatizações', description: 'Regras e fluxos automáticos para tarefas repetitivas.' },
  { name: 'Integrações externas', description: 'Ligações a serviços de terceiros, sujeitas a avaliação técnica e de segurança.' },
  { name: 'Serviços especializados', description: 'Implementação acompanhada, configuração específica e suporte adicional, mediante acordo.' },
];

export default function PrecosUtilizacao() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="px-6 py-20 md:py-24">
          <div className="mx-auto max-w-4xl space-y-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">FKT · Planos e utilização</p>
            <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Comece pelo FKT Core gratuito. Acrescente especialização quando precisar.</h1>
            <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground">
              O FKT Core constitui a base comum para organizar e acompanhar o trabalho. O acesso inicial é gratuito durante 12 meses, contados a partir da conclusão da configuração inicial do workspace. Após esse período, a continuidade depende de existir pelo menos um módulo especializado operacional activo no workspace ou de uma prorrogação administrativa válida. Quando a actividade exige processos especializados, podem ser acrescentados módulos e serviços adequados à organização.
            </p>
            <p className="mx-auto max-w-3xl leading-relaxed text-muted-foreground">
              O acesso inicial ao FKT Core é gratuito durante 12 meses, contados a partir da conclusão da configuração inicial do workspace. Após esse período, a continuidade do acesso depende de existir pelo menos um módulo especializado operacional activo no workspace ou de uma prorrogação administrativa válida.
            </p>
          </div>
        </section>

        <section className="px-6 pb-16">
          <div className="mx-auto grid max-w-6xl gap-5 md:grid-cols-3">
            {plans.map((plan) => (
              <Card key={plan.name} className="h-full">
                <CardHeader className="space-y-3">
                  <CardTitle className="text-2xl">{plan.name}</CardTitle>
                  <p className="text-sm font-medium text-foreground">{plan.audience}</p>
                  <p className="text-sm leading-6 text-muted-foreground">{plan.description}</p>
                </CardHeader>
                <CardContent className="space-y-4 text-sm leading-6 text-muted-foreground">
                  <div className="space-y-1">
                    <p className="text-3xl font-bold tracking-tight text-foreground">{plan.price}<span className="ml-1 text-sm font-normal text-muted-foreground">{plan.period}</span></p>
                    <p className="text-xs text-muted-foreground">Acresce IVA à taxa legal aplicável. Facturação mensal.</p>
                  </div>
                  <p>{plan.details}</p>
                  <p className="font-medium text-foreground">Limites incluídos</p><p>{plan.limits}</p>
                  <p className="font-medium text-foreground">Suporte</p><p>{plan.support}</p>
                  <Button asChild className="w-full">
                    <a href={getContactoMailto(`Pedido de proposta FKT — ${plan.name}`)}>
                      Pedir proposta <ArrowRight className="ml-2 h-4 w-4" />
                    </a>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section className="border-y border-border bg-secondary/30 px-6 py-16">
          <div className="mx-auto max-w-4xl space-y-5 text-center">
            <h2 className="text-2xl font-bold tracking-tight">Uma base gratuita. Especialização à medida.</h2>
            <p className="leading-relaxed text-muted-foreground">
              O acesso inicial ao FKT Core é gratuito durante 12 meses, nos termos indicados nesta página. Solo, Pro e Enterprise são níveis comerciais transversais propostos; os módulos especializados são subscrições adicionais e não estão automaticamente incluídos nesses níveis. Os serviços de implementação e adaptação são orçamentados separadamente.
            </p>
            <p className="leading-relaxed text-muted-foreground">
              A activação dos módulos especializados depende de pedido e aprovação administrativa; a respectiva subscrição é independente do nível Solo, Pro ou Enterprise. O Finance é uma capacidade do FKT Core: não é um módulo comercial, não é um add-on e não exige compra nem pedido de activação comercial. O acesso efectivo depende da versão tecnicamente disponibilizada e das permissões do workspace.
            </p>
            <Button asChild variant="outline"><Link to="/modulos">Conhecer os módulos FKT <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          </div>
        </section>

        <section className="border-b border-border px-6 py-14">
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight">Finance faz parte do FKT Core</h2>
              <p className="leading-relaxed text-muted-foreground">
                O Finance é uma capacidade transversal do Core, não um módulo especializado nem um add-on pago. A primeira versão contempla contas Banco/Caixa/Outra, compromissos em aberto, movimentos manuais e transferências internas, com permissões por workspace.
              </p>
              <p className="leading-relaxed text-muted-foreground">
                Esta versão não inclui importação de extratos bancários, reconciliação bancária, Open Banking nem emissão de facturas ou documentos fiscais. A área é disponibilizada nos workspaces em que a versão esteja tecnicamente activa; o acesso respeita o Owner e as permissões financeiras atribuídas. Não existe activação comercial separada.
              </p>
            </div>
          </div>
        </section>

        <section className="px-6 py-16">
          <div className="mx-auto max-w-6xl space-y-7">
            <div className="mx-auto max-w-3xl space-y-3 text-center">
              <h2 className="text-2xl font-bold tracking-tight">Módulos especializados</h2>
              <p className="leading-relaxed text-muted-foreground">Cada módulo é uma subscrição adicional ao plano transversal e é contratado separadamente. O pedido é avaliado antes da activação; os preços e limites de cada módulo são comunicados antes da contratação.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {moduleAddons.map((addon) => (
                <Card key={addon.slug} className={`border-primary/20 bg-primary/[0.035] transition-colors hover:bg-primary/[0.07] ${moduleThemeClasses[addon.slug]}`}>
                  <CardHeader className="pb-2"><CardTitle className="text-lg text-primary">{addon.name}</CardTitle></CardHeader>
                  <CardContent className="text-sm leading-6 text-muted-foreground">{addon.description}</CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="px-6 py-16">
          <div className="mx-auto max-w-6xl space-y-7">
            <div className="mx-auto max-w-3xl space-y-3 text-center">
              <h2 className="text-2xl font-bold tracking-tight">Outros add-ons previstos</h2>
              <p className="leading-relaxed text-muted-foreground">A oferta poderá crescer com capacidades complementares. Os itens abaixo são propostas de evolução, não funcionalidades actualmente disponíveis nem preços aprovados.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {plannedAddons.map((addon) => (
                <Card key={addon.name}>
                  <CardHeader className="pb-2"><CardTitle className="text-lg">{addon.name}</CardTitle></CardHeader>
                  <CardContent className="text-sm leading-6 text-muted-foreground">{addon.description}</CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-border px-6 py-16">
          <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>O FKT Core é a base comum</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                <p>O acesso inicial ao FKT Core é gratuito durante 12 meses, contados a partir da conclusão da configuração inicial do workspace. Após esse período, a continuidade depende de existir pelo menos um módulo especializado operacional activo no workspace ou de uma prorrogação administrativa válida. O Core assegura a base comum da plataforma. No espaço de trabalho, o dashboard reúne tarefas partilhadas, contagens decrescentes e pendências dos módulos activos a que o utilizador tem acesso.</p>
                <p>O acesso inicial ao Core é gratuito durante 12 meses, a partir da conclusão da configuração inicial do workspace. A criação de conta exige confirmação do endereço de email. A continuidade após esse período depende de existir pelo menos um módulo especializado operacional activo no workspace ou de uma prorrogação administrativa válida. A activação dos módulos especializados é tratada separadamente.</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Adaptação e serviços especializados</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                <p>A configuração normal disponível no produto faz parte da utilização. Necessidades específicas podem ser avaliadas e acordadas com o cliente.</p>
                <p>Desenvolvimento adicional, integrações específicas, implementação e suporte especializado dependem de análise de viabilidade, âmbito, orçamento e acordo.</p>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="border-t border-border px-6 py-16">
          <div className="mx-auto max-w-3xl space-y-4 text-center">
            <h2 className="text-2xl font-bold tracking-tight">Preços e condições</h2>
            <p className="leading-relaxed text-muted-foreground">
              Os valores apresentados para Solo, Pro e Enterprise constituem uma proposta comercial para validação. Os módulos especializados e serviços adicionais têm preços próprios, comunicados antes da contratação. Os valores apresentados não incluem IVA.
            </p>
            <p className="text-sm text-muted-foreground">A proposta prevê pagamento mensal ou anual (10 mensalidades por ano, equivalente a 2 meses de desconto). O cancelamento produz efeitos no fim do período pago. A exportação dos dados está disponível durante a subscrição e prevê-se uma janela de 30 dias após o cancelamento. Estes termos carecem de aprovação antes da publicação. Não existe checkout nem cobrança automática na V1.</p>
            <Button asChild>
              <a href={getContactoMailto("Pedido de condições comerciais FKT")}>Solicitar condições comerciais <ArrowRight className="ml-2 h-4 w-4" /></a>
            </Button>
          </div>
        </section>

        <section className="px-6 py-16">
          <div className="mx-auto max-w-3xl space-y-6">
            <div className="text-center space-y-2">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Informação prática</p>
              <h2 className="text-2xl font-bold tracking-tight">Perguntas frequentes</h2>
            </div>
            <div className="divide-y divide-border rounded-lg border border-border">
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Qual é a diferença entre Solo, Pro e Enterprise?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Solo inclui 1 utilizador, 1 workspace e 5 GB; Pro inclui até 5 utilizadores, até 3 workspaces e 50 GB; Enterprise parte de 10 utilizadores, com workspaces e armazenamento definidos em contrato. Os planos são transversais e não incluem automaticamente módulos especializados.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">O que inclui o Finance na primeira versão?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">O Finance integra o FKT Core e inclui contas Banco/Caixa/Outra, compromissos em aberto, movimentos manuais e transferências internas, com permissões por workspace. Não inclui, nesta versão, importação de extratos, reconciliação bancária, Open Banking nem emissão de documentos fiscais.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Tenho de contratar ou pedir a activação do Finance?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Não. O Finance não é um add-on nem exige activação comercial separada. A disponibilidade técnica depende da versão activa no workspace e o acesso depende das permissões financeiras aplicáveis.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como contrato os módulos?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Os módulos são especializações opcionais do FKT Core. Pode solicitar apenas os módulos de que necessita. Na versão atual, a ativação depende de pedido e aprovação administrativa.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">O FKT Core tem uma subscrição própria?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">O acesso inicial ao FKT Core é gratuito durante 12 meses, nos termos indicados nesta página. Solo, Pro e Enterprise são níveis comerciais transversais propostos; cada módulo especializado é subscrito separadamente. O preço e os limites de cada módulo são comunicados antes da contratação.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Que outros add-ons poderão existir?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Estão em avaliação capacidades adicionais, armazenamento, relatórios avançados, automatizações, integrações externas e serviços especializados. A sua disponibilização e preço dependerão de definição e aprovação próprias.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Os preços já estão disponíveis?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">A proposta apresenta Solo a 19 €/mês, Pro a 59 €/mês e Enterprise desde 199 €/mês, acrescendo IVA. O plano anual prevê 10 mensalidades. Os valores e condições só serão definitivos após aprovação comercial.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">A criação de conta implica pagamento?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Não é exigido pagamento para iniciar a utilização do FKT Core. O acesso inicial é gratuito durante 12 meses, contados a partir da conclusão da configuração inicial do workspace. Após esse período, a continuidade depende de existir pelo menos um módulo especializado operacional activo no workspace ou de uma prorrogação administrativa válida. A activação dos módulos especializados é tratada separadamente, mediante pedido e aprovação. Não existe checkout nem cobrança automática nesta versão.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como são tratados os meus dados e onde obtenho ajuda?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">O tratamento de dados está descrito na <Link to="/privacidade" className="underline underline-offset-2">Política de Privacidade</Link>. Para instruções de utilização e apoio, consulte <Link to="/ajuda-suporte" className="underline underline-offset-2">Ajuda e Suporte</Link>.</p>
              </details>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

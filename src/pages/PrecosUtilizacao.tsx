import { Link } from 'react-router-dom';
import { useEffect } from 'react';
import { setPublicPageMetadata } from '@/lib/seo';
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
    support: 'Apoio geral e suporte por email.',
  },
  {
    name: 'Pro',
    audience: 'Para profissionais em equipa, empresas e PME',
    description: 'Para equipas que precisam de colaborar, distribuir responsabilidades e acompanhar a actividade.',
    details: 'Gestão de membros, papéis e permissões, colaboração e acompanhamento da actividade.',
    support: 'Suporte prioritário por email.',
  },
  {
    name: 'Enterprise',
    audience: 'Para organizações de maior dimensão',
    description: 'Para organizações com necessidades operacionais, técnicas ou de governação específicas.',
    details: 'Gestão organizacional, múltiplas equipas, configuração acompanhada e suporte especializado acordado.',
    support: 'Suporte, configuração e condições definidos contratualmente.',
  },
];

const moduleAddons = [
  { slug: 'obras', name: 'FKT Obras', description: 'Gestão e acompanhamento de trabalhos e obras.' },
  { slug: 'inspect', name: 'FKT Inspeção', description: 'Processos de inspecção, controlo e conformidade operacional.' },
  { slug: 'perito', name: 'FKT Vistoria', description: 'Ferramentas especializadas para actividade pericial.' },
  { slug: 'juridico', name: 'FKT Jurídico', description: 'Apoio a processos de análise e trabalho jurídico.' },
  { slug: 'vet', name: 'FKT Veterinária', description: 'Ferramentas especializadas para actividade veterinária.' },
  { slug: 'compliance', name: 'FKT Conformidade', description: 'Organização e acompanhamento de obrigações de conformidade.' },
  { slug: 'fleet', name: 'FKT Frotas', description: 'Gestão de activos, pessoas, afectações, contratos, eventos e manutenção de frotas. Em preparação para testes controlados; ainda não disponível para contratação.' },
];

const moduleThemeClasses: Record<string, string> = {
  obras: 'fkt-works-theme', inspect: 'fkt-inspect-theme', perito: 'fkt-perito-theme',
  juridico: 'fkt-lex-theme', vet: 'fkt-vet-theme', compliance: 'fkt-compliance-theme', fleet: 'fkt-fleet-theme',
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
  useEffect(() => {
    setPublicPageMetadata('Planos e utilização FKT — Core gratuito durante 12 meses e módulos', 'Conheça o período inicial de 12 meses de utilização gratuita do FKT Core, os níveis comerciais previstos e os módulos especializados. Preços e condições são apresentados antes de qualquer contratação.');
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="px-6 py-20 md:py-24">
          <div className="mx-auto max-w-4xl space-y-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">FKT · Planos e utilização</p>
            <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Comece pelo FKT Core. 12 meses de utilização gratuita.</h1>
            <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground">
              O FKT Core permite organizar e acompanhar o trabalho durante um período inicial de 12 meses sem custos. Após esse período, a continuidade depende das condições aplicáveis e de eventual extensão autorizada pelo Administrador Global. Quando a actividade exige processos especializados, podem ser acrescentados módulos e serviços, de acordo com a disponibilidade e as condições comunicadas.
            </p>
            <p className="mx-auto max-w-3xl leading-relaxed text-muted-foreground">
              O período inicial de utilização gratuita do FKT Core é de 12 meses. A continuidade após esse período depende das condições aplicáveis e de eventual extensão autorizada pelo Administrador Global.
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
                  <p>{plan.details}</p>
                  <p className="font-medium text-foreground">Condições comerciais</p>
                  <p>Preço, limites e condições serão apresentados em proposta antes de qualquer contratação.</p>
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
            <h2 className="text-2xl font-bold tracking-tight">12 meses de Core. Especialização à medida.</h2>
            <p className="leading-relaxed text-muted-foreground">
              O FKT Core inclui um período inicial de 12 meses sem custos. A continuidade após esse período depende das condições aplicáveis e de eventual extensão autorizada pelo Administrador Global. Solo, Pro e Enterprise são níveis comerciais transversais; os módulos especializados são add-ons contratados separadamente. Os preços, limites e condições comerciais ainda estão por definir e serão comunicados antes da contratação.
            </p>
            <p className="leading-relaxed text-muted-foreground">
              A activação dos módulos especializados depende de pedido e aprovação administrativa; a respectiva subscrição é independente do nível Solo, Pro ou Enterprise. O Tesouraria é uma capacidade do FKT Core: não é um módulo comercial, não é um add-on e não exige compra nem pedido de activação comercial. O acesso efectivo depende da versão tecnicamente disponibilizada e das permissões do workspace.
            </p>
            <Button asChild variant="outline"><Link to="/modulos">Conhecer os módulos FKT <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          </div>
        </section>

        <section className="border-b border-border px-6 py-14">
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight">Tesouraria faz parte do FKT Core</h2>
              <p className="leading-relaxed text-muted-foreground">
                O Tesouraria é uma capacidade transversal do Core, não um módulo especializado nem um add-on pago. A primeira versão contempla contas Banco/Caixa/Outra, compromissos em aberto, movimentos manuais e transferências internas, com permissões por workspace.
              </p>
              <p className="leading-relaxed text-muted-foreground">
                A versão permite importar manualmente extratos bancários em ficheiros CSV e efectuar reconciliação assistida, com confirmação humana das associações. Não inclui ligação bancária directa, Open Banking, recolha de credenciais de homebanking nem emissão de facturas ou documentos fiscais. A importação está sujeita aos limites e validações apresentados na própria área Tesouraria. A área é disponibilizada nos workspaces em que a versão esteja tecnicamente activa; o acesso respeita o Owner e as permissões financeiras atribuídas. Não existe activação comercial separada.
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
                <p>O FKT Core inclui um período inicial de 12 meses sem custos. No espaço de trabalho, o dashboard reúne tarefas partilhadas, contagens decrescentes e pendências dos módulos activos a que o utilizador tem acesso.</p>
                <p>A criação de conta exige confirmação do endereço de email. A activação dos módulos especializados é tratada separadamente, mediante o processo aplicável.</p>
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
              A arquitectura comercial prevê os níveis transversais Solo, Pro e Enterprise e módulos especializados contratados como add-ons. Os preços, limites e condições comerciais ainda não estão definidos e serão apresentados antes de qualquer contratação.
            </p>
            <p className="text-sm text-muted-foreground">As condições de pagamento, renovação, cancelamento e exportação de dados serão comunicadas e aceites antes da contratação. Não existe checkout nem cobrança automática na V1.</p>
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
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Solo destina-se a profissionais individuais; Pro a equipas, empresas e PME; Enterprise a organizações com necessidades operacionais ou de governação específicas. Os níveis são transversais e não incluem automaticamente módulos especializados. Os limites de cada nível ainda serão definidos.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">O que inclui o Tesouraria na primeira versão?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">O Tesouraria integra o FKT Core e inclui contas Banco/Caixa/Outra, compromissos em aberto, movimentos, transferências internas e importação manual de extratos bancários CSV. A importação permite validar e pré-visualizar até 1000 linhas de dados por lote (máximo 10 MB); os movimentos só são criados após confirmação. A reconciliação assistida pode sugerir correspondências com compromissos, mas exige confirmação humana. Não inclui ligação bancária directa, Open Banking, recolha de credenciais de homebanking nem emissão de documentos fiscais.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Tenho de contratar ou pedir a activação do Tesouraria?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Não. O Tesouraria não é um add-on nem exige activação comercial separada. A disponibilidade técnica depende da versão activa no workspace e o acesso depende das permissões financeiras aplicáveis.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como contrato os módulos?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Os módulos são especializações opcionais do FKT Core. Pode solicitar apenas os módulos de que necessita. Na versão atual, a ativação depende de pedido e aprovação administrativa.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">O FKT Core tem uma subscrição própria?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">O FKT Core inclui 12 meses de utilização gratuita inicial e não tem subscrição própria durante esse período. A continuidade após os 12 meses depende das condições aplicáveis e de eventual extensão autorizada pelo Administrador Global. Solo, Pro e Enterprise são os níveis comerciais transversais; os módulos especializados são add-ons contratados separadamente. Os preços e limites ainda estão por definir.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">O que é o FKT Frotas?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">O FKT Frotas está em preparação para testes controlados. A implementação inclui gestão de activos, pessoas, afectações, contratos e versões, eventos operacionais, importação/exportação CSV e manutenção planeada com alertas por data e odómetro. A utilização num workspace real depende da aplicação e validação das migrações necessárias e da activação pelo Administrador Global. Ainda não está disponível para contratação nem activação pública.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Que outros add-ons poderão existir?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Estão em avaliação capacidades adicionais, armazenamento, relatórios avançados, automatizações, integrações externas e serviços especializados. A sua disponibilização e preço dependerão de definição e aprovação próprias.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Os preços já estão disponíveis?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Ainda não. Os preços, limites e condições dos níveis Solo, Pro e Enterprise estão por definir. Não devem ser considerados valores comerciais aprovados.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">A criação de conta implica pagamento?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Não é exigido pagamento para iniciar o período gratuito de 12 meses do FKT Core. A continuidade após esse período depende das condições aplicáveis e de eventual extensão autorizada pelo Administrador Global. A contratação de níveis comerciais e módulos especializados seguirá condições próprias, comunicadas antes de qualquer compromisso. Não existe checkout nem cobrança automática nesta versão.</p>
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

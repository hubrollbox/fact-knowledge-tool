import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const plans = [
  {
    name: 'Solo',
    audience: 'Para profissionais individuais',
    description: 'Uma solução simples e funcional para quem trabalha individualmente.',
    details: 'Ferramentas essenciais, organização do trabalho e utilização em mobilidade.',
  },
  {
    name: 'Pro',
    audience: 'Para empresas e PME',
    description: 'Uma solução para equipas e organizações que precisam de trabalhar em conjunto.',
    details: 'Colaboração, gestão de membros e permissões, acompanhamento e análise.',
  },
  {
    name: 'Enterprise',
    audience: 'Para grandes empresas',
    description: 'Uma solução ajustada à realidade e às necessidades específicas da organização.',
    details: 'Configuração específica, integrações quando viáveis, implementação acompanhada e suporte especializado.',
  },
];

export default function PrecosUtilizacao() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="px-6 py-20 md:py-24">
          <div className="mx-auto max-w-4xl space-y-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">FKT · Planos e utilização</p>
            <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Uma plataforma. Um plano adequado à sua realidade.</h1>
            <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground">
              O FKT organiza a oferta por módulo e por nível de serviço. Os níveis Solo, Pro e Enterprise identificam perfis de utilização; as condições concretas dependem do módulo e são apresentadas antes de qualquer contratação.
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
                <CardContent className="text-sm leading-6 text-muted-foreground">{plan.details}</CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section className="border-y border-border bg-secondary/30 px-6 py-16">
          <div className="mx-auto max-w-4xl space-y-5 text-center">
            <h2 className="text-2xl font-bold tracking-tight">Um modelo transversal aos módulos</h2>
            <p className="leading-relaxed text-muted-foreground">
              O cliente escolhe o módulo adequado à sua actividade e o nível de serviço correspondente. As opções, funcionalidades e limites variam consoante o módulo. A activação de um módulo na V1 depende de pedido e decisão do Administrador Global; a selecção ou o pedido não concedem acesso por si só.
            </p>
            <Button asChild variant="outline"><Link to="/modulos">Conhecer os módulos FKT <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          </div>
        </section>

        <section className="px-6 py-16">
          <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>O FKT Core está incluído</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                <p>O FKT Core é a fundação comum da plataforma: contas, espaços de trabalho, membros, permissões e capacidades transversais.</p>
                <p>O acesso ao FKT Core é gratuito durante 12 meses, contados a partir da conclusão da configuração inicial do workspace. No termo desse prazo, o acesso mantém-se se existir pelo menos um módulo operacional — diferente do próprio Core — efectivamente activado pelo Administrador Global. Se não existir, o acesso ao Core é bloqueado, salvo prorrogação concedida pelo Administrador Global. O Core não tem subscrição autónoma.</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Adaptado às necessidades da organização</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                <p>A configuração normal faz parte da utilização do produto. Necessidades específicas podem ser avaliadas e acordadas com o cliente.</p>
                <p>Integrações, desenvolvimento adicional e suporte especializado dependem de análise de viabilidade, âmbito, orçamento e acordo.</p>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="border-t border-border px-6 py-16">
          <div className="mx-auto max-w-3xl space-y-4 text-center">
            <h2 className="text-2xl font-bold tracking-tight">Preços e condições</h2>
            <p className="leading-relaxed text-muted-foreground">
              O preço depende do módulo, do nível contratado e das condições acordadas. Antes de qualquer contratação, são apresentados o preço, a periodicidade, o IVA, os limites, as funcionalidades, o suporte e as condições de cancelamento.
            </p>
            <p className="text-sm text-muted-foreground">
              Os preços mantêm-se sob consulta. Os valores e limites comerciais serão comunicados individualmente quando estiverem definidos e confirmados para o módulo e nível pretendidos.
            </p>
            <Button asChild>
              <a href="mailto:brunomiguelpinto@icloud.com?subject=Pedido%20de%20condi%C3%A7%C3%B5es%20comerciais%20FKT">Solicitar condições comerciais <ArrowRight className="ml-2 h-4 w-4" /></a>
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
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Solo destina-se a profissionais individuais; Pro a empresas e PME; Enterprise a grandes organizações que necessitam de adaptação e suporte especializado. A oferta concreta depende também do módulo escolhido.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Posso adaptar o FKT às necessidades da minha actividade?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Sim. A configuração disponível depende do módulo e do plano. Adaptações específicas, integrações e desenvolvimento adicional são avaliados e acordados separadamente, de acordo com a sua viabilidade e âmbito.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">O FKT Core tem uma subscrição própria?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Não. O Core é a base comum da plataforma e tem um período gratuito de 12 meses a partir da conclusão da configuração inicial. Depois desse prazo, mantém-se desbloqueado se existir pelo menos um módulo operacional activo ou uma prorrogação administrativa válida.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Os preços já estão disponíveis?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Os valores definitivos e os limites comerciais ainda não estão publicados. Serão apresentados antes de qualquer adesão paga, juntamente com as condições aplicáveis.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">A criação de conta implica pagamento?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Não. Na V1 não existem pagamentos nem checkout. Depois da confirmação do email, cada conta aguarda aprovação do Administrador Global antes de aceder ao Core. O período gratuito de 12 meses começa quando termina a configuração inicial do workspace. A activação de módulos é feita pelo Administrador Global após pedido; não existe cobrança automática.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como funciona a aprovação de uma conta?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">A confirmação do endereço de email valida o endereço, mas não aprova o acesso. Depois dessa confirmação, a conta fica pendente até decisão do Administrador Global. Só após aprovação é possível entrar no FKT Core e concluir a configuração inicial.</p>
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

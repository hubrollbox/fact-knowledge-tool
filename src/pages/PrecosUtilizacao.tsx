import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const plans = [
  {
    name: 'Solo',
    price: '29',
    description: 'Para o fiscal de obra independente.',
    fit: 'Uma operação individual que precisa de registos organizados e rastreáveis.',
  },
  {
    name: 'Equipa',
    price: '79',
    description: 'Para pequenas equipas de fiscalização.',
    fit: 'Uma equipa que precisa de partilhar informação e acompanhar várias frentes de trabalho.',
    featured: true,
  },
  {
    name: 'Pro',
    price: '149',
    description: 'Para operações de fiscalização com maior dimensão.',
    fit: 'Organizações que necessitam de maior capacidade e acompanhamento operacional.',
  },
];

export default function PrecosUtilizacao() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="px-6 py-16 md:py-24">
          <div className="mx-auto max-w-5xl space-y-8">
            <div className="mx-auto max-w-3xl space-y-5 text-center">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">FKT · Preçários de referência</p>
              <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Preços por módulo, alinhados com o trabalho.</h1>
              <p className="mx-auto max-w-2xl text-lg leading-relaxed text-muted-foreground">
                Cada módulo tem um modelo próprio: por workspace no FKT Works e por estabelecimento no FKT Inspect. Os valores apresentados são referências de validação comercial.
              </p>
              <h2 className="pt-4 text-2xl font-semibold tracking-tight">FKT Works</h2>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {plans.map(plan => (
                <Card key={plan.name} className={plan.featured ? 'border-primary shadow-md' : ''}>
                  <CardHeader className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-xl">{plan.name}</CardTitle>
                      {plan.featured && <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">Plano recomendado</span>}
                    </div>
                    <p className="text-sm text-muted-foreground">{plan.description}</p>
                    <div className="flex items-baseline gap-1 pt-2">
                      <span className="text-4xl font-bold tracking-tight">{plan.price} €</span>
                      <span className="text-sm text-muted-foreground">/ mês</span>
                    </div>
                    <p className="text-sm leading-6 text-muted-foreground">{plan.fit}</p>
                  </CardHeader>
                  <CardContent>
                    <Button asChild className="w-full" variant={plan.featured ? 'default' : 'outline'}>
                      <Link to="/modulos/obras#pedido-piloto">Manifestar interesse <ArrowRight className="ml-2 h-4 w-4" /></Link>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="mx-auto max-w-3xl space-y-3 rounded-lg border border-border bg-card p-5">
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                <div className="space-y-2 text-sm leading-6 text-muted-foreground">
                  <p className="font-medium text-foreground">Valores de referência para validação comercial</p>
                  <p>Estes valores são uma proposta de preços para a fase de lançamento e não constituem, nesta fase, uma oferta comercial vinculativa. Os limites de utilização, os membros incluídos, o armazenamento, o suporte e as condições de contratação estão a ser fechados e serão apresentados antes de qualquer adesão paga.</p>
                  <p>O tratamento de IVA será indicado nas condições comerciais aplicáveis antes da contratação.</p>
                </div>
              </div>
            </div>
          </div>
        </section>


        <section className="border-t border-border px-6 py-16">
          <div className="mx-auto max-w-5xl space-y-8">
            <div className="mx-auto max-w-3xl space-y-3 text-center">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Segurança alimentar · HACCP</p>
              <h2 className="text-3xl font-bold tracking-tight">FKT Inspect</h2>
              <p className="text-muted-foreground leading-relaxed">
                Preço por estabelecimento, não por utilizador. Cada local tem os seus procedimentos, parâmetros e registos operacionais. Os valores seguintes são uma proposta comercial faseada e não significam que todas as funcionalidades estejam já disponíveis.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              <Card className="border-primary shadow-md">
                <CardHeader className="space-y-3">
                  <CardTitle className="text-xl">Piloto fundador</CardTitle>
                  <p className="text-sm text-muted-foreground">Para validar o núcleo operacional com restaurantes e profissionais HACCP.</p>
                  <div className="flex items-baseline gap-1 pt-2">
                    <span className="text-4xl font-bold tracking-tight">29 €</span>
                    <span className="text-sm text-muted-foreground">/ estabelecimento / mês</span>
                  </div>
                  <p className="text-sm leading-6 text-muted-foreground">Três meses de duração, compromisso mínimo de três meses, até cinco estabelecimentos por organização e onboarding acompanhado incluído.</p>
                </CardHeader>
                <CardContent className="text-sm leading-6 text-muted-foreground">
                  Acesso apenas aos fluxos incluídos no piloto e efectivamente disponíveis. Não inclui consultoria HACCP nem garantia de conformidade legal.
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="space-y-3">
                  <CardTitle className="text-xl">Operador</CardTitle>
                  <p className="text-sm text-muted-foreground">Para um restaurante ou estabelecimento alimentar.</p>
                  <div className="flex items-baseline gap-1 pt-2">
                    <span className="text-4xl font-bold tracking-tight">49 €</span>
                    <span className="text-sm text-muted-foreground">/ estabelecimento / mês</span>
                  </div>
                  <p className="text-sm leading-6 text-muted-foreground">Um estabelecimento activo. Utilizadores internos sem cobrança individual.</p>
                </CardHeader>
                <CardContent className="text-sm leading-6 text-muted-foreground">
                  Preço previsto após validação dos fluxos essenciais: plano HACCP versionado, controlos diários, temperaturas, higienização, recepção, lotes, rastreabilidade, desvios, acções e histórico.
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="space-y-3">
                  <CardTitle className="text-xl">Multi-site</CardTitle>
                  <p className="text-sm text-muted-foreground">Para empresas com vários estabelecimentos próprios.</p>
                  <div className="space-y-1 pt-2">
                    <p className="text-3xl font-bold tracking-tight">39 € <span className="text-sm font-normal text-muted-foreground">/ local / mês · 2–5 locais</span></p>
                    <p className="text-3xl font-bold tracking-tight">32 € <span className="text-sm font-normal text-muted-foreground">/ local / mês · 6–20 locais</span></p>
                  </div>
                  <p className="text-sm leading-6 text-muted-foreground">Acima de 20 locais: proposta personalizada.</p>
                </CardHeader>
                <CardContent className="text-sm leading-6 text-muted-foreground">
                  Valores de referência para uma carteira multi-estabelecimento, dependentes da validação da gestão consolidada e das permissões entre locais.
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="space-y-3">
                  <CardTitle className="text-xl">Inspect Pro</CardTitle>
                  <p className="text-sm text-muted-foreground">Para consultoras e profissionais HACCP com carteira de clientes.</p>
                  <div className="flex items-baseline gap-1 pt-2">
                    <span className="text-4xl font-bold tracking-tight">129 €</span>
                    <span className="text-sm text-muted-foreground">/ mês</span>
                  </div>
                  <p className="text-sm leading-6 text-muted-foreground">Inclui até cinco estabelecimentos activos; cada estabelecimento adicional: 15 €/mês.</p>
                </CardHeader>
                <CardContent className="text-sm leading-6 text-muted-foreground">
                  Plano previsto para gestão de carteira, planos por cliente e acessos delimitados. Auditorias formais, partilha externa e relatórios só serão incluídos quando implementados e validados.
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <Card>
                <CardHeader><CardTitle>Condições comerciais em avaliação</CardTitle></CardHeader>
                <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                  <p><strong className="text-foreground">Anualidade:</strong> dez mensalidades pagas por ano, equivalentes a dois meses sem cobrança. Não é obrigatória durante o piloto.</p>
                  <p><strong className="text-foreground">Onboarding:</strong> incluído no piloto. Após validação, configuração assistida a partir de 149 € por estabelecimento quando envolver importação, organização documental, configuração extensa ou formação.</p>
                  <p><strong className="text-foreground">Utilizadores:</strong> o modelo proposto não cobra individualmente os utilizadores internos do estabelecimento.</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle>O que este preço não promete</CardTitle></CardHeader>
                <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                  <p>O FKT Inspect organiza registos e acompanha procedimentos. Não certifica o estabelecimento, não garante conformidade legal nem substitui o operador alimentar ou o profissional competente em HACCP.</p>
                  <p>Os parâmetros, limites e frequências dependem do plano HACCP aplicável a cada estabelecimento. Auditorias formais, evidências privadas, acções correctivas transversais e relatórios não devem ser anunciados como disponíveis antes da sua validação técnica.</p>
                </CardContent>
              </Card>
            </div>
            <p className="mx-auto max-w-3xl text-center text-sm leading-6 text-muted-foreground">
              O piloto pago a 29 €/estabelecimento/mês é a única fase de entrada recomendada neste momento. Os planos Operador, Multi-site e Inspect Pro são referências para fases posteriores, condicionadas à implementação e validação dos respectivos fluxos.
            </p>
          </div>
        </section>

        <section className="border-t border-border bg-secondary/30 px-6 py-16">
          <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Como funciona o modelo</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                <p><strong className="text-foreground">Uma subscrição por workspace.</strong> O preço não é calculado multiplicando a mensalidade pelo número de pessoas que precisam de trabalhar em conjunto.</p>
                <p>Os planos destinam-se a diferentes dimensões de utilização: profissional independente, pequena equipa e operação de maior dimensão.</p>
                <p>Os limites concretos de cada plano só serão publicados quando estiverem definidos e efectivamente aplicados na plataforma.</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>O que estamos a fechar</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                {[
                  'Número de membros internos e regras de acesso externo',
                  'Capacidade de obras, ficheiros e armazenamento',
                  'Funcionalidades e módulos incluídos em cada plano',
                  'Exportações, suporte e níveis de serviço',
                  'Pagamento, renovação, alteração de plano e cancelamento',
                ].map(item => (
                  <div key={item} className="flex items-start gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" /><span>{item}</span></div>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="border-t border-border px-6 py-16">
          <div className="mx-auto max-w-3xl space-y-6">
            <div className="text-center space-y-2">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Informação prática</p>
              <h2 className="text-2xl font-bold tracking-tight">Perguntas frequentes</h2>
            </div>
            <div className="divide-y divide-border rounded-lg border border-border">
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Os preços já estão disponíveis para contratação?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Ainda não. Os valores apresentados são referências para validação comercial. A contratação paga só será disponibilizada depois de publicados os limites, as condições e o tratamento de IVA aplicáveis.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Porque é que o preço é por workspace?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">O valor do FKT Works está na organização do processo de fiscalização, na informação partilhada e na rastreabilidade do trabalho. Por isso, o modelo em avaliação tem o workspace como unidade comercial, em vez de cobrar automaticamente por cada utilizador.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Existe desconto anual?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Está em avaliação uma modalidade anual equivalente a dez mensalidades, correspondente a dois meses sem cobrança. O valor e as condições finais serão confirmados antes da abertura das subscrições.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como posso participar no piloto?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Pode apresentar um pedido de acesso ao piloto FKT Works na página do módulo. O envio do pedido não cria uma conta nem garante a admissão; o acesso depende de confirmação.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como funciona o cancelamento?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">As condições de cancelamento, renovação e cobrança serão apresentadas antes da contratação de qualquer plano pago. Não é devido pagamento pela mera criação de conta ou pelo envio de um pedido de acesso ao piloto, na ausência de uma oferta comercial activa e aceite.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como são tratados os meus dados e onde obtenho ajuda?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">O tratamento de dados está descrito na <Link to="/privacidade" className="underline underline-offset-2">Política de Privacidade</Link>. Para instruções de utilização e apoio, consulte <Link to="/ajuda-suporte" className="underline underline-offset-2">Ajuda e Suporte</Link>.</p>
              </details>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-3xl space-y-5 px-6 py-16 text-center">
          <h2 className="text-2xl font-bold tracking-tight">Quer testar o FKT Works?</h2>
          <p className="text-muted-foreground">O piloto permite validar a utilização real com fiscais de obra e pequenas equipas antes da abertura das subscrições comerciais.</p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild><Link to="/modulos/obras#pedido-piloto">Pedir acesso ao piloto <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
            <Button asChild variant="outline"><Link to="/ajuda-suporte">Consultar ajuda e suporte</Link></Button>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

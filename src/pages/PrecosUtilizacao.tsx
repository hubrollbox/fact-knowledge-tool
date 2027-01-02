import { Link } from 'react-router-dom';
import { useEffect } from 'react';
import { setPublicPageMetadata } from '@/lib/seo';
import { ArrowRight, Check } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { getModuloPublicoPath, modulosPublicos } from '@/data/catalogoPublico';
import { ModuloEstadoPublico } from '@/components/modulos/ModuloEstadoPublico';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const coreBenefits = [
  'Gestão de espaços de trabalho, membros e permissões',
  'Entidades, catálogo de produtos e serviços, projectos e assuntos relacionados',
  'Tarefas, agenda e acompanhamento da actividade',
  'Cofre documental transversal ao espaço de trabalho',
  'Tesouraria integrada na plataforma',
  'Base comum para utilizar módulos especializados',
];

const modulePrices = [
  { name: 'FKT Obras', solo: '29 €', pro: '69 €' },
  { name: 'FKT Inspeção', solo: '19 €', pro: '39 €' },
  { name: 'FKT Conformidade', solo: '19 €', pro: '49 €' },
  { name: 'FKT Vistoria', solo: '15 €', pro: '35 €' },
  { name: 'FKT Jurídico', solo: '19 €', pro: '49 €' },
  { name: 'FKT Veterinária', solo: '19 €', pro: '49 €' },
  { name: 'FKT Frotas', solo: '19 € + viaturas', pro: '49 € + viaturas' },
];

const discounts = [
  { modules: '1 módulo', discount: '0%' },
  { modules: '2 módulos', discount: '5%' },
  { modules: '3 a 4 módulos', discount: '10%' },
  { modules: '5 ou mais módulos', discount: '15%' },
];

export default function PrecosUtilizacao() {
  useEffect(() => {
    setPublicPageMetadata(
      'Preços FKT — Módulos Solo, Pro e Enterprise',
      'Consulte os preços mensais dos módulos FKT. O FKT Core é gratuito; não existe subscrição paga da plataforma sem módulos.',
    );
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="px-6 py-16 md:py-24">
          <div className="mx-auto max-w-4xl space-y-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Preços e contratação</p>
            <h1 className="text-4xl font-bold tracking-tight md:text-6xl">Pague apenas pelos módulos de que precisa.</h1>
            <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground">
              O FKT Core é gratuito. Não existe uma subscrição paga apenas pelo acesso à plataforma: a contratação é feita por módulo, no escalão Solo ou Pro. O Enterprise é apresentado sob proposta.
            </p>
            <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
              <Button asChild size="lg"><Link to="/login?mode=register">Criar conta gratuita <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
              <Button asChild size="lg" variant="outline"><Link to="/aplicacoes">Conhecer os módulos</Link></Button>
            </div>
            <p className="text-sm text-muted-foreground">Os preços são mensais, por módulo e por organização, sem IVA.</p>
          </div>
        </section>

        <section className="px-6 pb-16">
          <div className="mx-auto max-w-6xl">
            <div className="grid gap-6 rounded-2xl border border-primary/20 bg-card p-6 md:grid-cols-[0.85fr_1.15fr] md:items-center md:p-10">
              <div className="space-y-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Sempre gratuito</p>
                <h2 className="text-3xl font-bold tracking-tight">FKT Core</h2>
                <p className="text-2xl font-semibold">0 €</p>
                <p className="leading-relaxed text-muted-foreground">A base transversal da plataforma, disponível sem contratar módulos especializados e sem período experimental.</p>
                <Button asChild><Link to="/login?mode=register">Começar gratuitamente <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2">
                {coreBenefits.map(item => <li key={item} className="flex gap-3 rounded-lg bg-secondary/50 p-4 text-sm leading-5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{item}</span></li>)}
              </ul>
            </div>
            <p className="mx-auto mt-4 max-w-4xl text-center text-sm leading-6 text-muted-foreground">
              A gratuitidade do Core está sujeita às condições de utilização e à regra de bloqueio após 12 meses consecutivos sem actividade funcional, nos termos dos <Link to="/termos" className="underline">Termos e Condições</Link>.
            </p>
          </div>
        </section>

        <section className="px-6 py-16">
          <div className="mx-auto max-w-5xl space-y-8">
            <div className="mx-auto max-w-3xl space-y-3 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Preços por módulo</p>
              <h2 className="text-3xl font-bold tracking-tight">Escolha o módulo e o escalão.</h2>
              <p className="text-sm leading-6 text-muted-foreground">Solo destina-se à utilização individual. Pro destina-se a equipas e organizações. Enterprise é dimensionado por proposta. Cada valor corresponde a um módulo, não a uma subscrição adicional da plataforma.</p>
            </div>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-secondary/60">
                  <tr><th className="px-5 py-4 font-semibold">Módulo</th><th className="px-5 py-4 font-semibold">Solo / mês</th><th className="px-5 py-4 font-semibold">Pro / mês</th><th className="px-5 py-4 font-semibold">Enterprise</th></tr>
                </thead>
                <tbody>
                  {modulePrices.map(item => <tr key={item.name} className="border-t border-border"><th scope="row" className="px-5 py-4 font-medium">{item.name}</th><td className="px-5 py-4 tabular-nums">{item.solo}</td><td className="px-5 py-4 tabular-nums">{item.pro}</td><td className="px-5 py-4">Sob proposta</td></tr>)}
                </tbody>
              </table>
            </div>
            <p className="text-sm leading-6 text-muted-foreground">FKT Frotas: ao valor base acresce uma componente por viatura. O valor dessa componente será comunicado antes da contratação. A apresentação de um preço não significa que o módulo esteja imediatamente disponível para activação.</p>
            <p className="text-sm leading-6 text-muted-foreground">Os valores não incluem IVA; acresce IVA à taxa legal em vigor. O FKT Campo e o FKT Escritório estão incluídos na utilização dos módulos, sem cobrança duplicada por aplicação.</p>
          </div>
        </section>

        <section className="border-y border-border bg-secondary/20 px-6 py-16">
          <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-2">
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Acumulação de módulos</p>
              <h2 className="text-2xl font-bold">Quanto mais módulos, maior o desconto.</h2>
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <table className="w-full text-sm">
                  <tbody>{discounts.map(item => <tr key={item.modules} className="border-b border-border last:border-0"><th className="px-4 py-3 text-left font-medium">{item.modules}</th><td className="px-4 py-3 text-right font-semibold tabular-nums">{item.discount}</td></tr>)}</tbody>
                </table>
              </div>
              <p className="text-xs leading-5 text-muted-foreground">O desconto incide sobre o valor conjunto dos módulos elegíveis.</p>
            </div>
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Pagamento anual</p>
              <h2 className="text-2xl font-bold">10% de desconto no pagamento anual.</h2>
              <p className="text-sm leading-6 text-muted-foreground">O pagamento anual tem 10% de desconto sobre o total de 12 mensalidades. O desconto anual não acumula com o desconto por contratação de vários módulos: aplica-se apenas o desconto mais vantajoso.</p>
              <p className="text-sm leading-6 text-muted-foreground">Os descontos não são acumuláveis com campanhas ou condições especiais, salvo indicação expressa nas respectivas condições.</p>
            </div>
          </div>
        </section>

        <section className="px-6 py-16">
          <div className="mx-auto max-w-5xl space-y-8">
            <div className="space-y-3 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Uma plataforma, duas aplicações</p>
              <h2 className="text-3xl font-bold tracking-tight">Campo e Escritório incluídos.</h2>
              <p className="mx-auto max-w-3xl leading-relaxed text-muted-foreground">O FKT Campo e o FKT Escritório são duas formas de utilizar a mesma plataforma, com a mesma conta, organização, permissões e dados. Não são subscrições nem módulos adicionais e não têm cobrança separada.</p>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <Card><CardHeader><CardTitle>FKT Campo</CardTitle></CardHeader><CardContent className="text-sm leading-6 text-muted-foreground">Aplicação orientada ao trabalho no terreno e à utilização em mobilidade.</CardContent></Card>
              <Card><CardHeader><CardTitle>FKT Escritório</CardTitle></CardHeader><CardContent className="text-sm leading-6 text-muted-foreground">Aplicação orientada ao trabalho de escritório, gestão e acompanhamento operacional.</CardContent></Card>
            </div>
          </div>
        </section>

        <section className="border-y border-border bg-secondary/20 px-6 py-16">
          <div className="mx-auto max-w-5xl space-y-8">
            <div className="mx-auto max-w-3xl space-y-3 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Catálogo e disponibilidade</p>
              <h2 className="text-3xl font-bold tracking-tight">Conheça cada módulo.</h2>
              <p className="leading-relaxed text-muted-foreground">Os preços não significam que todos os módulos estejam já disponíveis para contratação. Consulte o estado de cada aplicação.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {modulosPublicos.map(module => <Link key={module.slug} to={getModuloPublicoPath(module.slug)} className="group"><Card className="h-full transition-colors group-hover:border-primary/40"><CardHeader className="space-y-3 pb-2"><CardTitle className="text-lg">{module.nome}</CardTitle><ModuloEstadoPublico modulo={module} /></CardHeader><CardContent className="flex flex-col justify-between gap-4 text-sm leading-6 text-muted-foreground"><p>{module.tagline ?? module.descricao}</p><span className="inline-flex items-center font-medium text-foreground">Conhecer {module.nome} <ArrowRight className="ml-2 h-4 w-4" /></span></CardContent></Card></Link>)}
            </div>
          </div>
        </section>

        <section className="border-y border-border bg-secondary/20 px-6 py-12">
          <div className="mx-auto flex max-w-4xl flex-col items-center gap-3 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Condições especiais</p>
            <h2 className="text-2xl font-bold">Programa Fundador</h2>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">Condições comerciais especiais para clientes elegíveis, comunicadas e formalizadas individualmente.</p>
            <Button asChild variant="outline"><Link to="/precos/programa-fundador">Conhecer o Programa Fundador <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          </div>
        </section>

        <section className="px-6 py-16">
          <div className="mx-auto max-w-4xl space-y-6">
            <div className="space-y-2 text-center"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Perguntas frequentes</p><h2 className="text-3xl font-bold tracking-tight">Condições comerciais</h2></div>
            <div className="divide-y divide-border rounded-xl border border-border bg-card">
              <details className="p-5"><summary className="cursor-pointer font-medium">Tenho de pagar para utilizar o FKT Core?</summary><p className="mt-3 text-sm leading-6 text-muted-foreground">Não. O FKT Core é gratuito e pode ser utilizado sem contratar módulos especializados, sujeito às condições dos Termos e Condições.</p></details>
              <details className="p-5"><summary className="cursor-pointer font-medium">Existe uma subscrição paga da plataforma?</summary><p className="mt-3 text-sm leading-6 text-muted-foreground">Não. Não existe cobrança de subscrição sem módulos. O cliente paga apenas os módulos que contratar.</p></details>
              <details className="p-5"><summary className="cursor-pointer font-medium">Os preços incluem IVA?</summary><p className="mt-3 text-sm leading-6 text-muted-foreground">Não. Aos valores apresentados acresce IVA à taxa legal em vigor.</p></details>
              <details className="p-5"><summary className="cursor-pointer font-medium">O FKT Campo e o FKT Escritório são cobrados à parte?</summary><p className="mt-3 text-sm leading-6 text-muted-foreground">Não. As duas aplicações estão incluídas na utilização dos módulos contratados.</p></details>
              <details className="p-5"><summary className="cursor-pointer font-medium">Já posso contratar e pagar online?</summary><p className="mt-3 text-sm leading-6 text-muted-foreground">Ainda não. A contratação e activação continuam sujeitas a confirmação pela equipa FKT. Não existe checkout nem cobrança automática.</p></details>
            </div>
            <div className="space-y-3 text-center"><h3 className="text-xl font-semibold">Precisa de uma proposta?</h3><p className="text-sm text-muted-foreground">Indique os módulos e a dimensão da sua operação para receber informação comercial.</p><Button asChild><Link to="/contacto">Contactar a equipa FKT <ArrowRight className="ml-2 h-4 w-4" /></Link></Button></div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

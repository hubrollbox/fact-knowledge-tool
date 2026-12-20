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
    audience: 'Profissionais individuais',
    description: 'Para quem trabalha por conta própria e precisa de organizar o trabalho e acompanhar a actividade.',
  },
  {
    name: 'Pro',
    audience: 'Equipas, empresas e PME',
    description: 'Para equipas que precisam de distribuir responsabilidades, colaborar e acompanhar a actividade.',
  },
  {
    name: 'Enterprise',
    audience: 'Organizações',
    description: 'Para organizações com necessidades específicas de configuração, governação, integração ou suporte.',
  },
];

const modules = [
  { slug: 'obras', name: 'FKT Obras', description: 'Fiscalização e acompanhamento de obras, visitas, ocorrências e evidências.' },
  { slug: 'inspect', name: 'FKT Inspeção', description: 'Organização e acompanhamento de processos HACCP e segurança alimentar.' },
  { slug: 'perito', name: 'FKT Vistoria', description: 'Vistorias técnicas imobiliárias, observações e relatórios.' },
  { slug: 'juridico', name: 'FKT Jurídico', description: 'Dossiers, factos, documentos, prazos e análise jurídica estruturada.' },
  { slug: 'vet', name: 'FKT Veterinária', description: 'Informação de animais, histórico sanitário, ninhadas e alojamento.' },
  { slug: 'compliance', name: 'FKT Conformidade', description: 'Organização de obrigações, controlos e evidências de conformidade.' },
  { slug: 'fleet', name: 'FKT Frotas', description: 'Gestão de activos, pessoas, afectações, contratos e actividade de frotas.' },
];

export default function PrecosUtilizacao() {
  useEffect(() => {
    setPublicPageMetadata(
      'Planos e utilização FKT — Core gratuito e módulos',
      'Comece gratuitamente com o FKT Core. Conheça os níveis de utilização e os módulos especializados do FKT.',
    );
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="px-6 py-16 md:py-20">
          <div className="mx-auto max-w-4xl space-y-5 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">FKT · Planos e utilização</p>
            <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Comece pelo FKT Core. Gratuito.</h1>
            <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground">
              Organize o trabalho, acompanhe responsabilidades e mantenha registos e evidências relacionados num único espaço. O Core é a base gratuita do FKT e pode ser utilizado sem contratar módulos especializados.
            </p>
            <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
              <Button asChild size="lg">
                <Link to="/login?mode=register">Criar conta gratuita <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/#core">Conhecer o FKT Core</Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="border-y border-border bg-secondary/30 px-6 py-14">
          <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-[1fr_1.2fr] md:items-center">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Incluído sem custo</p>
              <h2 className="text-2xl font-bold tracking-tight">FKT Core</h2>
              <p className="leading-relaxed text-muted-foreground">A base comum para organizar a actividade profissional, mesmo sem módulos especializados.</p>
              <Button asChild>
                <Link to="/login?mode=register">Começar gratuitamente <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                'Entidades, projectos e assuntos',
                'Tarefas, agenda e responsabilidades',
                'Permissões e espaço de trabalho',
                'Tesouraria integrada',
                'Registos e evidências relacionados',
                'Base comum para os módulos FKT',
              ].map((item) => (
                <div key={item} className="rounded-lg border border-border bg-card p-4 text-sm font-medium">{item}</div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-6 py-16">
          <div className="mx-auto max-w-6xl space-y-7">
            <div className="mx-auto max-w-3xl space-y-3 text-center">
              <h2 className="text-2xl font-bold tracking-tight">Módulos especializados</h2>
              <p className="leading-relaxed text-muted-foreground">Acrescente processos específicos à mesma plataforma e ao mesmo espaço de trabalho. Cada módulo tem um estado de acesso próprio, indicado na respectiva página.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {modules.map((module) => (
                <Link key={module.slug} to={`/modulos/${module.slug}`} className="group">
                  <Card className="h-full transition-colors group-hover:border-primary/40">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg">{module.name}</CardTitle>
                    </CardHeader>
                    <CardContent className="flex h-[calc(100%-4rem)] flex-col justify-between gap-4 text-sm leading-6 text-muted-foreground">
                      <p>{module.description}</p>
                      <span className="inline-flex items-center text-sm font-medium text-foreground">Conhecer módulo <ArrowRight className="ml-2 h-4 w-4" /></span>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="border-y border-border bg-secondary/30 px-6 py-16">
          <div className="mx-auto max-w-6xl space-y-7">
            <div className="mx-auto max-w-3xl space-y-3 text-center">
              <h2 className="text-2xl font-bold tracking-tight">Uma utilização ajustada à dimensão da equipa</h2>
              <p className="leading-relaxed text-muted-foreground">Os níveis comerciais definem o enquadramento de utilização, colaboração e suporte. Os módulos especializados são contratados separadamente, de acordo com a necessidade.</p>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {plans.map((plan) => (
                <Card key={plan.name} className="h-full">
                  <CardHeader className="space-y-2">
                    <CardTitle className="text-2xl">{plan.name}</CardTitle>
                    <p className="text-sm font-medium text-foreground">{plan.audience}</p>
                  </CardHeader>
                  <CardContent className="flex h-[calc(100%-5rem)] flex-col justify-between gap-5 text-sm leading-6 text-muted-foreground">
                    <p>{plan.description}</p>
                    <Button asChild variant="outline" className="w-full">
                      <a href={getContactoMailto(`Pedido de informação FKT — ${plan.name}`)}>Pedir informação <ArrowRight className="ml-2 h-4 w-4" /></a>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
            <p className="mx-auto max-w-3xl text-center text-sm text-muted-foreground">Os preços, limites e condições de cada nível e módulo são apresentados antes de qualquer contratação. Não existe checkout nem cobrança automática nesta versão.</p>
          </div>
        </section>

        <section className="px-6 py-16">
          <div className="mx-auto max-w-3xl space-y-5">
            <div className="text-center space-y-2">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Informação prática</p>
              <h2 className="text-2xl font-bold tracking-tight">Perguntas frequentes</h2>
            </div>
            <div className="divide-y divide-border rounded-lg border border-border">
              <details className="p-4">
                <summary className="cursor-pointer font-medium">O FKT Core é gratuito?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Sim. O FKT Core é gratuito e pode ser utilizado sem contratar módulos especializados.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">O que inclui o Core?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Inclui a base comum da plataforma, como entidades, projectos, assuntos, tarefas, agenda, responsabilidades, permissões e Tesouraria. As capacidades efectivamente disponíveis dependem da versão publicada.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Tenho de contratar módulos?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Não. Pode utilizar o Core autonomamente. Os módulos especializados são opcionais e acrescentam processos próprios a determinadas actividades.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como posso aceder a um módulo?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Consulte a página do módulo pretendido para verificar o estado de acesso. Quando aplicável, pode apresentar um pedido; a activação depende da disponibilidade e da aprovação administrativa.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Onde consulto preços e condições?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Os preços, limites e condições comerciais são apresentados antes de qualquer contratação. Pode solicitar informação através do contacto comercial.</p>
              </details>
            </div>
            <div className="text-center">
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

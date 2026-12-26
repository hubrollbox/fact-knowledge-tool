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

const plans = [
  {
    name: 'Solo',
    audience: 'Para profissionais independentes',
    description: 'Para profissionais que trabalham individualmente e precisam de organizar a actividade, acompanhar tarefas e manter a informação ligada ao trabalho, incluindo em mobilidade.',
  },
  {
    name: 'Pro',
    audience: 'Para equipas e PME',
    description: 'Para equipas e PME que precisam de gerir membros, papéis e permissões, colaborar e acompanhar a actividade e a informação da organização.',
  },
  {
    name: 'Enterprise',
    audience: 'Para organizações com necessidades específicas',
    description: 'Para organizações com necessidades operacionais ou de governação específicas, sujeitas a levantamento, avaliação de viabilidade e definição de âmbito, implementação e suporte.',
  },
];

const coreBenefits = [
  'Entidades, projectos e assuntos relacionados',
  'Tarefas, agenda e responsabilidades',
  'Trabalho organizado num espaço comum',
  'Registos e evidências associados à actividade',
  'Tesouraria integrada na base da plataforma',
  'Uma base preparada para módulos especializados',
];

export default function PrecosUtilizacao() {
  useEffect(() => {
    setPublicPageMetadata(
      'Planos e utilização FKT — Comece gratuitamente',
      'Conheça o FKT Core gratuito, os níveis comerciais Solo, Pro e Enterprise e os módulos especializados para diferentes actividades técnicas.',
    );
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="px-6 py-20 md:py-24">
          <div className="mx-auto max-w-4xl space-y-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Planos e utilização</p>
            <h1 className="text-4xl font-bold tracking-tight md:text-6xl">O trabalho técnico, finalmente organizado.</h1>
            <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground">
              Do primeiro registo à decisão final, o FKT ajuda a organizar actividade, acompanhar responsabilidades e manter a evidência ligada ao trabalho. Comece com a base gratuita e acrescente ferramentas especializadas quando fizerem sentido.
            </p>
            <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
              <Button asChild size="lg">
                <Link to="/login?mode=register">Criar conta gratuita <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/#como-funciona">Conhecer a plataforma</Link>
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">Sem custos para começar. Sem obrigação de contratar módulos.</p>
          </div>
        </section>

        <section className="border-y border-border bg-secondary/30 px-6 py-16">
          <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-[0.9fr_1.1fr] md:items-center">
            <div className="space-y-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">A base da plataforma</p>
              <div className="space-y-2">
                <h2 className="text-3xl font-bold tracking-tight">FKT Core</h2>
                <p className="text-lg font-semibold">Gratuito.</p>
              </div>
              <p className="leading-relaxed text-muted-foreground">
                O FKT Core é gratuito, sem período experimental nem conversão automática para um plano pago. O acesso está sujeito às condições de utilização e segurança publicadas nos Termos e Condições.
              </p>
              <Button asChild>
                <Link to="/login?mode=register">Começar gratuitamente <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {coreBenefits.map((item) => (
                <div key={item} className="flex gap-3 rounded-lg border border-border bg-card p-4 text-sm leading-5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <p className="mx-auto mt-5 max-w-3xl text-center text-sm text-muted-foreground"><strong>FKT Cofre.</strong> Serviço documental transversal do Core, partilhado pelas aplicações e módulos autorizados do mesmo workspace. A base de identidade documental, versões e quarentena está implementada progressivamente; nem todos os percursos e integrações estão disponíveis. Os limites de armazenamento e preços adicionais ainda não estão aprovados.</p>
          </div>
        </section>

        <section className="px-6 py-16">
          <div className="mx-auto max-w-6xl space-y-8">
            <div className="mx-auto max-w-3xl space-y-3 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Quando precisa de mais</p>
              <h2 className="text-3xl font-bold tracking-tight">Ferramentas para o trabalho que faz.</h2>
              <p className="leading-relaxed text-muted-foreground">
                Os módulos FKT acrescentam processos próprios de cada actividade à mesma plataforma. Não precisa de mudar de sistema nem de criar um espaço de trabalho separado.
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
                    <CardContent className="flex h-[calc(100%-4rem)] flex-col justify-between gap-4 text-sm leading-6 text-muted-foreground">
                      <p>{module.tagline ?? module.descricao}</p>
                      <span className="inline-flex items-center font-medium text-foreground">Conhecer o módulo <ArrowRight className="ml-2 h-4 w-4" /></span>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
            <p className="mx-auto max-w-3xl text-center text-sm text-muted-foreground">
              Os módulos são contratados separadamente e a sua disponibilidade depende do estado de desenvolvimento, validação e activação. Consulte cada página para conhecer o âmbito e o estado de acesso. Não precisa de um módulo especializado para utilizar o FKT Core.
            </p>
          </div>
        </section>

        <section className="border-y border-border bg-secondary/30 px-6 py-16">
          <div className="mx-auto max-w-6xl space-y-8">
            <div className="mx-auto max-w-3xl space-y-3 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Níveis comerciais</p>
              <h2 className="text-3xl font-bold tracking-tight">A dimensão certa para a sua actividade.</h2>
              <p className="leading-relaxed text-muted-foreground">
                Solo, Pro e Enterprise são níveis transversais à plataforma: enquadram a forma de utilização, colaboração, gestão e suporte. Os módulos especializados são contratados separadamente e só podem ser acrescentados quando estiverem disponíveis para o nível e para a actividade em causa.
              </p>
            </div>
            <div className="overflow-x-auto rounded-lg border border-border bg-card">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead className="bg-secondary/50">
                  <tr>
                    <th scope="col" className="p-4 font-semibold">Enquadramento</th>
                    <th scope="col" className="p-4 font-semibold">Core</th>
                    <th scope="col" className="p-4 font-semibold">Solo</th>
                    <th scope="col" className="p-4 font-semibold">Pro</th>
                    <th scope="col" className="p-4 font-semibold">Enterprise</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr>
                    <th scope="row" className="p-4 font-medium">Preço</th>
                    <td className="p-4">Gratuito</td>
                    <td className="p-4">A comunicar</td>
                    <td className="p-4">A comunicar</td>
                    <td className="p-4">A comunicar</td>
                  </tr>
                  <tr>
                    <th scope="row" className="p-4 font-medium">Âmbito</th>
                    <td className="p-4">Gestão transversal</td>
                    <td className="p-4">Profissional independente</td>
                    <td className="p-4">Equipas e PME</td>
                    <td className="p-4">Necessidades específicas</td>
                  </tr>
                  <tr>
                    <th scope="row" className="p-4 font-medium">Utilizadores e permissões</th>
                    <td className="p-4">Condições do Core</td>
                    <td className="p-4">Limites por definir</td>
                    <td className="p-4">Limites por definir</td>
                    <td className="p-4">A definir por âmbito</td>
                  </tr>
                  <tr>
                    <th scope="row" className="p-4 font-medium">Armazenamento</th>
                    <td className="p-4">Quota por definir</td>
                    <td className="p-4">Quota por definir</td>
                    <td className="p-4">Quota por definir</td>
                    <td className="p-4">A definir por âmbito</td>
                  </tr>
                  <tr>
                    <th scope="row" className="p-4 font-medium">Módulos especializados</th>
                    <td className="p-4">Add-ons, quando disponíveis</td>
                    <td className="p-4">Contratação separada</td>
                    <td className="p-4">Contratação separada</td>
                    <td className="p-4">Contratação separada</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mx-auto max-w-3xl text-center text-sm text-muted-foreground">
              Os preços gerais, limites e condições comerciais ainda estão por definir. Serão comunicados antes de qualquer contratação; não existe, nesta fase, cobrança ou checkout automático na plataforma.
            </p>
          </div>
        </section>

        <section className="border-y border-border bg-secondary/30 px-6 py-14">
          <div className="mx-auto max-w-4xl space-y-4 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Armazenamento documental</p>
            <h2 className="text-3xl font-bold tracking-tight">Espaço para a evidência do seu trabalho.</h2>
            <p className="leading-relaxed text-muted-foreground">
              O FKT Cofre centraliza documentos e evidências do espaço de trabalho, partilhados pelas aplicações e módulos autorizados. A capacidade base acompanha o enquadramento comercial; quando precisar de mais espaço, poderá contratar armazenamento adicional sem criar outro espaço de trabalho.
            </p>
            <p className="text-sm text-muted-foreground">
              As quotas, os preços e a disponibilidade deste complemento ainda estão por aprovar e serão comunicados antes de qualquer contratação.
            </p>
          </div>
        </section>

        <section className="px-6 py-16">
          <div className="mx-auto max-w-3xl space-y-6">
            <div className="space-y-2 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Dúvidas frequentes</p>
              <h2 className="text-3xl font-bold tracking-tight">Antes de começar</h2>
            </div>
            <div className="divide-y divide-border rounded-lg border border-border">
              <details className="p-4">
                <summary className="cursor-pointer font-medium">O FKT Core é gratuito?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Sim. O FKT Core é gratuito. Pode começar a utilizá-lo sem contratar um módulo especializado.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Posso utilizar apenas o Core?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Sim. O Core é a base transversal da plataforma e tem utilidade própria. Os módulos são opcionais e destinam-se a actividades com necessidades específicas.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como funcionam os módulos?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Cada módulo acrescenta processos especializados à plataforma. A disponibilidade e as condições de acesso são indicadas na respectiva página.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Onde posso consultar os preços?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Os preços e as condições de cada nível ou módulo são comunicados antes de qualquer contratação. Pode pedir informação à equipa FKT.</p>
              </details>
            </div>
            <div className="space-y-3 text-center">
              <h3 className="text-xl font-semibold">Quer perceber qual o enquadramento adequado?</h3>
              <p className="text-sm text-muted-foreground">Explique-nos a sua actividade. A equipa FKT ajuda a esclarecer as opções disponíveis.</p>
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

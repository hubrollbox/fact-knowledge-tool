import { useEffect, useState, type ComponentType } from 'react';
import { setPublicPageMetadata } from '@/lib/seo';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { ArrowRight, Boxes, FolderKanban, ShieldCheck, Network, FileText, HardHat, Dog, ClipboardList, Scale, CarFront, UserPlus, FileCheck2, Users, Package, CalendarDays, Archive } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { getModuloPublicoPath, modulosPublicos } from '@/data/catalogoPublico';
import { ModuloEstadoPublico } from '@/components/modulos/ModuloEstadoPublico';

const icons: Record<string, ComponentType<{ className?: string }>> = {
  HardHat, Scale, Dog, CarFront, ClipboardCheck: ClipboardList, ClipboardSearch: ClipboardList, ShieldCheck,
};

const moduleThemeClasses: Record<string, string> = {
  obras: 'fkt-works-theme', inspect: 'fkt-inspect-theme', perito: 'fkt-perito-theme',
  juridico: 'fkt-lex-theme', canil: 'fkt-vet-theme', compliance: 'fkt-compliance-theme', fleet: 'fkt-fleet-theme',
};

const corePillars = [
  { icon: Users, title: 'Entidades e clientes', description: 'Mantenha os dados das entidades e os contactos de trabalho num registo comum.' },
  { icon: Package, title: 'Produtos e serviços', description: 'Organize o catálogo do que a organização fornece, com referências e informação comercial.' },
  { icon: FolderKanban, title: 'Projectos e assuntos', description: 'Agrupe actividade, informação e documentação por projecto ou assunto.' },
  { icon: CalendarDays, title: 'Tarefas e agenda', description: 'Registe responsabilidades, datas e actividade a acompanhar.' },
  { icon: FileText, title: 'Tesouraria', description: 'Registe e acompanhe receitas, despesas, compromissos, contas e movimentos.' },
  { icon: Archive, title: 'Cofre', description: 'Reúna documentos no serviço de arquivo transversal do Core, com acesso sujeito a permissões.' },
  { icon: ShieldCheck, title: 'Membros e permissões', description: 'Organize o acesso ao espaço de trabalho de acordo com os papéis atribuídos.' },
];

export default function LandingPage() {
  const { user, loading } = useAuth();
  const [showMobileCta, setShowMobileCta] = useState(false);

  useEffect(() => {
    const updateVisibility = () => setShowMobileCta(window.scrollY > 420);
    updateVisibility();
    window.addEventListener('scroll', updateVisibility, { passive: true });
    return () => window.removeEventListener('scroll', updateVisibility);
  }, []);

  useEffect(() => {
    setPublicPageMetadata(
      'FKT — Gestão técnica com evidência',
      'O FKT é software de gestão técnica com evidência para pequenas empresas e escritórios técnicos. Organize o trabalho, relacione informação e acompanhe decisões num só espaço.',
    );
  }, []);

  if (!loading && user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="px-6 py-20 md:py-28">
          <div className="mx-auto max-w-5xl text-center space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
              <ShieldCheck className="h-3 w-3" /> Para pequenas empresas e escritórios técnicos
            </div>
            <h1 className="text-4xl font-bold tracking-tight leading-tight md:text-6xl">
              Gestão técnica com evidência.
              <br />
              <span className="text-muted-foreground">O trabalho organizado. A evidência ligada.</span>
            </h1>
            <p className="mx-auto max-w-2xl text-lg leading-relaxed text-muted-foreground md:text-xl">
              Organize o trabalho, ligue registos e documentos ao seu contexto e acompanhe decisões num único espaço.
            </p>
            <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
              <Button asChild size="lg"><Link to="/login?mode=register">Criar conta gratuita <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
              <Button asChild size="lg" variant="outline"><Link to="/como-funciona">Ver como funciona</Link></Button>
            </div>
            <p className="text-xs text-muted-foreground">A criação de conta exige confirmação do email. A activação dos módulos especializados está sujeita ao processo de aprovação aplicável.</p>
            <Link to="/novidades" className="inline-flex items-center text-sm font-medium text-primary hover:underline">Consultar estado dos módulos e novidades <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </div>
        </section>

        <section id="como-funciona" className="border-y border-border bg-secondary/30 px-6 py-20 md:py-24">
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <div className="space-y-5">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">O problema</p>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Informação dispersa dificulta o acompanhamento e a decisão.</h2>
              <p className="leading-relaxed text-muted-foreground">Uma fotografia pode perder o significado quando fica separada da ocorrência a que pertence. Uma decisão torna-se difícil de justificar quando não está ligada aos documentos e às evidências que a sustentaram. Uma tarefa pode ficar esquecida quando não tem responsável nem acompanhamento.</p>
              <p className="leading-relaxed text-muted-foreground">O FKT mantém a informação relacionada com o assunto, processo ou actividade a que pertence.</p>
            </div>
            <ol className="grid gap-4 sm:grid-cols-2">
              {[
                { icon: UserPlus, title: 'Registar', description: 'Crie a conta e organize o espaço de trabalho da sua actividade.' },
                { icon: FolderKanban, title: 'Organizar', description: 'Reúna entidades, projectos, assuntos, tarefas e processos no mesmo contexto.' },
                { icon: FileCheck2, title: 'Evidência', description: 'Associe documentos, registos e observações ao trabalho a que dizem respeito.' },
                { icon: Scale, title: 'Decidir', description: 'Analise a informação disponível e registe decisões, responsáveis e acompanhamento.' },
              ].map(({ icon: Icon, title, description }, index) => (
                <li key={title} className="rounded-lg border border-border bg-card p-5">
                  <div className="mb-3 flex items-center gap-3">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground"><Icon className="h-4 w-4" /></span>
                    <span className="text-xs font-semibold tracking-wider text-muted-foreground">0{index + 1}</span>
                  </div>
                  <h3 className="mb-2 font-semibold">{title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="core" className="scroll-mt-24 px-6 py-20 md:py-24">
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="mx-auto max-w-3xl space-y-4 text-center">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">O ponto de partida</p>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">FKT Core. A base gratuita da plataforma.</h2>
              <p className="leading-relaxed text-muted-foreground">O FKT Core é um produto de gestão operacional com utilidade própria. Reúne entidades, catálogo de produtos e serviços, projectos, assuntos, tarefas, agenda, Tesouraria e Cofre no mesmo espaço de trabalho. Os módulos acrescentam processos especializados à mesma plataforma, de acordo com a respectiva disponibilidade.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {corePillars.map(({ icon: Icon, title, description }) => (
                <article key={title} className="rounded-lg border border-border bg-card p-6">
                  <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground"><Icon className="h-5 w-5" /></div>
                  <h3 className="mb-2 font-semibold">{title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
                </article>
              ))}
            </div>
            <p className="mx-auto max-w-3xl text-center text-sm text-muted-foreground">O mesmo ambiente reúne o Core — incluindo Tesouraria — e os módulos especializados activados. A visão transversal permite acompanhar o trabalho sem separar a gestão comum dos processos específicos. O acesso depende das permissões atribuídas e da activação de cada módulo.</p>
            <p className="mx-auto max-w-3xl text-center text-sm text-muted-foreground"><strong>FKT Cofre.</strong> Serviço documental transversal integrado no FKT Core. A listagem de documentos está disponível para utilizadores autorizados. Os percursos de carregamento, análise antimalware, disponibilização e descarga segura, bem como as integrações por módulo, continuam sujeitos a validação. O Cofre não se confunde com a antiga funcionalidade de dossiers arquivados.</p>
          </div>
        </section>

        <section className="border-y border-border bg-secondary/30 px-6 py-20 md:py-24">
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="mx-auto max-w-3xl space-y-4 text-center">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Dois modos de trabalho. Uma só continuidade.</p>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Campo e Escritório: cada dimensão no seu lugar.</h2>
              <p className="leading-relaxed text-muted-foreground">O FKT acompanha diferentes momentos do trabalho: recolha de informação no local, organização, análise e acompanhamento no escritório.</p>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <article className="rounded-lg border border-border bg-card p-6">
                <p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">Campo · profissional individual · telemóvel</p>
                <h3 className="text-xl font-semibold">Actuar e recolher informação no local.</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Consulte a informação necessária e registe observações, ocorrências e evidências, de acordo com as capacidades do módulo utilizado.</p>
              </article>
              <article className="rounded-lg border border-border bg-card p-6">
                <p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">Escritório · processamento e análise</p>
                <h3 className="text-xl font-semibold">Tratar informação, analisar e decidir.</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Organize registos, relacione evidências, desenvolva análises e acompanhe responsabilidades e prazos.</p>
              </article>
            </div>
            <p className="mx-auto max-w-3xl text-center text-sm text-muted-foreground">Campo e Escritório são modos de trabalho transversais ao FKT Core e aos módulos especializados, não aplicações nem workspaces separados. Cada módulo define as operações adequadas a cada modo. A experiência móvel não significa que todas as operações funcionem offline; essa capacidade depende de implementação e validação específicas.</p>
          </div>
        </section>

        <section id="aplicacoes-instalaveis" className="border-y border-border bg-secondary/30 px-6 py-16 md:py-20">
          <div className="mx-auto max-w-5xl space-y-8">
            <div className="mx-auto max-w-3xl space-y-3 text-center">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Aplicações instaláveis</p>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">FKT Escritório e FKT Campo.</h2>
              <p className="leading-relaxed text-muted-foreground">Duas experiências ligadas à mesma conta, workspace, permissões e dados. As versões abaixo são builds de avaliação, não versões finais de produção.</p>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <article className="rounded-lg border border-border bg-card p-6">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Desktop · Windows e Linux</p>
                <h3 className="mt-2 text-xl font-semibold">FKT Escritório</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Instaladores de avaliação para Windows e Linux já foram compilados. O macOS ainda não tem artefacto disponível nesta execução.</p>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  <li>Builds temporárias da execução CI de 27/12/2026.</li>
                  <li>Ainda não validadas em computadores reais.</li>
                  <li>Os artefactos expiram em 26/01/2027.</li>
                </ul>
                <Button asChild className="mt-5 w-full">
                  <a href="https://github.com/hubrollbox/fact-knowledge-tool/actions/runs/52167003209" target="_blank" rel="noreferrer">
                    Obter instaladores de avaliação <ArrowRight className="ml-2 h-4 w-4" />
                  </a>
                </Button>
                <p className="mt-2 text-xs text-muted-foreground">Na execução, descarregue fkt-escritorio-windows ou fkt-escritorio-linux, conforme o sistema operativo.</p>
              </article>
              <article id="fkt-campo-android" className="rounded-lg border border-border bg-card p-6">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Android · versão experimental</p>
                <h3 className="mt-2 text-xl font-semibold">FKT Campo</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Está disponível uma APK debug/POC para avaliação técnica. Não é uma versão de produção nem deve ser utilizada com dados reais.</p>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  <li>A instalação fora da Google Play pode apresentar um aviso do Play Protect.</li>
                  <li>A validação funcional e de segurança continua pendente.</li>
                  <li>O artefacto expira em 03/01/2027.</li>
                </ul>
                <Button asChild variant="outline" className="mt-5 w-full">
                  <a href="https://github.com/hubrollbox/fact-knowledge-tool/actions/runs/52126628930" target="_blank" rel="noreferrer">
                    Obter APK experimental <ArrowRight className="ml-2 h-4 w-4" />
                  </a>
                </Button>
                <p className="mt-2 text-xs text-muted-foreground">Descarregue o artefacto fkt-campo-android-debug-poc-not-for-production.</p>
              </article>
            </div>
            <p className="text-center text-xs text-muted-foreground">Estas ligações dão acesso a artefactos temporários do processo de compilação. Não representam ainda a distribuição permanente através do site FKT. Campo e Escritório partilham a plataforma; o Campo funciona online nesta fase e não promete utilização offline.</p>
          </div>
        </section>

        <section className="px-6 py-16 md:py-20">
          <div className="mx-auto max-w-6xl space-y-8">
            <div className="mx-auto max-w-3xl space-y-3 text-center">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Para quem</p>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Trabalho técnico que exige contexto e evidência.</h2>
              <p className="leading-relaxed text-muted-foreground">Comece pela área que melhor corresponde à sua actividade. A disponibilidade concreta de cada módulo está identificada na respectiva página.</p>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              <article className="rounded-lg border border-border bg-card p-6">
                <HardHat className="mb-4 h-6 w-6 text-primary" />
                <h3 className="font-semibold">Fiscalização de obra</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Organização de trabalho, acompanhamento de assuntos e relação entre registos e evidências de obra.</p>
                <Link to="/modulos/obras" className="mt-4 inline-flex items-center text-sm font-medium text-primary hover:underline">Conhecer Obras <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </article>
              <article className="rounded-lg border border-border bg-card p-6">
                <ClipboardList className="mb-4 h-6 w-6 text-primary" />
                <h3 className="font-semibold">Segurança alimentar</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Registo e acompanhamento de verificações e evidências no contexto de procedimentos HACCP.</p>
                <Link to="/modulos/inspect" className="mt-4 inline-flex items-center text-sm font-medium text-primary hover:underline">Conhecer Inspect <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </article>
              <article className="rounded-lg border border-border bg-card p-6">
                <FileText className="mb-4 h-6 w-6 text-primary" />
                <h3 className="font-semibold">Vistoria imobiliária</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Organização de processos de vistoria, observações técnicas e evidência associada.</p>
                <Link to="/modulos/perito" className="mt-4 inline-flex items-center text-sm font-medium text-primary hover:underline">Conhecer Perito <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </article>
            </div>
          </div>
        </section>

        <section id="modulos" className="border-y border-border bg-secondary/30 px-6 py-20 md:py-24">
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="mx-auto max-w-3xl space-y-4 text-center">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Módulos especializados</p>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Uma base comum. Processos especializados por actividade.</h2>
              <p className="leading-relaxed text-muted-foreground">Cada área profissional tem processos, responsabilidades e requisitos próprios. Os módulos FKT respondem a essas diferenças, mantendo a base comum de organização, contexto e rastreabilidade.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {modulosPublicos.map((mod) => {
                const Icon = icons[mod.icone] ?? FileText;
                return (
                  <article key={mod.slug} className={`flex flex-col rounded-lg border border-border bg-card p-6 ${moduleThemeClasses[mod.slug] ?? ''}`}>
                    <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-md border border-primary/20 bg-primary/[0.08] text-primary"><Icon className="h-5 w-5" /></div>
                    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{mod.nome}</h3><ModuloEstadoPublico modulo={mod} /></div>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{mod.tagline ?? mod.descricao}</p>
                    {mod.problemas?.[0] && <p className="mt-3 flex-1 text-xs leading-relaxed text-muted-foreground">{mod.problemas[0]}</p>}
                    <Button asChild variant="outline" className="mt-5 w-full"><Link to={getModuloPublicoPath(mod.slug)}>Conhecer {mod.nome} <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="px-6 py-20 md:py-24">
          <div className="mx-auto max-w-3xl space-y-5 text-center">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Uma plataforma. Vários módulos especializados.</p>
            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Uma plataforma. Uma base comum. Vários módulos especializados.</h2>
            <p className="leading-relaxed text-muted-foreground">O FKT Core assegura a gestão transversal. Os módulos especializados acrescentam processos próprios, partilhando a mesma plataforma, conta e espaço de trabalho.</p>
            <div className="flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg"><Link to="/login?mode=register">Criar conta FKT <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
              <Button asChild size="lg" variant="outline"><Link to="/modulos">Conhecer os módulos</Link></Button>
            </div>
          </div>
        </section>
      </main>
      {showMobileCta && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-lg backdrop-blur md:hidden">
          <Button asChild className="w-full"><Link to="/login?mode=register">Criar conta gratuita <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
        </div>
      )}
      <Footer />
    </div>
  );
}

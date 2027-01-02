import { useEffect, useState, type ComponentType } from 'react';
import { setPublicPageMetadata } from '@/lib/seo';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { ArrowRight, FolderKanban, ShieldCheck, FileText, HardHat, Dog, ClipboardList, Scale, CarFront, UserPlus, FileCheck2, Users, Package, CalendarDays, Archive } from 'lucide-react';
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
  { icon: Archive, title: 'Cofre', description: 'Consulte e descarregue documentos no serviço documental transversal do Core, com acesso reservado a perfis autorizados.' },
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
            <Link to="/aplicacoes" className="inline-flex items-center text-sm font-medium text-primary hover:underline">Consultar disponibilidade dos módulos <ArrowRight className="ml-2 h-4 w-4" /></Link>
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
              <p className="leading-relaxed text-muted-foreground">O FKT Core é a base gratuita de gestão operacional da plataforma. Reúne entidades, catálogo de produtos e serviços, projectos, assuntos, tarefas, agenda, Tesouraria e Cofre. O espaço de trabalho é a área própria da organização onde se concentram os seus membros, permissões e registos. Os módulos acrescentam processos especializados à mesma plataforma, de acordo com a respectiva disponibilidade.</p>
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
            <p className="mx-auto max-w-3xl text-center text-sm text-muted-foreground"><strong>FKT Cofre.</strong> Serviço documental transversal do FKT Core. Nesta versão, a consulta e a descarga de documentos estão disponíveis para o titular do espaço de trabalho e o Administrador Global. O carregamento de novos documentos e a integração com módulos ainda não estão disponíveis. O Cofre não se confunde com a antiga funcionalidade de dossiers arquivados.</p>
          </div>
        </section>

        <section id="campo-escritorio" className="border-y border-border bg-secondary/30 px-6 py-20 md:py-24">
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="mx-auto max-w-3xl space-y-4 text-center">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Duas aplicações. Uma só plataforma.</p>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">FKT Campo e FKT Escritório: cada aplicação no seu lugar.</h2>
              <p className="leading-relaxed text-muted-foreground">A oferta FKT organiza-se em duas aplicações ligadas à mesma conta, espaço de trabalho, permissões e dados: uma orientada ao trabalho no terreno e outra ao trabalho de organização e análise. Não são produtos separados nem exigem contas independentes.</p>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <article className="rounded-lg border border-border bg-card p-6">
                <p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">FKT Campo · Android · em testes</p>
                <h3 className="text-xl font-semibold">Actuar e recolher informação no local.</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Aplicação Android dedicada aos fluxos de trabalho no terreno. A versão actual destina-se a testes; a disponibilização geral depende da validação funcional em equipamentos reais.</p>
              </article>
              <article className="rounded-lg border border-border bg-card p-6">
                <p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">FKT Escritório · Web · computador e versão móvel gratuita</p>
                <h3 className="text-xl font-semibold">Tratar informação, analisar e decidir.</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Organize registos, relacione evidências, desenvolva análises e acompanhe responsabilidades e prazos, com acesso às capacidades do FKT Core e dos módulos autorizados.</p>
              </article>
            </div>
            <p className="mx-auto max-w-3xl text-center text-sm text-muted-foreground">FKT Campo e FKT Escritório são duas experiências da mesma plataforma. Partilham conta, espaço de trabalho, permissões e dados; cada utilizador trabalha na aplicação adequada à tarefa, sem duplicação de informação.</p>
          </div>
        </section>

        <section id="modulos" className="border-y border-border bg-background px-6 py-20 md:py-24">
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

        <section className="border-t border-border bg-secondary/20 px-6 py-16 md:py-20">
          <div className="mx-auto max-w-4xl space-y-5 text-center">
            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Comece a organizar o seu trabalho.</h2>
            <p className="mx-auto max-w-2xl leading-relaxed text-muted-foreground">Crie gratuitamente a sua conta FKT Core ou consulte as modalidades e condições de utilização da plataforma.</p>
            <div className="flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg"><Link to="/login?mode=register">Criar conta gratuita <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
              <Button asChild size="lg" variant="outline"><Link to="/precos">Ver preços</Link></Button>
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

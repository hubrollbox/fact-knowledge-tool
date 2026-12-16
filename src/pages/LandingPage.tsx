import { useEffect, type ComponentType } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { ArrowRight, Boxes, FolderKanban, ShieldCheck, Network, FileText, HardHat, Dog, ClipboardList, Scale } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { modulosPublicos } from '@/data/catalogoPublico';
import { ModuloEstadoPublico } from '@/components/modulos/ModuloEstadoPublico';

const icons: Record<string, ComponentType<{ className?: string }>> = {
  HardHat, Scale, Dog, ClipboardCheck: ClipboardList, ClipboardSearch: ClipboardList, ShieldCheck,
};

const moduleThemeClasses: Record<string, string> = {
  obras: 'fkt-works-theme', inspect: 'fkt-inspect-theme', perito: 'fkt-perito-theme',
  juridico: 'fkt-lex-theme', canil: 'fkt-vet-theme', compliance: 'fkt-compliance-theme',
};

const corePillars = [
  { icon: FolderKanban, title: 'Trabalho organizado', description: 'Um contexto comum para acompanhar clientes, assuntos e actividade da organização.' },
  { icon: ShieldCheck, title: 'Responsabilidades claras', description: 'Papéis e permissões ajudam a definir quem consulta, regista, acompanha ou valida informação.' },
  { icon: Network, title: 'Informação ligada', description: 'Registos, documentos e evidências mantêm a relação com o trabalho a que pertencem.' },
  { icon: Boxes, title: 'Especialização por actividade', description: 'Os módulos acrescentam processos próprios sem separar a organização do trabalho.' },
  { icon: FileText, title: 'Tesouraria integrada', description: 'Finance faz parte do Core para registar e acompanhar receitas, despesas, compromissos, contas e movimentos.' },
];

export default function LandingPage() {
  const { user, loading } = useAuth();

  useEffect(() => {
    document.title = 'FKT — Gestão técnica com evidência';
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', 'O FKT é software de gestão técnica com evidência para pequenas empresas e escritórios técnicos. Organize o trabalho, relacione informação e acompanhe decisões num só espaço.');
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
              Gestão com prova.
              <br />
              <span className="text-muted-foreground">O trabalho organizado. A evidência ligada.</span>
            </h1>
            <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground md:text-xl">
              O FKT é software de gestão técnica com evidência. Organize clientes, trabalho, responsabilidades, documentos e acompanhamento num só espaço — mantendo o contexto do que foi feito e o fundamento das decisões.
            </p>
            <p className="mx-auto max-w-3xl leading-relaxed text-muted-foreground">
              O acesso inicial ao FKT Core é gratuito durante 12 meses, contados a partir da conclusão da configuração inicial do workspace. Após esse período, a continuidade depende de existir pelo menos um módulo especializado operacional activo no workspace ou de uma prorrogação administrativa válida. O Core inclui a área Finance para gestão operacional de tesouraria. Os módulos especializados podem ser solicitados em função da actividade.
            </p>
            <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
              <Button asChild size="lg"><Link to="/login?mode=register">Criar conta FKT <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
              <Button asChild size="lg" variant="outline"><a href="#como-funciona">Ver como funciona</a></Button>
            </div>
            <p className="text-xs text-muted-foreground">A criação de conta exige confirmação do email. A activação dos módulos especializados está sujeita ao processo de aprovação aplicável.</p>
          </div>
        </section>

        <section id="como-funciona" className="border-y border-border bg-secondary/30 px-6 py-20 md:py-24">
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <div className="space-y-5">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">O problema</p>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">O problema não é apenas guardar informação. É conseguir relacioná-la.</h2>
              <p className="leading-relaxed text-muted-foreground">Uma fotografia pode perder o significado quando fica separada da ocorrência a que pertence. Uma decisão torna-se difícil de justificar quando não está ligada aos documentos e às evidências que a sustentaram. Uma tarefa pode ficar esquecida quando não tem responsável nem acompanhamento.</p>
              <p className="leading-relaxed text-muted-foreground">O FKT organiza a informação em torno do assunto, processo ou actividade a que pertence.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                ['Informação dispersa', 'Documentos, mensagens, fotografias e registos repartidos por diferentes suportes.'],
                ['Contexto perdido', 'Dificuldade em relacionar observações, documentos, evidências e decisões.'],
                ['Acompanhamento fragmentado', 'Responsabilidades, prazos e acções acompanhados em ferramentas separadas.'],
                ['Histórico difícil de reconstruir', 'Falta de uma sequência clara entre o registo, a análise, a decisão e a execução.'],
              ].map(([title, description]) => (
                <article key={title} className="rounded-lg border border-border bg-card p-5">
                  <h3 className="mb-2 font-semibold">{title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="core" className="px-6 py-20 md:py-24">
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="mx-auto max-w-3xl space-y-4 text-center">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">O ponto de partida</p>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">FKT Core. A base transversal do ecossistema.</h2>
              <p className="leading-relaxed text-muted-foreground">O FKT Core é o produto de entrada do ecossistema. O acesso inicial é gratuito durante 12 meses, a partir da conclusão da configuração inicial do workspace. Depois desse período, a continuidade depende de pelo menos um módulo especializado operacional activo ou de uma prorrogação administrativa válida. O Core dá à empresa uma base comum para organizar e acompanhar o trabalho; os módulos especializados acrescentam os processos próprios de cada actividade.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {corePillars.map(({ icon: Icon, title, description }) => (
                <article key={title} className="rounded-lg border border-border bg-card p-6">
                  <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground"><Icon className="h-5 w-5" /></div>
                  <h3 className="mb-2 font-semibold">{title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
                </article>
              ))}
            </div>
            <p className="mx-auto max-w-3xl text-center text-sm text-muted-foreground">O mesmo ambiente reúne as capacidades do Core — incluindo Finance — e os módulos especializados autorizados. A visão transversal ajuda a acompanhar o trabalho e as pendências sem perder a ligação entre a gestão comum e os processos especializados. O acesso a cada capacidade depende das permissões atribuídas e, no caso dos módulos, da respectiva activação.</p>
          </div>
        </section>

        <section className="border-y border-border bg-secondary/30 px-6 py-20 md:py-24">
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="mx-auto max-w-3xl space-y-4 text-center">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Dois modos de trabalho. Uma só continuidade.</p>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Terreno e Escritório: cada dimensão no seu lugar.</h2>
              <p className="leading-relaxed text-muted-foreground">O trabalho profissional exige momentos diferentes. No terreno, o profissional individual precisa de uma experiência simples e móvel para actuar e registar. No escritório, a informação é tratada, organizada, processada e analisada. O FKT liga estas duas dimensões no mesmo contexto de trabalho.</p>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <article className="rounded-lg border border-border bg-card p-6">
                <p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">Terreno · profissional individual · telemóvel</p>
                <h3 className="text-xl font-semibold">Actuar e recolher informação no local.</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Uma experiência móvel, directa e orientada para o profissional que está no local de trabalho. Permite consultar a informação essencial, executar operações autorizadas, registar observações, ocorrências e tarefas, e recolher fotografias, medições ou outras evidências previstas no módulo.</p>
              </article>
              <article className="rounded-lg border border-border bg-card p-6">
                <p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">Escritório · processamento e análise</p>
                <h3 className="text-xl font-semibold">Tratar informação, analisar e decidir.</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Uma experiência orientada para o processamento do trabalho: preparar e rever informação, relacionar registos e evidências, desenvolver análises, configurar processos, acompanhar responsabilidades e prazos, e produzir relatórios ou outros entregáveis.</p>
              </article>
            </div>
            <p className="mx-auto max-w-3xl text-center text-sm text-muted-foreground">Terreno e Escritório são modos de trabalho transversais ao FKT Core e aos módulos especializados, não aplicações nem workspaces separados. Cada módulo define as operações adequadas a cada modo. A experiência móvel não significa que todas as operações funcionem offline; essa capacidade depende de implementação e validação específicas.</p>
          </div>
        </section>

        <section id="modulos" className="border-y border-border bg-secondary/30 px-6 py-20 md:py-24">
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="mx-auto max-w-3xl space-y-4 text-center">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Módulos especializados</p>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Um núcleo comum. Ferramentas adaptadas a cada actividade.</h2>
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
                    <Button asChild variant="outline" className="mt-5 w-full"><Link to={`/modulos/${mod.slug}`}>Conhecer {mod.nome} <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="px-6 py-20 md:py-24">
          <div className="mx-auto max-w-3xl space-y-5 text-center">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Uma plataforma. Vários produtos especializados.</p>
            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Uma conta FKT. Módulos autónomos.</h2>
            <p className="leading-relaxed text-muted-foreground">O FKT Core assegura a identidade, o workspace e as capacidades transversais, incluindo Finance. Works, Inspect, Lex, Vet, Perito e Compliance são módulos especializados, cada um com processos próprios, que partilham a mesma base comum.</p>
            <div className="flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg"><Link to="/login?mode=register">Criar conta FKT <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
              <Button asChild size="lg" variant="outline"><Link to="/modulos">Explorar os módulos</Link></Button>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

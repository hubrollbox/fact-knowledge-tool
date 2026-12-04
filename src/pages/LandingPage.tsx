import { useEffect, type ComponentType } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Boxes, FolderKanban, ShieldCheck, Network, FileText, HardHat, ClipboardCheck, ClipboardList, Dog, Scale } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { modulosPublicos } from '@/data/catalogoPublico';
import { ModuloEstadoPublico } from '@/components/modulos/ModuloEstadoPublico';

const icons: Record<string, ComponentType<{ className?: string }>> = {
  HardHat, Scale, Dog, ClipboardCheck, ClipboardSearch: ClipboardList, ShieldCheck,
};

const corePillars = [
  { icon: FolderKanban, title: 'Um espaço de trabalho', description: 'Um contexto principal para a organização, os membros e a informação de trabalho.' },
  { icon: ShieldCheck, title: 'Acessos definidos', description: 'Papéis e permissões delimitam quem pode consultar ou alterar informação.' },
  { icon: Network, title: 'Informação relacionada', description: 'Registos, documentos, evidências, decisões e acções mantêm o respectivo contexto.' },
  { icon: Boxes, title: 'Módulos especializados', description: 'Cada área tem linguagem, estrutura e processos próprios, assentes na mesma fundação.' },
];

export default function LandingPage() {
  useEffect(() => {
    document.title = 'FKT — Informação organizada. Trabalho com contexto.';
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', 'O FKT é uma plataforma modular que liga informação, evidências, decisões e acções. Conheça o Core e os módulos Works, Lex, Vet, Inspect, Perito e Compliance.');
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="px-6 py-24 md:py-32">
          <div className="mx-auto max-w-5xl text-center space-y-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
              <ShieldCheck className="h-3 w-3" /> Uma plataforma. Diferentes áreas profissionais.
            </div>
            <h1 className="text-4xl font-bold tracking-tight leading-tight md:text-6xl">
              Menos informação dispersa.
              <br />
              <span className="text-muted-foreground">Mais contexto para decidir e agir.</span>
            </h1>
            <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground md:text-xl">
              O FKT ajuda profissionais e equipas a transformar documentos, fotografias, registos e observações em informação organizada e relacionada. Para que seja mais simples perceber o que aconteceu, que evidência existe, o que foi decidido e o que falta acompanhar.
            </p>
            <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
              <Button asChild size="lg"><a href="#modulos">Descobrir os módulos <ArrowRight className="ml-2 h-4 w-4" /></a></Button>
              <Button asChild size="lg" variant="outline"><Link to="/modulos/obras#pedido-piloto">Pedir acesso ao piloto Works</Link></Button>
            </div>
          </div>
        </section>

        <section className="border-y border-border bg-secondary/30 px-6 py-20 md:py-24">
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <div className="space-y-5">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">O problema</p>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">O trabalho não está apenas nos documentos. Está nas relações entre eles.</h2>
              <p className="leading-relaxed text-muted-foreground">Uma fotografia sem contexto, uma decisão sem fundamento acessível ou uma tarefa sem responsável obrigam a reconstruir o que aconteceu. O FKT foi pensado para manter esses elementos ligados ao assunto a que pertencem.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                ['Informação dispersa', 'Documentos, mensagens, fotografias e folhas de cálculo em locais diferentes.'],
                ['Contexto perdido', 'Dificuldade em ligar uma observação à evidência e à decisão correspondente.'],
                ['Seguimento fragmentado', 'Responsáveis, prazos e acções acompanhados em ferramentas separadas.'],
                ['Histórico difícil de reconstruir', 'Falta de uma sequência clara entre registo, análise, decisão e execução.'],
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
              <p className="text-xs uppercase tracking-wider text-muted-foreground">A fundação comum</p>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">FKT Core</h2>
              <p className="leading-relaxed text-muted-foreground">O Core assegura a estrutura transversal da plataforma: conta, workspace, equipa, permissões e capacidades comuns de organização e rastreabilidade. Os módulos aplicam essa base aos processos concretos de cada actividade, sem misturar os seus modelos de trabalho.</p>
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
            <p className="mx-auto max-w-3xl text-center text-sm text-muted-foreground">Cada workspace utiliza um módulo activo de cada vez. A mudança de módulo não cria outro workspace; os dados e processos específicos de cada área mantêm-se separados. A disponibilidade depende do estado do módulo e das permissões atribuídas.</p>
          </div>
        </section>

        <section className="border-y border-border bg-secondary/30 px-6 py-20 md:py-24">
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="mx-auto max-w-3xl space-y-4 text-center">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Um fluxo de trabalho ligado</p>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Do escritório ao terreno. E do terreno de volta ao escritório.</h2>
              <p className="leading-relaxed text-muted-foreground">No FKT Works, a mesma obra reúne o registo feito no local e o trabalho de análise e acompanhamento. A equipa documenta visitas e ocorrências no terreno; a informação fica associada à obra para consulta, análise e seguimento no escritório.</p>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <article className="rounded-lg border border-border bg-card p-6">
                <p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">No escritório</p>
                <h3 className="text-xl font-semibold">Analisar e decidir com contexto</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Consultar o diário e as fotografias da obra, desenvolver a análise das ocorrências, registar decisões e definir acções correctivas com responsáveis e prazos.</p>
              </article>
              <article className="rounded-lg border border-border bg-card p-6">
                <p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">No terreno</p>
                <h3 className="text-xl font-semibold">Registar o que acontece na obra</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Documentar visitas no diário, criar ocorrências com descrição, fotografia e prioridade, e deixar a informação ligada à obra para tratamento posterior.</p>
              </article>
            </div>
            <p className="mx-auto max-w-3xl text-center text-xs text-muted-foreground">O fluxo descrito corresponde às capacidades do FKT Works. A captura offline está limitada a operações específicas do módulo e depende da sincronização posterior; não é uma garantia de funcionamento offline de toda a plataforma.</p>
          </div>
        </section>

        <section id="modulos" className="border-y border-border bg-secondary/30 px-6 py-20 md:py-24">
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="mx-auto max-w-3xl space-y-4 text-center">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Soluções por actividade</p>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Um método comum. Ferramentas para trabalhos diferentes.</h2>
              <p className="leading-relaxed text-muted-foreground">Conheça os módulos FKT e a forma como cada um procura organizar o trabalho no seu sector. As áreas previstas não significam, por si só, que o módulo esteja disponível para utilização.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {modulosPublicos.map((mod) => {
                const Icon = icons[mod.icone] ?? FileText;
                return (
                  <article key={mod.slug} className="flex flex-col rounded-lg border border-border bg-card p-6">
                    <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground"><Icon className="h-5 w-5" /></div>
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
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Começar pelo essencial</p>
            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">O primeiro passo é perceber se o FKT se adapta ao seu trabalho.</h2>
            <p className="leading-relaxed text-muted-foreground">O FKT Works organiza visitas, registos, ocorrências, evidências e acções de acompanhamento no contexto de cada obra.</p>
            <div className="flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg"><Link to="/modulos/obras#pedido-piloto">Pedir acesso ao piloto Works <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
              <Button asChild size="lg" variant="outline"><Link to="/modulos">Ver todos os módulos</Link></Button>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardList, FolderKanban, FileCheck2, Scale, Smartphone, Monitor } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { setPublicPageMetadata } from '@/lib/seo';

const steps = [
  { number: '01', icon: ClipboardList, title: 'Registar', description: 'Registe actividades, observações, ocorrências e tarefas no contexto do trabalho a que pertencem.' },
  { number: '02', icon: FolderKanban, title: 'Organizar', description: 'Relacione informação com entidades, projectos e assuntos; associe opcionalmente cada tarefa a um ou vários projectos.' },
  { number: '03', icon: FileCheck2, title: 'Reunir evidência', description: 'Associe documentos, fotografias e outros registos para preservar o contexto e o histórico.' },
  { number: '04', icon: Scale, title: 'Analisar e decidir', description: 'Consulte o que foi registado, acompanhe tarefas e use a informação reunida como apoio à decisão profissional.' },
];

export default function ComoFunciona() {
  useEffect(() => setPublicPageMetadata('Como funciona — FKT', 'Veja como o FKT relaciona registos, organização, evidência e acompanhamento do trabalho técnico.'), []);
  return <div className="min-h-screen flex flex-col bg-background text-foreground">
    <PublicHeader />
    <main className="flex-1">
      <section className="border-b border-border bg-secondary/30 px-6 py-16 md:py-20">
        <div className="mx-auto max-w-4xl space-y-5 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Como funciona</p>
          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Do registo à decisão, com contexto.</h1>
          <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground">O FKT ajuda a organizar o trabalho técnico e a manter relacionados os registos, documentos, observações e tarefas que permitem acompanhar cada assunto.</p>
        </div>
      </section>
      <section className="px-6 py-16">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {steps.map(({ number, icon: Icon, title, description }) => <Card key={number} className="h-full">
              <CardHeader>
                <div className="mb-3 flex items-center justify-between"><span className="text-sm font-semibold tabular-nums text-muted-foreground">{number}</span><Icon className="h-6 w-6 text-primary" /></div>
                <CardTitle>{title}</CardTitle>
              </CardHeader>
              <CardContent><p className="text-sm leading-relaxed text-muted-foreground">{description}</p></CardContent>
            </Card>)}
          </div>
        </div>
      </section>
      <section className="border-y border-border bg-secondary/30 px-6 py-14">
        <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <Smartphone className="h-7 w-7 text-primary" />
            <h2 className="text-2xl font-bold">Campo</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">A dimensão de trabalho no terreno, através de dispositivos móveis. As operações disponíveis dependem da aplicação e do módulo utilizado.</p>
          </div>
          <div className="space-y-3">
            <Monitor className="h-7 w-7 text-primary" />
            <h2 className="text-2xl font-bold">Escritório</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">A dimensão de organização, consulta e acompanhamento num ecrã de maior dimensão. Campo e Escritório pertencem à mesma plataforma e ao mesmo espaço de trabalho.</p>
          </div>
        </div>
        <p className="mx-auto mt-8 max-w-5xl text-xs leading-relaxed text-muted-foreground">A disponibilidade de cada operação varia por módulo e versão. O funcionamento offline não é uma capacidade geral garantida em toda a plataforma.</p>
      </section>
      <section className="px-6 py-16">
        <div className="mx-auto max-w-3xl space-y-4 text-center">
          <h2 className="text-2xl font-bold">Uma base comum, aplicações especializadas.</h2>
          <p className="leading-relaxed text-muted-foreground">O FKT Core fornece serviços transversais de organização e gestão. As aplicações especializadas acrescentam ferramentas próprias para diferentes actividades profissionais.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild><Link to="/aplicacoes">Conhecer as aplicações <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
            <Button asChild variant="outline"><Link to="/contacto">Pedir informações</Link></Button>
          </div>
        </div>
      </section>
    </main>
    <Footer />
  </div>;
}

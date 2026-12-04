import { Link } from 'react-router-dom';
import { Building2, ClipboardCheck, ShieldCheck } from 'lucide-react';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';

const references = [
  ['ISO/IEC 27001', 'Sistema de gestão da segurança da informação', 'Referência para a organização e operação do FKT enquanto prestador de serviço.'],
  ['ISO/IEC 27701', 'Gestão da informação de privacidade', 'Referência complementar para estruturar responsabilidades e controlos de privacidade.'],
  ['ISO 9001', 'Gestão da qualidade', 'Referência transversal para processos, consistência e melhoria contínua, quando adequada ao âmbito.'],
  ['ISO 37301', 'Sistemas de gestão de compliance', 'Referência para a estruturação da gestão de obrigações e controlos.'],
  ['ISO/IEC 42001', 'Sistema de gestão de inteligência artificial', 'A considerar se o âmbito e a utilização de IA no produto justificarem esse sistema de gestão.'],
];

export default function Certificacoes() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="border-b border-border bg-secondary/30 px-6 py-16 md:py-20">
          <div className="mx-auto max-w-4xl space-y-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Normas e melhoria contínua</p>
            <h1 className="text-3xl font-bold tracking-tight md:text-5xl">Certificações e normas</h1>
            <p className="max-w-3xl text-lg leading-relaxed text-muted-foreground">O FKT trabalha em duas direcções: desenvolver a própria organização e plataforma segundo boas práticas reconhecidas e criar ferramentas que ajudem os clientes a organizar evidências e acompanhar requisitos aplicáveis à sua actividade.</p>
          </div>
        </section>
        <section className="px-6 py-14">
          <div className="mx-auto max-w-4xl space-y-8">
            <div className="grid gap-4 md:grid-cols-2">
              <article className="rounded-lg border border-border p-5 space-y-3">
                <Building2 className="h-6 w-6 text-muted-foreground" />
                <h2 className="font-semibold">Certificações do FKT</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">Avaliar e preparar, por fases, sistemas de gestão e controlos aplicáveis à entidade que desenvolve e opera a plataforma. A certificação só será anunciada depois de obtida por entidade competente e com âmbito confirmado.</p>
              </article>
              <article className="rounded-lg border border-border p-5 space-y-3">
                <ClipboardCheck className="h-6 w-6 text-muted-foreground" />
                <h2 className="font-semibold">Apoio aos clientes</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">Os módulos podem apoiar a organização de processos, registos, evidências e acções relacionados com normas ou obrigações sectoriais. A utilização do FKT não certifica o cliente nem substitui auditorias, validações ou responsabilidade profissional.</p>
              </article>
            </div>
            <div className="space-y-4">
              <h2 className="text-xl font-semibold">Referenciais a avaliar para a organização FKT</h2>
              {references.map(([name, title, detail]) => <article key={name} className="rounded-lg border border-border p-4"><div className="flex items-start gap-3"><ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" /><div><h3 className="font-semibold">{name} — {title}</h3><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{detail}</p></div></div></article>)}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">A lista identifica referenciais a estudar, não certificações obtidas, compromissos de certificação ou declarações de conformidade. A aplicabilidade, a edição em vigor, o âmbito e os custos devem ser confirmados antes de qualquer decisão.</p>
            <p className="text-sm text-muted-foreground">A abordagem por sector está descrita na página <Link className="underline underline-offset-4" to="/conformidade">Conformidade por módulo</Link>.</p>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
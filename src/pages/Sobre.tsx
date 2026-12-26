import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpenCheck, Building2, Compass, FileCheck2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { setPublicPageMetadata } from '@/lib/seo';

export default function Sobre() {
  useEffect(() => {
    setPublicPageMetadata(
      'Sobre o FKT — Gestão técnica com evidência',
      'Conheça a entidade responsável pelo FKT, a missão da plataforma e os princípios de organização, evidência e transparência que orientam o seu desenvolvimento.',
    );
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="border-b border-border bg-secondary/30 px-6 py-16 md:py-20">
          <div className="mx-auto max-w-4xl space-y-5 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Sobre o FKT</p>
            <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Gestão técnica com evidência.</h1>
            <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground">
              O FKT nasceu de uma ideia simples: o trabalho técnico deve deixar um registo organizado,
              compreensível e relacionado com os documentos, observações e decisões que lhe dão contexto.
            </p>
          </div>
        </section>

        <div className="mx-auto w-full max-w-5xl space-y-16 px-6 py-14 md:py-20">
          <section className="grid gap-6 md:grid-cols-[1fr_2fr]">
            <div className="flex items-start gap-3">
              <Building2 className="mt-1 h-6 w-6 shrink-0 text-primary" />
              <h2 className="text-xl font-semibold">Quem desenvolve</h2>
            </div>
            <div className="space-y-4 leading-relaxed text-muted-foreground">
              <p>
                O FKT é desenvolvido e explorado pela <strong className="text-foreground">Obtainssuccess, Lda.</strong>,
                entidade responsável pela plataforma.
              </p>
              <p>
                O contacto institucional é <a className="text-primary underline underline-offset-4" href="mailto:brandadministration@gmail.com">brandadministration@gmail.com</a>.
                A identificação da entidade, os termos de utilização e as condições relativas a dados pessoais
                encontram-se detalhados na documentação institucional.
              </p>
              <div className="flex flex-wrap gap-3 text-sm">
                <Link className="text-primary underline underline-offset-4" to="/termos">Termos e Condições</Link>
                <Link className="text-primary underline underline-offset-4" to="/privacidade">Política de Privacidade</Link>
                <Link className="text-primary underline underline-offset-4" to="/seguranca">Segurança</Link>
              </div>
            </div>
          </section>

          <section className="grid gap-6 md:grid-cols-[1fr_2fr]">
            <div className="flex items-start gap-3">
              <Compass className="mt-1 h-6 w-6 shrink-0 text-primary" />
              <h2 className="text-xl font-semibold">Missão</h2>
            </div>
            <div className="space-y-4 leading-relaxed text-muted-foreground">
              <p>
                A missão do FKT é ajudar profissionais e organizações a gerir trabalho técnico com contexto,
                continuidade e evidência. Em vez de manter tarefas, documentos, ocorrências e decisões isolados,
                a plataforma procura relacioná-los num espaço de trabalho comum.
              </p>
              <p>
                O FKT combina uma base transversal de gestão com módulos especializados por actividade.
                Campo e Escritório são dimensões complementares do mesmo trabalho, não sistemas independentes.
              </p>
            </div>
          </section>

          <section className="space-y-7">
            <div className="max-w-3xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Princípios de trabalho</p>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Uma filosofia factual, sem promessas artificiais.</h2>
              <p className="leading-relaxed text-muted-foreground">
                O FKT procura tornar o percurso da informação mais claro e verificável. A ferramenta organiza
                registos e relações; não transforma automaticamente uma declaração em verdade nem substitui
                a análise e a responsabilidade dos profissionais.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <article className="rounded-lg border border-border bg-card p-5">
                <BookOpenCheck className="mb-3 h-6 w-6 text-primary" />
                <h3 className="font-semibold">Contexto preservado</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">A informação deve permanecer ligada ao assunto, processo ou actividade a que diz respeito.</p>
              </article>
              <article className="rounded-lg border border-border bg-card p-5">
                <FileCheck2 className="mb-3 h-6 w-6 text-primary" />
                <h3 className="font-semibold">Evidência identificável</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Documentos, registos e observações devem poder ser consultados no contexto em que foram utilizados.</p>
              </article>
              <article className="rounded-lg border border-border bg-card p-5">
                <ShieldCheck className="mb-3 h-6 w-6 text-primary" />
                <h3 className="font-semibold">Transparência sobre limites</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">As funcionalidades e o seu estado de disponibilidade devem ser apresentados sem sugerir capacidades ainda não implementadas.</p>
              </article>
              <article className="rounded-lg border border-border bg-card p-5">
                <Compass className="mb-3 h-6 w-6 text-primary" />
                <h3 className="font-semibold">Responsabilidade profissional</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">A plataforma apoia a organização e o acompanhamento; a validação técnica e as decisões continuam a caber às pessoas responsáveis.</p>
              </article>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-secondary/30 p-6 md:p-8">
            <h2 className="text-xl font-semibold">Informação sensível exige clareza.</h2>
            <p className="mt-3 max-w-3xl leading-relaxed text-muted-foreground">
              Sabemos que os espaços de trabalho podem conter informação profissional e dados pessoais.
              Por isso, não apresentamos a filosofia do FKT como uma certificação de segurança nem fazemos
              promessas absolutas. Os papéis de cada interveniente, as finalidades de tratamento e as medidas
              aplicáveis devem ser consultados na Política de Privacidade e na página de Segurança.
              Antes de introduzir informação sensível, cada organização deve avaliar a adequação do serviço
              ao seu caso e às suas obrigações.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button asChild><Link to="/login?mode=register">Criar conta gratuita <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
              <Button asChild variant="outline"><Link to="/modulos">Ver aplicações</Link></Button>
              <Button asChild variant="ghost"><Link to="/seguranca">Consultar segurança</Link></Button>
              <Button asChild variant="ghost"><Link to="/privacidade">Consultar privacidade</Link></Button>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}

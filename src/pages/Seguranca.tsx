import { useEffect } from 'react';
import { setPublicPageMetadata } from '@/lib/seo';
import { AlertTriangle, Database, FileLock2, KeyRound, Layers3, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';

const principles = [
  { icon: Layers3, title: 'Separação de espaços de trabalho', body: 'Cada espaço de trabalho tem membros, permissões e dados próprios. O acesso depende dos controlos aplicados na aplicação e na base de dados.' },
  { icon: KeyRound, title: 'Contas e permissões', body: 'O acesso às áreas reservadas requer autenticação. Os membros têm permissões de acordo com o seu papel, o espaço de trabalho e as aplicações activadas.' },
  { icon: Database, title: 'Infraestrutura e dados', body: 'O FKT utiliza serviços de base de dados, autenticação e armazenamento para operar a plataforma. A localização de um serviço não significa que todos os prestadores ou tratamentos estejam necessariamente limitados à mesma região.' },
  { icon: FileLock2, title: 'Documentos e ficheiros', body: 'O FKT Cofre é o serviço documental transversal do Core. Os ficheiros e os respectivos metadados são tratados através de controlos próprios. A cobertura e as verificações disponíveis podem variar consoante o percurso e a funcionalidade utilizada.' },
  { icon: ShieldCheck, title: 'Desenvolvimento e validação', body: 'O projecto utiliza controlo de versões e testes automatizados para apoiar a detecção de problemas. Estes mecanismos não equivalem a uma auditoria independente nem comprovam todos os percursos em produção.' },
];

const limitations = [
  'Não está comprovada a execução regular de cópias de segurança automáticas nem a validação de restauros como serviço operacional.',
  'Os controlos de análise de ficheiros não estão comprovados como cobertura universal de todos os ficheiros e módulos.',
  'O inventário público completo de prestadores, serviços, localizações e transferências internacionais ainda não está consolidado.',
  'O procedimento formal de triagem, escalonamento e comunicação de incidentes ainda não está publicado.',
  'Não está definida uma periodicidade pública para auditorias independentes ou testes de intrusão.',
];

export default function Seguranca() {
  useEffect(() => setPublicPageMetadata('Segurança no FKT — Princípios e limites', 'Conheça os princípios de controlo de acessos e protecção da informação do FKT, bem como os limites actualmente identificados.'), []);
  return <div className="min-h-screen flex flex-col bg-background text-foreground">
    <PublicHeader />
    <main className="flex-1">
      <section className="border-b border-border bg-secondary/30 px-6 py-16 md:py-20">
        <div className="mx-auto max-w-4xl space-y-5">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Confiança e transparência</p>
          <h1 className="text-3xl font-bold tracking-tight md:text-5xl">Segurança no FKT</h1>
          <p className="max-w-3xl text-lg leading-relaxed text-muted-foreground">A segurança assenta na autenticação, no controlo de permissões e na separação dos espaços de trabalho. As capacidades são avaliadas por funcionalidade; não presumimos que um controlo técnico comprove todos os percursos.</p>
        </div>
      </section>
      <section className="px-6 py-14">
        <div className="mx-auto max-w-4xl space-y-5">
          {principles.map(({ icon: Icon, title, body }) => <article key={title} className="flex gap-4 rounded-lg border border-border bg-card p-5 md:p-6">
            <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-secondary"><Icon className="h-5 w-5" /></div>
            <div className="space-y-2"><h2 className="font-semibold">{title}</h2><p className="text-sm leading-relaxed text-muted-foreground">{body}</p></div>
          </article>)}
          <article className="space-y-4 rounded-lg border border-border bg-card p-5 md:p-6">
            <div className="flex items-start gap-3"><AlertTriangle className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" /><div className="space-y-2"><h2 className="font-semibold">Limites actualmente identificados</h2><p className="text-sm leading-relaxed text-muted-foreground">Distinguimos as medidas implementadas das capacidades cuja operação ainda não está comprovada:</p></div></div>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">{limitations.map(item => <li key={item}>{item}</li>)}</ul>
            <p className="text-xs leading-relaxed text-muted-foreground">Estas limitações não significam, por si só, que tenha ocorrido um incidente ou uma violação de dados.</p>
          </article>
          <article className="space-y-3 rounded-lg border border-border p-5 md:p-6">
            <h2 className="font-semibold">Segurança específica por aplicação</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">Os dados, riscos e percursos variam entre aplicações. Consulte o <Link className="underline underline-offset-4" to="/aplicacoes">catálogo de aplicações</Link> e utilize apenas as funcionalidades disponibilizadas para o seu espaço de trabalho.</p>
          </article>
          <article className="space-y-3 rounded-lg border border-border p-5 md:p-6">
            <h2 className="font-semibold">Comunicar uma vulnerabilidade ou suspeita</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">Utilize o <Link className="underline underline-offset-4" to="/contacto">formulário de contacto</Link>. Descreva o problema e os passos para o reproduzir, se possível. Não envie palavras-passe, tokens, chaves ou outros segredos.</p>
          </article>
          <p className="text-xs leading-relaxed text-muted-foreground">Esta página não constitui uma certificação independente, uma garantia de segurança absoluta ou uma declaração de conformidade integral com o RGPD ou outra norma. Consulte também a <Link className="underline" to="/privacidade">Política de Privacidade</Link> e os <Link className="underline" to="/termos">Termos e Condições</Link>.</p>
        </div>
      </section>
    </main>
    <Footer />
  </div>;
}

import { useEffect } from 'react';
import { setPublicPageMetadata } from '@/lib/seo';
import { AlertTriangle, Database, FileLock2, KeyRound, Layers3, Mail, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { getContactoMailto } from '@/constants/contactos';

const principles = [
  { icon: Layers3, title: 'Separação de espaços de trabalho', body: 'Cada workspace tem os seus próprios membros, permissões e dados. A aplicação utiliza controlos de acesso na aplicação e na base de dados; a separação efectiva depende da validação conjunta desses controlos.' },
  { icon: KeyRound, title: 'Contas e permissões', body: 'O acesso às áreas reservadas requer autenticação. Os membros de cada workspace têm papéis distintos: Owner (Proprietário), Editor e Viewer. O Administrador Global assegura a administração transversal da plataforma. As permissões disponíveis dependem do papel, do workspace e do módulo.' },
  { icon: Database, title: 'Infraestrutura', body: 'O FKT utiliza PostgreSQL através da Supabase para base de dados, autenticação e armazenamento de ficheiros. O projecto de base de dados está alojado na região eu-west-1, na Irlanda. Esta localização não significa que todos os serviços externos ou tratamentos estejam necessariamente limitados ao Espaço Económico Europeu.' },
  { icon: FileLock2, title: 'Documentos e ficheiros', body: 'O FKT Cofre é o serviço documental transversal do Core. A base de dados mantém identidade documental, versões e metadados de integridade; os fluxos de carregamento passam por controlos próprios de acesso e quarentena. A existência destes componentes não significa que todos os módulos ou percursos documentais estejam já disponíveis. A verificação SHA-256 depende do percurso de carregamento/processamento e não deve ser interpretada como certificação universal de todos os ficheiros.' },
  { icon: ShieldCheck, title: 'Desenvolvimento e validação', body: 'O projecto utiliza controlo de versões, integração contínua e testes automatizados. Estes mecanismos ajudam a detectar problemas, mas não equivalem a uma auditoria independente nem comprovam todos os percursos de utilização em produção.' },
];

const limitations = [
  'Existe um procedimento documentado para exportação manual da base de dados e cópia separada dos ficheiros Storage para suporte físico cifrado. Ainda não está comprovado que tenha sido executado, automatizado ou validado por um restauro de teste; não é, por isso, anunciado como serviço de backup automático diário.',
  'A integração com análise antimalware e quarentena existe em fluxos específicos, mas não está comprovada como cobertura universal de todos os ficheiros e módulos. Não se deve presumir que qualquer ficheiro carregado esteja automaticamente analisado.',
  'O inventário público completo de prestadores, serviços, localizações e transferências internacionais ainda não está consolidado.',
  'O procedimento formal de triagem, escalonamento e comunicação de incidentes ainda não está publicado.',
  'Não está definida uma periodicidade pública para auditorias independentes ou testes de intrusão.',
];

export default function Seguranca() {
  useEffect(() => {
    setPublicPageMetadata(
      'Segurança no FKT — Princípios e limites',
      'Conheça os princípios de controlo de acessos e separação de dados do FKT, bem como os limites actualmente identificados.',
    );
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="border-b border-border bg-secondary/30 px-6 py-16 md:py-20">
          <div className="mx-auto max-w-4xl space-y-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Confiança e transparência</p>
            <h1 className="text-3xl font-bold tracking-tight md:text-5xl">Segurança no FKT</h1>
            <p className="max-w-3xl text-lg leading-relaxed text-muted-foreground">
              A segurança do FKT assenta na autenticação, na separação dos espaços de trabalho e no controlo de permissões. A validação é feita por funcionalidade e por módulo; não presumimos que a existência de um controlo técnico comprove todos os percursos.
            </p>
          </div>
        </section>

        <section className="px-6 py-14">
          <div className="mx-auto max-w-4xl space-y-5">
            {principles.map(({ icon: Icon, title, body }) => (
              <article key={title} className="flex gap-4 rounded-lg border border-border bg-card p-5 md:p-6">
                <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-secondary">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="space-y-2">
                  <h2 className="font-semibold">{title}</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
                </div>
              </article>
            ))}

            <article className="rounded-lg border border-border bg-card p-5 md:p-6 space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" />
                <div className="space-y-2">
                  <h2 className="font-semibold">Limites actualmente identificados</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    A transparência exige distinguir as medidas implementadas das capacidades que ainda não estão comprovadas. À data desta revisão, mantêm-se as seguintes limitações:
                  </p>
                </div>
              </div>
              <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
                {limitations.map((item) => <li key={item}>{item}</li>)}
              </ul>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Estas limitações não significam, por si só, que tenha ocorrido um incidente ou uma violação de dados. Significam que não anunciamos garantias que ainda não estejam demonstradas.
              </p>
            </article>

            <article className="rounded-lg border border-border p-5 md:p-6 space-y-3">
              <h2 className="font-semibold">Segurança específica por módulo</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Os dados, os riscos e os fluxos variam entre módulos. Um módulo só deve ser utilizado nos percursos que tenham sido disponibilizados e validados. Consulte o <Link className="underline underline-offset-4" to="/modulos">estado de cada módulo</Link> antes de iniciar a sua utilização.
              </p>
            </article>

            <article className="rounded-lg border border-border p-5 md:p-6 space-y-3">
              <h2 className="font-semibold">Comunicar uma vulnerabilidade ou suspeita</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Contacte a equipa FKT. Indique o módulo, uma descrição do problema e passos de reprodução, se possível. Não envie palavras-passe, tokens, chaves ou outros segredos.
              </p>
              <a className="inline-flex items-center gap-2 text-sm font-medium underline underline-offset-4" href={getContactoMailto()}>
                <Mail className="h-4 w-4" /> brandadministration@gmail.com
              </a>
            </article>

            <p className="text-xs leading-relaxed text-muted-foreground">
              Esta página não constitui uma certificação independente, uma garantia de segurança absoluta ou uma declaração de conformidade integral com o RGPD ou outra norma. Consulte também a <Link className="underline" to="/privacidade">Política de Privacidade</Link> e os <Link className="underline" to="/termos">Termos e Condições</Link>.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

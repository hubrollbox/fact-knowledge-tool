import { useEffect } from 'react';
import { setPublicPageMetadata } from '@/lib/seo';
import { AlertTriangle, Database, FileLock2, KeyRound, Layers3, Mail, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { getContactoMailto } from '@/constants/contactos';

const sections = [
  { icon: Layers3, title: 'Workspaces e separação de dados', body: 'Uma conta pode participar em vários workspaces, com permissões independentes. Cada workspace é uma fronteira de propriedade e isolamento dos dados; a partilha entre workspaces exige autorização explícita. A separação efectiva depende das regras de autorização aplicadas na aplicação, no servidor e na base de dados; não basta ocultar opções na interface.' },
  { icon: KeyRound, title: 'Autenticação e permissões', body: 'O acesso às áreas reservadas requer autenticação e confirmação do endereço de email quando exigida pelo fluxo. O acesso inicial ao FKT Core não depende de aprovação manual da conta. Na V1, a activação dos módulos operacionais é decidida pelo Administrador Global por workspace. Os papéis distinguem o Administrador Global dos papéis de cliente no workspace: Owner (Proprietário), Editor e Viewer. Não existe um papel de administrador de workspace. Cada operação deve validar no servidor se o utilizador tem autorização para o recurso e a acção pretendidos.' },
  { icon: Database, title: 'Base de dados', body: 'O FKT utiliza PostgreSQL através de Supabase. A arquitectura inclui Row Level Security (RLS), privilégios SQL e migrações versionadas. A existência destas tecnologias não significa, por si só, que todas as políticas e percursos estejam integralmente validados em produção.' },
  { icon: FileLock2, title: 'Documentos e anexos', body: 'O acesso a documentos, fotografias e outros ficheiros deve respeitar as permissões do registo e do workspace a que estão associados. Os caminhos dos ficheiros não são, por si só, uma autorização. As regras de Storage e a duração dos mecanismos de acesso têm de ser verificadas por módulo.' },
  { icon: ShieldCheck, title: 'Histórico e rastreabilidade', body: 'O produto procura relacionar registos, evidências, decisões, responsáveis e alterações. A cobertura do histórico, a possibilidade de correcção e a retenção variam consoante o tipo de registo e o módulo; não se presume que todas as operações sejam imutáveis ou append-only.' },
  { icon: AlertTriangle, title: 'Desenvolvimento, continuidade e limitações', body: 'O projecto mantém código e migrações sob controlo de versões e utiliza testes automatizados e integração contínua. Um build ou teste aprovado não equivale à validação integral de todos os perfis, permissões e condições de produção. Backups, recuperação, retenção e disponibilidade dependem também da configuração e dos fornecedores utilizados.' },
];

export default function Seguranca() {
  useEffect(() => {
    setPublicPageMetadata("Segurança no FKT — Controlos e transparência", "Conheça os princípios de segurança do FKT, a separação de workspaces, os controlos de acesso e os limites actualmente documentados.");
  }, []);
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="border-b border-border bg-secondary/30 px-6 py-16 md:py-20">
          <div className="mx-auto max-w-4xl space-y-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Confiança e transparência</p>
            <h1 className="text-3xl font-bold tracking-tight md:text-5xl">Segurança no FKT</h1>
            <p className="max-w-3xl text-lg leading-relaxed text-muted-foreground">O FKT foi concebido para organizar informação profissional com separação de workspaces, controlo de acessos e rastreabilidade. Explicamos os princípios técnicos e os limites que devem ser considerados antes de utilizar a plataforma.</p>
            <p className="max-w-3xl text-sm text-muted-foreground">A segurança depende também da configuração do workspace, das permissões atribuídas, dos serviços externos e da forma como cada utilizador protege a sua conta e os dados que introduz.</p>
          </div>
        </section>
        <section className="px-6 py-14 md:py-18">
          <div className="mx-auto max-w-4xl space-y-5">
            <article className="rounded-lg border border-border bg-card p-5 md:p-6 space-y-4">
              <div className="space-y-2">
                <h2 className="font-semibold">Estado dos controlos de segurança</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">Resumo operacional com base em verificações efectuadas entre 14 e 19 de dezembro de 2026. As datas específicas das consultas são indicadas quando relevantes; distinguem-se controlos observados de procedimentos ainda não comprovados.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-sm">
                  <thead><tr className="border-b border-border text-left"><th scope="col" className="px-3 py-2 font-semibold">Tema</th><th scope="col" className="px-3 py-2 font-semibold">Estado actual</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    <tr><th scope="row" className="px-3 py-3 text-left align-top font-medium">Autenticação</th><td className="px-3 py-3 text-muted-foreground">Supabase Auth. A aplicação utiliza sessões autenticadas e os fluxos de conta definidos no FKT.</td></tr>
                    <tr><th scope="row" className="px-3 py-3 text-left align-top font-medium">Isolamento de workspaces</th><td className="px-3 py-3 text-muted-foreground">RLS, privilégios SQL e verificações de autorização na aplicação/servidor. Na consulta de 19-12-2026, as 222 tabelas existentes no schema public tinham RLS activo. Este indicador não substitui a revisão das políticas e das funções privilegiadas.</td></tr>
                    <tr><th scope="row" className="px-3 py-3 text-left align-top font-medium">Ficheiros</th><td className="px-3 py-3 text-muted-foreground">Os nove buckets de Storage existentes estão configurados como privados. As políticas aplicáveis variam por bucket e operação; a configuração privada não comprova, por si só, a segurança do conteúdo nem a cobertura de todos os percursos de leitura e escrita. Isto não comprova, por si só, a segurança do conteúdo nem a cobertura de todos os percursos de leitura e escrita.</td></tr>
                    <tr><th scope="row" className="px-3 py-3 text-left align-top font-medium">Cópias de segurança</th><td className="px-3 py-3 text-muted-foreground">A organização Supabase está actualmente no plano Free (consulta de 19-12-2026). A frequência e retenção efectiva das cópias, eventual PITR e procedimento de restauro do projecto FKT não estão comprovados. Os objectos de Storage também não têm cópia independente de recuperação demonstrada. Não são anunciadas garantias de recuperação nem RPO/RTO.</td></tr>
                    <tr><th scope="row" className="px-3 py-3 text-left align-top font-medium">Análise antimalware</th><td className="px-3 py-3 text-muted-foreground">O scanner central, a quarentena e a promoção segura de ficheiros ainda não estão implementados e validados. Os uploads e ficheiros existentes não devem ser considerados analisados; não é anunciada protecção antimalware activa.</td></tr>
                    <tr><th scope="row" className="px-3 py-3 text-left align-top font-medium">Região de alojamento</th><td className="px-3 py-3 text-muted-foreground">eu-west-1 (Irlanda), confirmada na configuração do projecto Supabase FKT em 14-12-2026. Refere-se ao projecto de base de dados, não necessariamente a todos os serviços externos.</td></tr>
                    <tr><th scope="row" className="px-3 py-3 text-left align-top font-medium">Incidentes</th><td className="px-3 py-3 text-muted-foreground">Suspeitas de vulnerabilidade ou incidente devem ser comunicadas pelo contacto indicado nesta página. O processo interno de triagem, escalonamento, prazos e comunicação a clientes ainda não está publicado como procedimento formal.</td></tr>
                    <tr><th scope="row" className="px-3 py-3 text-left align-top font-medium">Subcontratantes</th><td className="px-3 py-3 text-muted-foreground">Supabase é o fornecedor confirmado para base de dados, autenticação e Storage. O FKT ainda não publica um registo consolidado de todas as entidades subcontratadas, serviços, localizações e mecanismos de transferência.</td></tr>
                    <tr><th scope="row" className="px-3 py-3 text-left align-top font-medium">Testes de segurança</th><td className="px-3 py-3 text-muted-foreground">O CI executa verificações automatizadas nos eventos de integração de código. Os avisos de segurança do Supabase foram consultados em 14-12-2026. Não existe periodicidade formal publicada para auditorias independentes, testes de intrusão ou revisão integral de permissões.</td></tr>
                  </tbody>
                </table>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">A verificação de 14-12-2026 identificou avisos do analisador Supabase relativos a 48 funções SECURITY DEFINER executáveis por utilizadores autenticados, a uma função de controlo de pedidos também executável por anon e a duas tabelas sem políticas RLS. A função fkt_enforce_account_approval é usada como hook prévio do PostgREST; o seu código só aplica o bloqueio quando o papel do pedido é authenticated, e os testes do repositório contemplam expressamente esta excepção. As restantes funções e as duas tabelas exigem revisão individual. Estes avisos não provam, por si só, exploração nem significam que os pontos estejam resolvidos.</p>
            </article>
            {sections.map(({ icon: Icon, title, body }) => (
              <article key={title} className="flex gap-4 rounded-lg border border-border bg-card p-5 md:p-6">
                <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-secondary"><Icon className="h-5 w-5" /></div>
                <div className="space-y-2"><h2 className="font-semibold">{title}</h2><p className="text-sm leading-relaxed text-muted-foreground">{body}</p></div>
              </article>
            ))}
            <article className="rounded-lg border border-border p-5 md:p-6 space-y-3">
              <h2 className="font-semibold">Versões do produto</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">O FKT utiliza Versionamento Semântico (MAJOR.MINOR.PATCH). Uma versão só é apresentada como actual depois de disponibilizada e validada no âmbito anunciado. O FKT Core V1 está em fase de consolidação e validação final. Ainda não é anunciada uma versão estável formalizada nem uma data de disponibilização geral. As versões dos módulos Works, Inspect, Perito, Lex, Vet, Compliance e Fleet são comunicadas quando forem formalizadas e disponibilizadas.</p>
            </article>
            <article className="rounded-lg border border-border p-5 md:p-6 space-y-3">
              <h2 className="font-semibold">Segurança específica por módulo</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">O Core é comum, mas os riscos, os dados e as regras funcionais diferem entre Works, Inspect, Perito, Lex, Vet, Compliance e Fleet. As capacidades de partilha externa, auditoria, retenção e gestão de ficheiros devem ser confirmadas no módulo concreto; não devem ser presumidas como uniformes.</p>
            </article>
            <article className="rounded-lg border border-border p-5 md:p-6 space-y-3">
              <h2 className="font-semibold">Comunicar uma vulnerabilidade ou suspeita</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">Contacte-nos através do endereço actualmente utilizado para assuntos da plataforma. Indique o módulo, uma descrição do problema e passos de reprodução, se possível. Não envie palavras-passe, tokens, chaves ou outros segredos.</p>
              <a className="inline-flex items-center gap-2 text-sm font-medium underline underline-offset-4" href={getContactoMailto()}><Mail className="h-4 w-4" /> brandadministration@gmail.com</a>
            </article>
            <p className="text-xs leading-relaxed text-muted-foreground">Esta página não constitui uma certificação independente, uma garantia de segurança absoluta ou uma declaração de conformidade integral com o RGPD ou outra norma. As medidas e a sua validação podem variar consoante o módulo e a fase de disponibilização. Consulte também a <Link className="underline" to="/privacidade">Política de Privacidade</Link> e os <Link className="underline" to="/termos">Termos e Condições</Link>.</p>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
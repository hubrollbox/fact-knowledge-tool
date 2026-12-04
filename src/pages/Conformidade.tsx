import { Link } from 'react-router-dom';
import { ClipboardCheck, FileCheck2, Scale } from 'lucide-react';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';

const modules = [
  ['Works', 'Obras, segurança e saúde no trabalho', 'Legislação aplicável e referenciais como ISO 45001, ISO 9001 e ISO 14001 podem ser relevantes consoante a actividade, o papel da empresa e os requisitos contratuais. O módulo não certifica obras, empresas ou técnicos.'],
  ['Inspect', 'Segurança alimentar', 'HACCP e Codex Alimentarius são referências centrais para os procedimentos de segurança alimentar. ISO 22000 pode ser relevante para sistemas de gestão da segurança alimentar. O software não substitui o plano HACCP do estabelecimento nem a avaliação da autoridade competente.'],
  ['Perito', 'Vistorias e evidência técnica', 'A qualidade dos processos, a competência profissional e as normas técnicas aplicáveis ao objecto da vistoria devem orientar os modelos de registo e relatório. Não se presume uma certificação profissional única aplicável a todas as perícias.'],
  ['Lex', 'Informação jurídica e documental', 'A confidencialidade, a protecção de dados e a integridade documental são requisitos essenciais. eIDAS pode ser relevante quando existam assinaturas ou serviços de confiança; não equivale a uma certificação do módulo.'],
  ['Vet', 'Registos e actividade veterinária', 'A legislação aplicável depende da actividade concreta, do tipo de estabelecimento e dos actos praticados. O módulo deve apoiar registos e rastreabilidade sem substituir actos clínicos nem a responsabilidade médico-veterinária.'],
  ['Compliance', 'Obrigações, controlos e evidências', 'RGPD e legislação nacional de execução, bem como obrigações sectoriais aplicáveis à PME, podem ser organizados no módulo. ISO 37301, ISO 37001 e ISO/IEC 42001 são referenciais a avaliar conforme o âmbito, não obrigações universais.'],
];

export default function Conformidade() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="border-b border-border bg-secondary/30 px-6 py-16 md:py-20">
          <div className="mx-auto max-w-4xl space-y-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Requisitos por actividade</p>
            <h1 className="text-3xl font-bold tracking-tight md:text-5xl">Conformidade por módulo</h1>
            <p className="max-w-3xl text-lg leading-relaxed text-muted-foreground">Cada actividade tem obrigações, riscos e referenciais próprios. O FKT procura ajudar a estruturar informação, evidências, controlos e acções, sem confundir apoio operacional com certificação ou garantia de conformidade.</p>
          </div>
        </section>
        <section className="px-6 py-14">
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="rounded-lg border border-border bg-card p-5">
              <div className="flex items-center gap-3"><Scale className="h-5 w-5" /><h2 className="font-semibold">Como classificamos os requisitos</h2></div>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                <li><strong className="text-foreground">Obrigação legal:</strong> exigência prevista na lei e aplicável à entidade e actividade concretas.</li>
                <li><strong className="text-foreground">Contratual:</strong> exigência assumida perante cliente, parceiro ou entidade financiadora.</li>
                <li><strong className="text-foreground">Recomendado:</strong> norma, orientação ou boa prática adequada ao risco.</li>
                <li><strong className="text-foreground">Diferenciador:</strong> certificação voluntária que pode trazer valor comercial.</li>
              </ul>
            </div>
            {modules.map(([name, title, detail]) => <article key={name} className="rounded-lg border border-border p-5"><div className="flex items-center gap-3"><FileCheck2 className="h-5 w-5 text-muted-foreground" /><div><p className="text-xs uppercase tracking-wider text-muted-foreground">FKT {name}</p><h2 className="font-semibold">{title}</h2></div></div><p className="mt-3 text-sm leading-relaxed text-muted-foreground">{detail}</p></article>)}
            <article className="rounded-lg border border-border p-5 space-y-2"><div className="flex items-center gap-3"><ClipboardCheck className="h-5 w-5" /><h2 className="font-semibold">Matriz de requisitos e evidências</h2></div><p className="text-sm leading-relaxed text-muted-foreground">A implementação deve ser acompanhada por uma matriz interna que identifique, para cada requisito, a fonte, a entidade a que se aplica, a classificação, o controlo esperado, a evidência, o responsável e o estado de validação. A matriz pública será actualizada à medida que os módulos e as respectivas capacidades forem confirmados.</p></article>
            <p className="text-xs leading-relaxed text-muted-foreground">Esta página é informativa e não constitui aconselhamento jurídico, auditoria, certificação ou garantia de cumprimento. A aplicabilidade de cada obrigação deve ser confirmada para o caso concreto e à luz da legislação em vigor.</p>
            <p className="text-sm text-muted-foreground"><Link className="underline underline-offset-4" to="/seguranca">Consultar a segurança da plataforma</Link> · <Link className="underline underline-offset-4" to="/certificacoes">Consultar referenciais e certificações</Link></p>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
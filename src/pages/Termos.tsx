import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { setPublicPageMetadata } from '@/lib/seo';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';

export default function Termos() {
  useEffect(() => {
    setPublicPageMetadata("Termos e Condições de Utilização — FKT", "Consulte as condições de acesso e utilização da plataforma FKT.");
  }, []);
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PublicHeader />
      <main className="flex-1 max-w-3xl mx-auto px-6 py-12 space-y-6">
        <h1 className="text-2xl font-bold text-foreground">Termos e Condições de Utilização</h1>
        <p className="text-sm text-muted-foreground">Versão: 2027-01-01-v6 · Última revisão: 1 de janeiro de 2027</p>
        <section className="rounded-lg border border-border bg-secondary/30 p-4 space-y-3" aria-labelledby="termos-resumo">
          <h2 id="termos-resumo" className="font-semibold text-foreground">Em resumo</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>O FKT Core é gratuito e não existe conversão automática para um plano pago.</li>
            <li>Criar conta não garante acesso a todos os módulos; a disponibilidade e as permissões determinam o que pode utilizar.</li>
            <li>Após 12 meses consecutivos sem actividade funcional, a conta é bloqueada. Iniciar sessão, navegar ou ler informação não reinicia esse prazo.</li>
            <li>A reactivação exige intervenção do Administrador Global, motivo registado e registo de auditoria. O bloqueio não elimina automaticamente os dados.</li>
          </ul>
          <p className="text-xs text-muted-foreground">Este resumo facilita a leitura, mas não substitui os termos completos apresentados abaixo.</p>
        </section>

        <div className="prose prose-sm text-foreground space-y-4">
          <p>Os presentes Termos e Condições regulam o acesso e a utilização da plataforma FKT — Gestão técnica com evidência, explorada pela Obtainssuccess, Lda. Ao criar uma conta ou utilizar áreas reservadas, o utilizador declara que teve oportunidade de consultar estes termos. A aceitação é registada quando o fluxo de registo ou utilização o exigir, com identificação da versão e data do registo. Se não concordar, não deve concluir o registo nem utilizar as áreas reservadas.</p>

          <h2 className="text-lg font-semibold">1. Identificação e contacto</h2>
          <p>A plataforma FKT é explorada por <strong>Obtainssuccess, Lda.</strong>, pessoa colectiva com o NIF <strong>515811165</strong> e sede na Rua Brito Capelo, Edifício Diplomata, n.º 663, 4450-075 Matosinhos, Portugal.</p>
          <p>Para questões relacionadas com a plataforma e com estes termos, utilize o <Link to="/contacto">formulário de contacto</Link>. Para assuntos relativos a dados pessoais, consulte também a <Link to="/privacidade">Política de Privacidade</Link>.</p>

          <h2 className="text-lg font-semibold">2. Objecto e natureza do serviço</h2>
          <p>O FKT é uma plataforma digital modular destinada a estruturar, registar, organizar e acompanhar informação, documentos, evidências, análises e decisões em diferentes contextos de actividade profissional.</p>
          <p>O serviço integra uma base transversal (FKT Core) e módulos especializados. As funcionalidades efectivamente acessíveis dependem do estado operacional, da configuração da conta, das permissões e, quando aplicável, da contratação ou activação do módulo correspondente. A apresentação pública de uma funcionalidade não garante que esteja operacional ou imediatamente acessível.</p>
          <p>O FKT é uma ferramenta de apoio à organização e ao acompanhamento da informação. Não substitui o juízo profissional, a validação técnica, a consulta jurídica, a contabilidade ou outros serviços especializados. O utilizador mantém a responsabilidade pelas verificações e decisões que lhe competem.</p>

          <h2 className="text-lg font-semibold">3. Registo, conta e acesso</h2>
          <p>O acesso às áreas reservadas requer uma conta criada através dos meios disponibilizados. O utilizador deve fornecer informação verdadeira, completa e actualizada, manter a confidencialidade das credenciais e adoptar medidas razoáveis para impedir a sua utilização por terceiros.</p>
          <p>O utilizador é responsável pelas actividades realizadas através da sua conta, sem prejuízo de situações de acesso não autorizado que não lhe sejam imputáveis. Deve comunicar logo que possível qualquer utilização suspeita ou comprometimento das credenciais.</p>
          <p>A criação de conta não confere automaticamente acesso a todos os serviços, espaços de trabalho ou módulos. O acesso depende da disponibilidade e das permissões atribuídas. O utilizador deve respeitar as regras de acesso e os papéis definidos pelo titular do respectivo espaço de trabalho.</p>

          <h2 className="text-lg font-semibold">4. Planos, contratação e pagamentos</h2>
          <p>Na versão actualmente disponibilizada, o FKT Core é gratuito. A plataforma não disponibiliza actualmente pagamentos, checkout, cobranças ou activação comercial automática. A criação de conta não constitui uma autorização para cobranças futuras.</p>
          <p>O FKT Core é gratuito, sem período experimental nem conversão automática para um plano pago. A conta é bloqueada após 12 meses consecutivos sem actividade funcional. A actividade funcional realizada por qualquer membro autorizado do espaço de trabalho renova o período de actividade da conta. O início de sessão, a navegação, a leitura e as automações sem acção funcional do utilizador não contam como actividade para este efeito. A existência de módulos activos ou de subscrições não elimina esta regra. A reactivação de uma conta bloqueada depende exclusivamente do Administrador Global, exige motivo e fica sujeita a registo de auditoria. Esta regra é uma condição de acesso por inactividade, não um prazo de oferta nem o fim da gratuitidade. O bloqueio não determina, por si só, a eliminação dos dados; a conservação e eventual eliminação continuam sujeitas à Política de Privacidade e às condições aplicáveis.</p>
          <p>Qualquer serviço pago ou alteração do modelo comercial dependerá de disponibilização expressa e de informação prévia sobre o serviço, funcionalidades incluídas, preço total e impostos, duração, renovação, limites, cancelamento e demais condições aplicáveis. A contratação dependerá de uma aceitação específica dessas condições; não será presumida a partir da aceitação destes termos gerais.</p>
          <p>Quando exista contratação paga, os meios de pagamento, a facturação, a renovação, o cancelamento e os reembolsos serão regulados pelas condições particulares apresentadas antes da contratação e pela legislação aplicável. Nenhuma cláusula destes termos afasta direitos imperativos dos consumidores, incluindo os relativos a informação pré-contratual, livre resolução quando aplicável e conformidade dos conteúdos ou serviços digitais.</p>
          <p>Os documentos de facturação serão emitidos nos termos da legislação fiscal aplicável. O utilizador deve assegurar que os dados de facturação fornecidos estão correctos.</p>

          <h2 className="text-lg font-semibold">5. Utilização permitida</h2>
          <p>O utilizador compromete-se a utilizar o FKT de forma lícita, de boa-fé e de acordo com a finalidade das funcionalidades a que tenha acesso. Em particular, não deve:</p>
          <ul>
            <li>Utilizar a plataforma para fins ilícitos, fraudulentos ou que violem direitos de terceiros;</li>
            <li>Tentar aceder a contas, dados, áreas ou sistemas para os quais não tenha autorização;</li>
            <li>Introduzir código malicioso, comprometer a segurança ou interferir deliberadamente com o funcionamento da plataforma;</li>
            <li>Transmitir conteúdos que não tenha direito a utilizar ou partilhar;</li>
            <li>Contornar limitações técnicas, de acesso ou de utilização aplicáveis à sua conta ou ao serviço.</li>
          </ul>

          <h2 className="text-lg font-semibold">6. Conteúdos e dados introduzidos</h2>
          <p>O utilizador ou a organização a que pertence mantém os direitos sobre os conteúdos que legitimamente introduza na plataforma. Concede à Obtainssuccess, Lda. uma autorização limitada, não exclusiva e estritamente necessária para alojar, armazenar, reproduzir tecnicamente, organizar e apresentar esses conteúdos, apenas para prestar, proteger e manter as funcionalidades utilizadas.</p>
          <p>O utilizador declara que dispõe de legitimidade para introduzir os conteúdos e que a sua utilização no FKT não viola a lei, direitos de autor, deveres de confidencialidade, direitos de terceiros ou regras de protecção de dados. Quando utilize o FKT em nome de uma organização, deve actuar dentro das suas instruções e poderes.</p>
          <p>O FKT não adquire a propriedade dos conteúdos do utilizador. O utilizador deve respeitar as regras de conservação e cópia aplicáveis à sua actividade. As possibilidades de exportação, recuperação e eliminação dependem das funcionalidades efectivamente disponíveis e das obrigações legais e contratuais aplicáveis; não se presume uma capacidade técnica que não esteja disponibilizada.</p>

          <h2 className="text-lg font-semibold">7. Propriedade intelectual</h2>
          <p>Salvo indicação em contrário, os elementos da plataforma — incluindo software, código, estrutura, identidade visual, textos, marcas e elementos gráficos — estão protegidos por direitos de propriedade intelectual e pertencem ao respectivo titular ou são utilizados com autorização.</p>
          <p>Enquanto cumprir estes termos e as permissões concedidas para a sua conta, o utilizador dispõe de uma autorização de utilização limitada, não exclusiva, não transmissível e não sublicenciável, durante o período em que o acesso lhe for concedido. Esta cláusula não restringe utilizações permitidas por normas legais imperativas nem direitos sobre conteúdos introduzidos pelo utilizador.</p>

          <h2 className="text-lg font-semibold">8. Disponibilidade, manutenção e alterações</h2>
          <p>O FKT pode ser actualizado, corrigido ou alterado por motivos de segurança, manutenção, evolução técnica ou desenvolvimento funcional. Serão feitos esforços razoáveis para manter o serviço operacional, mas não é prometida disponibilidade contínua ou isenta de erros.</p>
          <p>Podem ocorrer interrupções por manutenção, actualizações, falhas técnicas, indisponibilidade de fornecedores externos ou acontecimentos fora do controlo razoável da entidade exploradora. Sempre que possível, as intervenções programadas com impacto relevante serão comunicadas antecipadamente.</p>
          <p>As alterações não afastam direitos imperativos dos utilizadores. Quando uma alteração afecte materialmente um serviço contratado, serão prestadas as informações e respeitados os direitos de resolução ou outros meios de reacção previstos na lei e nas condições particulares aplicáveis.</p>

          <h2 className="text-lg font-semibold">9. Suspensão e encerramento</h2>
          <p>O acesso pode ser temporariamente suspenso ou terminado quando tal seja necessário para proteger a segurança, cumprir uma obrigação legal, responder a utilização não autorizada ou ilícita, ou reagir a violação material destes termos. O bloqueio da conta por 12 meses consecutivos sem actividade funcional segue a regra específica descrita na secção 4, incluindo quando existam módulos activos ou subscrições. A reactivação desse acesso depende exclusivamente do Administrador Global, com motivo obrigatório e registo de auditoria; a actividade posterior do utilizador não produz reactivação automática. Sempre que razoavelmente possível, o utilizador será informado dos motivos e terá oportunidade de corrigir outras situações antes da suspensão.</p>
          <p>O cancelamento de um serviço contratado e o encerramento de uma conta são actos distintos. O utilizador pode solicitar o encerramento da conta através do contacto indicado na secção 1. O encerramento não elimina obrigações legais de conservação nem prejudica direitos ou obrigações já constituídos.</p>
          <p>O tratamento dos dados após o encerramento é regulado pela Política de Privacidade e, quando aplicável, pelo acordo de tratamento celebrado com o cliente responsável.</p>

          <h2 className="text-lg font-semibold">10. Responsabilidade</h2>
          <p>O FKT é uma ferramenta de apoio. A entidade exploradora não garante que a informação introduzida pelo utilizador esteja correcta, completa ou actualizada, nem que a utilização da plataforma produza um resultado profissional específico. A validação dos registos, a interpretação da informação e as decisões tomadas com base nela cabem ao utilizador ou aos profissionais competentes.</p>
          <p>Na medida permitida pela lei, a entidade exploradora não responde por danos resultantes de utilização contrária a estes termos, de informação incorrecta ou incompleta fornecida pelo utilizador, de falhas em equipamentos ou serviços externos fora do seu controlo, ou de incumprimento pelo utilizador das suas próprias obrigações de segurança e conservação.</p>
          <p>Nada nestes termos exclui ou limita responsabilidade quando tal seja proibido por lei, designadamente em caso de dolo ou culpa grave, nem prejudica direitos imperativos dos consumidores ou os meios legais de reacção por falta de conformidade de serviços digitais.</p>

          <h2 className="text-lg font-semibold">11. Protecção de dados pessoais</h2>
          <p>O tratamento de dados pessoais é descrito na <a href="/privacidade">Política de Privacidade</a>. Quando o cliente determine as finalidades e os meios essenciais do tratamento dos dados operacionais que introduz no seu espaço de trabalho, é responsável por esse tratamento e a Obtainssuccess, Lda. actua nos termos do acordo de subcontratação aplicável. A qualificação é feita por finalidade e não apenas pela designação contratual.</p>

          <h2 className="text-lg font-semibold">12. Alterações aos termos</h2>
          <p>Estes termos podem ser actualizados para reflectir alterações legais, técnicas ou funcionais. A versão em vigor será disponibilizada nesta página, com indicação da data da última actualização. Quando uma alteração exigir nova aceitação ou afectar materialmente um contrato em curso, o utilizador será informado pelos meios adequados e serão respeitados os direitos aplicáveis.</p>

          <h2 className="text-lg font-semibold">13. Lei aplicável e resolução de litígios</h2>
          <p>Estes termos regem-se pela lei portuguesa, sem prejuízo das normas imperativas de protecção dos consumidores e de outras normas que sejam aplicáveis. Quando o utilizador tenha a qualidade de consumidor, mantém o acesso aos meios de reclamação, resolução alternativa de litígios e tutela judicial legalmente reconhecidos.</p>
          <p>Para qualquer questão relacionada com estes termos, utilize o <Link to="/contacto">formulário de contacto</Link>.</p>
        </div>
      </main>
      <Footer />
    </div>
  );
}

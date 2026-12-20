import { useEffect } from 'react';
import { setPublicPageMetadata } from '@/lib/seo';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { getContactoMailto } from '@/constants/contactos';

export default function Termos() {
  useEffect(() => {
    setPublicPageMetadata("Termos e Condições de Utilização — FKT", "Consulte os Termos e Condições que regulam o acesso e a utilização da plataforma FKT.");
  }, []);
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PublicHeader />
      <main className="flex-1 max-w-3xl mx-auto px-6 py-12 space-y-6">
        <h1 className="text-2xl font-bold text-foreground">Termos e Condições de Utilização</h1>
        <p className="text-sm text-muted-foreground">Versão: 2026-12-16-v1 · Última revisão: 16 de dezembro de 2026</p>

        <div className="prose prose-sm text-foreground space-y-4">
          <p>Os presentes Termos e Condições regulam o acesso e a utilização da plataforma FKT — Fact Knowledge Tool. Ao criar uma conta ou utilizar áreas reservadas, o utilizador declara que leu e aceita estes termos. Quando aplicável, a aceitação é registada com a identificação da versão e a data e hora do registo. Se não concordar, não deve concluir o registo nem utilizar a plataforma.</p>

          <h2 className="text-lg font-semibold">1. Identificação do responsável</h2>
          <p>A plataforma FKT é explorada por <strong>Obtainssuccess, Lda.</strong>, pessoa colectiva com o NIF <strong>515811165</strong> e sede na Rua Brito Capelo, Edifício Diplomata, n.º 663, 4450-075 Matosinhos, Portugal.</p>
          <p>Para questões relacionadas com a plataforma e com estes termos, pode ser utilizado o endereço de correio electrónico <a href={getContactoMailto()}>brandadministration@gmail.com</a>. Para assuntos relativos a dados pessoais, deve também ser consultada a <a href="/privacidade">Política de Privacidade</a>.</p>

          <h2 className="text-lg font-semibold">2. Objecto e natureza da plataforma</h2>
          <p>O FKT é uma plataforma digital modular destinada a estruturar, registar, organizar e acompanhar informação, documentos, evidências, análises e decisões em diferentes contextos de actividade profissional.</p>
          <p>As funcionalidades disponíveis dependem dos serviços contratados ou disponibilizados, da configuração da conta, das permissões atribuídas e do estado operacional de cada funcionalidade. A apresentação de uma funcionalidade ou módulo não constitui, por si só, garantia de disponibilidade imediata nem compromisso de disponibilização numa data determinada.</p>
          <p>O FKT é uma ferramenta de apoio à organização e ao acompanhamento da informação. Não substitui o juízo profissional, a validação técnica, a consulta jurídica, a contabilidade ou outros serviços especializados que possam ser necessários. O utilizador mantém a responsabilidade pela verificação da informação, dos documentos, das análises e das decisões que regista ou utiliza.</p>

          <h2 className="text-lg font-semibold">3. Registo e conta de utilizador</h2>
          <p>O acesso às áreas reservadas requer uma conta criada através dos meios disponibilizados na plataforma. O utilizador compromete-se a fornecer informação verdadeira, completa e actualizada e a manter a confidencialidade das suas credenciais.</p>
          <p>O utilizador é responsável pelas actividades realizadas através da sua conta e deve comunicar, logo que possível, qualquer utilização não autorizada ou suspeita de comprometimento das credenciais.</p>
          <p>A criação de conta não confere automaticamente acesso a todos os serviços ou funcionalidades. O acesso depende da disponibilidade, das condições aplicáveis e das permissões atribuídas.</p>

          <h2 className="text-lg font-semibold">4. Planos, subscrições e pagamentos</h2>
          <p>Na versão actualmente disponibilizada, o FKT Core é gratuito. Não existem pagamentos, checkout, cobranças ou activação comercial automática na plataforma. Qualquer serviço pago só poderá ser contratado quando estiver expressamente disponibilizado e depois de serem apresentadas e aceites as respectivas condições.</p>
          <p>A plataforma pode disponibilizar serviços gratuitos e serviços pagos, através de planos ou subscrições. As condições comerciais aplicáveis são apresentadas antes da contratação e podem variar em função do serviço, do plano e da modalidade escolhida.</p>
          <p>Antes de confirmar uma contratação, o utilizador recebe informação sobre o serviço e o plano seleccionados, o preço e os impostos aplicáveis, a periodicidade e duração, as condições de renovação, os limites de utilização relevantes e as regras de cancelamento e reembolso. A contratação só se considera concluída após a aceitação dessas condições e a confirmação do pagamento, quando devido.</p>
          <p>Quando esteja prevista renovação automática, essa circunstância, a periodicidade e o montante aplicável são comunicados antes da contratação. A renovação e a cobrança subsequente seguem as condições apresentadas e aceites no momento da contratação.</p>
          <p>O cancelamento de uma subscrição é efectuado pelos meios disponibilizados na plataforma ou, quando estes não estejam disponíveis, através do contacto indicado na secção 1. O cancelamento impede as renovações futuras nos termos comunicados no momento da contratação, sem prejuízo de valores vencidos ou de períodos já pagos. Os reembolsos, quando devidos, são tratados de acordo com a legislação aplicável e com as condições contratuais apresentadas antes da compra.</p>
          <p>Os documentos de facturação são emitidos nos termos da legislação fiscal aplicável. O utilizador deve assegurar que os dados de facturação fornecidos estão correctos.</p>

          <h2 className="text-lg font-semibold">5. Utilização permitida</h2>
          <p>O utilizador compromete-se a utilizar o FKT de forma lícita, de boa-fé e de acordo com a finalidade das funcionalidades a que tenha acesso. Em particular, não deve:</p>
          <ul>
            <li>Utilizar a plataforma para fins ilícitos, fraudulentos ou que violem direitos de terceiros;</li>
            <li>Tentar aceder a contas, dados, áreas ou sistemas para os quais não tenha autorização;</li>
            <li>Introduzir código malicioso, comprometer a segurança ou interferir deliberadamente com o funcionamento da plataforma;</li>
            <li>Transmitir conteúdos que não tenha direito a utilizar ou partilhar;</li>
            <li>Contornar limitações técnicas, de acesso ou de utilização aplicáveis à sua conta ou ao serviço contratado.</li>
          </ul>

          <h2 className="text-lg font-semibold">6. Informação e documentos introduzidos pelo utilizador</h2>
          <p>O utilizador mantém os direitos que detenha sobre os textos, fotografias, documentos e demais conteúdos que introduza na plataforma. Concede ao responsável uma autorização limitada, não exclusiva e estritamente necessária para alojar, armazenar, reproduzir tecnicamente e apresentar esses conteúdos, apenas para prestar, proteger e manter as funcionalidades utilizadas.</p>
          <p>O utilizador declara que tem legitimidade para introduzir os conteúdos e que a sua utilização no FKT não viola a lei, direitos de autor, deveres de confidencialidade, direitos de terceiros ou regras de protecção de dados. Cabe-lhe assegurar que dispõe das autorizações necessárias relativamente a dados pessoais, imagens, documentos e informação de terceiros que carregue ou registe.</p>
          <p>O FKT não adquire a propriedade dos conteúdos do utilizador. O utilizador deve conservar cópias próprias dos documentos e da informação que considere importantes, sem prejuízo dos direitos que lhe assistam nos termos da lei e da Política de Privacidade.</p>

          <h2 className="text-lg font-semibold">7. Propriedade intelectual da plataforma</h2>
          <p>Salvo indicação em contrário, os elementos da plataforma — incluindo software, código, estrutura, identidade visual, textos, marcas e elementos gráficos — estão protegidos por direitos de propriedade intelectual e pertencem ao respectivo titular ou são utilizados com autorização.</p>
          <p>Enquanto cumprir estes termos e as permissões concedidas para a sua conta, o utilizador dispõe de uma autorização de utilização limitada, não exclusiva, não transmissível e não sublicenciável, durante o período em que o acesso lhe for concedido. Não é permitido copiar, modificar, distribuir, comercializar, descompilar ou tentar obter o código-fonte da plataforma, excepto nos casos em que a lei não permita essa restrição ou exista autorização escrita do titular.</p>

          <h2 className="text-lg font-semibold">8. Funcionamento, alterações e disponibilidade</h2>
          <p>O FKT pode ser actualizado, corrigido ou alterado para melhorar a segurança, corrigir erros, adaptar funcionalidades ou desenvolver os serviços. A organização e as funcionalidades podem variar consoante o serviço contratado, as permissões concedidas e a fase de disponibilização.</p>
          <p>Serão feitos esforços razoáveis para manter a plataforma operacional, mas não é garantida disponibilidade contínua ou isenta de erros. Podem ocorrer interrupções por manutenção, actualizações, falhas técnicas, indisponibilidade de fornecedores externos ou acontecimentos fora do controlo razoável do responsável.</p>
          <p>Quando uma alteração afecte de forma relevante um serviço contratado, serão respeitados os deveres de informação e os direitos que resultem da legislação aplicável e das condições específicas desse serviço.</p>

          <h2 className="text-lg font-semibold">9. Suspensão, cancelamento e cessação do acesso</h2>
          <p>O acesso pode ser suspenso ou terminado quando tal seja necessário para proteger a segurança da plataforma, cumprir uma obrigação legal, responder a uma utilização não autorizada ou ilícita, ou reagir a uma violação material destes termos. Sempre que seja razoavelmente possível, o utilizador será informado e terá oportunidade de corrigir a situação antes da suspensão.</p>
          <p>O cancelamento de uma subscrição e o encerramento de uma conta são actos distintos. O utilizador pode cancelar uma subscrição nos termos da secção 4 e pode solicitar o encerramento da conta através do contacto indicado na secção 1.</p>
          <p>O encerramento da conta não elimina obrigações legais de conservação nem prejudica direitos ou obrigações já constituídos. O tratamento e a conservação dos dados após o encerramento são regulados pela Política de Privacidade e pela legislação aplicável.</p>

          <h2 className="text-lg font-semibold">10. Responsabilidade</h2>
          <p>O FKT é uma ferramenta de apoio. O responsável pela plataforma não garante que a informação introduzida pelo utilizador esteja correcta, completa ou actualizada, nem que a utilização da plataforma produza um resultado profissional específico. A validação dos registos, a interpretação da informação e as decisões tomadas com base nela cabem ao utilizador ou aos profissionais competentes.</p>
          <p>Na medida permitida pela lei, o responsável não responde por danos resultantes de utilização contrária a estes termos, de informação incorrecta ou incompleta fornecida pelo utilizador, de falhas em equipamentos ou serviços externos fora do seu controlo, ou da ausência de cópias de segurança que competisse ao utilizador manter.</p>
          <p>Nada nestes termos exclui ou limita responsabilidade quando tal exclusão ou limitação seja proibida por lei, designadamente em caso de dolo ou culpa grave, nem prejudica direitos imperativos dos consumidores ou os meios legais de reacção por falta de conformidade de serviços digitais.</p>

          <h2 className="text-lg font-semibold">11. Protecção de dados pessoais</h2>
          <p>O tratamento de dados pessoais no âmbito da utilização do FKT é descrito na <a href="/privacidade">Política de Privacidade</a>, que deve ser lida em conjunto com estes termos. A Política de Privacidade identifica as finalidades, os fundamentos, os prazos de conservação e os direitos dos titulares dos dados.</p>

          <h2 className="text-lg font-semibold">12. Alterações aos Termos e Condições</h2>
          <p>Estes termos podem ser actualizados para reflectir alterações legais, técnicas, comerciais ou funcionais. A versão em vigor será disponibilizada nesta página, com indicação da data da última actualização. Quando a lei o exija ou a alteração afecte materialmente um contrato em curso, o utilizador será informado pelos meios adequados e serão respeitados os direitos aplicáveis.</p>

          <h2 className="text-lg font-semibold">13. Lei aplicável e resolução de litígios</h2>
          <p>Estes termos regem-se pela lei portuguesa, sem prejuízo das normas imperativas que sejam aplicáveis ao utilizador. Quando o utilizador tenha a qualidade de consumidor, mantém o acesso aos meios de reclamação, resolução alternativa de litígios e tutela judicial que lhe sejam legalmente reconhecidos.</p>
          <p>Para qualquer questão relacionada com estes termos, o utilizador pode contactar a entidade responsável através do endereço <a href={getContactoMailto()}>brandadministration@gmail.com</a>.</p>
        </div>
      </main>
      <Footer />
    </div>
  );
}

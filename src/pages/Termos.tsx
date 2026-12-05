import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';

export default function Termos() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PublicHeader />
      <main className="flex-1 max-w-3xl mx-auto px-6 py-12 space-y-6">
        <h1 className="text-2xl font-bold text-foreground">Termos e Condições de Utilização</h1>
        <p className="text-sm text-muted-foreground">Versão: 2026-12-05-v1 · Última atualização: 5 de dezembro de 2026</p>

        <div className="prose prose-sm text-foreground space-y-4">
          <p>Os presentes Termos e Condições regulam o acesso e a utilização da plataforma FKT — Factual Knowledge Tool. No registo de uma nova conta, o utilizador deve confirmar expressamente que leu e aceita a versão identificada neste documento. A aceitação fica associada à conta, com indicação da versão e da data/hora do registo. Se não concordar, não deve concluir o registo nem utilizar as áreas reservadas.</p>

          <h2 className="text-lg font-semibold">1. Identificação do responsável</h2>
          <p>A plataforma FKT é explorada por <strong>Obtainssuccess, Lda.</strong>, pessoa colectiva com o NIF <strong>515811165</strong> e sede na Rua Brito Capelo, Edifício Diplomata, n.º 663, 4450-075 Matosinhos, Portugal.</p>
          <p>Para questões relacionadas com a plataforma e com estes termos, pode ser utilizado o endereço de correio eletrónico <a href="mailto:brunomiguelpinto@icloud.com">brunomiguelpinto@icloud.com</a>. Para assuntos relativos a dados pessoais, deve também ser consultada a <a href="/privacidade">Política de Privacidade</a>.</p>

          <h2 className="text-lg font-semibold">2. O que é o FKT</h2>
          <p>O FKT é uma plataforma digital modular destinada a estruturar, registar, organizar e acompanhar informação, evidências, análises e decisões em diferentes áreas de atividade.</p>
          <p>O FKT Core constitui a área base gratuita da plataforma. O FKT Works destina-se ao acompanhamento e à fiscalização de obras, incluindo Diário de obra, visitas, ocorrências, fotografias, análises, decisões, acções e relatórios. Na data desta versão, o acesso ao Works encontra-se limitado a convite. A existência de código ou de funcionalidades no repositório não significa que todos os fluxos estejam validados ou disponíveis em produção.</p>
          <p>O FKT Inspect e o FKT Compliance integram o âmbito de desenvolvimento da plataforma, mas permanecem desactivados e não estão disponíveis para utilização geral. Os módulos FKT Lex, FKT Vet e FKT Perito também não estão disponíveis para utilização geral. O FKT Dev deixou de integrar o catálogo activo; o código e os dados históricos associados são legado. A descrição de um módulo não constitui compromisso de disponibilização numa data determinada. O FKT não certifica, por si só, a conformidade legal de uma organização.</p>
          <p>O FKT é uma ferramenta de apoio à organização e ao acompanhamento da informação. Não substitui o juízo profissional, a validação técnica, a consulta jurídica, a contabilidade, nem outros serviços profissionais que possam ser necessários em cada situação. O utilizador mantém a responsabilidade pela verificação dos dados, documentos, análises e decisões que regista ou utiliza.</p>

          <h2 className="text-lg font-semibold">3. Registo e conta de utilizador</h2>
          <p>O acesso às áreas reservadas requer uma conta, criada através dos meios de registo disponibilizados na plataforma. O utilizador compromete-se a fornecer informação verdadeira e atualizada e a manter a confidencialidade das suas credenciais.</p>
          <p>O utilizador é responsável pelas atividades realizadas através da sua conta e deve comunicar, logo que possível, qualquer utilização não autorizada ou suspeita de comprometimento das credenciais.</p>
          <p>O registo não confere acesso automático a módulos que estejam desactivados ou sujeitos a convite. O FKT Core é gratuito. Na versão 1.0 não existem pagamentos, subscrições, planos comerciais ou cobranças dentro da plataforma. O acesso a módulos adicionais depende de activação individual pelo Administrador Global, quando o módulo esteja operacional e autorizado para demonstração, piloto ou teste. A activação fica sujeita às permissões aplicáveis e não constitui uma contratação paga.</p>

          <h2 className="text-lg font-semibold">4. Condições de acesso na versão 1.0</h2>
          <p>A versão 1.0 não disponibiliza contratação, pagamentos, subscrições, renovação automática ou cobrança de serviços. A criação de conta e a utilização do FKT Core não implicam qualquer pagamento.</p>
          <p>Qualquer futura oferta comercial será objecto de informação e condições próprias, apresentadas antes da contratação e sujeitas a aceitação expressa. A publicação de uma futura oferta não altera automaticamente as condições aplicáveis às contas existentes.</p>

          <h2 className="text-lg font-semibold">5. Utilização permitida</h2>
          <p>O utilizador compromete-se a utilizar o FKT de forma lícita, de boa-fé e de acordo com a finalidade das funcionalidades a que tenha acesso. Em particular, não deve:</p>
          <ul>
            <li>Utilizar a plataforma para fins ilícitos, fraudulentos ou que violem direitos de terceiros;</li>
            <li>Tentar aceder a contas, dados, áreas ou sistemas para os quais não tenha autorização;</li>
            <li>Introduzir código malicioso, comprometer a segurança ou interferir deliberadamente com o funcionamento da plataforma;</li>
            <li>Utilizar a plataforma para transmitir conteúdos que não tenha direito a utilizar ou partilhar;</li>
            <li>Contornar limitações técnicas, de acesso ou de utilização aplicáveis às permissões da sua conta.</li>
          </ul>

          <h2 className="text-lg font-semibold">6. Informação e documentos introduzidos pelo utilizador</h2>
          <p>O utilizador mantém os direitos que detenha sobre os textos, fotografias, documentos e demais conteúdos que introduza na plataforma. Ao utilizar o FKT, concede ao responsável uma autorização limitada, não exclusiva e estritamente necessária para alojar, armazenar, reproduzir tecnicamente e apresentar esses conteúdos, apenas para prestar e manter as funcionalidades solicitadas.</p>
          <p>O utilizador declara que tem legitimidade para introduzir os conteúdos e que a sua utilização no FKT não viola a lei, direitos de autor, deveres de confidencialidade, direitos de terceiros ou regras de proteção de dados. Cabe-lhe assegurar que dispõe das autorizações necessárias relativamente a dados pessoais, imagens, documentos e informação de terceiros que carregue ou registe.</p>
          <p>O FKT não adquire a propriedade dos conteúdos do utilizador. O utilizador deve conservar cópias próprias dos documentos e informação que considere importantes, sem prejuízo dos direitos que lhe assistam nos termos da lei e da Política de Privacidade.</p>

          <h2 className="text-lg font-semibold">7. Propriedade intelectual da plataforma</h2>
          <p>Salvo indicação em contrário, os elementos da plataforma — incluindo software, código, estrutura, identidade visual, textos, marcas e elementos gráficos — estão protegidos por direitos de propriedade intelectual e pertencem ao respetivo titular ou são utilizados com autorização.</p>
          <p>Enquanto cumprir estes termos e as permissões concedidas para a sua conta, o utilizador dispõe de uma autorização de utilização limitada, não exclusiva, não transmissível e não sublicenciável, durante o período em que o acesso lhe for concedido. Não é permitido copiar, modificar, distribuir, comercializar, descompilar ou tentar obter o código-fonte da plataforma, excepto nos casos em que a lei não permita essa restrição ou exista autorização escrita do titular.</p>

          <h2 className="text-lg font-semibold">8. Funcionamento, alterações e disponibilidade</h2>
          <p>O FKT pode ser atualizado, corrigido ou alterado para melhorar a segurança, corrigir erros, adaptar funcionalidades ou desenvolver os módulos. A organização e as funcionalidades podem variar consoante o módulo, as permissões concedidas e a fase de desenvolvimento.</p>
          <p>Serão feitos esforços razoáveis para manter a plataforma operacional, mas não é garantida disponibilidade contínua ou isenta de erros. Podem ocorrer interrupções por manutenção, atualizações, falhas técnicas, indisponibilidade de fornecedores externos ou acontecimentos fora do controlo razoável do responsável.</p>
          <p>Quando uma alteração afete de forma relevante um serviço contratado, serão respeitados os deveres de informação e os direitos que resultem da legislação aplicável e das condições específicas desse serviço.</p>

          <h2 className="text-lg font-semibold">9. Suspensão ou cessação do acesso</h2>
          <p>O acesso pode ser suspenso ou terminado quando tal seja necessário para proteger a segurança da plataforma, cumprir uma obrigação legal, responder a uma utilização não autorizada ou ilícita, ou reagir a uma violação material destes termos. Sempre que seja razoavelmente possível, o utilizador será informado e terá oportunidade de corrigir a situação antes da suspensão.</p>
          <p>O utilizador pode deixar de utilizar a plataforma e solicitar o encerramento da conta através do contacto indicado na secção 1. O encerramento da conta não elimina obrigações legais de conservação nem prejudica direitos ou obrigações já constituídos. O tratamento e a conservação dos dados após o encerramento são regulados pela Política de Privacidade e pela legislação aplicável.</p>

          <h2 className="text-lg font-semibold">10. Responsabilidade</h2>
          <p>O FKT é uma ferramenta de apoio. O responsável pela plataforma não garante que a informação introduzida pelo utilizador esteja correta, completa ou atualizada, nem que a utilização da plataforma produza um resultado profissional específico. A validação dos registos, a interpretação da informação e as decisões tomadas com base nela cabem ao utilizador ou aos profissionais competentes.</p>
          <p>Na medida permitida pela lei, o responsável não responde por danos resultantes de utilização contrária a estes termos, de informação incorreta ou incompleta fornecida pelo utilizador, de falhas em equipamentos ou serviços externos fora do seu controlo, ou da ausência de cópias de segurança que competisse ao utilizador manter.</p>
          <p>Nada nestes termos exclui ou limita responsabilidade quando tal exclusão ou limitação seja proibida por lei, designadamente em caso de dolo ou culpa grave, nem prejudica direitos imperativos dos consumidores ou os meios legais de reação por falta de conformidade de serviços digitais.</p>

          <h2 className="text-lg font-semibold">11. Protecção de dados pessoais</h2>
          <p>O tratamento de dados pessoais no âmbito da utilização do FKT é descrito na <a href="/privacidade">Política de Privacidade</a>, que deve ser lida em conjunto com estes termos. A Política de Privacidade identifica as finalidades, os fundamentos, os prazos de conservação e os direitos dos titulares dos dados.</p>

          <h2 className="text-lg font-semibold">12. Alterações aos Termos e Condições</h2>
          <p>Estes termos podem ser atualizados para reflectir alterações legais, técnicas, comerciais ou funcionais. A versão em vigor será disponibilizada nesta página, com indicação da data da última atualização. Quando a lei o exija ou a alteração afete materialmente um contrato em curso, o utilizador será informado pelos meios adequados e serão respeitados os direitos aplicáveis.</p>

          <h2 className="text-lg font-semibold">13. Lei aplicável e resolução de litígios</h2>
          <p>Estes termos regem-se pela lei portuguesa, sem prejuízo das normas imperativas que sejam aplicáveis ao utilizador. Quando o utilizador tenha a qualidade de consumidor, mantém o acesso aos meios de reclamação, resolução alternativa de litígios e tutela judicial que lhe sejam legalmente reconhecidos.</p>
          <p>Para qualquer questão relacionada com estes termos, o utilizador pode contactar a entidade responsável através do endereço <a href="mailto:brunomiguelpinto@icloud.com">brunomiguelpinto@icloud.com</a>.</p>
        </div>
      </main>
      <Footer />
    </div>
  );
}

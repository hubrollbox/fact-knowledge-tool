import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { setPublicPageMetadata } from '@/lib/seo';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';

export default function Privacidade() {
  useEffect(() => {
    setPublicPageMetadata("Política de Privacidade — FKT", "Conheça os dados pessoais tratados pelo FKT, as finalidades, os fundamentos e os direitos dos titulares.");
  }, []);
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PublicHeader />
      <main className="flex-1 max-w-3xl mx-auto px-6 py-12 space-y-6">
        <h1 className="text-2xl font-bold text-foreground">Política de Privacidade</h1>
        <p className="text-sm text-muted-foreground">Última revisão: 28 de dezembro de 2026</p>
        <section className="rounded-lg border border-border bg-secondary/30 p-4 space-y-3" aria-labelledby="privacidade-resumo">
          <h2 id="privacidade-resumo" className="font-semibold text-foreground">Em resumo</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>A política explica que dados podem ser tratados para gerir contas, disponibilizar o serviço, prestar suporte e proteger a plataforma.</li>
            <li>Nos dados operacionais introduzidos pelos clientes, estes são, em regra, responsáveis pelo tratamento e a Obtainssuccess, Lda. actua como subcontratante, conforme a operação e o acordo aplicável.</li>
            <li>São identificados prestadores externos usados em determinados fluxos. Algumas condições de tratamento e transferências internacionais permanecem assinaladas como carecendo de confirmação documental.</li>
            <li>Os pedidos relativos aos direitos de protecção de dados podem ser enviados através do formulário de contacto, identificando o assunto como privacidade.</li>
          </ul>
          <p className="text-xs text-muted-foreground">Este resumo não substitui a política completa nem altera os fundamentos, condições ou limites descritos abaixo.</p>
        </section>

        <div className="prose prose-sm text-foreground space-y-4">
          <h2 className="text-lg font-semibold">1. Responsável pelo tratamento</h2>
          <p><strong>Responsável:</strong> Obtainssuccess, Lda., pessoa colectiva com o NIF 515811165.</p>
          <p><strong>Morada:</strong> Rua Brito Capelo, Edifício Diplomata, n.º 663, 4450-075 Matosinhos, Portugal.</p>
          <p><strong>Contacto para privacidade e exercício de direitos:</strong> utilize o <Link to="/contacto">formulário de contacto</Link>, identificando o pedido como assunto de privacidade.</p>
          <p>A Obtainssuccess, Lda. é responsável pelos tratamentos em que determina as finalidades e os meios. Nos dados operacionais que os clientes introduzem nos seus espaços de trabalho, o cliente será, em regra, responsável pelo tratamento e a Obtainssuccess, Lda. actuará como subcontratante, nos termos do acordo aplicável. A qualificação depende sempre das finalidades e da operação concreta.</p>

          <h2 className="text-lg font-semibold">2. Dados pessoais tratados</h2>
          <p>Consoante a utilização do FKT, podem ser tratados: dados de identificação e contacto da conta; dados de autenticação e permissões; informação profissional e organizacional; conteúdos, registos, comentários, documentos, fotografias e anexos introduzidos pelos utilizadores; histórico de operações; comunicações de suporte; e dados técnicos de utilização, dispositivo e segurança.</p>
          <p>Os dados incluídos em conteúdos e documentos dependem do que cada cliente e utilizador decide registar. Os utilizadores devem evitar introduzir dados pessoais excessivos ou categorias especiais de dados sem necessidade, fundamento jurídico e medidas adequadas.</p>

          <h2 className="text-lg font-semibold">3. Finalidades e fundamentos jurídicos</h2>
          <ul>
            <li><strong>Criação e gestão de contas, autenticação e disponibilização do serviço:</strong> execução do contrato ou diligências pré-contratuais a pedido do titular, quando aplicável (artigo 6.º, n.º 1, alínea b), do RGPD).</li>
            <li><strong>Armazenamento e organização dos dados operacionais do cliente:</strong> tratamento efectuado por conta do cliente responsável, segundo as suas instruções e o acordo de tratamento aplicável (artigo 28.º do RGPD).</li>
            <li><strong>Segurança, prevenção de fraude e abuso, controlo de acessos, diagnóstico e integridade da plataforma:</strong> interesse legítimo da Obtainssuccess, Lda. em proteger o serviço, os utilizadores e os seus sistemas (artigo 6.º, n.º 1, alínea f), do RGPD), limitado ao que seja necessário e sujeito à ponderação dos direitos e liberdades dos titulares.</li>
            <li><strong>Resposta a pedidos de suporte e contacto:</strong> execução de diligências pré-contratuais ou do contrato, quando o pedido respeite ao serviço, ou interesse legítimo na gestão e resposta a comunicações gerais.</li>
            <li><strong>Cumprimento de obrigações legais, fiscais e contabilísticas:</strong> cumprimento de obrigação jurídica (artigo 6.º, n.º 1, alínea c), do RGPD).</li>
            <li><strong>Comunicações comerciais não solicitadas:</strong> apenas quando exista consentimento ou outro fundamento legal aplicável, respeitando o direito de oposição e as regras específicas de comunicações electrónicas.</li>
          </ul>
          <p>O interesse legítimo relativo à segurança não autoriza a utilização dos conteúdos dos clientes para publicidade, comercialização de dados ou treino de modelos. A avaliação de interesse legítimo deve ser mantida em registo pelo responsável e revista se as operações ou os riscos se alterarem.</p>

          <h2 className="text-lg font-semibold">4. Formulários e pedidos de piloto</h2>
          <p>O FKT não disponibiliza actualmente um formulário público de candidatura ao piloto FKT Obras. Por esse motivo, não são recolhidos novos pedidos através desse formulário. Os pedidos recebidos anteriormente são eliminados automaticamente após 12 meses desde o último contacto registado, nos termos da secção 6.</p>
          <p>Os contactos enviados pelos canais de suporte ou contacto são tratados para responder ao pedido e gerir a comunicação correspondente. Não são automaticamente convertidos em consentimento para comunicações de marketing.</p>

          <h2 className="text-lg font-semibold">5. Destinatários, prestadores e transferências</h2>
          <p>Para disponibilizar o serviço, a plataforma utiliza prestadores tecnológicos. A infraestrutura de base de dados, autenticação, armazenamento e funções de servidor utiliza Supabase; o alojamento e a disponibilização da aplicação web utilizam Vercel. O projecto Supabase está configurado na região eu-west-1. A região da base de dados não significa que todos os tratamentos auxiliares, registos técnicos ou subprocessadores ocorram exclusivamente no Espaço Económico Europeu.</p>
          <p>Os prestadores apenas podem tratar dados na medida necessária à prestação dos respectivos serviços e nos termos dos contratos e instruções aplicáveis. A Obtainssuccess, Lda. deve manter actualizado o inventário de prestadores, os acordos de tratamento, os subprocessadores e as garantias para transferências internacionais. Quando uma transferência para país terceiro seja aplicável, será utilizado um mecanismo previsto no capítulo V do RGPD e avaliadas as medidas suplementares necessárias.</p>
          <p>Para o envio de convites e para encaminhar os pedidos submetidos no formulário público de contacto, o FKT utiliza também a Resend. Nestes fluxos, são transmitidos ao prestador os endereços de email e o conteúdo necessário à comunicação; nos convites, também o nome do espaço de trabalho e a ligação de acesso. Nos pedidos de contacto, são transmitidos o nome, o endereço de email, a organização ou actividade indicada, o assunto e a mensagem. A documentação do prestador indica tratamento/armazenamento de dados nos Estados Unidos da América. A entidade contratante da conta, o plano, a aceitação e aplicabilidade do acordo de tratamento de dados, os subprocessadores relevantes e as garantias concretas da transferência internacional permanecem sujeitos a confirmação documental.</p>
          <p>Na versão actualmente disponibilizada, o FKT não disponibiliza checkout nem processamento de pagamentos. Não é utilizado, para este efeito, um prestador de pagamentos integrado na plataforma.</p>
          <p>Os dados podem ainda ser comunicados a autoridades públicas quando exista obrigação legal, ou a assessores profissionais sujeitos a deveres de confidencialidade quando tal seja necessário.</p>

          <h2 className="text-lg font-semibold">6. Conservação</h2>
          <p>Os dados de conta são conservados enquanto a conta estiver activa e forem necessários à prestação do serviço. Após o encerramento, os dados são eliminados ou anonimizados quando deixem de ser necessários, sem prejuízo de obrigações legais, da resolução de litígios, da segurança e do exercício ou defesa de direitos. Os prazos concretos dependem da categoria de dados, da finalidade e das obrigações aplicáveis.</p>
          <p>Os dados operacionais introduzidos num espaço de trabalho são conservados segundo as instruções do cliente responsável e as condições contratuais aplicáveis. O cliente deve definir os prazos adequados às suas finalidades e obrigações.</p>
          <p>Os pedidos de acesso ao antigo piloto FKT Obras são eliminados automaticamente quando termina o prazo de 12 meses contado desde o último contacto registado. A data de submissão conta como primeiro contacto; quando o Administrador Global regista um novo contacto, o prazo é recalculado. A eliminação é executada por uma tarefa automática diária. A conservação posterior não é prevista por este fluxo.</p>
          <p>Os registos técnicos e de segurança são conservados durante o período necessário à segurança, investigação de incidentes e defesa de direitos. Os prazos por fonte e sistema devem ser definidos e documentados pelo responsável, não sendo aqui anunciado um prazo uniforme que ainda não esteja comprovado.</p>

          <h2 className="text-lg font-semibold">7. Direitos dos titulares</h2>
          <p>Nos termos e limites previstos no RGPD, pode solicitar acesso, rectificação, apagamento, limitação do tratamento, portabilidade e opor-se aos tratamentos baseados em interesse legítimo. Quando o tratamento se baseie no consentimento, este pode ser retirado a qualquer momento, sem afectar a licitude do tratamento anterior.</p>
          <p>Quando a Obtainssuccess, Lda. trate dados por conta de um cliente, o pedido poderá ter de ser encaminhado para esse cliente, enquanto responsável pelo tratamento. A identidade e a legitimidade do requerente podem ser verificadas de forma proporcional antes de ser facultada informação ou executada uma operação.</p>
          <p>Para exercer direitos, utilize o formulário de contacto, identificando o pedido como exercício de direitos de protecção de dados. Pode também apresentar reclamação à Comissão Nacional de Protecção de Dados (CNPD), em <a href="https://www.cnpd.pt/" target="_blank" rel="noreferrer">www.cnpd.pt</a>.</p>

          <h2 className="text-lg font-semibold">8. Segurança</h2>
          <p>O FKT utiliza controlos técnicos de acesso, permissões e políticas de segurança na infraestrutura. O FKT Cofre mantém identidade documental, versões e metadados de integridade; alguns fluxos calculam e registam checksums SHA-256 e utilizam quarentena antes da disponibilização do ficheiro. A cobertura depende do percurso e do módulo, não devendo ser entendida como garantia de verificação universal de todos os documentos.</p>
          <p>Existe um procedimento documentado para exportação manual da base de dados e cópia separada dos objectos do Storage. Esse procedimento ainda não está comprovado como rotina automática nem como recuperação testada. Não é anunciada uma garantia de backup diário ou de restauro.</p>
          <p>Nenhum sistema de transmissão ou armazenamento pode ser garantido como absolutamente seguro.</p>
          <p>Os utilizadores devem proteger as suas credenciais, utilizar dispositivos actualizados e comunicar de imediato qualquer acesso suspeito. As medidas técnicas e organizativas são revistas à medida que a plataforma evolui.</p>

          <h2 className="text-lg font-semibold">9. Cookies e armazenamento no dispositivo</h2>
          <p>A utilização da plataforma pode envolver armazenamento técnico no navegador ou no dispositivo, necessário à autenticação, à manutenção da sessão e ao funcionamento das funcionalidades solicitadas. Não é declarado nesta política o uso de cookies publicitários ou de analítica não essencial. Caso sejam introduzidos cookies ou tecnologias não essenciais, a informação e, quando exigido, o mecanismo de consentimento serão disponibilizados antes da sua utilização.</p>

          <h2 className="text-lg font-semibold">10. Alterações a esta política</h2>
          <p>Esta política pode ser actualizada para reflectir alterações legais, técnicas ou nas operações de tratamento. A versão em vigor será disponibilizada nesta página, com indicação da data da última revisão. Alterações materiais serão comunicadas pelos meios adequados quando a lei o exija.</p>
        </div>
      </main>
      <Footer />
    </div>
  );
}

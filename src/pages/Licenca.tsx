import { useEffect } from 'react';
import { setPublicPageMetadata } from '@/lib/seo';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { getContactoMailto } from '@/constants/contactos';

export default function Licenca() {
  useEffect(() => {
    setPublicPageMetadata("Licença de Utilização — FKT", "Consulte as condições de licença aplicáveis à utilização do software FKT e dos módulos disponibilizados.");
  }, []);
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PublicHeader />
      <main className="flex-1 max-w-3xl mx-auto px-6 py-12 space-y-6">
        <h1 className="text-2xl font-bold text-foreground">Licença de Utilização</h1>
        <p className="text-sm text-muted-foreground">Última revisão: 5 de dezembro de 2026</p>

        <div className="prose prose-sm text-foreground space-y-4">
          <p>A presente Licença de Utilização regula o acesso e a utilização do software FKT — Fatual Knowledge Tool. Aplica-se à plataforma enquanto produto único, incluindo os módulos e funcionalidades que sejam disponibilizados ao utilizador.</p>
          <p>Deve ser lida em conjunto com os <a href="/termos">Termos e Condições</a> e a <a href="/privacidade">Política de Privacidade</a>.</p>

          <h2 className="text-lg font-semibold">1. Titularidade e propriedade intelectual</h2>
          <p>O FKT, incluindo o seu código, arquitetura, organização funcional, identidade visual, conteúdos próprios e elementos originais, encontra-se protegido pela legislação aplicável à propriedade intelectual.</p>
          <p>A disponibilização da plataforma não transfere para o utilizador a titularidade dos direitos de propriedade intelectual sobre o software.</p>
          <p>Os componentes, bibliotecas e serviços de terceiros mantêm-se sujeitos às respetivas licenças e condições de utilização.</p>

          <h2 className="text-lg font-semibold">2. Concessão da licença</h2>
          <p>Enquanto dispuser de acesso autorizado, o utilizador beneficia de uma licença limitada, não exclusiva, não transmissível e não sublicenciável para utilizar o FKT.</p>
          <p>A licença abrange as funcionalidades efetivamente disponibilizadas à sua conta ou espaço de trabalho, de acordo com as permissões atribuídas e, quando aplicável, com o plano ou as condições do piloto contratado.</p>
          <p>A licença não confere acesso ao código-fonte, nem autoriza a exploração comercial autónoma, distribuição ou disponibilização do software a terceiros.</p>

          <h2 className="text-lg font-semibold">3. Utilização autorizada e restrições</h2>
          <p>O utilizador compromete-se a utilizar o FKT de forma lícita, respeitando os Termos e Condições, as permissões da sua conta e os direitos de terceiros.</p>
          <p>Salvo autorização do titular dos direitos ou nos casos permitidos por lei, não é permitido:</p>
          <ul>
            <li>Reproduzir, distribuir, vender, alugar ou disponibilizar a terceiros o software ou cópias substanciais do mesmo;</li>
            <li>Modificar, adaptar ou criar versões derivadas do software;</li>
            <li>Remover avisos de propriedade intelectual ou identificação do titular;</li>
            <li>Contornar mecanismos de autenticação, segurança ou controlo de acesso;</li>
            <li>Utilizar a plataforma para desenvolver ou disponibilizar uma cópia não autorizada do FKT;</li>
            <li>Ceder ou sublicenciar a licença de utilização.</li>
          </ul>
          <p>Estas restrições não afastam os direitos e exceções que a legislação aplicável reconheça ao utilizador legítimo de um programa de computador, incluindo os relativos à observação, estudo, ensaio e interoperabilidade, nos respetivos limites legais.</p>

          <h2 className="text-lg font-semibold">4. Conteúdos e dados do utilizador</h2>
          <p>Os documentos, fotografias, textos, registos e restantes conteúdos introduzidos pelo utilizador não passam a ser propriedade do responsável pela plataforma.</p>
          <p>O utilizador mantém os direitos que legitimamente detenha sobre esses conteúdos e é responsável por assegurar que tem legitimidade para os inserir e utilizar no FKT.</p>
          <p>O utilizador concede apenas a autorização técnica necessária ao alojamento, armazenamento, processamento e apresentação desses conteúdos para disponibilizar as funcionalidades contratadas.</p>
          <p>O tratamento de dados pessoais é regulado pela Política de Privacidade.</p>

          <h2 className="text-lg font-semibold">5. Componentes e serviços de terceiros</h2>
          <p>O FKT pode integrar componentes de software, bibliotecas e serviços de terceiros necessários ao seu funcionamento.</p>
          <p>Esses elementos permanecem sujeitos às respetivas licenças e condições. Quando aplicável, as condições específicas desses componentes prevalecem quanto à sua utilização.</p>

          <h2 className="text-lg font-semibold">6. Duração, suspensão e cessação</h2>
          <p>A licença mantém-se válida enquanto existir acesso autorizado à plataforma.</p>
          <p>Pode cessar com o fim do acesso, do período de piloto ou da subscrição aplicável, ou na sequência de suspensão ou encerramento legítimo da conta, nos termos dos Termos e Condições.</p>
          <p>A cessação da licença não elimina os direitos do utilizador sobre os seus próprios conteúdos, nem prejudica obrigações legais de conservação ou outros direitos que devam subsistir.</p>

          <h2 className="text-lg font-semibold">7. Funcionamento e garantias legais</h2>
          <p>O FKT é uma plataforma sujeita a evolução e atualização contínuas. As funcionalidades disponíveis podem variar em função do estado de desenvolvimento, do acesso autorizado e das condições contratadas.</p>
          <p>Não é garantido um funcionamento ininterrupto ou isento de erros em todas as circunstâncias.</p>
          <p>Esta disposição não exclui nem limita direitos ou garantias imperativas reconhecidos pela legislação aplicável, incluindo os relativos à conformidade dos serviços digitais quando aplicáveis.</p>

          <h2 className="text-lg font-semibold">8. Violação da licença</h2>
          <p>A utilização não autorizada do FKT pode determinar a adoção de medidas proporcionais para proteger a plataforma, os seus utilizadores e os direitos de propriedade intelectual envolvidos.</p>
          <p>Essas medidas podem incluir a suspensão ou cessação do acesso, nos termos dos Termos e Condições e da legislação aplicável.</p>

          <h2 className="text-lg font-semibold">9. Lei aplicável e contacto</h2>
          <p>A presente licença rege-se pela lei portuguesa, sem prejuízo das normas imperativas aplicáveis.</p>
          <p>Para questões relacionadas com esta licença, pode ser utilizado o seguinte contacto:</p>
          <p><strong>Obtainssuccess, Lda.</strong><br />NIF: 515811165<br />Rua Brito Capelo, Edifício Diplomata, n.º 663<br />4450-075 Matosinhos, Portugal<br />Email: <a href={getContactoMailto()}>brandadministration@gmail.com</a></p>
        </div>
      </main>
      <Footer />
    </div>
  );
}

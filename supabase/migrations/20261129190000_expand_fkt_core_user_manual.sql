-- FKT Core: expand the user manual with procedures verified against the current UI.
-- reviewed_at remains NULL: these instructions have been checked against source code,
-- but have not yet been walked through in a live browser session.

UPDATE public.fkt_support_faq
SET answer = 'O FKT utiliza uma única conta de utilizador para autenticação. Essa conta pode ter acesso a um ou mais espaços de trabalho, como proprietária ou como membro. Só trabalha num workspace de cada vez; quando tem acesso a vários, pode escolher o workspace activo no selector apresentado no cabeçalho. Dentro do workspace, escolhe um módulo activo de cada vez. Os módulos disponíveis dependem do estado de disponibilização e das permissões atribuídas.'
WHERE module = 'core'
  AND question = 'Como estão organizadas as ferramentas do FKT?';

INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT 'core', v.category, v.question, v.answer, true, v.sort_order, NULL
FROM (VALUES
  ('Conta', 'Como crio uma conta no FKT?',
   '1. Abra a página de entrada do FKT e escolha «Não tem conta? Registe-se». 2. Introduza o seu endereço de email e uma palavra-passe. 3. Seleccione «Criar conta». 4. Consulte o email recebido e siga a ligação de confirmação, se esta for solicitada. Depois de confirmar a conta, regresse ao FKT e inicie sessão. Se não receber a mensagem, verifique também a pasta de spam ou correio não solicitado. A criação da conta não configura automaticamente o espaço de trabalho: essa etapa é apresentada depois do primeiro acesso.',
   400),
  ('Conta', 'Como inicio sessão no FKT?',
   '1. Abra a página «Entrar». 2. Introduza o email associado à sua conta. 3. Introduza a palavra-passe. 4. Seleccione «Entrar». Se as credenciais forem recusadas, confirme se o email está correcto e se a conta já foi confirmada. A aplicação apresenta uma mensagem quando o email ou a palavra-passe não correspondem ou quando falta confirmar a conta.',
   410),
  ('Configuração inicial', 'O que devo fazer no primeiro acesso ao FKT?',
   'Depois de iniciar sessão, se ainda não tiver um espaço de trabalho configurado, será encaminhado para «Configuração inicial». 1. Indique o nome do espaço de trabalho; se não preencher o campo, será usado «O meu espaço FKT». 2. Escolha um dos módulos que esteja disponível para activação. 3. Seleccione «Continuar». O FKT cria o workspace e activa o módulo escolhido. Os módulos em preparação não aparecem como opções de configuração. Se já tiver acesso a vários workspaces e nenhum estiver seleccionado, poderá primeiro ter de escolher em qual pretende trabalhar.',
   420),
  ('Espaços de trabalho', 'Como mudo de espaço de trabalho?',
   'A mudança só é apresentada quando a sua conta tem acesso a mais do que um workspace. No cabeçalho da aplicação, abra o selector com o nome do workspace actual e escolha outro da lista. A aplicação actualiza o contexto de trabalho para o workspace seleccionado. Se só tiver acesso a um workspace, o selector não é apresentado. A mudança de workspace não concede permissões adicionais: mantém-se o papel que lhe foi atribuído em cada espaço.',
   430),
  ('Módulos', 'Como escolho ou altero o módulo activo?',
   'Abra «Módulos» no menu da aplicação. Consulte os módulos disponíveis e escolha o que pretende utilizar. Quando a activação estiver disponível para a sua conta, utilize o botão de activação apresentado no cartão do módulo. A aplicação abre então o módulo seleccionado. Os módulos identificados como «Em preparação» ainda não podem ser activados. A alteração do módulo activo no workspace exige o papel de proprietário (owner), administrador (admin) ou editor; um utilizador com papel de consulta (viewer) deve pedir a alteração a alguém com permissões de escrita.',
   440),
  ('Permissões', 'Porque não consigo activar outro módulo?',
   'A activação depende de duas condições: o módulo tem de estar disponibilizado para utilização e a sua conta tem de ter permissões suficientes no workspace. Os papéis owner, admin e editor podem activar um módulo disponível. O papel viewer é de consulta e não permite alterar o módulo activo. Se o módulo estiver assinalado como «Em preparação», não pode ser activado por nenhum papel. Peça ao proprietário ou administrador do workspace que confirme as suas permissões; não partilhe a sua palavra-passe para resolver este problema.',
   450),
  ('Perfil', 'Onde consulto os dados da minha conta?',
   'Abra o menu lateral e escolha «Perfil», na parte inferior. A secção «Conta» apresenta o email associado e a data de entrada na plataforma («Membro desde»). A página inclui também a área de credenciais OAuth para configurar integrações externas; só introduza credenciais de serviços que pretende efectivamente ligar e nunca as partilhe em pedidos de suporte. Para terminar a sessão, pode usar «Terminar sessão» no Perfil ou «Sair» no menu lateral.',
   460)
) AS v(category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq f
  WHERE f.module = 'core' AND f.question = v.question
);

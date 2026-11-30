-- FKT Core: account and workspace guidance verified against current screens.
INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT v.module, v.category, v.question, v.answer, true, v.sort_order, now()
FROM (VALUES
  ('core', 'Conta e acesso', 'Como crio uma conta ou inicio sessão no FKT?', 'Na página de acesso, escolha «Criar conta» se ainda não tiver registo. Introduza o seu email e uma palavra-passe e carregue em «Criar conta». A aplicação confirma que o registo foi submetido e pede-lhe que verifique o email para confirmar a conta. Se já tiver conta, escolha «Entrar», introduza o email e a palavra-passe e carregue em «Entrar». Se a conta ainda não estiver confirmada, verifique a mensagem enviada para o seu email.', 20),
  ('core', 'Conta e acesso', 'Esqueci-me da palavra-passe. Como recupero o acesso?', 'Na página de acesso, escolha «Esqueceu-se da palavra-passe?». Introduza o email da conta e carregue em «Enviar ligação». Se existir uma conta associada, receberá instruções por email. Abra a ligação recebida e, na página «Redefinir palavra-passe», introduza a nova palavra-passe e confirme-a. Os dois campos têm de coincidir e a nova palavra-passe tem de ter pelo menos oito caracteres.', 21),
  ('core', 'Workspaces', 'Como configuro o meu primeiro workspace e escolho um módulo?', 'Depois de criar e confirmar a conta e iniciar sessão, a página «Configuração inicial» permite preparar o espaço FKT. Indique o «Nome do espaço de trabalho» (pode alterá-lo mais tarde), seleccione um dos módulos disponíveis e carregue em «Continuar». A conta fica associada a um workspace principal e utiliza um único módulo activo de cada vez. Os módulos assinalados como «Em preparação» não aparecem como opções de activação.', 22),
  ('core', 'Workspaces', 'Tenho acesso a vários workspaces. Como escolho onde trabalhar?', 'Quando a conta tem acesso a mais do que um workspace e ainda não existe uma selecção válida, a página «Escolha o workspace» apresenta os espaços disponíveis. Seleccione o nome do espaço em que pretende trabalhar. A lista identifica se tem o papel de «Proprietário» ou «Membro» e indica o módulo associado. A selecção determina o contexto de trabalho activo; não altera a sua função nem as permissões atribuídas nesse workspace.', 23),
  ('core', 'Módulos', 'Como mudo o módulo activo do meu workspace?', 'Abra a «Configuração inicial» a partir da navegação da plataforma e, na secção «Escolha o módulo de trabalho», seleccione o módulo pretendido e carregue em «Continuar». Só pode estar activo um módulo de cada vez no mesmo workspace. A mudança aplica-se ao workspace e exige permissões de escrita; se não tiver essas permissões, peça ao administrador do workspace que faça a alteração. Mudar de módulo não cria um novo workspace.', 24)
) AS v(module, category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq existing
  WHERE existing.module = v.module
    AND existing.question = v.question
);

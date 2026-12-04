-- Align public FAQ content with the actual access state of FKT modules.
-- Keep descriptive scope and professional-limit answers public; retire operational
-- instructions for modules whose access is not open.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'A Base de Conhecimento reúne instruções sobre funcionalidades confirmadas e informações gerais da plataforma. O acesso a determinadas áreas pode ainda não estar aberto ou não ter instruções publicadas. Consulte a página do módulo para conhecer o respectivo âmbito e estado de acesso. Se precisar de ajuda, inicie sessão, abra «Ajuda e Suporte» e escolha «Novo pedido». Indique o módulo e os passos que estava a tentar executar.',
    reviewed_at = now()
WHERE module = 'core'
  AND question = 'Porque não encontro uma funcionalidade nas perguntas frequentes?';

UPDATE public.fkt_support_faq
SET answer = 'Depois de criar e confirmar a conta e iniciar sessão, a página «Configuração inicial» permite preparar o espaço FKT. Indique o «Nome do espaço de trabalho» e seleccione um módulo que esteja disponível para activação. A conta fica associada a um workspace principal e utiliza um único módulo activo de cada vez. Os módulos cujo acesso ainda não esteja aberto não podem ser seleccionados.',
    reviewed_at = now()
WHERE module = 'core'
  AND question = 'Como configuro o meu primeiro workspace e escolho um módulo?';

UPDATE public.fkt_support_faq
SET answer = 'Depois de iniciar sessão, se ainda não tiver um espaço de trabalho configurado, será encaminhado para «Configuração inicial». Indique o nome do espaço de trabalho, escolha um módulo disponível para activação e seleccione «Continuar». O FKT cria o workspace e activa o módulo escolhido. Os módulos cujo acesso ainda não esteja aberto não aparecem como opções de configuração. Se já tiver acesso a vários workspaces e nenhum estiver seleccionado, poderá primeiro ter de escolher em qual pretende trabalhar.',
    reviewed_at = now()
WHERE module = 'core'
  AND question = 'O que devo fazer no primeiro acesso ao FKT?';

UPDATE public.fkt_support_faq
SET answer = 'Abra «Módulos» no menu da aplicação. Consulte os módulos disponíveis e escolha o que pretende utilizar. Quando a activação estiver disponível para a sua conta, utilize o botão de activação apresentado no cartão do módulo. A aplicação abre então o módulo seleccionado. Apenas podem ser activados módulos cujo acesso esteja aberto e para os quais a sua conta tenha permissões suficientes.',
    reviewed_at = now()
WHERE module = 'core'
  AND question = 'Como escolho ou altero o módulo activo?';

UPDATE public.fkt_support_faq
SET answer = 'A activação depende de duas condições: o acesso ao módulo tem de estar aberto e a sua conta tem de ter permissões suficientes no workspace. Os papéis owner, admin e editor podem activar um módulo disponível. O papel viewer é de consulta e não permite alterar o módulo activo. Se o acesso ao módulo ainda não estiver aberto, nenhum papel o pode activar. Peça ao proprietário ou administrador do workspace que confirme as suas permissões; não partilhe a sua palavra-passe para resolver este problema.',
    reviewed_at = now()
WHERE module = 'core'
  AND question = 'Porque não consigo activar outro módulo?';

UPDATE public.fkt_support_faq
SET answer = 'O acesso ao FKT Lex ainda não está aberto. A página pública apresenta o âmbito do módulo; não representa uma oferta de utilização já disponível.',
    reviewed_at = now()
WHERE module = 'lex'
  AND question = 'O FKT Lex já está disponível?';

UPDATE public.fkt_support_faq
SET answer = 'O âmbito previsto inclui a organização de processos jurídicos, factos, questões, fontes, documentos, partes, prazos e análise estruturada segundo o método FIRAC. Estas áreas descrevem o âmbito do FKT Lex e não significam que o módulo esteja disponível para utilização.',
    reviewed_at = now()
WHERE module = 'lex'
  AND question = 'Que âmbito está previsto no FKT Lex?';

UPDATE public.fkt_support_faq
SET answer = 'O acesso ao FKT Vet ainda não está aberto. A página pública apresenta o âmbito do módulo; não representa uma oferta de utilização já disponível.',
    reviewed_at = now()
WHERE module = 'vet'
  AND question = 'O FKT Vet já está disponível?';

UPDATE public.fkt_support_faq
SET answer = 'O âmbito previsto inclui fichas de animais, identificação, histórico sanitário, ninhadas, agenda, documentos e alojamento. Estas áreas descrevem o âmbito do FKT Vet e não significam que o módulo esteja disponível para utilização.',
    reviewed_at = now()
WHERE module = 'vet'
  AND question = 'Que âmbito está previsto no FKT Vet?';

-- Ensure the public availability and scope entries exist in a clean migration replay.
-- Earlier production content may have been inserted manually; CI must not depend on that.
INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT v.module, v.category, v.question, v.answer, true, v.sort_order, now()
FROM (VALUES
  ('lex', 'Estado do módulo', 'O FKT Lex já está disponível?', 'O acesso ao FKT Lex ainda não está aberto. A página pública apresenta o âmbito do módulo; não representa uma oferta de utilização já disponível.', 10),
  ('lex', 'Âmbito', 'Que âmbito está previsto no FKT Lex?', 'O âmbito previsto inclui a organização de processos jurídicos, factos, questões, fontes, documentos, partes, prazos e análise estruturada segundo o método FIRAC. Estas áreas descrevem o âmbito do FKT Lex e não significam que o módulo esteja disponível para utilização.', 20),
  ('vet', 'Estado do módulo', 'O FKT Vet já está disponível?', 'O acesso ao FKT Vet ainda não está aberto. A página pública apresenta o âmbito do módulo; não representa uma oferta de utilização já disponível.', 10),
  ('vet', 'Âmbito', 'Que âmbito está previsto no FKT Vet?', 'O âmbito previsto inclui fichas de animais, identificação, histórico sanitário, ninhadas, agenda, documentos e alojamento. Estas áreas descrevem o âmbito do FKT Vet e não significam que o módulo esteja disponível para utilização.', 20)
) AS v(module, category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq existing
  WHERE existing.module = v.module AND existing.question = v.question
);

DO $$
DECLARE
  v_count integer;
BEGIN
  UPDATE public.fkt_support_faq
  SET is_published = false, reviewed_at = now()
  WHERE module = 'lex'
    AND question IN (
      'Como organizo os factos de um processo?',
      'Como crio um processo no FKT Lex?',
      'Como estruturo as questões jurídicas e ligo fontes?',
      'Como guardo e revejo uma conclusão FIRAC?',
      'Como obtenho um relatório FIRAC em PDF?',
      'Como funciona o versionamento das conclusões?'
    );
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 6 THEN
    RAISE EXCEPTION 'Esperadas 6 FAQ operacionais Lex para retirar de publicação; encontradas %', v_count;
  END IF;

  UPDATE public.fkt_support_faq
  SET is_published = false, reviewed_at = now()
  WHERE module = 'vet'
    AND question IN (
      'Como crio a ficha de um animal?',
      'Que dados posso guardar na ficha de um animal?',
      'Como consulto ou acrescento informação clínica?',
      'Como arquivo ou restauro a ficha de um animal?',
      'Onde consulto as ninhadas em que um animal participou?'
    );
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 5 THEN
    RAISE EXCEPTION 'Esperadas 5 FAQ operacionais Vet para retirar de publicação; encontradas %', v_count;
  END IF;
END $$;

COMMIT;

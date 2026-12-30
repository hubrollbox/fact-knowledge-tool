BEGIN;

-- Public FAQs for the transversal FKT Portal and its first context, FKT Frotas.
INSERT INTO public.fkt_support_faq (module, category, question, answer, is_published, sort_order)
SELECT 'core', 'FKT Portal',
  'O que é o FKT Portal?',
  'O FKT Portal é a área de acesso externo do FKT. Permite que uma organização conceda a pessoas externas acesso limitado a contextos e operações específicos dos módulos. Existe um portal por organização e uma identidade externa comum; o Portal não cria uma conta interna nem acesso geral ao workspace.',
  true, 10
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND question='O que é o FKT Portal?'
);

INSERT INTO public.fkt_support_faq (module, category, question, answer, is_published, sort_order)
SELECT 'core', 'FKT Portal',
  'Quem deve utilizar o FKT Portal?',
  'O Portal destina-se exclusivamente a pessoas externas à organização que concede o acesso, como um motorista externo. Os colaboradores e membros internos utilizam o FKT Escritório ou o FKT Campo com o seu perfil interno. As funções de convite e aceitação validam esta separação no servidor.',
  true, 11
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND question='Quem deve utilizar o FKT Portal?'
);

INSERT INTO public.fkt_support_faq (module, category, question, answer, is_published, sort_order)
SELECT 'core', 'FKT Portal',
  'O Portal cria uma conta ou um workspace separado?',
  'Não. O Portal utiliza a identidade autenticada FKT, mas a relação externa com cada organização é independente da membership interna. Não cria um workspace nem adiciona o utilizador à equipa da organização. A mesma identidade pode ser externa numa organização e membro interno noutra.',
  true, 12
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND question='O Portal cria uma conta ou um workspace separado?'
);

INSERT INTO public.fkt_support_faq (module, category, question, answer, is_published, sort_order)
SELECT 'core', 'FKT Portal',
  'Como aceito um convite para o FKT Portal?',
  'Abra a ligação de convite recebida, inicie sessão ou crie uma conta FKT com o endereço de email convidado, confirme esse endereço quando necessário e aceite o convite. A ligação é de utilização única e tem validade limitada. A aceitação associa a identidade autenticada à organização como utilizador externo; não concede automaticamente acesso a viaturas, documentos ou operações de módulos.',
  true, 13
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND question='Como aceito um convite para o FKT Portal?'
);

INSERT INTO public.fkt_support_faq (module, category, question, answer, is_published, sort_order)
SELECT 'core', 'FKT Portal',
  'O convite do Portal dá acesso a todos os dados da organização?',
  'Não. O convite estabelece apenas a relação externa. O acesso a recursos e operações depende de concessões específicas do módulo, atribuídas pela organização e novamente verificadas no servidor. O utilizador só consulta os contextos e dados expressamente autorizados.',
  true, 14
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND question='O convite do Portal dá acesso a todos os dados da organização?'
);

INSERT INTO public.fkt_support_faq (module, category, question, answer, is_published, sort_order)
SELECT 'core', 'FKT Portal',
  'Posso utilizar o Portal em mais do que uma organização?',
  'Sim. A mesma identidade pode ter relações externas com várias organizações. Os contextos são apresentados separadamente e a autorização é verificada por organização e por recurso. A revogação numa organização não elimina, por si só, os acessos válidos noutra.',
  true, 15
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND question='Posso utilizar o Portal em mais do que uma organização?'
);

INSERT INTO public.fkt_support_faq (module, category, question, answer, is_published, sort_order)
SELECT 'fleet', 'FKT Portal',
  'O que pode fazer um motorista no Portal do Motorista?',
  'Quando tem uma concessão activa para uma afectação, o motorista pode consultar a viatura atribuída, comunicar ocorrências e acompanhar o respectivo estado e resposta, consultar tarefas publicadas e confirmar a recepção, responder a checklists, consultar instruções e confirmar a leitura, e consultar notificações dos seus contextos autorizados. Não tem acesso à frota geral, aos contratos, à Tesouraria, aos dados económicos ou aos registos de outros motoristas.',
  true, 10
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='fleet' AND question='O que pode fazer um motorista no Portal do Motorista?'
);

INSERT INTO public.fkt_support_faq (module, category, question, answer, is_published, sort_order)
SELECT 'fleet', 'FKT Portal',
  'Como é concedido ou retirado o acesso de um motorista?',
  'O titular do workspace convida a pessoa externa e, depois da aceitação, a gestão Fleet concede acesso a uma afectação concreta. O acesso pode ser revogado com motivo. A revogação bloqueia as operações futuras e retira as concessões, tarefas, checklists e instruções activas associadas; o histórico é preservado. Uma nova relação externa não recupera automaticamente concessões antigas.',
  true, 11
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='fleet' AND question='Como é concedido ou retirado o acesso de um motorista?'
);

INSERT INTO public.fkt_support_faq (module, category, question, answer, is_published, sort_order)
SELECT 'fleet', 'FKT Portal',
  'O motorista pode carregar fotografias ou documentos no Portal?',
  'Ainda não. O carregamento de fotografias/evidências e a publicação de documentos do Cofre não estão disponíveis neste contexto. Estes fluxos dependem dos controlos transversais de segurança e antimalware; não devem ser utilizados caminhos alternativos de carregamento.',
  true, 12
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='fleet' AND question='O motorista pode carregar fotografias ou documentos no Portal?'
);

INSERT INTO public.fkt_support_faq (module, category, question, answer, is_published, sort_order)
SELECT 'fleet', 'FKT Portal',
  'O Portal do Motorista está disponível para qualquer pessoa?',
  'Não. O acesso é concedido por convite e depende de uma relação externa activa, de uma afectação Fleet e de permissões válidas. A existência de uma conta FKT, por si só, não dá acesso a qualquer organização ou viatura.',
  true, 13
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='fleet' AND question='O Portal do Motorista está disponível para qualquer pessoa?'
);

COMMIT;

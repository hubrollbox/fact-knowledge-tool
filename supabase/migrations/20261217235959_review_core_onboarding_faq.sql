-- Align the published Core onboarding FAQs with the implemented four-step flow.
-- This changes editorial content only; it does not alter onboarding or access rules.
BEGIN;

DO $$
DECLARE
  _updated integer;
BEGIN
  UPDATE public.fkt_support_faq
  SET answer = 'Depois de criar a conta, confirmar o endereço de email quando o fluxo o exigir e aceitar os Termos aplicáveis, inicie sessão e conclua a configuração inicial. Primeiro, escolha o tipo de utilização: Empresa, Profissional ou Particular. Para Empresa, são pedidos o NIF e o nome do responsável legal; para Profissional, o nome e a categoria profissional, podendo indicar certificação quando aplicável. Em seguida, indique o nome do workspace e escolha a experiência inicial Campo ou Escritório. O workspace gratuito com o Core é criado e o FKT Core fica disponível sem aprovação manual; o período inicial de utilização é de 12 meses a contar da conclusão desta configuração. Depois, pode pedir opcionalmente a activação de um módulo elegível — Works, Inspect, Perito, Lex ou Vet — ou continuar apenas com o Core. A activação de um módulo especializado é opcional e separada do acesso ao Core. O pedido é apresentado pelo Proprietário do workspace e só concede acesso após decisão e activação pelo Administrador Global. Por fim, a orientação inicial apresenta as áreas comuns do Core e encaminha para o Dashboard ou para Campo, conforme a experiência e os módulos efectivamente activos.',
      reviewed_at = now(),
      updated_at = now()
  WHERE module = 'core'
    AND question = 'O que devo fazer no primeiro acesso ao FKT?'
    AND is_published = true;

  GET DIAGNOSTICS _updated = ROW_COUNT;
  IF _updated <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one published first-access FAQ; updated %', _updated;
  END IF;

  UPDATE public.fkt_support_faq
  SET answer = 'A configuração inicial é feita por etapas. Primeiro, escolha o tipo de utilização: Empresa, Profissional ou Particular. Para Empresa, indique o NIF e o nome do responsável legal; para Profissional, indique o nome e a categoria profissional, com certificação opcional quando aplicável. Depois, defina o nome do workspace e escolha a experiência inicial Campo ou Escritório. Ao concluir, é criado o workspace principal gratuito. O FKT Core fica disponível sem aprovação manual e começa o período inicial de 12 meses. A activação de um módulo especializado é opcional e separada do acesso ao Core. No passo seguinte, opcional, o Proprietário pode pedir a activação de Works, Inspect, Perito, Lex ou Vet, ou continuar apenas com o Core. O pedido não activa o módulo: depende de decisão e activação pelo Administrador Global. O passo final apresenta uma orientação adaptada à experiência escolhida e aos módulos efectivamente activos, com entrada no Dashboard Core ou em Campo quando exista um módulo com essa entrada activa.',
      reviewed_at = now(),
      updated_at = now()
  WHERE module = 'core'
    AND question = 'Como configuro o meu primeiro workspace e escolho um módulo?'
    AND is_published = true;

  GET DIAGNOSTICS _updated = ROW_COUNT;
  IF _updated <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one published first-workspace FAQ; updated %', _updated;
  END IF;
END;
$$;

COMMIT;

BEGIN;

-- Public FAQs for the shared FKT access page and the approved modular commercial model.
INSERT INTO public.fkt_support_faq (module, category, question, answer, is_published, sort_order)
SELECT 'core', 'Acesso', v.question, v.answer, true, v.sort_order
FROM (VALUES
  (
    'Qual é a diferença entre «FKT Portal» e «Entrar na Plataforma FKT»?',
    'A página de acesso apresenta duas opções distintas. O FKT Portal destina-se a pessoas externas convidadas por uma organização; a Plataforma FKT destina-se aos utilizadores que trabalham directamente na organização. Ambas usam a mesma identidade e autenticação FKT, mas encaminham para contextos diferentes. A escolha não concede permissões nem substitui a validação do convite, da membership e dos acessos no servidor.',
    30
  ),
  (
    'O FKT Portal e a Plataforma FKT usam a mesma conta?',
    'Sim. Utilizam a mesma identidade e o mesmo serviço de autenticação FKT. O Portal mantém uma relação externa e permissões próprias por organização; não cria um workspace nem uma membership interna. A Plataforma FKT utiliza a membership e as permissões internas atribuídas ao utilizador.',
    31
  ),
  (
    'O FKT Core exige uma subscrição?',
    'Não. O FKT Core é gratuito e não existe uma subscrição paga apenas para aceder à plataforma. Os módulos especializados são contratados individualmente, de acordo com os preços e condições apresentados antes de qualquer contratação. A regra de inactividade consta dos Termos e Condições.',
    32
  ),
  (
    'Como são calculados os preços dos módulos FKT?',
    'Os preços Solo e Pro aplicam-se a cada módulo. A contratação de dois módulos tem 5% de desconto; três ou quatro módulos têm 10%; cinco ou mais têm 15%. O pagamento anual tem 10% de desconto sobre 12 mensalidades. Os descontos anual e por acumulação não são cumulativos; aplica-se apenas o mais vantajoso. O FKT Frotas tem uma componente base acrescida de um valor por viatura, ainda por definir. Consulte a página Preços para os valores em vigor. Os valores são apresentados sem IVA.',
    33
  ),
  (
    'Posso contratar e pagar módulos directamente na plataforma?',
    'Ainda não. A página pública apresenta os preços e condições aprovados, mas não existe checkout nem cobrança automática disponível. A contratação só poderá avançar quando as condições aplicáveis forem apresentadas e aceites expressamente.',
    34
  )
) AS v(question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq existing
  WHERE existing.module='core' AND existing.question=v.question
);

COMMIT;

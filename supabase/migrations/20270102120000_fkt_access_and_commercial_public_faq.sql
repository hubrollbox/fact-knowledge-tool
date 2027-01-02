BEGIN;

-- Correct existing public answers that no longer match the current access/navigation UI.
UPDATE public.fkt_support_faq
SET answer = 'Na página de acesso, escolha «Criar conta» se ainda não tiver registo ou «Entrar» se já tiver conta. Antes de introduzir as credenciais, seleccione o destino: FKT Portal, para pessoas externas convidadas por uma organização, ou Plataforma FKT, para utilizadores internos. Ambas as opções usam a mesma identidade e autenticação FKT; o destino escolhido apenas encaminha o utilizador e não concede permissões. Depois da autenticação, o servidor valida o convite, a relação externa, a membership e os acessos aplicáveis.',
    reviewed_at = NULL
WHERE module='core' AND question IN ('Como inicio sessão no FKT?', 'Como crio uma conta ou inicio sessão no FKT?');

UPDATE public.fkt_support_faq
SET answer = 'A conta trabalha num workspace de cada vez. Quando existem várias memberships e nenhum workspace pode ser resolvido automaticamente, a página «Escolha o workspace» pede uma selecção explícita. Não existe selector de workspace no cabeçalho da aplicação para utilizadores de workspace. O Administrador Global dispõe de selector próprio na consola de Administração Global. A escolha do workspace não altera as permissões atribuídas.',
    reviewed_at = NULL
WHERE module='core' AND question='Como mudo de espaço de trabalho?';

UPDATE public.fkt_support_faq
SET answer = 'Abra «Definições» na barra superior e escolha «Terminar sessão» no canto superior direito da página. Se existirem alterações offline por sincronizar, a aplicação pode impedir a saída até serem sincronizadas ou descartadas explicitamente.',
    reviewed_at = NULL
WHERE module='core' AND question='Como termino a sessão no FKT?';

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
  ),
  (
    'Ter módulos activos ou contratados dispensa a regra de actividade funcional?',
    'Não. A existência de módulos activos ou contratados não dispensa nem suspende a regra de actividade funcional. A conta fica sujeita ao bloqueio após 12 meses consecutivos sem actividade funcional elegível. O simples início de sessão, a navegação e a consulta de informação não contam como actividade funcional.',
    35
  ),
  (
    'O FKT Portal já está disponível para utilização geral?',
    'Ainda não. O Portal está em preparação para disponibilização controlada. A implementação no repositório não significa que as migrations estejam aplicadas na Supabase oficial nem que o percurso tenha sido validado com contas reais. Não utilize o Portal com dados reais até ser anunciada a sua disponibilização.',
    36
  )
) AS v(question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq existing
  WHERE existing.module='core' AND existing.question=v.question
);

COMMIT;

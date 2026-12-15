-- Publish user-facing Finance guidance as part of the FKT Core FAQ.
-- Finance is not a standalone support module: use module='core' and category='Finanças'.
-- reviewed_at is intentionally omitted until the flows have been walked through in an authenticated browser.
BEGIN;

INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order)
SELECT 'core', 'Finanças', v.question, v.answer, true, v.sort_order
FROM (VALUES
  (
    'O Finance é um módulo separado ou está incluído no FKT Core?',
    'O Finance é uma área funcional do FKT Core. Não exige compra, subscrição, pedido de activação nem aprovação própria. O Owner do workspace tem acesso automático, sujeito ao estado global de acesso da conta.',
    170
  ),
  (
    'Quem pode consultar e gerir a informação do Finance?',
    'O Owner tem acesso automático ao Finance no seu workspace. O Owner pode conceder ou retirar capacidades específicas aos membros do workspace na área «Acessos Finance da equipa». As permissões operacionais devem ser acompanhadas de «Consultar Finance» para que o membro possa consultar os dados necessários. Uma conta globalmente rejeitada não ganha acesso por receber uma concessão. O Administrador Global não recebe acesso financeiro apenas por ter esse papel. Uma conta globalmente rejeitada não ganha acesso por receber uma concessão. O Administrador Global não recebe acesso financeiro apenas por ter esse papel.',
    180
  ),
  (
    'Um workspace Finance pode representar várias empresas?',
    'Não. Cada workspace representa uma única entidade legal. Essa entidade pode ter várias contas bancárias, contas de caixa ou outras contas. Se precisar de gerir várias entidades legais, deve usar workspaces separados.',
    190
  ),
  (
    'Como crio uma conta bancária ou de caixa?',
    'Abra «Finance» na navegação principal. Na área de criação de conta, indique o nome, escolha Banco, Caixa ou Outra, seleccione o activo/moeda e indique o saldo inicial. O saldo apresentado é calculado a partir do saldo inicial e dos movimentos registados; pode não coincidir com o saldo actual comunicado pelo banco.',
    200
  ),
  (
    'Como registo uma receita ou uma despesa?',
    'Na área de movimentos, seleccione a conta, escolha Receita ou Despesa, indique a descrição, o valor e a data e confirme. Registe aqui movimentos efectivos. Valores futuros devem ser registados como compromissos, não como movimentos realizados.',
    210
  ),
  (
    'Como registo valores a pagar ou a receber?',
    'Na área de compromissos, escolha A pagar ou A receber, indique a descrição e o valor, seleccione o activo/moeda e, se conhecido, indique o vencimento. O compromisso fica separado dos movimentos efectivos e não marca por si só um pagamento ou recebimento como realizado.',
    220
  ),
  (
    'Como registo uma transferência entre contas próprias?',
    'Seleccione a conta de origem e a conta de destino, indique os montantes de saída e entrada e a data. Se existir conversão entre activos, indique a taxa de câmbio e os custos aplicáveis. Uma transferência entre contas próprias não é receita nem despesa; os custos devem ser registados separadamente.',
    230
  ),
  (
    'Que moedas e criptoactivos são suportados?',
    'O catálogo inicial inclui moedas fiduciárias e BTC. Os valores são mantidos no activo original; BTC suporta até oito casas decimais. O FKT não guarda criptoactivos, carteiras ou chaves privadas e não se liga a exchanges.',
    240
  ),
  (
    'O Finance importa extractos bancários ou liga-se directamente ao banco?',
    'Ainda não. Na entrega inicial, os movimentos são registados manualmente. A importação de extractos, a reconciliação assistida e qualquer integração bancária automática não estão disponíveis. Não introduza credenciais de homebanking no FKT.',
    250
  ),
  (
    'O Finance emite facturas ou substitui a contabilidade?',
    'Não. O Finance é uma ferramenta de gestão operacional. Não emite facturas ou documentos fiscais certificados, não substitui software de contabilidade nem determina obrigações fiscais. Utilize os meios adequados para emissão fiscal e validação contabilística.',
    260
  ),
  (
    'Os movimentos da antiga Tesouraria aparecem no Finance?',
    'Não existe migração automática dos movimentos experimentais guardados localmente no browser. O Finance utiliza dados persistidos no workspace. Antes de deixar de utilizar a ferramenta antiga, conserve e confira separadamente qualquer informação local que pretenda preservar.',
    270
  )
) AS v(question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.fkt_support_faq existing
  WHERE existing.module = 'core'
    AND existing.category = 'Finanças'
    AND existing.question = v.question
);

COMMIT;

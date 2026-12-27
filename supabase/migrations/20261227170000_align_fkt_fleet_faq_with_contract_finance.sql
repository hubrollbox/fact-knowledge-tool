BEGIN;

-- Reconcile the published Fleet FAQs with the implemented controlled-access
-- workflows. Keep reviewed_at NULL until the public UI is checked end-to-end.
UPDATE public.fkt_support_faq
SET answer = CASE question
  WHEN 'O que é o FKT Fleet?' THEN
    'O FKT Fleet é o módulo para organizar activos, pessoas, afectações, contratos e versões contratuais, eventos operacionais e manutenção. Inclui importação CSV genérica e ligação dos compromissos económicos à Tesouraria Core. A utilização está sujeita a activação controlada pelo Administrador Global no workspace correspondente; não está disponível para contratação nem activação pública.'
  WHEN 'Posso importar relatórios da Uber e da Bolt?' THEN
    'O FKT Fleet dispõe de importação CSV, mas ainda não existe um formato especificamente validado para relatórios Uber ou Bolt. Também não existe sincronização automática nem ligação directa por API a essas plataformas. Não assuma que um ficheiro exportado por essas plataformas é compatível; utilize apenas formatos cuja validação tenha sido confirmada.'
  WHEN 'O FKT Fleet calcula automaticamente o lucro?' THEN
    'Não. O FKT Fleet regista informação operacional e económica, incluindo compromissos contratuais e custos, mas não substitui contabilidade certificada nem determina, por si só, o lucro líquido. Qualquer análise de rentabilidade depende da completude dos dados e de revisão humana.'
  WHEN 'O FKT Fleet já está disponível?' THEN
    'A base operacional do FKT Fleet está implementada para utilização controlada. O acesso depende de activação expressa pelo Administrador Global num workspace seleccionado. Não está disponível para contratação nem activação pública, e a activação controlada não significa que integrações externas Uber/Bolt estejam validadas.'
  WHEN 'Que informação está prevista no FKT Fleet?' THEN
    'A implementação inclui activos, pessoas, afectações temporais, contratos e versões contratuais, eventos operacionais, planos de manutenção e importação/exportação CSV. Os valores expressamente registados numa versão contratual podem originar compromissos a receber na Tesouraria Core; os custos operacionais podem originar compromissos a pagar. A disponibilidade depende de activação controlada no workspace.'
  WHEN 'Como funcionam os alertas de manutenção?' THEN
    'Os planos de manutenção podem ser definidos por data, odómetro ou ambos. Os alertas por odómetro utilizam a leitura mais recente registada no histórico do activo; não estimam quilometragem futura. A actualização da leitura depende do registo de um novo evento ou leitura.'
  WHEN 'Que eventos posso registar?' THEN
    'O histórico operacional contempla manutenção, avarias, inspecções, abastecimentos, sinistros, limpeza e outros eventos. Os registos são cronológicos e preservados no histórico; não são editados nem eliminados. Quando um evento inclui um custo positivo, pode originar um compromisso a pagar na Tesouraria, sem criar por si só um pagamento ou movimento de caixa.'
  WHEN 'O custo dos eventos é visível a todos os utilizadores?' THEN
    'Não. A consulta de valores económicos depende das permissões de economia e Tesouraria atribuídas no workspace. Um custo positivo registado num evento pode criar um compromisso a pagar na Tesouraria Core; isso não representa um pagamento efectuado nem um movimento de caixa. O registo de custos não constitui contabilidade certificada.'
  WHEN 'O FKT Fleet tem GPS ou sincronização automática com plataformas?' THEN
    'Não. O FKT Fleet não disponibiliza rastreamento GPS, despacho, pagamentos automáticos nem sincronização automática ou ligação directa por API com Uber, Bolt ou outras plataformas.'
  ELSE answer
END,
updated_at = now(),
reviewed_at = NULL
WHERE module = 'fleet'
  AND is_published = true
  AND question IN (
    'O que é o FKT Fleet?',
    'Posso importar relatórios da Uber e da Bolt?',
    'O FKT Fleet calcula automaticamente o lucro?',
    'O FKT Fleet já está disponível?',
    'Que informação está prevista no FKT Fleet?',
    'Como funcionam os alertas de manutenção?',
    'Que eventos posso registar?',
    'O custo dos eventos é visível a todos os utilizadores?',
    'O FKT Fleet tem GPS ou sincronização automática com plataformas?'
  );

INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT
  'fleet',
  'Tesouraria',
  'Como são registadas as receitas dos contratos Frotas?',
  'Os valores expressamente registados nas condições de cada versão contratual podem originar um ou vários compromissos a receber na Tesouraria Core, associados ao contrato e à contraparte. O compromisso não é um recebimento e não cria movimento de caixa. Os recebimentos efectivos, parciais ou totais, são registados através da liquidação na Tesouraria. O sistema não presume montantes, periodicidade ou vencimentos: estes dependem do que foi acordado e registado no contrato.',
  true,
  100,
  NULL
WHERE NOT EXISTS (
  SELECT 1
  FROM public.fkt_support_faq
  WHERE module = 'fleet'
    AND question = 'Como são registadas as receitas dos contratos Frotas?'
);

COMMIT;

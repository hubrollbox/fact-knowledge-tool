BEGIN;

-- The 2026-12-20 historical FAQ migration renamed Fleet questions to
-- "Frotas". Restore the canonical product name before applying current copy.
UPDATE public.fkt_support_faq
SET question = CASE question
  WHEN 'O que é o FKT Frotas?' THEN 'O que é o FKT Fleet?'
  WHEN 'O FKT Frotas calcula automaticamente o lucro?' THEN 'O FKT Fleet calcula automaticamente o lucro?'
  WHEN 'O FKT Frotas já está disponível?' THEN 'O FKT Fleet já está disponível?'
  WHEN 'Que informação está prevista no FKT Frotas?' THEN 'Que informação está prevista no FKT Fleet?'
  WHEN 'O FKT Frotas tem GPS ou sincronização automática com plataformas?' THEN 'O FKT Fleet tem GPS ou sincronização automática com plataformas?'
  ELSE question
END,
updated_at = now()
WHERE module = 'fleet'
  AND question IN (
    'O que é o FKT Frotas?',
    'O FKT Frotas calcula automaticamente o lucro?',
    'O FKT Frotas já está disponível?',
    'Que informação está prevista no FKT Frotas?',
    'O FKT Frotas tem GPS ou sincronização automática com plataformas?'
  );

-- Reapply the canonical current answers after the legacy label migration.
UPDATE public.fkt_support_faq
SET answer = CASE question
  WHEN 'O que é o FKT Fleet?' THEN 'O FKT Fleet é o módulo para organizar activos, pessoas, afectações, contratos e versões contratuais, eventos operacionais e manutenção. Inclui importação CSV genérica e ligação dos compromissos económicos à Tesouraria Core. A utilização está sujeita a activação controlada pelo Administrador Global no workspace correspondente; não está disponível para contratação nem activação pública.'
  WHEN 'Posso importar relatórios da Uber e da Bolt?' THEN 'O FKT Fleet dispõe de importação CSV, mas ainda não existe um formato especificamente validado para relatórios Uber ou Bolt. Também não existe sincronização automática nem ligação directa por API a essas plataformas. Não assuma que um ficheiro exportado por essas plataformas é compatível; utilize apenas formatos cuja validação tenha sido confirmada.'
  WHEN 'O FKT Fleet calcula automaticamente o lucro?' THEN 'Não. O FKT Fleet regista informação operacional e económica, incluindo compromissos contratuais e custos, mas não substitui contabilidade certificada nem determina, por si só, o lucro líquido. Qualquer análise de rentabilidade depende da completude dos dados e de revisão humana.'
  WHEN 'O FKT Fleet já está disponível?' THEN 'A base operacional do FKT Fleet está implementada para utilização controlada. O acesso depende de activação expressa pelo Administrador Global num workspace seleccionado. Não está disponível para contratação nem activação pública, e a activação controlada não significa que integrações externas Uber/Bolt estejam validadas.'
  WHEN 'Que informação está prevista no FKT Fleet?' THEN 'A implementação inclui activos, pessoas, afectações temporais, contratos e versões contratuais, eventos operacionais, planos de manutenção e importação/exportação CSV. Os valores expressamente registados numa versão contratual podem originar compromissos a receber na Tesouraria Core; os custos operacionais podem originar compromissos a pagar. A disponibilidade depende de activação controlada no workspace.'
  WHEN 'Como funcionam os alertas de manutenção?' THEN 'Os planos de manutenção podem ser definidos por data, odómetro ou ambos. Os alertas por odómetro utilizam a leitura mais recente registada no histórico do activo; não estimam quilometragem futura. A actualização da leitura depende do registo de um novo evento ou leitura.'
  WHEN 'Que eventos posso registar?' THEN 'O histórico operacional contempla manutenção, avarias, inspecções, abastecimentos, sinistros, limpeza e outros eventos. Os registos são cronológicos e preservados no histórico; não são editados nem eliminados. Quando um evento inclui um custo positivo, pode originar um compromisso a pagar na Tesouraria, sem criar por si só um pagamento ou movimento de caixa.'
  WHEN 'O custo dos eventos é visível a todos os utilizadores?' THEN 'Não. A consulta de valores económicos depende das permissões de economia e Tesouraria atribuídas no workspace. Um custo positivo registado num evento pode criar um compromisso a pagar na Tesouraria Core; isso não representa um pagamento efectuado nem um movimento de caixa. O registo de custos não constitui contabilidade certificada.'
  WHEN 'O FKT Fleet tem GPS ou sincronização automática com plataformas?' THEN 'Não. O FKT Fleet não disponibiliza rastreamento GPS, despacho, pagamentos automáticos nem sincronização automática ou ligação directa por API com Uber, Bolt ou outras plataformas.'
  ELSE answer
END,
updated_at = now(),
reviewed_at = NULL
WHERE module = 'fleet' AND is_published = true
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

COMMIT;

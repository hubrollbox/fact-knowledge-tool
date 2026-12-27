-- Align Lex and Frotas public FAQs with their current public availability states.
-- Safe to replay after the database workflow's historical migration checks.
BEGIN;

-- First normalize legacy public question labels. The answer update below uses
-- the canonical labels, so it remains repeatable on subsequent runs.
UPDATE public.fkt_support_faq
SET question = CASE question
  WHEN 'O que inclui o MVP do FKT Lex?' THEN 'O que inclui o FKT Lex?'
  WHEN 'O que é o FKT Fleet?' THEN 'O que é o FKT Frotas?'
  WHEN 'O FKT Fleet calcula automaticamente o lucro?' THEN 'O FKT Frotas calcula automaticamente o lucro?'
  WHEN 'O FKT Fleet já está disponível?' THEN 'O FKT Frotas já está disponível?'
  WHEN 'Que informação posso gerir no FKT Fleet?' THEN 'Que informação está prevista no FKT Frotas?'
  WHEN 'O Fleet tem GPS ou sincronização automática com plataformas?' THEN 'O FKT Frotas tem GPS ou sincronização automática com plataformas?'
  ELSE question
END
WHERE (module = 'lex' AND question = 'O que inclui o MVP do FKT Lex?')
   OR (module = 'fleet' AND question IN (
     'O que é o FKT Fleet?',
     'O FKT Fleet calcula automaticamente o lucro?',
     'O FKT Fleet já está disponível?',
     'Que informação posso gerir no FKT Fleet?',
     'O Fleet tem GPS ou sincronização automática com plataformas?'
   ));

-- Repeated historical execution must also normalize every legacy Fleet label.
UPDATE public.fkt_support_faq
SET question = replace(question, 'FKT Fleet', 'FKT Frotas'),
    answer = replace(answer, 'FKT Fleet', 'FKT Frotas'),
    updated_at = now()
WHERE module = 'fleet'
  AND (question LIKE '%FKT Fleet%' OR answer LIKE '%FKT Fleet%');

UPDATE public.fkt_support_faq
SET is_published = true,
    answer = CASE question
      WHEN 'O que inclui o FKT Lex?' THEN
        'O âmbito previsto do FKT Lex inclui dossiers, factos e evidências, análise FIRAC, documentos privados, prazos e diligências, cronologia e relatórios de trabalho. Inclui também cadastro reutilizável de clientes por workspace e pesquisa de potenciais correspondências para apreciação humana. O FKT Lex está em avaliação exclusivamente por convite e não está disponível para utilização operacional.'
      WHEN 'Que âmbito está previsto no FKT Lex?' THEN
        'O âmbito previsto inclui dossiers de processo, intervenientes, factos com origem e data, documentos privados, fontes jurídicas, análise FIRAC por questão, prazos e diligências introduzidos pelo utilizador, cronologia e relatórios de trabalho. Inclui também cadastro reutilizável de clientes por workspace e pesquisa de potenciais correspondências para apreciação humana. Esta descrição não representa disponibilidade operacional: o FKT Lex está em avaliação exclusivamente por convite.'
      WHEN 'Como funciona a verificação de potenciais conflitos no FKT Lex?' THEN
        'O âmbito previsto contempla pesquisa de potenciais correspondências nos registos de clientes do mesmo workspace e registo de auditoria da consulta. Os resultados exigem apreciação humana: uma correspondência não determina automaticamente a existência de conflito e a ausência de correspondência não garante que não exista. Não está prevista pesquisa externa nem cruzamento entre workspaces. O FKT Lex está em avaliação exclusivamente por convite e não concede acesso operacional.'
      WHEN 'O FKT Lex já pode ser utilizado?' THEN
        'O FKT Lex está em avaliação exclusivamente por convite. Não existe pedido público de activação nem acesso operacional. Uma avaliação ou convite não concede acesso automaticamente; qualquer utilização futura dependerá de validação funcional e de segurança e de autorização específica.'
      WHEN 'O que é o FKT Frotas?' THEN
        'O FKT Frotas é o módulo para organizar activos, pessoas, afectações, contratos e versões contratuais, eventos operacionais e manutenção. Inclui importação CSV genérica e ligação dos compromissos económicos à Tesouraria Core. A utilização está sujeita a activação controlada pelo Administrador Global no workspace correspondente; não está disponível para contratação nem activação pública.'
      WHEN 'Posso importar relatórios da Uber e da Bolt?' THEN
        'O FKT Frotas dispõe de importação CSV, mas ainda não existe um formato especificamente validado para relatórios Uber ou Bolt. Também não existe sincronização automática nem ligação directa por API a essas plataformas. Não assuma que um ficheiro exportado por essas plataformas é compatível; utilize apenas formatos cuja validação tenha sido confirmada.'
      WHEN 'O FKT Frotas calcula automaticamente o lucro?' THEN
        'Não. O FKT Frotas regista informação operacional e económica, incluindo compromissos contratuais e custos, mas não substitui contabilidade certificada nem determina, por si só, o lucro líquido. Qualquer análise de rentabilidade depende da completude dos dados e de revisão humana.'
      WHEN 'O FKT Frotas já está disponível?' THEN
        'A base operacional do FKT Frotas está implementada para utilização controlada. O acesso depende de activação expressa pelo Administrador Global num workspace seleccionado. Não está disponível para contratação nem activação pública, e a activação controlada não significa que integrações externas Uber/Bolt estejam validadas.'
      WHEN 'Que informação está prevista no FKT Frotas?' THEN
        'A implementação inclui activos, pessoas, afectações temporais, contratos e versões contratuais, eventos operacionais, planos de manutenção e importação/exportação CSV. Os valores expressamente registados numa versão contratual podem originar compromissos a receber na Tesouraria Core; os custos operacionais podem originar compromissos a pagar. A disponibilidade depende de activação controlada no workspace.'
      WHEN 'Como funcionam os alertas de manutenção?' THEN
        'Os planos de manutenção podem ser definidos por data, odómetro ou ambos. Os alertas por odómetro utilizam a leitura mais recente registada no histórico do activo; não estimam quilometragem futura. A actualização da leitura depende do registo de um novo evento ou leitura.'
      WHEN 'Que eventos posso registar?' THEN
        'O histórico operacional contempla manutenção, avarias, inspecções, abastecimentos, sinistros, limpeza e outros eventos. Os registos são cronológicos e preservados no histórico; não são editados nem eliminados. Quando um evento inclui um custo positivo, pode originar um compromisso a pagar na Tesouraria, sem criar por si só um pagamento ou movimento de caixa.'
      WHEN 'O custo dos eventos é visível a todos os utilizadores?' THEN
        'Não. A consulta de valores económicos depende das permissões de economia e Tesouraria atribuídas no workspace. Um custo positivo registado num evento pode criar um compromisso a pagar na Tesouraria Core; isso não representa um pagamento efectuado nem um movimento de caixa. O registo de custos não constitui contabilidade certificada.'
      WHEN 'O FKT Frotas tem GPS ou sincronização automática com plataformas?' THEN
        'Não. O FKT Frotas não disponibiliza rastreamento GPS, despacho ou pagamentos automáticos. Também não existe sincronização automática nem ligação directa por API com Uber, Bolt ou outras plataformas.'
      WHEN 'Como são registadas as receitas dos contratos Frotas?' THEN
        'Os valores expressamente registados nas condições de cada versão contratual podem originar um ou vários compromissos a receber na Tesouraria Core, associados ao contrato e à contraparte. O compromisso não é um recebimento e não cria movimento de caixa. Os recebimentos efectivos, parciais ou totais, são registados através da liquidação na Tesouraria. O sistema não presume montantes, periodicidade ou vencimentos: estes dependem do que foi acordado e registado no contrato.'
      ELSE answer
    END
WHERE (module = 'lex' AND question IN (
    'O que inclui o FKT Lex?',
    'Que âmbito está previsto no FKT Lex?',
    'Como funciona a verificação de potenciais conflitos no FKT Lex?',
    'O FKT Lex já pode ser utilizado?'
  ))
  OR (module = 'fleet' AND question IN (
    'O que é o FKT Frotas?',
    'Posso importar relatórios da Uber e da Bolt?',
    'O FKT Frotas calcula automaticamente o lucro?',
    'O FKT Frotas já está disponível?',
    'Que informação está prevista no FKT Frotas?',
    'Como funcionam os alertas de manutenção?',
    'Que eventos posso registar?',
    'O custo dos eventos é visível a todos os utilizadores?',
    'O FKT Frotas tem GPS ou sincronização automática com plataformas?',
    'Como são registadas as receitas dos contratos Frotas?'
  ));

COMMIT;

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
   );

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
    'O FKT Frotas tem GPS ou sincronização automática com plataformas?'
  ));

COMMIT;

-- Update public FKT Lex support content for controlled workspace pilot activation.
-- Access remains workspace-scoped and requires Global Admin approval.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'O FKT Lex está elegível para activação de piloto por workspace. O Owner pode solicitar a activação e o Administrador Global decide o pedido. O acesso é concedido apenas ao workspace aprovado; a activação não significa que todos os percursos estejam validados.'
WHERE module = 'lex'
  AND question = 'O FKT Lex já pode ser utilizado?';

UPDATE public.fkt_support_faq
SET answer = 'O âmbito do MVP inclui dossiers de processo, intervenientes, factos com origem e data, documentos privados, fontes jurídicas, análise FIRAC por questão, prazos e diligências introduzidos pelo utilizador, cronologia e relatório de trabalho imprimível/guardável em PDF. Inclui também cadastro reutilizável de clientes por workspace e pesquisa de potenciais correspondências para apreciação humana. O acesso depende da activação por workspace; a descrição do âmbito não garante que todos os percursos estejam validados.'
WHERE module = 'lex'
  AND question = 'Que âmbito está previsto no FKT Lex?';

UPDATE public.fkt_support_faq
SET answer = 'O âmbito do MVP inclui dossiers, factos e evidências, análise FIRAC, documentos privados, prazos e diligências, cronologia e relatórios de trabalho. Inclui ainda cadastro reutilizável de clientes por workspace e pesquisa de potenciais correspondências para apreciação humana. O acesso depende da activação por workspace; a activação de piloto não significa que todos os percursos estejam validados.'
WHERE module = 'lex'
  AND question = 'O que inclui o MVP do FKT Lex?';

UPDATE public.fkt_support_faq
SET answer = 'A funcionalidade prevista pesquisa potenciais correspondências nos registos de clientes do mesmo workspace e mantém um registo de auditoria da consulta. Os resultados exigem apreciação humana: uma correspondência não determina automaticamente a existência de conflito e a ausência de correspondência não garante que não exista. Não existe pesquisa externa nem cruzamento entre workspaces. O acesso depende da activação por workspace e aprovação do Administrador Global.'
WHERE module = 'lex'
  AND question = 'Como funciona a verificação de potenciais conflitos no FKT Lex?';

COMMIT;
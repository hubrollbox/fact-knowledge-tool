-- Align the published Lex FAQ with the invitation-only controlled pilot gate.
-- This changes communication only; it does not activate or grant module access.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'O FKT Lex está em piloto controlado por convite. Este pedido serve apenas para avaliação de elegibilidade; não concede acesso geral nem autoriza a utilização do módulo. A eventual activação depende de convite e aprovação do Administrador Global, é limitada ao workspace aprovado e apenas abrange percursos com validação funcional e de segurança concluída. Até essa validação, não devem ser introduzidos dados reais.'
WHERE module = 'lex'
  AND question IN ('O FKT Lex já pode ser utilizado?', 'Já está disponível?');

UPDATE public.fkt_support_faq
SET answer = 'O âmbito do MVP inclui dossiers, factos e evidências, análise FIRAC, documentos privados, prazos e diligências, cronologia e relatórios de trabalho. Inclui ainda cadastro reutilizável de clientes por workspace e pesquisa de potenciais correspondências para apreciação humana. Esta descrição apresenta o âmbito do produto, não confirma disponibilidade operacional. O acesso é limitado a um piloto controlado por convite e aos percursos validados.'
WHERE module = 'lex'
  AND question IN ('O que inclui o MVP do FKT Lex?', 'Que âmbito está previsto no FKT Lex?');

UPDATE public.fkt_support_faq
SET answer = 'A funcionalidade prevista pesquisa potenciais correspondências nos registos de clientes do mesmo workspace e mantém um registo de auditoria da consulta. Os resultados exigem apreciação humana: uma correspondência não determina automaticamente a existência de conflito e a ausência de correspondência não garante que não exista. Não existe pesquisa externa nem cruzamento entre workspaces. Esta descrição apresenta o âmbito previsto e não confirma disponibilidade operacional; o acesso é limitado a um piloto controlado por convite e aos percursos validados.'
WHERE module = 'lex'
  AND question = 'Como funciona a verificação de potenciais conflitos no FKT Lex?';

COMMIT;

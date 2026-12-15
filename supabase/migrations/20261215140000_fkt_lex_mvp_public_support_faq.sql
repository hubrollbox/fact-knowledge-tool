-- Refresh the public FKT Lex knowledge-base scope while access remains closed.
-- Keep descriptive answers public; retire operational instructions until the module
-- has passed integration, migration and authenticated end-to-end validation.
BEGIN;

UPDATE public.fkt_support_faq
SET is_published = false
WHERE module = 'lex'
  AND is_published
  AND question NOT IN (
    'O FKT Lex já pode ser utilizado?',
    'Que âmbito está previsto no FKT Lex?',
    'O FKT Lex presta aconselhamento jurídico?',
    'O que inclui o MVP do FKT Lex?',
    'Como funciona a verificação de potenciais conflitos no FKT Lex?'
  );

UPDATE public.fkt_support_faq
SET answer = 'O acesso ao FKT Lex ainda não está aberto. A página pública apresenta o âmbito do módulo; não representa uma oferta de utilização já disponível.'
WHERE module = 'lex'
  AND question = 'O FKT Lex já pode ser utilizado?';

UPDATE public.fkt_support_faq
SET answer = 'O âmbito do MVP inclui dossiers de processo, intervenientes, factos com origem e data, documentos privados, fontes jurídicas, análise FIRAC por questão, prazos e diligências introduzidos pelo utilizador, cronologia e relatório de trabalho imprimível/guardável em PDF. Inclui também cadastro reutilizável de clientes por workspace e pesquisa de potenciais correspondências para apreciação humana. A descrição do âmbito não significa que o módulo esteja disponível para utilização.'
WHERE module = 'lex'
  AND question = 'Que âmbito está previsto no FKT Lex?';

UPDATE public.fkt_support_faq
SET answer = 'Não. O FKT Lex é uma ferramenta de organização factual e de apoio à estruturação de processos. Não substitui a análise, o aconselhamento nem a responsabilidade de um profissional habilitado.'
WHERE module = 'lex'
  AND question = 'O FKT Lex presta aconselhamento jurídico?';

INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order)
SELECT 'lex', v.category, v.question, v.answer, true, v.sort_order
FROM (VALUES
  (
    'Âmbito do MVP',
    'O que inclui o MVP do FKT Lex?',
    'O âmbito do MVP inclui dossiers, factos e evidências, análise FIRAC, documentos privados, prazos e diligências, cronologia e relatórios de trabalho. Inclui ainda cadastro reutilizável de clientes por workspace e pesquisa de potenciais correspondências para apreciação humana. O acesso ao módulo ainda não está aberto.',
    30
  ),
  (
    'Clientes e conflitos',
    'Como funciona a verificação de potenciais conflitos no FKT Lex?',
    'A funcionalidade prevista pesquisa potenciais correspondências nos registos de clientes do mesmo workspace e mantém um registo de auditoria da consulta. Os resultados exigem apreciação humana: uma correspondência não determina automaticamente a existência de conflito e a ausência de correspondência não garante que não exista. Não existe pesquisa externa nem cruzamento entre workspaces. O acesso ao módulo ainda não está aberto.',
    40
  )
) AS v(category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.fkt_support_faq existing
  WHERE existing.module = 'lex'
    AND existing.question = v.question
);

COMMIT;

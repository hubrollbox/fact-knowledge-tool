-- Retire the older, narrower wording now superseded by the full HACCP scope.
UPDATE public.fkt_support_faq
SET is_published = false, reviewed_at = now()
WHERE module = 'inspect'
  AND question = 'O FKT Inspect substitui um plano HACCP ou uma auditoria oficial?';

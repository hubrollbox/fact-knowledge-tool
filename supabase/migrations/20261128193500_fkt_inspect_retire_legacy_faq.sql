-- Retire the legacy Inspect FAQ wording superseded by the approved full HACCP scope.
UPDATE public.fkt_support_faq
SET is_published = false,
    reviewed_at = now()
WHERE module = 'inspect'
  AND question = 'O FKT Inspect substitui um plano HACCP ou uma auditoria oficial?';

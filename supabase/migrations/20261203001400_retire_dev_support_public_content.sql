-- Retire FKT Dev from public support content without deleting historical records.
-- The legacy slug remains accepted by both constraints for historical tickets/FAQ.
UPDATE public.fkt_support_faq
SET is_published = false
WHERE module = 'dev'
  AND is_published = true;

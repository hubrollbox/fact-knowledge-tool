-- Verify Works attachment FAQ lists every accepted extension, including JPEG.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(2);

SELECT ok(
  (SELECT is_published
   FROM public.fkt_support_faq
   WHERE id = '62198ca5-20b7-4db7-a658-41a0364a0bfb'
     AND module = 'works'),
  'Works attachment FAQ remains public'
);

SELECT ok(
  (SELECT answer ILIKE '%JPG, JPEG e PNG%'
       AND answer ILIKE '%25 MB%'
       AND answer ILIKE '%permissão de escrita%'
   FROM public.fkt_support_faq
   WHERE id = '62198ca5-20b7-4db7-a658-41a0364a0bfb'
     AND module = 'works'),
  'public FAQ matches accepted attachment formats, size and permission'
);

SELECT * FROM finish();
ROLLBACK;

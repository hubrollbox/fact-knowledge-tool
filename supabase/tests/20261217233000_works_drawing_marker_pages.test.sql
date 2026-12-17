-- Issue #37: drawing markers retain the PDF page coordinate context.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(2);

SELECT has_column(
  'public', 'obras_planta_marcacoes', 'pagina',
  'Each marker stores the PDF page on which it was placed.'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.obras_planta_marcacoes'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%pagina%>= 1%'
  ),
  'Drawing marker page numbers must be positive.'
);

SELECT * FROM finish();
ROLLBACK;

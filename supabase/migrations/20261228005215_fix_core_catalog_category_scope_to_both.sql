CREATE OR REPLACE FUNCTION private.prevent_core_catalog_category_scope_conflict()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  IF NEW.applies_to IS DISTINCT FROM OLD.applies_to
     AND NEW.applies_to <> 'both'
     AND EXISTS (
       SELECT 1
       FROM public.core_catalog_items i
       WHERE i.workspace_id = OLD.workspace_id
         AND i.category_id = OLD.id
         AND i.item_type <> NEW.applies_to
     ) THEN
    RAISE EXCEPTION 'A categoria está associada a artigos incompatíveis com o novo âmbito.'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;

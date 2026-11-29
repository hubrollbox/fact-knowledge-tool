-- FKT Lex: keep trigger-only SECURITY DEFINER functions out of public search_path.
-- All application objects referenced by these functions are schema-qualified.
ALTER FUNCTION public.capture_juridico_conclusao_context() SET search_path = '';
ALTER FUNCTION public.record_juridico_conclusao_creation() SET search_path = '';
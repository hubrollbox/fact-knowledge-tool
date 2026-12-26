BEGIN;

-- Compliance is not eligible for activation or even for the admin pilot
-- workspace picker until F1 and its approval gates are complete.
CREATE OR REPLACE FUNCTION private.fkt_global_admin_module_workspaces(_module_slug text)
RETURNS TABLE(
  workspace_id uuid,
  workspace_name text,
  owner_email text,
  module_active boolean,
  activated_at timestamptz,
  activated_by_email text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global'
      USING ERRCODE = '42501';
  END IF;
  IF _module_slug IS NULL OR _module_slug NOT IN
    ('obras','inspect','perito','juridico','canil','fleet') THEN
    RAISE EXCEPTION 'Módulo não disponível para activação de piloto'
      USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
  SELECT w.id,w.name::text,owner.email::text,COALESCE(wm.is_active,false),
    wm.activated_at,activator.email::text
  FROM public.workspaces w
  LEFT JOIN public.workspace_modules wm
    ON wm.workspace_id=w.id AND wm.module_slug=_module_slug
  LEFT JOIN auth.users owner ON owner.id=w.user_id
  LEFT JOIN auth.users activator ON activator.id=wm.activated_by
  ORDER BY w.created_at DESC;
END;
$function$;

COMMIT;
-- FKT Perito phase 10: private evidence storage and controlled metadata registration.
BEGIN;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'fkt-perito-evidence',
  'fkt-perito-evidence',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']::text[]
)
ON CONFLICT (id) DO NOTHING;

DO $$
DECLARE
  _bucket storage.buckets%ROWTYPE;
BEGIN
  SELECT * INTO _bucket FROM storage.buckets WHERE id = 'fkt-perito-evidence';
  IF NOT FOUND OR _bucket.public IS DISTINCT FROM false
    OR _bucket.file_size_limit IS DISTINCT FROM 10485760
    OR _bucket.allowed_mime_types IS DISTINCT FROM ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']::text[] THEN
    RAISE EXCEPTION 'O bucket fkt-perito-evidence já existe com configuração incompatível';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION private.perito_storage_path_parts(_name text)
RETURNS TABLE(workspace_id uuid, observation_id uuid, file_name text)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $function$
DECLARE
  _workspace text;
  _observation text;
  _file text;
BEGIN
  _workspace := split_part(coalesce(_name, ''), '/', 1);
  _observation := split_part(coalesce(_name, ''), '/', 2);
  _file := split_part(coalesce(_name, ''), '/', 3);
  IF _workspace !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    OR _observation !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    OR _file !~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$'
    OR split_part(coalesce(_name, ''), '/', 4) <> '' THEN
    RETURN;
  END IF;
  RETURN QUERY SELECT _workspace::uuid, _observation::uuid, _file;
END;
$function$;

CREATE OR REPLACE FUNCTION private.perito_register_evidence(
  _workspace_id uuid,
  _observation_id uuid,
  _storage_path text,
  _media_type text,
  _caption text DEFAULT NULL,
  _captured_at timestamptz DEFAULT NULL,
  _checksum_sha256 text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid;
  _evidence_id uuid;
  _path record;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);

  SELECT * INTO _path FROM private.perito_storage_path_parts(_storage_path);
  IF _path.workspace_id IS DISTINCT FROM _workspace_id
    OR _path.observation_id IS DISTINCT FROM _observation_id THEN
    RAISE EXCEPTION 'O caminho do ficheiro não corresponde ao workspace e à observação'
      USING ERRCODE = '22023';
  END IF;

  IF _media_type NOT IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf') THEN
    RAISE EXCEPTION 'Formato de evidência não permitido'
      USING ERRCODE = '22023';
  END IF;

  IF _checksum_sha256 IS NOT NULL AND _checksum_sha256 !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'Checksum SHA-256 inválido'
      USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.perito_observations o
    WHERE o.id = _observation_id AND o.workspace_id = _workspace_id
  ) THEN
    RAISE EXCEPTION 'Observação inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.objects so
    WHERE so.bucket_id = 'fkt-perito-evidence'
      AND so.name = _storage_path
  ) THEN
    RAISE EXCEPTION 'O ficheiro ainda não existe no armazenamento privado'
      USING ERRCODE = '23503';
  END IF;

  INSERT INTO public.perito_evidence (
    workspace_id, observation_id, storage_bucket, storage_path,
    media_type, caption, captured_at, checksum_sha256, uploaded_by, created_at
  ) VALUES (
    _workspace_id, _observation_id, 'fkt-perito-evidence', _storage_path,
    _media_type, nullif(btrim(_caption), ''), _captured_at,
    _checksum_sha256, _actor, clock_timestamp()
  )
  RETURNING id INTO _evidence_id;

  RETURN _evidence_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.perito_storage_path_parts(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.perito_register_evidence(uuid,uuid,text,text,text,timestamptz,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.perito_register_evidence(uuid,uuid,text,text,text,timestamptz,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.perito_register_evidence(
  _workspace_id uuid,
  _observation_id uuid,
  _storage_path text,
  _media_type text,
  _caption text DEFAULT NULL,
  _captured_at timestamptz DEFAULT NULL,
  _checksum_sha256 text DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_register_evidence(
    _workspace_id, _observation_id, _storage_path, _media_type,
    _caption, _captured_at, _checksum_sha256
  );
$function$;

REVOKE ALL ON FUNCTION public.perito_register_evidence(uuid,uuid,text,text,text,timestamptz,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perito_register_evidence(uuid,uuid,text,text,text,timestamptz,text) TO authenticated;

DROP POLICY IF EXISTS "FKT Perito evidence upload" ON storage.objects;
CREATE POLICY "FKT Perito evidence upload"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'fkt-perito-evidence'
  AND CASE
    WHEN split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      AND split_part(name, '/', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      AND split_part(name, '/', 3) ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$'
      AND split_part(name, '/', 4) = ''
    THEN private.workspace_can_write(split_part(name, '/', 1)::uuid)
      AND EXISTS (
        SELECT 1 FROM public.workspace_modules wm
        WHERE wm.workspace_id = split_part(name, '/', 1)::uuid
          AND wm.module_slug = 'perito' AND wm.is_active = true
      )
      AND EXISTS (
        SELECT 1 FROM public.perito_observations o
        WHERE o.id = split_part(name, '/', 2)::uuid
          AND o.workspace_id = split_part(name, '/', 1)::uuid
      )
    ELSE false
  END
);

DROP POLICY IF EXISTS "FKT Perito evidence read" ON storage.objects;
CREATE POLICY "FKT Perito evidence read"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'fkt-perito-evidence'
  AND CASE
    WHEN split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      AND split_part(name, '/', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      AND split_part(name, '/', 3) ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$'
      AND split_part(name, '/', 4) = ''
    THEN private.workspace_can_read(split_part(name, '/', 1)::uuid)
      AND EXISTS (
        SELECT 1 FROM public.perito_evidence e
        WHERE e.workspace_id = split_part(name, '/', 1)::uuid
          AND e.observation_id = split_part(name, '/', 2)::uuid
          AND e.storage_bucket = bucket_id
          AND e.storage_path = name
      )
    ELSE false
  END
);

COMMENT ON FUNCTION public.perito_register_evidence(uuid,uuid,text,text,text,timestamptz,text) IS
  'Regista metadados de evidência apenas depois do upload privado e valida workspace, observação e objecto Storage.';

COMMIT;

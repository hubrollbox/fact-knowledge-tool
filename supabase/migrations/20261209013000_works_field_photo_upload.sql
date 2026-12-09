-- FKT Works Campo: scoped private photo upload and idempotent metadata finalization.
BEGIN;

ALTER TABLE private.obras_campo_idempotencia
  DROP CONSTRAINT obras_campo_idempotencia_operacao_check,
  ADD CONSTRAINT obras_campo_idempotencia_operacao_check
    CHECK (operacao IN ('registar_visita','registar_ocorrencia','registar_fotografia'));
ALTER TABLE private.obras_campo_idempotencia
  DROP CONSTRAINT obras_campo_idempotencia_resultado_tipo_check,
  ADD CONSTRAINT obras_campo_idempotencia_resultado_tipo_check
    CHECK (resultado_tipo IN ('visita','ocorrencia','fotografia'));

-- SECURITY DEFINER helper keeps the private access-grant table inaccessible to clients.
CREATE OR REPLACE FUNCTION private.obras_campo_pode_carregar_foto(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_acao_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.obras_acoes a
      JOIN public.obras_acessos_campo ac
        ON ac.workspace_id = a.workspace_id
       AND ac.user_id = (SELECT auth.uid())
       AND ac.estado = 'active'
       AND (ac.valid_until IS NULL OR ac.valid_until > now())
      WHERE a.workspace_id = p_workspace_id
        AND a.obra_id = p_obra_id
        AND a.id = p_acao_id
        AND a.responsavel_user_id = (SELECT auth.uid())
        AND a.estado IN ('pendente','em_curso')
        AND private.workspace_module_is_active(a.workspace_id, 'obras')
    );
$$;

REVOKE ALL ON FUNCTION private.obras_campo_pode_carregar_foto(uuid,uuid,uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.obras_campo_pode_carregar_foto(uuid,uuid,uuid)
  TO authenticated;

-- Keep existing Office uploads; Campo uploads must use
-- <workspace>/<obra>/<acao>/<photo-id>.<jpg|jpeg|png|webp>.
DROP POLICY IF EXISTS obras_fotos_storage_insert ON storage.objects;
CREATE POLICY obras_fotos_storage_insert
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'obras-fotos'
    AND (
      private.obras_can_write(((storage.foldername(name))[1])::uuid)
      OR (
        cardinality(storage.foldername(name)) = 3
        AND length(storage.filename(name)) BETWEEN 40 AND 41
        AND substring(storage.filename(name) FROM 1 FOR 36) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
        AND substring(storage.filename(name) FROM 37 FOR 1) = '.'
        AND lower(substring(storage.filename(name) FROM 38)) IN ('jpg','jpeg','png','webp')
        AND private.obras_campo_pode_carregar_foto(
          ((storage.foldername(name))[1])::uuid,
          ((storage.foldername(name))[2])::uuid,
          ((storage.foldername(name))[3])::uuid
        )
      )
    )
  );

-- Restrict new and existing uploads in this bucket to common photo formats.
UPDATE storage.buckets
SET allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp']::text[],
    file_size_limit = 20971520
WHERE id = 'obras-fotos';

CREATE OR REPLACE FUNCTION public.obras_campo_registar_fotografia(
  p_acao_id uuid,
  p_photo_id uuid,
  p_visita_id uuid,
  p_ocorrencia_id uuid,
  p_storage_path text,
  p_idempotency_key uuid,
  p_legenda text DEFAULT NULL,
  p_capturada_em timestamptz DEFAULT NULL,
  p_latitude double precision DEFAULT NULL,
  p_longitude double precision DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_workspace uuid;
  v_obra uuid;
  v_hash text;
  v_existing_hash text;
  v_existing_result uuid;
  v_mime text;
  v_size bigint;
  v_name text;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '28000';
  END IF;
  IF p_photo_id IS NULL OR p_idempotency_key IS NULL OR p_storage_path IS NULL THEN
    RAISE EXCEPTION 'Identificadores e caminho da fotografia são obrigatórios' USING ERRCODE = '22023';
  END IF;
  IF (p_visita_id IS NULL) = (p_ocorrencia_id IS NULL) THEN
    RAISE EXCEPTION 'A fotografia tem de estar ligada a uma visita ou ocorrência, mas não a ambas' USING ERRCODE = '22023';
  END IF;
  IF p_legenda IS NOT NULL AND length(p_legenda) > 1000 THEN
    RAISE EXCEPTION 'A legenda não pode exceder 1000 caracteres' USING ERRCODE = '22023';
  END IF;
  IF p_latitude IS NOT NULL AND (p_latitude < -90 OR p_latitude > 90) THEN
    RAISE EXCEPTION 'Latitude inválida' USING ERRCODE = '22023';
  END IF;
  IF p_longitude IS NOT NULL AND (p_longitude < -180 OR p_longitude > 180) THEN
    RAISE EXCEPTION 'Longitude inválida' USING ERRCODE = '22023';
  END IF;

  SELECT a.workspace_id,a.obra_id INTO v_workspace,v_obra
  FROM public.obras_acoes a
  JOIN public.obras_acessos_campo ac
    ON ac.workspace_id=a.workspace_id AND ac.user_id=v_actor
   AND ac.estado='active' AND (ac.valid_until IS NULL OR ac.valid_until>now())
  WHERE a.id=p_acao_id AND a.responsavel_user_id=v_actor
    AND a.estado IN ('pendente','em_curso')
    AND private.workspace_module_is_active(a.workspace_id,'obras')
  FOR UPDATE OF a;
  IF v_workspace IS NULL THEN
    RAISE EXCEPTION 'Acção não atribuída, não executável ou acesso Campo inactivo' USING ERRCODE='42501';
  END IF;

  IF p_storage_path !~ ('^'||v_workspace::text||'/'||v_obra::text||'/'||p_acao_id::text||'/'||p_photo_id::text||'\.(jpg|jpeg|png|webp)$') THEN
    RAISE EXCEPTION 'Caminho da fotografia inválido para esta acção' USING ERRCODE='22023';
  END IF;

  IF p_visita_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.obras_acoes_registos ar
    WHERE ar.acao_id=p_acao_id AND ar.visita_id=p_visita_id
      AND ar.workspace_id=v_workspace AND ar.obra_id=v_obra
  ) THEN
    RAISE EXCEPTION 'A visita não está associada a esta acção' USING ERRCODE='42501';
  END IF;
  IF p_ocorrencia_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.obras_acoes_registos ar
    WHERE ar.acao_id=p_acao_id AND ar.ocorrencia_id=p_ocorrencia_id
      AND ar.workspace_id=v_workspace AND ar.obra_id=v_obra
  ) THEN
    RAISE EXCEPTION 'A ocorrência não está associada a esta acção' USING ERRCODE='42501';
  END IF;

  SELECT lower(COALESCE(o.metadata->>'mimetype','')),
         NULLIF(o.metadata->>'size','')::bigint
    INTO v_mime,v_size
  FROM storage.objects o
  WHERE o.bucket_id='obras-fotos' AND o.name=p_storage_path;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'A fotografia ainda não existe no armazenamento privado' USING ERRCODE='P0002';
  END IF;
  IF v_mime NOT IN ('image/jpeg','image/png','image/webp')
     OR v_size IS NULL OR v_size <= 0 OR v_size > 20971520 THEN
    RAISE EXCEPTION 'Formato ou dimensão da fotografia não permitido' USING ERRCODE='22023';
  END IF;

  v_hash := encode(extensions.digest(convert_to(jsonb_build_object(
    'acao_id',p_acao_id,'photo_id',p_photo_id,'visita_id',p_visita_id,
    'ocorrencia_id',p_ocorrencia_id,'storage_path',p_storage_path,
    'legenda',p_legenda,'capturada_em',p_capturada_em,
    'latitude',p_latitude,'longitude',p_longitude
  )::text,'UTF8'),'sha256'),'hex');

  INSERT INTO private.obras_campo_idempotencia(actor_id,operacao,idempotency_key,payload_hash)
  VALUES (v_actor,'registar_fotografia',p_idempotency_key,v_hash)
  ON CONFLICT (actor_id,operacao,idempotency_key) DO NOTHING;

  SELECT payload_hash,resultado_id INTO v_existing_hash,v_existing_result
  FROM private.obras_campo_idempotencia
  WHERE actor_id=v_actor AND operacao='registar_fotografia'
    AND idempotency_key=p_idempotency_key
  FOR UPDATE;
  IF v_existing_hash IS DISTINCT FROM v_hash THEN
    RAISE EXCEPTION 'Chave idempotente reutilizada com conteúdo diferente' USING ERRCODE='22023';
  END IF;
  IF v_existing_result IS NOT NULL THEN
    RETURN v_existing_result;
  END IF;

  v_name := NULLIF(left(btrim(COALESCE(
    (SELECT auth.jwt())->'user_metadata'->>'full_name',
    (SELECT auth.jwt())->'user_metadata'->>'name',
    (SELECT auth.jwt())->'user_metadata'->>'display_name'
  )),120),'');
  INSERT INTO public.obras_fotos(
    id,workspace_id,visita_id,ocorrencia_id,storage_path,legenda,capturada_em,
    latitude,longitude
  ) VALUES (
    p_photo_id,v_workspace,p_visita_id,p_ocorrencia_id,p_storage_path,
    NULLIF(p_legenda,''),COALESCE(p_capturada_em,now()),p_latitude,p_longitude
  );

  INSERT INTO public.obras_acoes_registos(workspace_id,obra_id,acao_id,visita_id,ocorrencia_id,criado_por)
  VALUES (v_workspace,v_obra,p_acao_id,p_visita_id,p_ocorrencia_id,v_actor)
  ON CONFLICT DO NOTHING;

  UPDATE private.obras_campo_idempotencia
  SET resultado_tipo='fotografia',resultado_id=p_photo_id
  WHERE actor_id=v_actor AND operacao='registar_fotografia'
    AND idempotency_key=p_idempotency_key;
  RETURN p_photo_id;
END;
$$;

REVOKE ALL ON FUNCTION public.obras_campo_registar_fotografia(
  uuid,uuid,uuid,uuid,text,uuid,text,timestamptz,double precision,double precision
) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.obras_campo_registar_fotografia(
  uuid,uuid,uuid,uuid,text,uuid,text,timestamptz,double precision,double precision
) TO authenticated;

COMMIT;

        AND private.obras_campo_pode_carregar_foto(
          ((storage.foldername(name))[1])::uuid,
          ((storage.foldername(name))[2])::uuid,
          ((storage.foldername(name))[3])::uuid
        )
      )
    )
  );

-- Restrict new and existing uploads in this bucket to common photo formats.
UPDATE storage.buckets
SET allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp']::text[],
    file_size_limit = 20971520
WHERE id = 'obras-fotos';

CREATE OR REPLACE FUNCTION public.obras_campo_registar_fotografia(
  p_acao_id uuid,
  p_photo_id uuid,
  p_visita_id uuid,
  p_ocorrencia_id uuid,
  p_storage_path text,
  p_idempotency_key uuid,
  p_legenda text DEFAULT NULL,
  p_capturada_em timestamptz DEFAULT NULL,
  p_latitude double precision DEFAULT NULL,
  p_longitude double precision DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_workspace uuid;
  v_obra uuid;
  v_hash text;
  v_existing_hash text;
  v_existing_result uuid;
  v_mime text;
  v_size bigint;
  v_name text;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '28000';
  END IF;
  IF p_photo_id IS NULL OR p_idempotency_key IS NULL OR p_storage_path IS NULL THEN
    RAISE EXCEPTION 'Identificadores e caminho da fotografia são obrigatórios' USING ERRCODE = '22023';
  END IF;
  IF (p_visita_id IS NULL) = (p_ocorrencia_id IS NULL) THEN
    RAISE EXCEPTION 'A fotografia tem de estar ligada a uma visita ou ocorrência, mas não a ambas' USING ERRCODE = '22023';
  END IF;
  IF p_legenda IS NOT NULL AND length(p_legenda) > 1000 THEN
    RAISE EXCEPTION 'A legenda não pode exceder 1000 caracteres' USING ERRCODE = '22023';
  END IF;
  IF p_latitude IS NOT NULL AND (p_latitude < -90 OR p_latitude > 90) THEN
    RAISE EXCEPTION 'Latitude inválida' USING ERRCODE = '22023';
  END IF;
  IF p_longitude IS NOT NULL AND (p_longitude < -180 OR p_longitude > 180) THEN
    RAISE EXCEPTION 'Longitude inválida' USING ERRCODE = '22023';
  END IF;

  SELECT a.workspace_id,a.obra_id INTO v_workspace,v_obra
  FROM public.obras_acoes a
  JOIN public.obras_acessos_campo ac
    ON ac.workspace_id=a.workspace_id AND ac.user_id=v_actor
   AND ac.estado='active' AND (ac.valid_until IS NULL OR ac.valid_until>now())
  WHERE a.id=p_acao_id AND a.responsavel_user_id=v_actor
    AND a.estado IN ('pendente','em_curso')
    AND private.workspace_module_is_active(a.workspace_id,'obras')
  FOR UPDATE OF a;
  IF v_workspace IS NULL THEN
    RAISE EXCEPTION 'Acção não atribuída, não executável ou acesso Campo inactivo' USING ERRCODE='42501';
  END IF;

  IF p_storage_path !~ ('^'||v_workspace::text||'/'||v_obra::text||'/'||p_acao_id::text||'/'||p_photo_id::text||'\.(jpg|jpeg|png|webp)$') THEN
    RAISE EXCEPTION 'Caminho da fotografia inválido para esta acção' USING ERRCODE='22023';
  END IF;

  IF p_visita_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.obras_acoes_registos ar
    WHERE ar.acao_id=p_acao_id AND ar.visita_id=p_visita_id
      AND ar.workspace_id=v_workspace AND ar.obra_id=v_obra
  ) THEN
    RAISE EXCEPTION 'A visita não está associada a esta acção' USING ERRCODE='42501';
  END IF;
  IF p_ocorrencia_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.obras_acoes_registos ar
    WHERE ar.acao_id=p_acao_id AND ar.ocorrencia_id=p_ocorrencia_id
      AND ar.workspace_id=v_workspace AND ar.obra_id=v_obra
  ) THEN
    RAISE EXCEPTION 'A ocorrência não está associada a esta acção' USING ERRCODE='42501';
  END IF;

  SELECT lower(COALESCE(o.metadata->>'mimetype','')),
         NULLIF(o.metadata->>'size','')::bigint
    INTO v_mime,v_size
  FROM storage.objects o
  WHERE o.bucket_id='obras-fotos' AND o.name=p_storage_path;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'A fotografia ainda não existe no armazenamento privado' USING ERRCODE='P0002';
  END IF;
  IF v_mime NOT IN ('image/jpeg','image/png','image/webp')
     OR v_size IS NULL OR v_size <= 0 OR v_size > 20971520 THEN
    RAISE EXCEPTION 'Formato ou dimensão da fotografia não permitido' USING ERRCODE='22023';
  END IF;

  v_hash := encode(extensions.digest(convert_to(jsonb_build_object(
    'acao_id',p_acao_id,'photo_id',p_photo_id,'visita_id',p_visita_id,
    'ocorrencia_id',p_ocorrencia_id,'storage_path',p_storage_path,
    'legenda',p_legenda,'capturada_em',p_capturada_em,
    'latitude',p_latitude,'longitude',p_longitude
  )::text,'UTF8'),'sha256'),'hex');

  INSERT INTO private.obras_campo_idempotencia(actor_id,operacao,idempotency_key,payload_hash)
  VALUES (v_actor,'registar_fotografia',p_idempotency_key,v_hash)
  ON CONFLICT (actor_id,operacao,idempotency_key) DO NOTHING;

  SELECT payload_hash,resultado_id INTO v_existing_hash,v_existing_result
  FROM private.obras_campo_idempotencia
  WHERE actor_id=v_actor AND operacao='registar_fotografia'
    AND idempotency_key=p_idempotency_key
  FOR UPDATE;
  IF v_existing_hash IS DISTINCT FROM v_hash THEN
    RAISE EXCEPTION 'Chave idempotente reutilizada com conteúdo diferente' USING ERRCODE='22023';
  END IF;
  IF v_existing_result IS NOT NULL THEN
    RETURN v_existing_result;
  END IF;

  v_name := NULLIF(left(btrim(COALESCE(
    (SELECT auth.jwt())->'user_metadata'->>'full_name',
    (SELECT auth.jwt())->'user_metadata'->>'name',
    (SELECT auth.jwt())->'user_metadata'->>'display_name'
  )),120),'');
  INSERT INTO public.obras_fotos(
    id,workspace_id,visita_id,ocorrencia_id,storage_path,legenda,capturada_em,
    latitude,longitude
  ) VALUES (
    p_photo_id,v_workspace,p_visita_id,p_ocorrencia_id,p_storage_path,
    NULLIF(p_legenda,''),COALESCE(p_capturada_em,now()),p_latitude,p_longitude
  );

  INSERT INTO public.obras_acoes_registos(workspace_id,obra_id,acao_id,visita_id,ocorrencia_id,criado_por)
  VALUES (v_workspace,v_obra,p_acao_id,p_visita_id,p_ocorrencia_id,v_actor)
  ON CONFLICT DO NOTHING;

  UPDATE private.obras_campo_idempotencia
  SET resultado_tipo='fotografia',resultado_id=p_photo_id
  WHERE actor_id=v_actor AND operacao='registar_fotografia'
    AND idempotency_key=p_idempotency_key;
  RETURN p_photo_id;
END;
$$;

REVOKE ALL ON FUNCTION public.obras_campo_registar_fotografia(
  uuid,uuid,uuid,uuid,text,uuid,text,timestamptz,double precision,double precision
) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.obras_campo_registar_fotografia(
  uuid,uuid,uuid,uuid,text,uuid,text,timestamptz,double precision,double precision
) TO authenticated;

COMMIT;

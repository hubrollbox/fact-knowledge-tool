CREATE TABLE IF NOT EXISTS private.fkt_public_contact_rate_limits (
  bucket_type text NOT NULL CHECK (bucket_type IN ('ip', 'email')),
  key_hash text NOT NULL CHECK (key_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count BETWEEN 1 AND 6),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (bucket_type, key_hash)
);

CREATE INDEX IF NOT EXISTS fkt_public_contact_rate_limits_updated_at_idx
  ON private.fkt_public_contact_rate_limits (updated_at);

ALTER TABLE private.fkt_public_contact_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fkt_public_contact_rate_limits FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fkt_public_contact_rate_limit(
  _client_ip text,
  _email text
)
RETURNS TABLE (allowed boolean, retry_after_seconds integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_ip inet;
  v_ip_hash text;
  v_email_hash text;
  v_ip_count integer;
  v_email_count integer;
  v_ip_window timestamptz;
  v_email_window timestamptz;
  v_retry_ip integer := 0;
  v_retry_email integer := 0;
BEGIN
  IF _client_ip IS NULL OR length(trim(_client_ip)) = 0 OR length(_client_ip) > 45 THEN
    RAISE EXCEPTION 'Invalid client IP' USING ERRCODE = '22023';
  END IF;
  IF _email IS NULL OR length(trim(_email)) = 0 OR length(_email) > 254 THEN
    RAISE EXCEPTION 'Invalid contact email' USING ERRCODE = '22023';
  END IF;

  v_ip := trim(_client_ip)::inet;
  v_ip_hash := encode(
    extensions.digest(convert_to('ip:' || host(v_ip) || ':' || current_date::text, 'UTF8'), 'sha256'),
    'hex'
  );
  v_email_hash := encode(
    extensions.digest(convert_to('email:' || lower(trim(_email)) || ':' || current_date::text, 'UTF8'), 'sha256'),
    'hex'
  );

  DELETE FROM private.fkt_public_contact_rate_limits
  WHERE updated_at < v_now - interval '24 hours';

  INSERT INTO private.fkt_public_contact_rate_limits AS limits
    (bucket_type, key_hash, window_started_at, request_count, updated_at)
  VALUES ('ip', v_ip_hash, v_now, 1, v_now)
  ON CONFLICT (bucket_type, key_hash) DO UPDATE
  SET
    window_started_at = CASE
      WHEN limits.window_started_at <= v_now - interval '15 minutes' THEN v_now
      ELSE limits.window_started_at
    END,
    request_count = CASE
      WHEN limits.window_started_at <= v_now - interval '15 minutes' THEN 1
      ELSE least(6, limits.request_count + 1)
    END,
    updated_at = v_now
  RETURNING request_count, window_started_at INTO v_ip_count, v_ip_window;

  INSERT INTO private.fkt_public_contact_rate_limits AS limits
    (bucket_type, key_hash, window_started_at, request_count, updated_at)
  VALUES ('email', v_email_hash, v_now, 1, v_now)
  ON CONFLICT (bucket_type, key_hash) DO UPDATE
  SET
    window_started_at = CASE
      WHEN limits.window_started_at <= v_now - interval '1 hour' THEN v_now
      ELSE limits.window_started_at
    END,
    request_count = CASE
      WHEN limits.window_started_at <= v_now - interval '1 hour' THEN 1
      ELSE least(4, limits.request_count + 1)
    END,
    updated_at = v_now
  RETURNING request_count, window_started_at INTO v_email_count, v_email_window;

  IF v_ip_count > 5 THEN
    v_retry_ip := greatest(1, ceil(extract(epoch FROM (v_ip_window + interval '15 minutes' - v_now)))::integer);
  END IF;
  IF v_email_count > 3 THEN
    v_retry_email := greatest(1, ceil(extract(epoch FROM (v_email_window + interval '1 hour' - v_now)))::integer);
  END IF;

  RETURN QUERY
  SELECT
    v_ip_count <= 5 AND v_email_count <= 3,
    greatest(v_retry_ip, v_retry_email);
END;
$$;

REVOKE ALL ON FUNCTION public.fkt_public_contact_rate_limit(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_public_contact_rate_limit(text, text) TO service_role;

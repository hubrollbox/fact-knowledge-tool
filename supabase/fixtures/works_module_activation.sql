-- Isolated, in-memory PostgreSQL fixture; never execute against production.
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE SCHEMA auth;
CREATE SCHEMA private;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
$$;
GRANT USAGE ON SCHEMA public, auth, private TO authenticated, anon;

CREATE TABLE public.workspaces (id uuid PRIMARY KEY, user_id uuid NOT NULL);
CREATE TABLE public.workspace_members (workspace_id uuid, user_id uuid, role text);
CREATE TABLE public.fkt_global_admins (user_id uuid PRIMARY KEY);
CREATE TABLE public.workspace_modules (
  id uuid DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL,
  module_slug text NOT NULL, is_active boolean DEFAULT true,
  activated_at timestamptz DEFAULT now(), activated_by uuid,
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(),
  UNIQUE (workspace_id, module_slug)
);
CREATE TABLE public.user_workspace_preferences (
  workspace_id uuid, user_id uuid, active_module_slug text,
  updated_at timestamptz DEFAULT now(), UNIQUE (workspace_id, user_id)
);
CREATE TABLE public.workspace_module_onboarding (
  workspace_id uuid, module_slug text, status text, current_step text,
  started_at timestamptz, updated_at timestamptz,
  UNIQUE (workspace_id, module_slug)
);
CREATE TABLE public.fkt_global_admin_module_audit (
  workspace_id uuid, module_slug text, action text, actor_user_id uuid,
  note text, created_at timestamptz DEFAULT clock_timestamp()
);
CREATE FUNCTION private.workspace_can_read(_ws uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.workspaces WHERE id = _ws AND user_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.workspace_members WHERE workspace_id = _ws AND user_id = auth.uid() AND role IN ('editor', 'viewer'));
$$;
CREATE FUNCTION private.workspace_can_write(_ws uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.workspaces WHERE id = _ws AND user_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.workspace_members WHERE workspace_id = _ws AND user_id = auth.uid() AND role = 'editor');
$$;
CREATE FUNCTION private.is_fkt_global_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.fkt_global_admins WHERE user_id = auth.uid());
$$;

-- Match the actual production privileges: SELECT/INSERT, but no UPDATE or DELETE.
GRANT SELECT, INSERT ON public.workspace_modules TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.user_workspace_preferences TO authenticated;
ALTER TABLE public.workspace_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_workspace_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY workspace_modules_select_member ON public.workspace_modules
FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
CREATE POLICY preferences_read ON public.user_workspace_preferences
FOR SELECT TO authenticated USING (user_id = auth.uid() AND private.workspace_can_read(workspace_id));
CREATE POLICY preferences_insert ON public.user_workspace_preferences
FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND private.workspace_can_read(workspace_id));
CREATE POLICY preferences_update ON public.user_workspace_preferences
FOR UPDATE TO authenticated USING (user_id = auth.uid() AND private.workspace_can_read(workspace_id))
WITH CHECK (user_id = auth.uid() AND private.workspace_can_read(workspace_id));

INSERT INTO public.workspaces VALUES
('00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000001'),
('00000000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000006');
INSERT INTO public.workspace_members VALUES
('00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000002', 'admin'),
('00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000003', 'editor'),
('00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000004', 'viewer');
INSERT INTO public.fkt_global_admins VALUES ('00000000-0000-0000-0000-000000000007');
INSERT INTO public.workspace_modules (workspace_id, module_slug, is_active) VALUES
('00000000-0000-0000-0000-000000000010', 'core', true),
('00000000-0000-0000-0000-000000000010', 'obras', false),
('00000000-0000-0000-0000-000000000020', 'core', true);
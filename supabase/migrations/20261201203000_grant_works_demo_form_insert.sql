-- Demo seed: authenticated Works owner may insert form templates.
-- Existing RLS policy remains the row-level authorization boundary.
GRANT INSERT ON TABLE public.obras_formularios TO authenticated;

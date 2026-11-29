-- Allow authenticated owners to supply a deterministic organisation UUID.
-- RLS still restricts creation to the owner of an Inspect workspace.
GRANT INSERT (id) ON public.inspect_organisations TO authenticated;

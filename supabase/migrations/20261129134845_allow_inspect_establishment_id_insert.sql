-- Allow authenticated owners to supply a deterministic establishment UUID.
-- RLS continues to restrict creation to the owning Inspect organisation.
GRANT INSERT (id) ON public.inspect_establishments TO authenticated;

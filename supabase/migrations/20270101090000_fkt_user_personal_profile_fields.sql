-- Dados pessoais do utilizador, separados dos dados fiscais e legais do workspace.
BEGIN;
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS full_name text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS identification_number text,
  ADD COLUMN IF NOT EXISTS address_line text,
  ADD COLUMN IF NOT EXISTS postal_code text,
  ADD COLUMN IF NOT EXISTS locality text,
  ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT 'Portugal';
ALTER TABLE public.user_profiles
  ADD CONSTRAINT user_profiles_personal_fields_length
  CHECK (
    (full_name IS NULL OR char_length(full_name) <= 200)
    AND (phone IS NULL OR char_length(phone) <= 40)
    AND (identification_number IS NULL OR char_length(identification_number) <= 64)
    AND (address_line IS NULL OR char_length(address_line) <= 250)
    AND (postal_code IS NULL OR char_length(postal_code) <= 20)
    AND (locality IS NULL OR char_length(locality) <= 120)
    AND char_length(country) <= 100
  );
COMMENT ON COLUMN public.user_profiles.identification_number IS 'Número de identificação pessoal fornecido voluntariamente pelo titular; não é usado para autorização.';
COMMIT;

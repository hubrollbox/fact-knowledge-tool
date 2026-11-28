-- Keep the public FAQ aligned with the actual Inspect database state.
-- The database foundation is deployed, but the module is not yet available to users.
DO $$
DECLARE
  affected_rows integer;
BEGIN
  UPDATE public.fkt_support_faq
  SET answer = 'A fundação de dados e as relações de clientes e estabelecimentos já foram aplicadas e verificadas na base de dados. O módulo ainda não está disponível aos utilizadores: faltam as permissões de acesso da carteira, os fluxos operacionais HACCP e a activação controlada.'
  WHERE module = 'inspect'
    AND question = 'O FKT Inspect já está disponível?';

  GET DIAGNOSTICS affected_rows = ROW_COUNT;

  IF affected_rows <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one Inspect availability FAQ row, updated %', affected_rows;
  END IF;
END;
$$;

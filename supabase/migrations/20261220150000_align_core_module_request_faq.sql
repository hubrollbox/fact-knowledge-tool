-- Align the published Core FAQ with the current module request gates.
-- No FAQ review timestamp or publication state is changed.
BEGIN;

DO $$
DECLARE
  _updated integer;
BEGIN
  UPDATE public.fkt_support_faq
  SET answer = 'Nesta fase, nenhum módulo especializado está aberto a pedido de activação durante a configuração inicial. Obras, Inspect, Perito, Vet, Conformidade e Frotas permanecem em preparação e só poderão ser solicitados ou activados depois de cumpridos os critérios de validação aplicáveis e de existir autorização do Administrador Global. O FKT Lex está em avaliação exclusivamente por convite; uma avaliação não concede acesso operacional. Pode continuar a utilizar o FKT Core, que é gratuito.'
  WHERE module = 'core'
    AND question = 'Como abro ou activo um módulo.';

  GET DIAGNOSTICS _updated = ROW_COUNT;
  IF _updated <> 1 THEN
    RAISE EXCEPTION 'Expected to update exactly one Core module activation FAQ; updated %', _updated;
  END IF;
END;
$$;

COMMIT;

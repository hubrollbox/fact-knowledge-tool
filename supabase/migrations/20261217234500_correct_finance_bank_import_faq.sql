-- Issue #141: align the published Finance FAQ with the implemented CSV import flow.
BEGIN;

DO $$
DECLARE
  _updated integer;
BEGIN
  UPDATE public.fkt_support_faq
  SET answer = 'Sim. O FKT Finance permite importar manualmente extratos bancários em ficheiros CSV. Em «Importar extrato bancário», seleccione a conta e o ficheiro; confirme o mapeamento das colunas de data, descrição e valor (ou débito/crédito), o separador decimal e o formato da data. Depois escolha «Validar e pré-visualizar», reveja as linhas válidas e inválidas e prepare a importação. O lote só cria movimentos na conta depois de escolher «Confirmar». O limite é 10 MB e 1000 linhas de dados por lote. O ficheiro é lido no navegador; o FKT guarda as linhas normalizadas e os metadados do lote, não o ficheiro original. A reconciliação assistida pode sugerir compromissos correspondentes, mas a associação exige confirmação humana. Não existe ligação bancária directa nem recolha de credenciais de homebanking.'
    , reviewed_at = now()
    , updated_at = now()
  WHERE module = 'core'
    AND category = 'Finanças'
    AND question = 'O Finance importa extractos bancários ou liga-se directamente ao banco?'
    AND is_published = true;

  GET DIAGNOSTICS _updated = ROW_COUNT;
  IF _updated <> 1 THEN
    RAISE EXCEPTION 'Esperada exactamente uma FAQ publicada de importação bancária; foram actualizadas % linhas.', _updated;
  END IF;
END;
$$;

COMMIT;

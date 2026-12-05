-- Consolidate duplicate public Works action-creation FAQs without deleting history.
-- Keep one canonical answer and retain the legacy row as an unpublished record.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'Abra a obra e escolha «Nova ação» no cabeçalho. Preencha a descrição da ação, que é obrigatória. Pode indicar responsável, prazo e prioridade (Baixa, Normal, Alta ou Urgente). Se aplicável, associe a ação à visita de origem e/ou a uma ocorrência. Termine em «Guardar acção». A criação depende da sua permissão de escrita na obra.'
WHERE id = '09bd9779-f34d-42f3-bd23-7438033a1a82'
  AND module = 'works';

UPDATE public.fkt_support_faq
SET is_published = false
WHERE id = 'f535bbcb-b617-41f8-aa18-bb8dc53d774d'
  AND module = 'works';

COMMIT;

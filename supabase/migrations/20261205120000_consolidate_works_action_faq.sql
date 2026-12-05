-- Consolidate duplicate public Works action-creation FAQs without deleting history.
-- Match stable business keys: FAQ UUIDs differ between production and local test databases.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'Abra a obra e escolha «Nova ação» no cabeçalho. Preencha a descrição da ação, que é obrigatória. Pode indicar responsável, prazo e prioridade (Baixa, Normal, Alta ou Urgente). Se aplicável, associe a ação à visita de origem e/ou a uma ocorrência. Termine em «Guardar acção». A criação depende da sua permissão de escrita na obra.'
WHERE module = 'works'
  AND question = 'Como crio uma ação para acompanhar um problema?';

UPDATE public.fkt_support_faq
SET is_published = false
WHERE module = 'works'
  AND question = 'Como crio uma acção para acompanhar um problema?';

COMMIT;

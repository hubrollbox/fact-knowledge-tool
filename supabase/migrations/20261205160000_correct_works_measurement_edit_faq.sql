-- Align Works measurement/execution FAQ with the RPCs confirmed installed in production.
-- Match stable module/question keys because UUIDs differ across environments.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'Não. Uma quantidade reportada pelo Empreiteiro não equivale a uma medição aprovada pelo Fiscal. Um registo de execução não equivale, por si só, a certificação, factura ou pagamento.'
WHERE module = 'works'
  AND question = 'Uma execução reportada equivale a uma medição aprovada ou a pagamento?';

UPDATE public.fkt_support_faq
SET answer = 'O próprio Empreiteiro designado pode editar apenas o seu registo enquanto estiver em rascunho e tiver permissão de escrita no workspace. Depois de submetido, aprovado, confirmado ou rejeitado, o registo deixa de estar disponível para edição por este percurso. Cada edição acrescenta ao histórico os dados anteriores e os novos.'
WHERE module = 'works'
  AND question = 'Posso editar uma medição ou execução depois de a guardar?';

COMMIT;

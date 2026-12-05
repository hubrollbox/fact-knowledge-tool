-- Align the published Works attachment FAQ with the accepted JPEG extension.
-- Match the stable question text; UUIDs differ between production and local tests.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'Na «Fila de acções», localize a acção e escolha «Anexar ficheiro». São aceites PDF, DOCX, XLSX, PPTX, TXT, JPG, JPEG e PNG, até 25 MB por ficheiro. O ficheiro é carregado e associado à acção; depois de concluído o envio, fica listado na área «Anexos» com a opção «Abrir». É necessária permissão de escrita.'
WHERE module = 'works'
  AND question = 'Como anexo um ficheiro a uma ação?';

COMMIT;

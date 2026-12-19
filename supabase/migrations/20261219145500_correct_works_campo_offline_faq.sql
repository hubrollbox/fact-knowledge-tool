BEGIN;

-- The Campo screen submits visits, occurrences and photos online; it does not
-- enqueue these operations in the Office offline queue.
UPDATE public.fkt_support_faq
SET answer = 'Pode tirar uma fotografia com a câmara do dispositivo ou escolher uma imagem existente. Só são aceites ficheiros de imagem até 20 MB. A preparação da imagem depende do percurso: no formulário «Nova ocorrência», imagens com mais de 700 KB podem ser redimensionadas (máximo de 1920 px) e convertidas para JPEG; ficheiros pequenos ou imagens que o browser não consiga processar podem manter o original. Na galeria de fotografias da visita/ocorrência, o ficheiro seleccionado é enviado sem essa preparação. Pode acrescentar uma legenda. No modo Escritório, se não houver ligação à Internet, a criação da ocorrência e/ou o envio da fotografia podem ficar pendentes na fila offline do Works e serão sincronizados quando a ligação regressar, após revalidação do acesso ao espaço de trabalho. No ecrã Campo, o registo de visitas, ocorrências e o envio de fotografias exigem ligação à Internet; estas operações não ficam pendentes na fila offline. Se surgir uma mensagem de erro, leia-a antes de repetir o envio.',
    reviewed_at = now()
WHERE module = 'works'
  AND question = 'Que fotografias posso anexar a uma ocorrência?';

COMMIT;

-- Clarify that photo compression is flow-specific in Works.
-- OccurrenceDialog prepares selected images; gallery uploads do not run that helper.
UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e seleccione a obra. No cabeçalho, escolha «Nova ocorrência». O campo «O que encontrou?» (título) é obrigatório. Pode acrescentar descrição, localização, gravidade e, em «Classificação técnica», tipo e especialidade. Para juntar evidência, escolha «Tirar fotografia» ou «Escolher foto» e, opcionalmente, escreva uma legenda. O ficheiro tem de ser uma imagem e não pode exceder 20 MB. Neste formulário, as imagens com mais de 700 KB passam por uma preparação que pode reduzir as dimensões (máximo de 1920 px) e converter para JPEG; ficheiros pequenos ou situações em que o browser não consegue processar a imagem podem manter o original. Noutras áreas, como a galeria de fotografias da visita/ocorrência, o ficheiro seleccionado é enviado sem esta preparação. Se não houver ligação, a fotografia pode ficar pendente no dispositivo e será enviada quando a ligação regressar. Termine em «Guardar ocorrência».'
WHERE module = 'works'
  AND question = 'Como registo uma ocorrência numa obra?';

UPDATE public.fkt_support_faq
SET answer = 'Pode tirar uma fotografia com a câmara do dispositivo ou escolher uma imagem existente. Só são aceites ficheiros de imagem até 20 MB. A preparação da imagem depende do percurso: no formulário «Nova ocorrência», imagens com mais de 700 KB podem ser redimensionadas (máximo de 1920 px) e convertidas para JPEG; ficheiros pequenos ou imagens que o browser não consiga processar podem manter o original. Na galeria de fotografias da visita/ocorrência, o ficheiro seleccionado é enviado sem essa preparação. Pode acrescentar uma legenda. Na galeria, sem ligação à Internet, a nova fotografia pode ficar pendente no dispositivo e será enviada quando a ligação regressar. No ecrã Campo, a submissão de fotografias exige ligação à Internet. Se surgir uma mensagem de erro, leia-a antes de repetir o envio.'
WHERE module = 'works'
  AND question = 'Que fotografias posso anexar a uma ocorrência?';

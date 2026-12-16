-- Align the published Works planning FAQ with the current activity form.
-- The responsible/team field is free text; it does not assign a workspace member.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras», seleccione a obra e entre em «Planeamento». Escolha «Nova actividade». Indique o título (obrigatório) e, se necessário, a descrição, as datas previstas de início e fim e a duração em dias. O campo «Responsável / equipa» é texto livre: identifica a pessoa ou equipa no registo, mas não atribui a actividade a um membro do espaço de trabalho. Pode associar uma tarefa/acção e/ou uma ocorrência, definir actividades de que esta depende e registar datas reais e o motivo de um desvio. Termine em «Guardar actividade». Depois de criada, pode consultar o registo, editá-lo e alterar o estado para Planeada, Em curso, Concluída, Bloqueada ou Cancelada. Uma actividade com dependências por concluir não pode passar para Em curso ou Concluída. É necessária permissão de escrita.',
    reviewed_at = now(),
    updated_at = now()
WHERE id = '4bdc9764-7897-4cb8-8aa7-e96630d7a744'
  AND is_published = true;

COMMIT;

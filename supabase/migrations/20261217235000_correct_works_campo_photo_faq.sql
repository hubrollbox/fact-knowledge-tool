-- Align the published Works offline FAQs with the Campo photo queue.
-- Campo visits and occurrences require connectivity; Campo photos can be queued locally.
DO $$
DECLARE
  _updated integer;
BEGIN
  UPDATE public.fkt_support_faq
  SET answer = 'No modo Escritório, quando a ligação à Internet regressa, a aplicação tenta sincronizar a fila pendente. Também volta a tentar quando recupera o foco ou fica novamente visível. Pode iniciar uma tentativa manual no painel de estado de sincronização, abaixo da barra superior, através de «Sincronizar agora». Aguarde pelo estado «Tudo sincronizado». Se surgir um conflito ou erro, a operação permanece pendente até ser resolvida; consulte a mensagem apresentada e não assuma que os dados já chegaram ao servidor. No modo Campo, as visitas e ocorrências são registadas com ligação à Internet. As fotografias associadas a uma visita ou ocorrência podem, contudo, ficar guardadas no dispositivo quando a ligação falha. A fila Campo tenta enviá-las quando a ligação regressa e a autorização do workspace é revalidada; no ecrã da acção, consulte o estado da sincronização e utilize «Tentar sincronizar» se necessário. Considere a fotografia submetida apenas depois da confirmação do servidor.',
      reviewed_at = now(),
      updated_at = now()
  WHERE module = 'works'
    AND question = 'Como sincronizo os registos feitos sem Internet?'
    AND is_published = true;

  GET DIAGNOSTICS _updated = ROW_COUNT;
  IF _updated <> 1 THEN
    RAISE EXCEPTION 'Expected to update exactly one published Works offline sync FAQ; updated %', _updated;
  END IF;

  UPDATE public.fkt_support_faq
  SET answer = 'No modo Escritório do FKT Works, a fila local permite criar e editar registos de visitas e ocorrências, além de guardar novas fotografias pendentes de envio. Dados de leitura previamente consultados — obra, visitas, ocorrências e acções — podem estar disponíveis em cache neste dispositivo durante, no máximo, 24 horas desde a sua gravação local. Isto não permite criar ou editar acções offline. Documentos, planeamento e formulários não devem ser considerados disponíveis para utilização offline. A consulta e visualização de fotografias já submetidas ao servidor exigem ligação à Internet. No modo Campo, o registo de visitas e ocorrências exige ligação à Internet; as fotografias associadas a esses registos podem ficar guardadas no dispositivo e aguardar sincronização. Só ficam submetidas depois de a ligação regressar, a autorização do workspace ser revalidada e o servidor confirmar a operação. Consulte o indicador de sincronização antes de considerar o trabalho concluído.',
      reviewed_at = now(),
      updated_at = now()
  WHERE module = 'works'
    AND question = 'O que fica disponível no FKT Works sem Internet?'
    AND is_published = true;

  GET DIAGNOSTICS _updated = ROW_COUNT;
  IF _updated <> 1 THEN
    RAISE EXCEPTION 'Expected to update exactly one published Works offline availability FAQ; updated %', _updated;
  END IF;
END;
$$;

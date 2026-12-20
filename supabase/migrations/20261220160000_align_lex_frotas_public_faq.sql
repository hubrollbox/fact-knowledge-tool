-- Align Lex and Frotas public FAQs with their current public availability states.
-- Keep planned scope distinct from operational availability; preserve review metadata.
BEGIN;

DO $$
DECLARE
  _updated integer;
BEGIN
  UPDATE public.fkt_support_faq
  SET
    is_published = CASE WHEN module = 'lex' THEN true ELSE is_published END,
    question = CASE question
      WHEN 'O que inclui o MVP do FKT Lex?' THEN 'O que inclui o FKT Lex?'
      WHEN 'O que é o FKT Fleet?' THEN 'O que é o FKT Frotas?'
      WHEN 'O FKT Frotas calcula automaticamente o lucro?' THEN
        'Não. O FKT Frotas não substitui contabilidade certificada nem permite determinar lucro líquido sem bases completas. Os dados económicos exigem registos completos e revisão humana. O módulo ainda não está disponível para utilização.'
      WHEN 'O FKT Fleet calcula automaticamente o lucro?' THEN 'O FKT Frotas calcula automaticamente o lucro?'
      WHEN 'O FKT Frotas já está disponível?' THEN
        'O FKT Frotas está em preparação. Não está disponível para utilização, contratação ou pedido de activação. A disponibilidade será anunciada quando o módulo cumprir os critérios aplicáveis.'
      WHEN 'O FKT Fleet já está disponível?' THEN 'O FKT Frotas já está disponível?'
      WHEN 'Que informação está prevista no FKT Frotas?' THEN
        'O âmbito previsto do FKT Frotas inclui activos, pessoas, afectações temporais, contratos e versões contratuais, eventos operacionais e manutenção. Estas áreas ainda não estão disponíveis para utilização.'
      WHEN 'Que informação posso gerir no FKT Fleet?' THEN 'Que informação está prevista no FKT Frotas?'
      WHEN 'O FKT Frotas tem GPS ou sincronização automática com plataformas?' THEN
        'Não. O âmbito actualmente definido não inclui rastreamento GPS, despacho, pagamentos automáticos nem sincronização automática com Uber, Bolt ou outras plataformas. O FKT Frotas ainda não está disponível para utilização.'
      WHEN 'O Fleet tem GPS ou sincronização automática com plataformas?' THEN 'O FKT Frotas tem GPS ou sincronização automática com plataformas?'
      ELSE question
    END,
    answer = CASE question
      WHEN 'O que inclui o MVP do FKT Lex?' THEN
        'O âmbito previsto do FKT Lex inclui dossiers, factos e evidências, análise FIRAC, documentos privados, prazos e diligências, cronologia e relatórios de trabalho. Inclui também cadastro reutilizável de clientes por workspace e pesquisa de potenciais correspondências para apreciação humana. O FKT Lex está em avaliação exclusivamente por convite e não está disponível para utilização operacional.'
      WHEN 'O que inclui o FKT Lex?' THEN
        'O âmbito previsto do FKT Lex inclui dossiers, factos e evidências, análise FIRAC, documentos privados, prazos e diligências, cronologia e relatórios de trabalho. Inclui também cadastro reutilizável de clientes por workspace e pesquisa de potenciais correspondências para apreciação humana. O FKT Lex está em avaliação exclusivamente por convite e não está disponível para utilização operacional.'
      WHEN 'Que âmbito está previsto no FKT Lex?' THEN
        'O âmbito previsto inclui dossiers de processo, intervenientes, factos com origem e data, documentos privados, fontes jurídicas, análise FIRAC por questão, prazos e diligências introduzidos pelo utilizador, cronologia e relatórios de trabalho. Inclui também cadastro reutilizável de clientes por workspace e pesquisa de potenciais correspondências para apreciação humana. Esta descrição não representa disponibilidade operacional: o FKT Lex está em avaliação exclusivamente por convite.'
      WHEN 'Como funciona a verificação de potenciais conflitos no FKT Lex?' THEN
        'O âmbito previsto contempla pesquisa de potenciais correspondências nos registos de clientes do mesmo workspace e registo de auditoria da consulta. Os resultados exigem apreciação humana: uma correspondência não determina automaticamente a existência de conflito e a ausência de correspondência não garante que não exista. Não está prevista pesquisa externa nem cruzamento entre workspaces. O FKT Lex está em avaliação exclusivamente por convite e não concede acesso operacional.'
      WHEN 'O FKT Lex já pode ser utilizado?' THEN
        'O FKT Lex está em avaliação exclusivamente por convite. Não existe pedido público de activação nem acesso operacional. Uma avaliação ou convite não concede acesso automaticamente; qualquer utilização futura dependerá de validação funcional e de segurança e de autorização específica.'
      WHEN 'O que é o FKT Fleet?' THEN
        'O FKT Frotas é um módulo especializado em preparação, pensado para organizar activos, pessoas, afectações, contratos, eventos operacionais e manutenção. Ainda não está disponível para utilização, contratação ou pedido de activação. A informação publicada descreve o âmbito previsto, não funcionalidades operacionais.'
      WHEN 'O que é o FKT Frotas?' THEN
        'O FKT Frotas é um módulo especializado em preparação, pensado para organizar activos, pessoas, afectações, contratos, eventos operacionais e manutenção. Ainda não está disponível para utilização, contratação ou pedido de activação. A informação publicada descreve o âmbito previsto, não funcionalidades operacionais.'
      WHEN 'Posso importar relatórios da Uber e da Bolt?' THEN
        'Não existe um formato de importação validado especificamente para relatórios Uber ou Bolt, nem sincronização automática ou ligação directa por API. O FKT Frotas ainda não está disponível para utilização; os formatos de importação serão comunicados quando estiverem validados.'
      WHEN 'O FKT Fleet calcula automaticamente o lucro?' THEN
        'Não. O FKT Frotas não substitui contabilidade certificada nem permite determinar lucro líquido sem bases completas. Os dados económicos exigem registos completos e revisão humana. O módulo ainda não está disponível para utilização.'
      WHEN 'O FKT Fleet já está disponível?' THEN
        'O FKT Frotas está em preparação. Não está disponível para utilização, contratação ou pedido de activação. A disponibilidade será anunciada quando o módulo cumprir os critérios aplicáveis.'
      WHEN 'Que informação posso gerir no FKT Fleet?' THEN
        'O âmbito previsto do FKT Frotas inclui activos, pessoas, afectações temporais, contratos e versões contratuais, eventos operacionais e manutenção. Estas áreas ainda não estão disponíveis para utilização.'
      WHEN 'Como funcionam os alertas de manutenção?' THEN
        'O âmbito previsto contempla planos por data, odómetro ou ambos. Os alertas por odómetro dependerão da leitura mais recente registada no histórico do activo; não estimam quilometragem futura. A funcionalidade ainda não está disponível.'
      WHEN 'Que eventos posso registar?' THEN
        'O âmbito previsto inclui manutenção, avarias, inspecções, abastecimentos, sinistros, limpeza e outros eventos. Quando disponível, o histórico será cronológico e append-only: os eventos não podem ser editados ou eliminados. A funcionalidade ainda não está disponível para utilização.'
      WHEN 'O custo dos eventos é visível a todos os utilizadores?' THEN
        'Quando o módulo estiver disponível, a consulta de custos dependerá das permissões económicas atribuídas no workspace. O registo de custos não constitui contabilidade certificada nem permite, por si só, determinar lucro líquido.'
      WHEN 'O Fleet tem GPS ou sincronização automática com plataformas?' THEN
        'Não. O âmbito actualmente definido não inclui rastreamento GPS, despacho, pagamentos automáticos nem sincronização automática com Uber, Bolt ou outras plataformas. O FKT Frotas ainda não está disponível para utilização.'
      ELSE answer
    END
  WHERE (module = 'lex' AND question IN (
      'O que inclui o MVP do FKT Lex?',
      'O que inclui o FKT Lex?',
      'Que âmbito está previsto no FKT Lex?',
      'Como funciona a verificação de potenciais conflitos no FKT Lex?',
      'O FKT Lex já pode ser utilizado?'
    ))
    OR (module = 'fleet' AND question IN (
      'O que é o FKT Fleet?',
      'O que é o FKT Frotas?',
      'Posso importar relatórios da Uber e da Bolt?',
      'O FKT Fleet calcula automaticamente o lucro?',
      'O FKT Frotas calcula automaticamente o lucro?',
      'O FKT Fleet já está disponível?',
      'O FKT Frotas já está disponível?',
      'Que informação posso gerir no FKT Fleet?',
      'Que informação está prevista no FKT Frotas?',
      'Como funcionam os alertas de manutenção?',
      'Que eventos posso registar?',
      'O custo dos eventos é visível a todos os utilizadores?',
      'O Fleet tem GPS ou sincronização automática com plataformas?',
      'O FKT Frotas tem GPS ou sincronização automática com plataformas?'
    ));

  GET DIAGNOSTICS _updated = ROW_COUNT;
  IF _updated <> 13 THEN
    RAISE EXCEPTION 'Expected to update exactly 13 Lex/Frotas FAQs; updated %', _updated;
  END IF;
END;
$$;

COMMIT;

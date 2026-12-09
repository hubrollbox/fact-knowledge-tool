-- Add verified Core workspace membership and invitation guidance.
-- The UI and Edge Function expose these actions in Gestão da organização.
BEGIN;

INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order)
SELECT 'core', v.category, v.question, v.answer, true, v.sort_order
FROM (VALUES
  (
    'Workspaces e equipa',
    'Qual é a diferença entre Owner, Editor e Viewer no workspace?',
    'O Owner é o titular do workspace e gere os membros e os convites, podendo atribuir os papéis Editor ou Viewer. O Editor pode criar e alterar informação nas áreas em que tem permissões, mas não gere membros nem a titularidade do workspace. O Viewer tem acesso de consulta e não pode efectuar operações de escrita. O Administrador Global administra a plataforma; não é um papel de workspace.',
    700
  ),
  (
    'Workspaces e equipa',
    'Como convido alguém para o workspace?',
    'O Owner ou o Administrador Global pode abrir «Gestão» > «Gestão da organização» e, na área «Equipa e permissões», introduzir o email da pessoa, escolher Editor ou Viewer e seleccionar «Convidar». O convite é enviado para esse endereço e é válido durante 7 dias. A pessoa convidada tem de iniciar sessão ou criar uma conta FKT com o mesmo endereço de email e aceitar o convite. Se o estado ficar «Pendente de envio», o serviço de email não conseguiu concluir a entrega; depois de estar configurado, utilize «Reenviar».',
    710
  ),
  (
    'Workspaces e equipa',
    'Como altero a permissão ou removo um membro do workspace?',
    'O Owner ou o Administrador Global pode abrir «Gestão» > «Gestão da organização» e consultar «Membros do workspace», na área «Equipa e permissões». Para alterar a permissão, escolha Editor ou Viewer no selector junto ao membro. Para retirar o acesso, seleccione «Remover» e confirme. O titular Owner não pode ser removido através desta operação.',
    720
  ),
  (
    'Workspaces e equipa',
    'O que faço se não receber o convite para o workspace?',
    'Confirme se o convite foi enviado para o endereço de email correcto e verifique as pastas de spam ou correio não solicitado. Peça ao Owner para consultar «Gestão» > «Gestão da organização» > «Convites». Se o estado for «Pendente de envio», o Owner ou o Administrador Global pode usar «Reenviar» depois de o serviço de email estar configurado. Se o convite enviado não chegar ou tiver sido usado um endereço incorrecto, o Owner pode revogar o convite pendente e criar outro para o endereço correcto. O convite expira ao fim de 7 dias.',
    730
  )
) AS v(category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.fkt_support_faq existing
  WHERE existing.module = 'core'
    AND existing.question = v.question
);

COMMIT;

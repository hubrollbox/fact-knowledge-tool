-- Verify Core FAQ follows the V1 access model and approved workspace roles.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(14);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Como configuro o meu primeiro workspace e escolho um módulo?'
      AND answer ILIKE '%workspace com o FKT Core%'
      AND answer ILIKE '%Criar espaço gratuito%'
      AND answer ILIKE '%activação é feita separadamente pelo Administrador Global%'
      AND answer ILIKE '%Administrador Global%'
  ),
  'workspace setup FAQ distinguishes free Core from separately authorised module access'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Como escolho ou altero o módulo activo?'
      AND answer ILIKE '%vários módulos activos em simultâneo%'
      AND answer ILIKE '%não existe um módulo exclusivo%'
      AND answer ILIKE '%Administrador Global%'
  ),
  'module navigation FAQ supports several active modules in one workspace'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Porque não consigo activar outro módulo?'
      AND answer ILIKE '%não é feita directamente pelos membros do workspace%'
      AND answer ILIKE '%autorização do Administrador Global%'
      AND answer ILIKE '%Ajuda e Suporte%'
  ),
  'module activation FAQ identifies the platform activation authority and support route'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Como abro ou activo um módulo?'
      AND answer ILIKE '%FKT Core é gratuito%'
      AND answer ILIKE '%página de cada módulo apresenta a informação disponível%'
      AND answer ILIKE '%não activa o módulo automaticamente%'
  ),
  'module navigation FAQ distinguishes catalogue information from workspace access'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Como estão organizadas as ferramentas do FKT?'
      AND answer ILIKE '%Owner%'
      AND answer ILIKE '%Editor%'
      AND answer ILIKE '%Viewer%'
      AND answer ILIKE '%Administrador Global%'
  ),
  'platform and workspace roles are distinguished'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Tenho acesso a vários workspaces. Como escolho onde trabalhar?'
      AND answer ILIKE '%Owner, Editor e Viewer%'
      AND answer ILIKE '%não altera as permissões%'
  ),
  'workspace selector FAQ explains role labels without conflating them'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Porque não vejo uma opção ou não consigo executar uma operação?'
      AND answer ILIKE '%O Owner gere os membros%'
      AND answer ILIKE '%O Administrador Global%'
      AND answer NOT ILIKE '%administrador do workspace%'
  ),
  'permissions FAQ uses the approved workspace and platform roles'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Quem pode criar ou alterar perguntas frequentes?'
      AND answer ILIKE '%Administrador Global%'
      AND answer ILIKE '%Owner, Editor e Viewer%'
      AND answer NOT ILIKE '%administradores dos espaços de trabalho%'
  ),
  'FAQ management permissions use the approved role names'
);


SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Qual é a diferença entre Owner, Editor e Viewer no workspace?'
      AND answer ILIKE '%O Owner é o titular%'
      AND answer ILIKE '%O Viewer tem acesso de consulta%'
      AND answer ILIKE '%O Administrador Global%'
  ),
  'workspace role FAQ describes Owner, Editor, Viewer and Global Admin'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Como convido alguém para o workspace?'
      AND answer ILIKE '%Gestão da organização%'
      AND answer ILIKE '%válido durante 7 dias%'
      AND answer ILIKE '%mesmo endereço de email%'
  ),
  'workspace invitation FAQ follows the implemented invitation flow'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Como altero a permissão ou removo um membro do workspace?'
      AND answer ILIKE '%Editor ou Viewer%'
      AND answer ILIKE '%titular Owner não pode ser removido%'
  ),
  'workspace member role change and removal FAQ matches the UI'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'O que faço se não receber o convite para o workspace?'
      AND answer ILIKE '%Pendente de envio%'
      AND answer ILIKE '%revogar o convite pendente%'
      AND answer ILIKE '%7 dias%'
  ),
  'workspace invitation recovery FAQ covers delivery and expiry states'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'O que devo fazer no primeiro acesso ao FKT?'
      AND answer ILIKE '%Criar espaço gratuito%'
      AND answer ILIKE '%não activa módulos especializados%'
      AND answer ILIKE '%Administrador Global%'
  ),
  'first access FAQ matches Core-only workspace creation and separate module activation'
);


SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core' AND is_published
      AND answer ILIKE '%num módulo de cada vez%'
  ),
  'published Core FAQ do not claim users work in one module at a time'
);

SELECT * FROM finish();
ROLLBACK;

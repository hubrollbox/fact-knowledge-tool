-- Regression coverage for the Works FAQ workflow alignment migration.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(9);

SELECT ok(
  (SELECT answer ILIKE '%permissão de escrita no workspace%'
          AND answer ILIKE '%autor do rascunho%'
          AND answer NOT ILIKE '%perfil profissional%Empreiteiro%'
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question='Quem pode criar uma medição ou registar execução?'
     AND is_published=false),
  'measurement creation and submission FAQ uses workspace authorization'
);

SELECT ok(
  (SELECT answer ILIKE '%apenas o seu registo enquanto estiver em rascunho%'
          AND answer ILIKE '%dados anteriores e os novos%'
          AND reviewed_at IS NULL
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question='Posso editar uma medição ou execução depois de a guardar?'
     AND is_published=false),
  'measurement draft FAQ documents author-only editing and remains unreviewed'
);

SELECT ok(
  (SELECT answer ILIKE '%reconciliação%não estão disponíveis nesta versão%'
          AND answer ILIKE '%não existe ainda um total físico reconciliado%'
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question='O que mostra o controlo de desvios?'
     AND is_published=false),
  'FAQ does not advertise unavailable measurement reconciliation'
);

SELECT ok(
  (SELECT answer ILIKE '%fotografias associadas a esses registos podem ficar guardadas no dispositivo%'
          AND answer ILIKE '%registo de visitas e ocorrências exige ligação à Internet%'
          AND reviewed_at IS NOT NULL
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question='O que fica disponível no FKT Works sem Internet?'),
  'published offline FAQ remains reviewed and distinguishes Campo photo queue from online creation'
);

SELECT ok(
  (SELECT answer ILIKE '%campo «Responsável»%' OR answer ILIKE '%texto livre%'
          AND answer ILIKE '%não atribui%'
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question='Como crio uma ação para acompanhar um problema?'
     AND is_published),
  'action creation FAQ distinguishes free-text responsible label from member assignment'
);

SELECT ok(
  (SELECT answer ILIKE '%owner%editor%'
          AND answer ILIKE '%permissão de escrita%'
          AND answer ILIKE '%Sem atribuição%'
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question='Como atribuo uma ação a um membro da equipa?'
     AND is_published),
  'action assignment FAQ describes eligible workspace roles and write permission'
);

SELECT ok(
  (SELECT is_published AND reviewed_at IS NOT NULL
          AND answer ILIKE '%fotografias associadas a uma visita ou ocorrência%'
          AND answer ILIKE '%autorização do workspace é revalidada%'
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question='Como sincronizo os registos feitos sem Internet?'),
  'offline sync FAQ is reviewed and documents Campo photo retry'
);

SELECT ok(
  (SELECT answer ILIKE '%proprietário do workspace%'
          AND answer ILIKE '%auto-designação não é permitida%'
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question='Como envio um orçamento para aprovação?'
     AND is_published=false),
  'budget submission FAQ describes workspace owner approver setup'
);

SELECT ok(
  (SELECT answer ILIKE '%apenas o proprietário do workspace ou o Administrador Global%'
          AND answer ILIKE '%permissão de edição%'
          AND answer ILIKE '%PDF A4%'
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question='Já posso registar a decomposição dos custos internos?'
     AND is_published=false),
  'internal costs FAQ documents profile management authority and editor requirement'
);

SELECT * FROM finish();
ROLLBACK;

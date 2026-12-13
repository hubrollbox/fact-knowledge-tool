#!/usr/bin/env bash
set -euo pipefail

: "${DB_URL:?DB_URL must point to the local Supabase test database}"

# Isolated fixture: author, submitter and approver are distinct actors.
psql "$DB_URL" --set ON_ERROR_STOP=1 <<'SQL'
INSERT INTO auth.users (id,aud,role,email,created_at,updated_at) VALUES
 ('a7490000-0000-4000-8000-000000000001','authenticated','authenticated','works-budget-concurrency-owner@example.test',now(),now()),
 ('a7490000-0000-4000-8000-000000000002','authenticated','authenticated','works-budget-concurrency-author@example.test',now(),now()),
 ('a7490000-0000-4000-8000-000000000003','authenticated','authenticated','works-budget-concurrency-submitter@example.test',now(),now()),
 ('a7490000-0000-4000-8000-000000000004','authenticated','authenticated','works-budget-concurrency-approver@example.test',now(),now());
UPDATE public.fkt_account_approvals
SET status='approved', reviewed_at=clock_timestamp(), reviewed_by=user_id,
    review_note='Aprovação da fixture de teste'
WHERE user_id IN (
  'a7490000-0000-4000-8000-000000000001',
  'a7490000-0000-4000-8000-000000000002',
  'a7490000-0000-4000-8000-000000000003',
  'a7490000-0000-4000-8000-000000000004'
);
INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b7490000-0000-4000-8000-000000000001','a7490000-0000-4000-8000-000000000001','obras','Works budget concurrency');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b7490000-0000-4000-8000-000000000001','obras',true,'a7490000-0000-4000-8000-000000000001');
INSERT INTO public.workspace_members (workspace_id,user_id,role) VALUES
 ('b7490000-0000-4000-8000-000000000001','a7490000-0000-4000-8000-000000000003','editor'),
 ('b7490000-0000-4000-8000-000000000001','a7490000-0000-4000-8000-000000000004','editor');
INSERT INTO public.obras (id,workspace_id,nome)
VALUES ('c7490000-0000-4000-8000-000000000001','b7490000-0000-4000-8000-000000000001','Obra concorrência orçamento');
INSERT INTO public.obras_taxas_iva (id,pais,regiao,codigo,designacao,taxa,vigente_desde,activa)
VALUES ('f7490000-0000-4000-8000-000000000001','PT','Continente','TEST-WORKS-CONCURRENCY','IVA teste concorrência',23,current_date - 1,true);
INSERT INTO public.obras_orcamentos (id,workspace_id,obra_id,titulo,created_by) VALUES
 ('d7490000-0000-4000-8000-000000000001','b7490000-0000-4000-8000-000000000001','c7490000-0000-4000-8000-000000000001','Orçamento decisão concorrente','a7490000-0000-4000-8000-000000000002'),
 ('d7490000-0000-4000-8000-000000000002','b7490000-0000-4000-8000-000000000001','c7490000-0000-4000-8000-000000000001','Orçamento submissão concorrente','a7490000-0000-4000-8000-000000000002');
INSERT INTO public.obras_orcamento_versoes
 (id,orcamento_id,workspace_id,obra_id,numero_versao,estado,modo_preco,taxa_iva_predefinida_id,titulo,created_by) VALUES
 ('e7490000-0000-4000-8000-000000000001','d7490000-0000-4000-8000-000000000001','b7490000-0000-4000-8000-000000000001','c7490000-0000-4000-8000-000000000001',1,'rascunho','sem_iva','f7490000-0000-4000-8000-000000000001','Orçamento decisão concorrente','a7490000-0000-4000-8000-000000000002'),
 ('e7490000-0000-4000-8000-000000000002','d7490000-0000-4000-8000-000000000002','b7490000-0000-4000-8000-000000000001','c7490000-0000-4000-8000-000000000001',1,'rascunho','sem_iva','f7490000-0000-4000-8000-000000000001','Orçamento submissão concorrente','a7490000-0000-4000-8000-000000000002');
UPDATE public.obras_orcamentos SET current_version_id='e7490000-0000-4000-8000-000000000001'
WHERE id='d7490000-0000-4000-8000-000000000001';
UPDATE public.obras_orcamentos SET current_version_id='e7490000-0000-4000-8000-000000000002'
WHERE id='d7490000-0000-4000-8000-000000000002';
SQL

# Assign an independent approver and submit the first draft using the real RPCs.
psql "$DB_URL" --set ON_ERROR_STOP=1 <<'SQL'
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7490000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a7490000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT public.works_assign_budget_approver(
 'b7490000-0000-4000-8000-000000000001','c7490000-0000-4000-8000-000000000001','a7490000-0000-4000-8000-000000000004'
);
COMMIT;
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7490000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a7490000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT public.works_submit_budget(
 'b7490000-0000-4000-8000-000000000001','c7490000-0000-4000-8000-000000000001','d7490000-0000-4000-8000-000000000001'
);
COMMIT;
SQL

# Two sessions submit the same second draft. Exactly one may transition it.
(
  psql "$DB_URL" --set ON_ERROR_STOP=1 <<'SQL'
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7490000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a7490000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT public.works_submit_budget(
 'b7490000-0000-4000-8000-000000000001','c7490000-0000-4000-8000-000000000001','d7490000-0000-4000-8000-000000000002'
);
SELECT pg_sleep(3);
COMMIT;
SQL
) >/tmp/works-budget-submit-first.log 2>&1 &
FIRST_PID=$!
sleep 0.5
set +e
psql "$DB_URL" --set ON_ERROR_STOP=1 <<'SQL' >/tmp/works-budget-submit-second.log 2>&1
\set VERBOSITY verbose
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7490000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a7490000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT public.works_submit_budget(
 'b7490000-0000-4000-8000-000000000001','c7490000-0000-4000-8000-000000000001','d7490000-0000-4000-8000-000000000002'
);
COMMIT;
SQL
SUBMIT_SECOND_STATUS=$?
set -e
wait "$FIRST_PID"
if [ "$SUBMIT_SECOND_STATUS" -eq 0 ]; then
  echo "Second concurrent budget submission unexpectedly succeeded."
  exit 1
fi
if ! grep -Eq '23514|23505' /tmp/works-budget-submit-second.log; then
  cat /tmp/works-budget-submit-second.log
  echo "Second submission failed for an unexpected reason."
  exit 1
fi

# Two sessions decide the same pending approval. Exactly one may decide it.
(
  psql "$DB_URL" --set ON_ERROR_STOP=1 <<'SQL'
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7490000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a7490000-0000-4000-8000-000000000004","role":"authenticated"}',true);
SELECT public.works_decide_budget(
 'b7490000-0000-4000-8000-000000000001','c7490000-0000-4000-8000-000000000001','d7490000-0000-4000-8000-000000000001','aprovado','Primeira decisão concorrente'
);
SELECT pg_sleep(3);
COMMIT;
SQL
) >/tmp/works-budget-decision-first.log 2>&1 &
FIRST_PID=$!
sleep 0.5
set +e
psql "$DB_URL" --set ON_ERROR_STOP=1 <<'SQL' >/tmp/works-budget-decision-second.log 2>&1
\set VERBOSITY verbose
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7490000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a7490000-0000-4000-8000-000000000004","role":"authenticated"}',true);
SELECT public.works_decide_budget(
 'b7490000-0000-4000-8000-000000000001','c7490000-0000-4000-8000-000000000001','d7490000-0000-4000-8000-000000000001','rejeitado','Segunda decisão concorrente'
);
COMMIT;
SQL
DECISION_SECOND_STATUS=$?
set -e
wait "$FIRST_PID"
if [ "$DECISION_SECOND_STATUS" -eq 0 ]; then
  echo "Second concurrent budget decision unexpectedly succeeded."
  exit 1
fi
if ! grep -q 'P0002' /tmp/works-budget-decision-second.log; then
  cat /tmp/works-budget-decision-second.log
  echo "Second decision failed for a reason other than the absence of a pending approval."
  exit 1
fi

# Verify one approval and one decision event per raced budget.
psql "$DB_URL" --set ON_ERROR_STOP=1 <<'SQL'
SELECT 1 / CASE WHEN
 (SELECT count(*) FROM public.obras_orcamento_aprovacoes
  WHERE orcamento_id='d7490000-0000-4000-8000-000000000002' AND estado='pendente') = 1
 AND
 (SELECT count(*) FROM public.obras_orcamento_aprovacoes
  WHERE orcamento_id='d7490000-0000-4000-8000-000000000001' AND estado='aprovado') = 1
 AND
 (SELECT count(*) FROM public.obras_orcamento_eventos
  WHERE orcamento_id='d7490000-0000-4000-8000-000000000001' AND tipo_evento='aprovado') = 1
THEN 1 ELSE 0 END;
SQL

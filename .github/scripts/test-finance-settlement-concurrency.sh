#!/usr/bin/env bash
set -euo pipefail

DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
USER_ID='f9500000-0000-4000-8000-000000000001'
WORKSPACE_ID='f9600000-0000-4000-8000-000000000001'
ACCOUNT_ID='f9700000-0000-4000-8000-000000000001'
ITEM_ID='f9800000-0000-4000-8000-000000000001'

# Isolated fixture: the workspace owner receives the normal owner capabilities.
psql "$DB_URL" --set ON_ERROR_STOP=1 <<'SQL'
INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES ('f9500000-0000-4000-8000-000000000001','authenticated','authenticated',
        'finance-settlement-concurrency@example.test','{}'::jsonb,now(),now());
INSERT INTO public.fkt_account_approvals
  (user_id,status,reviewed_at,reviewed_by,review_note)
VALUES ('f9500000-0000-4000-8000-000000000001','approved',now(),
        'f9500000-0000-4000-8000-000000000001','Finance concurrency CI');
INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('f9600000-0000-4000-8000-000000000001',
        'f9500000-0000-4000-8000-000000000001','obras','Finance settlement concurrency CI');
INSERT INTO public.finance_accounts
  (id,workspace_id,name,account_type,asset_code,opening_balance,created_by)
VALUES ('f9700000-0000-4000-8000-000000000001',
        'f9600000-0000-4000-8000-000000000001','Conta EUR','bank','EUR',0,
        'f9500000-0000-4000-8000-000000000001');
INSERT INTO public.finance_items
  (id,workspace_id,item_type,description,asset_code,amount,due_date,created_by)
VALUES ('f9800000-0000-4000-8000-000000000001',
        'f9600000-0000-4000-8000-000000000001','receivable',
        'Compromisso concorrente','EUR',100,current_date,
        'f9500000-0000-4000-8000-000000000001');
SQL

# The first session takes the item lock before calling the RPC, then holds the
# transaction open. The second RPC must wait, observe the first allocation,
# and reject a second 60 EUR settlement against a 100 EUR item.
(
  psql "$DB_URL" --set ON_ERROR_STOP=1 <<'SQL'
BEGIN;
SELECT set_config('request.jwt.claim.sub',
  'f9500000-0000-4000-8000-000000000001',true);
SELECT id FROM public.finance_items
WHERE id='f9800000-0000-4000-8000-000000000001'
FOR UPDATE;
SET LOCAL ROLE authenticated;
SELECT public.fkt_finance_settle_item(
  'f9600000-0000-4000-8000-000000000001',
  'f9800000-0000-4000-8000-000000000001',
  'f9700000-0000-4000-8000-000000000001',
  60,current_date,'Primeira liquidação concorrente'
);
SELECT pg_sleep(3);
COMMIT;
SQL
) >/tmp/finance-settlement-first.log 2>&1 &
FIRST_PID=$!
sleep 0.5

set +e
psql "$DB_URL" --set ON_ERROR_STOP=1 <<'SQL' >/tmp/finance-settlement-second.log 2>&1
\\set VERBOSITY verbose
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub',
  'f9500000-0000-4000-8000-000000000001',false);
SELECT public.fkt_finance_settle_item(
  'f9600000-0000-4000-8000-000000000001',
  'f9800000-0000-4000-8000-000000000001',
  'f9700000-0000-4000-8000-000000000001',
  60,current_date,'Segunda liquidação concorrente'
);
SQL
SECOND_STATUS=$?
set -e
wait "$FIRST_PID"

if [ "$SECOND_STATUS" -eq 0 ]; then
  echo "Second concurrent settlement unexpectedly succeeded."
  exit 1
fi
if ! grep -q '22023' /tmp/finance-settlement-second.log; then
  cat /tmp/finance-settlement-second.log
  echo "Second settlement failed for a reason other than the over-settlement guard."
  exit 1
fi

psql "$DB_URL" --set ON_ERROR_STOP=1 <<'SQL'
SELECT 1 / CASE
  WHEN (SELECT COALESCE(sum(amount),0)
        FROM public.finance_allocations
        WHERE item_id='f9800000-0000-4000-8000-000000000001') = 60
  THEN 1 ELSE 0
END;
SQL

echo "Finance concurrent settlement guard passed: only one 60 EUR allocation was committed."

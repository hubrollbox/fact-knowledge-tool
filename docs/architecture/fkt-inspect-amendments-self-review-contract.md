# FKT Inspect — contrato de adendas e auto-revisão

**Estado actualizado em 03/12/2026: backend de adendas e interface de cadeia/emissão estão integrados na main (PR #444 e correcção #445). A emissão de relatórios PDF está em implementação separada; consultar `fkt-inspect-audit-report-generation-contract.md`. Este documento não autoriza alterações na Supabase remota.**

Este contrato complementa a execução de auditorias da #161 e deve ser revisto em conjunto com #158, com o modelo relacional, a matriz RLS e a migração actual de submissões. A implementação só avança depois de a revisão de segurança de #158 aprovar as políticas, funções privilegiadas e testes por actor. Não alterar a Supabase remota sem autorização explícita.

## 1. Estado actual verificado

A migração `20261202120000_fkt_inspect_audit_submission_snapshots.sql` já cria `inspect_audit_submissions` com:

- snapshot JSONB, versão do schema, hash SHA-256, actor e instante;
- número sequencial com UNIQUE(audit_id, submission_number);
- FK composta para auditoria, organização e estabelecimento;
- trigger que rejeita UPDATE e DELETE;
- SELECT interno condicionado a gestão ou atribuição activa;
- RPC `private.inspect_submit_audit(uuid)`, que bloqueia a linha da auditoria, só aceita estado `approved`, cria o número 1, regista evento e muda a auditoria para `submitted` na mesma transacção.

A RPC de submissão original continua a rejeitar uma segunda submissão original. A PR #414 acrescentou `submission_kind`, predecessor, motivo, itens tipados e eventos append-only, bem como `inspect_amend_audit_submission(uuid,uuid,text,jsonb)`. A RPC bloqueia a auditoria, compara o predecessor esperado, cria a nova submissão numerada, aplica as alterações ao snapshot efectivo, calcula SHA-256 e grava itens/evento na mesma transacção. As submissões anteriores não são alteradas.

A transição `in_review -> approved` exige atribuição `reviewer`. O fluxo normal separa auditor e reviewer, mas não existe ainda uma configuração de auto-revisão nem um evento próprio para registar a excepção.

## 2. Princípios obrigatórios

1. Uma submissão já emitida nunca é alterada nem apagada.
2. Uma adenda é um novo registo imutável, com identidade, número, instante, actor, motivo, snapshot completo e hash próprios.
3. A cadeia de submissões de uma auditoria é linear: cada adenda aponta para a submissão imediatamente anterior. Não são permitidas bifurcações.
4. A submissão anterior mantém-se consultável e verificável; a adenda não a substitui nem altera o seu conteúdo.
5. O snapshot da adenda é auto-suficiente e representa o estado efectivo após as correcções descritas. Deve incluir o snapshot-base anterior e um conjunto explícito de alterações.
6. A auto-revisão é desactivada por defeito, activada de forma explícita antes do início da execução e nunca inferida apenas da dimensão da equipa.
7. A autorização é sempre validada na BD/RPC com `auth.uid()`; a UI não é autoridade.

## 3. Modelo de adendas

### 3.1. Extensão proposta a `inspect_audit_submissions`

Acrescentar, por migração nova:

| Campo | Tipo | Regra |
|---|---|---|
| `submission_kind` | text | `original` ou `amendment`; submissões existentes passam a `original` |
| `previous_submission_id` | uuid nullable | Nulo na original; FK composta para submissão anterior da mesma auditoria e organização |
| `amendment_reason` | text nullable | Obrigatório em adenda, 3–2000 caracteres; nulo na original |

Constraints/índices:

- manter UNIQUE(audit_id, submission_number);
- uma única submissão original por auditoria;
- FK composta `(previous_submission_id, audit_id, inspect_organisation_id)` para impedir predecessor de outra auditoria/organização;
- impedir auto-referência;
- índice único parcial que impeça mais de uma adenda filha do mesmo predecessor;
- não permitir que uma adenda tenha predecessor nulo, nem que uma original tenha predecessor/motivo;
- ON DELETE RESTRICT em todas as relações históricas.

A cadeia fica assim: original #1 → adenda #2 → adenda #3. A RPC só aceita como predecessor esperado a submissão mais recente da auditoria.

### 3.2. Conteúdo corrigido sem reescrever a origem

Não reabrir a auditoria nem permitir UPDATE aos resultados, medições ou evidências que serviram a submissão anterior.

Criar uma tabela append-only `inspect_audit_submission_amendment_items` para as alterações da adenda. Campos mínimos:

- `id`, `inspect_organisation_id`, `audit_id`, `submission_id`;
- `criterion_id` nullable quando a alteração não se aplica a um critério;
- `item_kind` controlado por CHECK (por exemplo, correcção de resultado, esclarecimento, referência a evidência adicional);
- `previous_value` JSONB e `amended_value` JSONB, ambos snapshots de conteúdo e nunca referências de autorização;
- `reason` obrigatório por item;
- `created_at` e `created_by` derivados no servidor.

As FKs compostas devem garantir que a submissão, auditoria, organização e critério pertencem ao mesmo âmbito/versão. Não aceitar IDs polimórficos sem FK real. Sem UPDATE/DELETE e sem escrita directa pelo cliente: criação apenas pela RPC de adenda. A RPC valida os tipos de item e os campos permitidos para cada tipo.

O snapshot da adenda deve conter: versão do schema; identidade e âmbito da auditoria; identificador, número e hash da submissão anterior; snapshot efectivo completo da submissão anterior; lista ordenada de itens de adenda; representação efectiva resultante; referências de evidência autorizadas (metadados, nunca paths privados); actor, instante e motivo global. A submissão anterior permanece integralmente consultável como registo separado; não se deve incorporar recursivamente o wrapper de todas as adendas anteriores, para evitar crescimento exponencial. Excluir notas internas, tokens, paths Storage e dados fora da publicação autorizada.

### 3.3. RPC e transacção

A RPC `inspect_amend_audit_submission` está implementada em `main` como wrapper público SECURITY INVOKER e implementação privada SECURITY DEFINER, com `search_path = ''`, grants mínimos e actor derivado de `auth.uid()`.

A operação:

1. Exigir sessão autenticada e motivo global válido.
2. Bloquear a linha `inspect_audits` com `FOR UPDATE`.
3. Confirmar que a auditoria está em `submitted` ou `closed`; não alterar o estado da auditoria.
4. Revalidar que o actor é owner/admin autorizado a emitir submissões e tem acesso ao âmbito da auditoria. Não conceder esse direito a auditor/reviewer apenas por atribuição operacional.
5. Ler a submissão mais recente e comparar com `expected_previous_submission_id` enviado pelo cliente. Se divergir, abortar com erro de conflito; o cliente deve recarregar e reconciliar, nunca repetir silenciosamente.
6. Validar que cada item respeita o schema permitido, que os critérios/evidências pertencem à mesma auditoria/versão e que não existem itens duplicados incompatíveis.
7. Calcular `submission_number = latest + 1` dentro da transacção, mantendo UNIQUE como última barreira.
8. Construir snapshot completo e canónico, calcular SHA-256 no servidor e inserir a nova submissão e itens.
9. Registar evento append-only de adenda com predecessor, nova submissão, actor, instante, motivo e transaction_id.
10. Confirmar tudo numa única transacção; qualquer falha reverte submissão, itens e evento.

Não usar MAX+1 sem lock da auditoria. Não confiar apenas no índice UNIQUE: o lock e o predecessor esperado também detectam uma edição concorrente desactualizada.

### 3.4. Relatórios

Cada PDF/relatório emitido referencia uma submissão concreta por FK. O relatório original nunca é substituído. O PDF de uma adenda é gerado exclusivamente do snapshot da adenda e identifica claramente o número e a submissão anterior. A projecção externa/publicação é acto separado e referencia a submissão concreta; não expor automaticamente adendas a todos os destinatários sem revalidar permissões e âmbito da publicação.

## 4. Auto-revisão controlada

### 4.1. Política por auditoria

A eventual excepção deve ser configurada por auditoria, não como preferência global silenciosa:

- `self_review_enabled` boolean NOT NULL DEFAULT false;
- `self_review_enabled_at`, `self_review_enabled_by` e `self_review_reason` obrigatórios quando activa;
- activação apenas por Core owner/admin autorizado, antes da primeira transição `draft -> in_progress`;
- depois do início da execução, a política fica bloqueada. Não pode ser activada retroactivamente nem alterada para contornar uma aprovação recusada;
- desactivada por defeito em todas as auditorias existentes.

**Limite do modelo actual:** `inspect_audit_assignments` tem uma restrição única por `(audit_id,user_id)`, pelo que cada pessoa só pode ter uma função na auditoria. O modelo não representa atribuições simultâneas de auditor e reviewer. Sem controlo adicional, a alteração da função de auditor para reviewer depois do início permitiria contornar a separação de funções. A migração `20261203002100_fkt_inspect_assignment_role_separation.sql` impede essa alteração depois de a auditoria sair de `draft`. Até existir um modelo explícito e auditado de excepção, a auto-revisão fica bloqueada no MVP; não há actualmente uma opção de auto-revisão activa.

A futura excepção não deve ser feita por UPDATE directo. Uma RPC de configuração terá de validar actor/estado, actualizar a configuração e criar evento append-only na mesma transacção. Se a configuração for desactivada antes do início, preservar o evento de activação/desactivação no histórico.

### 4.2. Condição de aprovação

Na transição `in_review -> approved`:

- exigir sempre atribuição reviewer activa;
- se o actor que aprova não tiver também atribuição auditor activa na mesma auditoria, aplicar a regra normal;
- se o actor tiver simultaneamente atribuição auditor e reviewer activa, recusar por defeito;
- só permitir a excepção se `self_review_enabled = true`, activada antes do início da execução;
- exigir motivo específico da auto-revisão (3–2000 caracteres), não reutilizar motivo vazio ou texto genérico;
- inserir evento append-only `self_review_approved` com actor, atribuição auditor, atribuição reviewer, configuração que autorizou a excepção, motivo, instante e transaction_id, na mesma transacção da aprovação;
- se qualquer validação ou inserção de evento falhar, a aprovação falha integralmente.

Não basta o utilizador ter papel Core owner/admin. A auto-revisão é uma excepção de segregação de funções, não uma consequência de privilégios de gestão.

### 4.3. Limites

- A configuração não altera retroactivamente auditorias já iniciadas.
- Não permitir que um owner/admin aprove sem atribuição reviewer.
- Não permitir que um reviewer sem atribuição activa aprove.
- Não permitir que uma atribuição expirada/revogada suporte a excepção.
- A auto-revisão não elimina o registo da excepção nem a identifica como revisão independente nos relatórios.

## 5. RLS, privilégios e histórico

- Submissões e itens de adenda: SELECT limitado à gestão autorizada e às atribuições internas activas aplicáveis; sem INSERT/UPDATE/DELETE directos para authenticated.
- Eventos de adenda e auto-revisão: SELECT no mesmo âmbito; INSERT apenas pelas RPCs; sem UPDATE/DELETE.
- Configuração de auto-revisão: SELECT conforme âmbito interno da auditoria; escrita apenas pela RPC de configuração.
- Externos: sem acesso directo às tabelas internas. Acesso apenas por projecção/publicação explícita ligada à submissão concreta e permissões activas.
- Funções privilegiadas: `search_path = ''`, `auth.uid()`, validação de organização/estabelecimento/auditoria/atribuições/estado, REVOKE de PUBLIC/anon, EXECUTE mínimo e testes de abuso.
- O evento e a alteração de estado/configuração/submissão têm de ser atómicos.

A aprovação de #158 exige revisão de cada policy, GRANT e função SECURITY DEFINER relevante; a mera existência de RLS não é prova de autorização correcta.

## 6. Testes de integridade e concorrência

### 6.1. Imutabilidade e integridade referencial

1. UPDATE e DELETE da submissão original são recusados por authenticated e por qualquer caminho público.
2. UPDATE e DELETE dos itens/eventos de adenda são recusados.
3. Adenda sem predecessor, sem motivo ou com motivo fora do limite é recusada.
4. Predecessor de outra auditoria/organização/estabelecimento é recusado por FK/validação.
5. Auto-referência, ciclo e duas adendas filhas do mesmo predecessor são recusados.
6. Número repetido é recusado pela constraint única.
7. Hash SHA-256 corresponde exactamente ao snapshot persistido da adenda.
8. Snapshot contém predecessor, delta e estado efectivo; não contém notas internas, tokens ou paths privados.
9. Falha a meio da RPC não deixa submissão, itens ou evento parciais.
10. Auditoria original e todas as submissões anteriores mantêm IDs, hashes e conteúdo inalterados.
11. Relatório de cada versão mantém FK e hash para a submissão exacta.

### 6.2. Auto-revisão e autorização por actor

1. Default false e actor não autorizado não consegue activar a excepção.
2. Activação sem motivo, depois de `in_progress`, ou por editor/viewer é recusada.
3. Auditor diferente do reviewer: aprovação normal permitida.
4. Mesmo actor auditor+reviewer com flag false: aprovação recusada.
5. Mesmo actor com flag true e evento/configuração anteriores ao início: aprovação permitida e evento de auto-revisão obrigatório.
6. Atribuição reviewer revogada/expirada: aprovação recusada mesmo com flag true.
7. Owner/admin sem atribuição reviewer: aprovação recusada.
8. Tentativa de alterar flag/actor/data/motivo directamente: recusada.
9. A transição aprovada e o evento de auto-revisão são atómicos.
10. Dois actores com claims JWT distintos não conseguem usar a configuração de outra auditoria/organização.

### 6.3. Concorrência real

Os testes unitários pgTAP devem cobrir constraints e rollback. A concorrência entre transacções exige teste multi-sessão (por exemplo, script de integração com duas ligações PostgreSQL ou `dblink` se disponível no ambiente de CI); não simular concorrência sequencial dentro de uma única transacção e chamar-lhe teste concorrente.

Cenários mínimos:

- duas sessões tentam emitir a primeira submissão: exactamente uma vence; a outra recebe conflito/estado inválido; só existe um número 1;
- duas sessões tentam adendar a mesma submissão anterior: uma vence; a outra detecta predecessor desactualizado e não cria registos;
- duas sessões tentam criar adendas consecutivas: números 2 e 3, sem duplicados nem bifurcação;
- concorrência entre adenda e emissão de relatório: o relatório fica ligado a uma submissão concreta e não lê dados parciais;
- duas sessões tentam aprovar em auto-revisão: só uma transição/evento é criado.

A prova deve consultar contagens, sequência, predecessor, hashes e eventos após commit de ambas as sessões.

## 7. Sequência de implementação

1. Fechar #158: rever matriz RLS/Storage, funções SECURITY DEFINER, grants e testes JWT por perfil; reconciliar as migrações locais/remotas.
2. Aprovar este contrato e actualizar o ERD/dicionário físico.
3. Criar migração local pequena para a extensão de submissões/adendas e testes pgTAP.
4. Criar migração separada para configuração/eventos de auto-revisão e testes pgTAP.
5. Executar rebuild integral, testes de integridade, testes multi-sessão e CI.
6. Rever diff, políticas e funções privilegiadas.
7. Só depois de aprovação explícita, planear qualquer aplicação na única Supabase remota.

**Estado final desta proposta:** desenho especificado; DDL, RPCs, testes e runtime ainda não implementados nem validados.

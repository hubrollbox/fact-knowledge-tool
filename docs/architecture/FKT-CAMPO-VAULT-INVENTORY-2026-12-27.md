# FKT Campo — inventário do Cofre e contratos de ficheiros

**Data:** 27/12/2026  
**Base:** `main` em `c244306c3e2d7586000d5e53cc3969c65fa47e64`; leitura directa da BD Supabase oficial `gllrqrqonwuacjxbtgnp`.  
**Âmbito:** inventário técnico inicial para a issue #1108. Não constitui validação ponta a ponta nem autorização para activar fluxos móveis.

## 1. Buckets observados na Supabase

Consulta read-only a `storage.buckets`: os 10 buckets abaixo estão privados (`public=false`).

| Bucket | Limite configurado | Tipos permitidos |
|---|---:|---|
| `documentos` | Sem limite definido no bucket | Sem lista definida |
| `fkt-finance-documents` | 10 MiB | PDF, JPEG, PNG, WebP |
| `fkt-perito-evidence` | 10 MiB | JPEG, PNG, WebP, PDF |
| `fkt-support-attachments` | 10 MiB | PDF, JPEG, PNG, WebP, texto |
| `fkt-vault-quarantine` | 25 MiB | PDF, JPEG, PNG, WebP, texto, DOCX, XLSX, PPTX |
| `inspect-evidencias` | 10 MiB | PDF, JPEG, PNG |
| `inspect-relatorios` | 20 MiB | PDF |
| `obras-acoes-anexos` | 25 MiB | PDF, DOCX, XLSX, PPTX, texto, JPEG, PNG |
| `obras-documentos` | 25 MiB | PDF, formatos Office, texto, JPEG, PNG |
| `obras-fotos` | 20 MiB | JPEG, PNG, WebP |

Os limites do bucket não substituem a validação de cada Edge Function. Exemplo: os uploads Inspect/Perito/Finance aplicam limites próprios de 10 MiB; Works documentos/acções aplicam 25 MiB; Works fotografias 20 MiB.

## 2. Fluxos de upload identificados no código

Os seguintes endpoints validam sessão com `auth.getUser`, verificam o acesso à conta e executam autorização contextual/RPC antes de escrever. Os fluxos indicados usam quarentena e `scanWithAntimalware`; a promoção só deve ocorrer após estado `clean`.

| Origem | Edge Function | Bucket final | Autorização contextual |
|---|---|---|---|
| Works — documentos | `upload-works-document` | `obras-documentos` | Obra/workspace e `fkt_vault_can_upload_works_document`; registo e conclusão por RPC do Cofre |
| Works — fotografias | `upload-works-photo` | `obras-fotos` | Visita/ocorrência/acção e `fkt_vault_can_upload_works_photo` |
| Works — anexos de acção | `upload-works-action-attachment` | `obras-acoes-anexos` | Acção e autorização Works; preserva ligação à versão documental |
| Inspect — evidência | `upload-inspect-record-evidence` | `inspect-evidencias` | RPC específica para evidência de registo ou auditoria |
| Perito — evidência | `upload-perito-evidence` | `fkt-perito-evidence` | `fkt_vault_can_upload_perito_evidence` |
| Lex — documentos | `upload-lex-document` | `documentos` | `fkt_vault_can_upload_lex_document` |
| Finanças — documentos | `upload-finance-document` | `fkt-finance-documents` | `fkt_vault_can_upload_finance_document` |
| Dossiers legado | `upload-dossier-document` | `documentos` | Fluxo legado; não assumir equivalência com Lex |
| Suporte — anexos | `upload-support-attachment` | `fkt-support-attachments` | Titularidade do ticket |

O endpoint de leitura comum `fkt-vault-read` valida a sessão, autorização por RPC, descarrega internamente o objecto e compara tamanho/hash SHA-256 antes de devolver bytes com `Cache-Control: private, no-store`. Não devolve URL assinada ao cliente.

O relatório PDF de auditoria Inspect usa `download-inspect-audit-report`: revalida a atribuição/permissão em cada pedido e confirma dimensão e SHA-256 antes de devolver o PDF.

## 3. Políticas Storage observadas na produção

Consulta read-only a `pg_policies` para `storage.objects` e `storage.buckets`:

- `fkt-vault-quarantine`: policy restritiva impede acesso de `anon` e `authenticated` a todas as operações.
- Upload directo autenticado está explicitamente negado (`WITH CHECK false`) em vários buckets protegidos: Finance, Perito, Suporte, Lex, Works documentos e dossiers.
- Inspect evidências, Works documentos, Works acções, Works fotografias, Lex, Finance e Perito têm políticas de leitura condicionadas por metadados associados e autorização contextual.
- Finance distingue `view_documents` e `manage_documents`.
- Works fotografias exclui metadados removidos (`removed_at IS NULL`) da leitura; a remoção é lógica.
- O bucket `documentos` ainda tem políticas separadas para o percurso legado de duas pastas e Lex de três pastas. Não os tratar como um único contrato.

A consulta de políticas é uma fotografia do estado actual da BD; não substitui testes com sessões de Owner, Editor, Viewer e utilizador de outro workspace.

## 4. Lacunas confirmadas

- A leitura de evidência operacional Inspect usa `download-inspect-record-evidence`. A leitura de fotografias Works em `useFotosObra.ts` e `RelatorioDiario.tsx` usa `download-works-photo`; o segundo consumidor foi corrigido no commit `dbb8a8d`. Estes percursos invocam Edge Functions, não descarregam directamente do Storage nem recebem URLs assinadas reutilizáveis.
- A pré-visualização de desenhos técnicos em `PlantasObra.tsx` continua a usar `storage.from('obras-documentos').download(...)` com a sessão autenticada. A policy `obras_documentos_storage_select` (migration `20261217220000_require_registered_works_document_version_for_storage_reads.sql`) exige leitura autorizada no workspace, módulo Obras activo, obra pertencente ao workspace e versão documental registada. É uma leitura directa protegida por RLS, não uma URL assinada; não foi substituída por endpoint dedicado porque não foi identificado um defeito de autorização que justificasse criar outro percurso.
- As duas Edge Functions de download foram confirmadas ACTIVE na Supabase oficial em 27/12/2026; o estado ACTIVE não substitui testes autenticados de revogação e isolamento.
- O upload Lex actual (`useDocumentos.ts`) já invoca `upload-lex-document`; a consulta do hook devolve metadados sem implementar leitura/download do binário. Não classificar este upload como directo.
- O carregamento de dossiers (`DocumentosTab.tsx`) invoca `upload-dossier-document`; a remoção invoca `delete-dossier-document`, sem remoção directa do objecto pelo cliente. A função `delete-dossier-document` foi posteriormente confirmada como ACTIVE v1 na Supabase oficial em 28/12/2026; continua sem teste autenticado documentado, pelo que a publicação não comprova a autorização e remoção ponta a ponta.
- A fila Works offline (`useWorksOfflineQueue.ts`) sincroniza fotografias através de `upload-works-photo`; a captura pendente local é um fluxo separado e não equivale a leitura de fotografias já submetidas. O ecrã Campo Android exige ligação à Internet para submeter fotografias.
- O desenho histórico de fotografias Works documenta URLs assinadas com validade de 300 segundos. Os consumidores actualmente identificados usam `download-works-photo`, que não emite URLs assinadas; a limitação histórica aplica-se apenas a URLs já emitidas por percursos antigos, não ao novo endpoint.
- Não existe política de retenção/purga física aprovada para todos os buckets.
- O scanner/gateway não está comprovado em operação ponta a ponta. A configuração ausente/inválida deve manter os uploads bloqueados; não se pode declarar o Cofre operacional.
- Não foi executado teste autenticado de upload, preview, download, revogação ou continuidade Campo/Escritório nesta actividade. O download por Edge Function está publicado, mas ainda carece de prova E2E com sessões e workspaces distintos.

## 5. Decisão para FKT Campo

O Campo não deve criar um cliente genérico de Storage nem reutilizar paths/URLs assinados. Deve invocar apenas os endpoints/RPCs específicos já existentes, depois de o contrato de cada origem ser validado. Até ao gate antimalware e aos testes E2E, manter bloqueados os fluxos de upload/descarga de produção.

## 6. Referências

- `docs/architecture/fkt-core-document-vault.md`
- `docs/privacy/FKT-WORKS-PHOTO-REMOVAL-AND-PRESERVATION-DESIGN.md`
- `supabase/functions/fkt-vault-read/index.ts`
- `supabase/functions/upload-works-document/index.ts`
- `supabase/functions/upload-works-photo/index.ts`
- `supabase/functions/upload-works-action-attachment/index.ts`
- `supabase/functions/upload-inspect-record-evidence/index.ts`
- `supabase/functions/upload-perito-evidence/index.ts`
- `supabase/functions/upload-lex-document/index.ts`
- `supabase/functions/upload-finance-document/index.ts`
- `supabase/functions/upload-dossier-document/index.ts`
- `supabase/functions/upload-support-attachment/index.ts`
- `supabase/functions/download-inspect-record-evidence/index.ts`
- `supabase/functions/download-inspect-audit-report/index.ts`


## 7. Actualização — 28/12/2026

- Corrigida a lacuna documental identificada na secção 4: a leitura de evidência operacional Inspect já usa `download-inspect-record-evidence` no cliente; a função aplica RLS na consulta de metadados antes do download administrativo. Código consultado em `main` e estado ACTIVE registado na issue #1108.
- Esta actualização não valida downloads autenticados, revogação, isolamento entre workspaces nem o pipeline de upload antimalware. O upload continua fail-closed quando o gateway/scanner não está configurado.


## 8. Actualização — reconciliação de consumidores em 28/12/2026

Leitura dos consumidores e funções na `main`:

| Origem | Upload | Leitura/download | Remoção |
|---|---|---|---|
| Works — fotografias | `upload-works-photo` | `download-works-photo` | RPC de remoção lógica Owner-only; o binário não é apagado |
| Inspect — evidência operacional | `upload-inspect-record-evidence` | `download-inspect-record-evidence` | Não foi confirmado contrato de remoção nesta passagem |
| Inspect — relatório de auditoria | Gerado por `generate-inspect-audit-report` | `download-inspect-audit-report` | Ciclo de vida de artefacto gerado; não tratar como upload |
| Cofre — leitura documental comum | Não é endpoint de upload | `fkt-vault-read` | Conforme RPC/contrato de origem |
| Dossiers antigos | `upload-dossier-document` | Leitura com sessão autenticada e RLS (`openPrivateStorageFile`) | `delete-dossier-document`; ACTIVE v1 confirmado na Supabase oficial em 28/12/2026, ainda sem teste autenticado |

- Corrigida a afirmação antiga de que Inspect e Works ainda descarregavam directamente do Storage: os hooks/componentes actuais invocam as respectivas Edge Functions.
- `download-inspect-record-evidence`, `download-works-photo` e `fkt-vault-read` foram registadas como ACTIVE na Supabase oficial nas verificações da issue #1108. Não foi inferida a existência/configuração das secrets antimalware.
- O upload continua bloqueado por fail-closed quando o gateway/scanner não está configurado. Não activar uploads Campo nem declarar o Cofre operacional com base apenas na publicação das funções.
- Não foram executados nesta reconciliação uploads, downloads autenticados, testes de revogação, isolamento cross-workspace ou continuidade Campo/Escritório.


## 9. Correcção — dossiers antigos e relatórios Inspect (28/12/2026)

- O cliente de dossiers antigos já não remove objectos directamente do Storage. Invoca `delete-dossier-document`; a função está no repositório, mas a publicação remota e o teste autenticado continuam por confirmar.
- A descarga do relatório PDF de auditoria Inspect é feita por `download-inspect-audit-report`, que revalida sessão e autorização da submissão, confirma dimensão e SHA-256 e devolve os bytes sem URL reutilizável.
- Os anexos de evidência de auditoria também usam uma função de servidor dedicada: `InspectAudits.tsx` invoca `download-inspect-audit-evidence`. A função valida o token e o estado da conta, consulta metadados sob RLS (gestor ou atribuição activa `auditor`/`reviewer`/`observer`), descarrega depois com service role e confirma a dimensão antes de devolver os bytes com `private, no-store`. Não devolve URL reutilizável; não confirma SHA-256.
- Não foram executados nesta actualização testes autenticados, de revogação ou de isolamento entre workspaces.


## 10. Reconciliação de leitura Works e Perito (28/12/2026)

- Documentos Works: os componentes de consulta identificados usam `openPrivateStorageFile` com sessão autenticada e RLS; não foi observado URL assinado reutilizável.
- Fotografias Works: o carregamento passa por `upload-works-photo`; a leitura usa `download-works-photo`, que revalida sessão e autorização antes de descarregar o objecto. A remoção lógica exclui a fotografia da leitura através de `removed_at IS NULL`.
- Evidência Perito: o carregamento passa por `upload-perito-evidence`, com autorização da observação, quarentena, SHA-256 e promoção apenas após análise limpa. Os ecrãs Campo e Escritório abrem os ficheiros através de `openPrivateStorageFile`, usando sessão autenticada e RLS.
- O helper de leitura usa `storage.download` e URL de objecto local revogado ao sair da página; não emite URL Storage assinada reutilizável.
- **Limpeza Perito:** as migrations `20261203001600_fkt_perito_orphan_evidence_cleanup.sql` e `20261210100500_fkt_perito_field_evidence_cleanup.sql` definem `DELETE` Storage apenas para objectos ainda não registados em `perito_evidence`, com módulo activo e autorização de membro com escrita ou técnico atribuído. A evidência registada permanece imutável por esta via. A aplicação remota das migrations e o teste autenticado desta política não foram confirmados.
- **Fotografias Works:** `works_remove_photo` executa remoção lógica auditada (autor, data e motivo); não elimina o objecto Storage. A policy de leitura deixa de permitir a fotografia removida. A migration documenta que não existe policy autenticada de eliminação física para `obras-fotos`.
- **Documentos Works:** a policy `DELETE` de `obras-documentos` abrange apenas objectos órfãos sem versão referenciada. Não é uma rotina automática de purga. Para anexos de acção não foi identificada eliminação directa autenticada.
- Não foi comprovada política de retenção ou purga automática para evidência Perito registada, fotografias removidas, documentos referenciados ou anexos de acção.
- Não foram executados testes autenticados de revogação, isolamento entre workspaces ou eliminação nesta actualização.


## 11. Correcção — anexos de evidência das auditorias Inspect (28/12/2026)

- O cliente `src/modules/inspect/pages/InspectAudits.tsx` invoca `download-inspect-audit-evidence` para descarregar anexos de auditoria. Não faz leitura directa do bucket no browser.
- A função valida explicitamente o Bearer token com `auth.getUser`, confirma o estado de acesso à conta e consulta `inspect_audit_evidence` com o JWT do utilizador. A policy SELECT permite ao gestor da auditoria ou a utilizador com atribuição activa `auditor`, `reviewer` ou `observer`; o gate restritivo do módulo Inspect também se aplica.
- Só após a consulta autorizada a função usa a service role para descarregar do bucket privado. Confirma que a dimensão do ficheiro corresponde aos metadados e responde com `private, no-store`, sem URL Storage reutilizável.
- A função está ACTIVE na Supabase oficial, versão 1. A listagem remota indica `verify_jwt=false`; a função, contudo, executa a sua própria validação obrigatória do token com `auth.getUser`. Não confundir o estado ACTIVE com prova de teste autenticado.
- Não foram executados nesta passagem testes com sessões reais, revogação de atribuição, isolamento entre workspaces ou integridade por checksum (a função verifica dimensão, não SHA-256). O fluxo não está validado ponta a ponta.


## 9. Actualização — estado remoto das funções em 28/12/2026

- A consulta à Supabase oficial confirmou ACTIVE: `upload-dossier-document` (v25), `delete-dossier-document` (v1), `upload-works-photo` (v36), `download-works-photo` (v14), `upload-works-document` (v27), `upload-works-action-attachment` (v74), `upload-lex-document` (v25), `upload-support-attachment` (v22), `upload-finance-document` (v22), `upload-perito-evidence` (v26), `upload-inspect-record-evidence` (v67), `download-inspect-record-evidence` (v14) e `download-inspect-audit-evidence` (v1).
- `delete-dossier-document` está publicada com `verify_jwt=false`, mas o próprio código valida explicitamente o Bearer token com `auth.getUser` antes de consultar o dossier e executar a remoção administrativa. Isto não substitui teste autenticado nem prova de revogação.
- `upload-works-photo`, `download-works-photo`, `upload-lex-document` e `download-inspect-audit-evidence` também têm `verify_jwt=false`; os códigos consultados validam explicitamente a sessão. Não classificar a opção da plataforma, isoladamente, como falha de autenticação.
- O estado ACTIVE confirma publicação, não disponibilidade funcional do carregamento: o percurso antimalware continua sem ligação ponta a ponta comprovada e os carregamentos mantêm comportamento fail-closed quando o gateway/scanner não está configurado.
- Não foram executados testes autenticados nesta verificação. A checklist da issue #1108 mantém-se inalterada.


## 12. Contratos de leitura e remoção confirmados no código — 30/12/2026

Esta secção descreve os contratos observados nos handlers da `main`. Não representa ensaio com sessão real nem validação de todas as origens.

| Operação/origem | Pedido | Autorização no servidor | Resposta e limites observados |
|---|---|---|---|
| Cofre — listar documentos | `POST fkt-vault-read`, JSON `{ action: "list", workspace_id }` | JWT validado com `auth.getUser`; estado de acesso da conta; RPC `fkt_vault_list_owner_documents` com actor e workspace | JSON com metadados; `no-store`; 403 sem autorização. |
| Cofre — descarregar versão | `POST fkt-vault-read`, JSON `{ action: "download", workspace_id, document_id, version_id }` | JWT/conta; RPC `fkt_vault_resolve_owner_download_integrity`; validação de versão, workspace e autorização; auditoria obrigatória após verificar o ficheiro | Bytes como anexo; compara dimensão e SHA-256 com checksum e hash da análise; falha 409 se integridade divergir; `private, no-store`; sem URL assinada. |
| Inspect — evidência operacional | `POST download-inspect-record-evidence`, JSON `{ evidence_id }` | JWT validado; SELECT de `inspect_record_evidence` com JWT do utilizador, sujeito a RLS de conta, entitlement, organização e papel | Bytes com MIME guardado nos metadados; compara dimensão; `private, no-store`; sem URL assinada. Não foi observado checksum SHA-256 neste handler. |
| Works — fotografia | `POST download-works-photo`, JSON `{ photo_id }` | JWT validado; SELECT de `obras_fotos` com JWT do utilizador e `removed_at IS NULL`, sujeito a RLS de conta, módulo, workspace e leitura | Bytes inline; aceita JPEG/PNG/WebP; `private, no-store`; sem URL assinada. |
| Dossiers legado — remoção | `POST delete-dossier-document`, JSON `{ document_id }` | JWT e estado da conta; SELECT do documento e do dossier com JWT do utilizador; confirma `dossiers.user_id` igual ao actor antes da operação administrativa | Remove objecto Storage e registo; devolve `{ success: true }`; não é um contrato transversal de remoção do Cofre. |

### Limites que não devem ser confundidos

- O Cofre comum acima é um contrato de listagem/download para Owner, não um endpoint genérico de upload nem uma API universal para todos os módulos.
- As funções Inspect e Works recebem identificadores de registos, não paths Storage fornecidos pelo cliente. A autorização é reavaliada por consulta com o JWT do utilizador antes do download administrativo.
- A remoção de dossiers legados é específica desse modelo e da titularidade do dossier; não pode ser reutilizada para apagar evidência Inspect, fotografias Works ou versões do Cofre.
- A leitura directa autenticada com RLS em `PlantasObra.tsx` permanece um fluxo separado; não foi demonstrado motivo para a substituir por outro endpoint.
- Os handlers analisados não definem, por si só, prazos de retenção ou purga. A retenção física e a remoção lógica continuam dependentes das regras específicas de cada origem e de decisão/política documentada.
- Uploads Inspect e Works continuam a exigir o gateway antimalware. Se a configuração do scanner não estiver presente, o handler responde HTTP 503 antes de aceitar o ficheiro; não contornar este bloqueio.

### Preview

Não foi identificado um endpoint de preview universal. Os consumidores abrem os bytes devolvidos pelos contratos de leitura acima ou usam leitura autenticada com RLS nos fluxos legados documentados. A pré-visualização deve respeitar o mesmo gate de autorização do download e não deve criar URLs públicas ou reutilizáveis. A confirmação de cada consumidor visual permanece por fazer.

### Estado da validação

A documentação dos contratos de leitura/remoção acima está concluída ao nível de código. Permanecem por documentar, origem a origem, os esquemas completos de todos os uploads e os contratos de retenção; permanecem igualmente pendentes os testes autenticados de autorização, isolamento e revogação. Não marcar o Cofre como operacional.


## 13. Contratos de upload por origem — leitura do código na main (30/12/2026)

Todos os endpoints abaixo são `POST multipart/form-data`, exigem `Authorization: Bearer <sessão>`, validam o utilizador com `auth.getUser` e verificam `fkt_account_access_status`. Antes de promover o ficheiro para o bucket final, invocam `scanWithAntimalware`; a ausência de URL/credenciais do gateway provoca resposta HTTP 503. Os campos listados são os nomes aceites pelo parser actual, não uma API genérica.

| Origem / endpoint | Campos multipart aceites (inclui obrigatórios) | Limite de ficheiro | Autorização contextual |
|---|---|---:|---|
| Works — `upload-works-document` | `file`, `obra_id`; opcionais `existing_document_id`, `titulo`, `categoria`, `entidade_origem`, `identificador`, `codigo_desenho`, `data_documento`, `notas`, `revisao`, `visita_id`, `ocorrencia_id` | 25 MiB | RPC `fkt_vault_can_upload_works_document`; registo, início/fim/falha de análise e conclusão via RPCs do Cofre. |
| Works — `upload-works-photo` | `file`; opcionais `photo_id`, `action_id`, `visita_id`, `ocorrencia_id`, `idempotency_key`, `legenda`, `capturada_em`, `latitude`, `longitude` | 20 MiB | RPC `fkt_vault_can_upload_works_photo`; o contexto deve corresponder a visita, ocorrência ou acção autorizada. |
| Works — `upload-works-action-attachment` | `acao_id`, `file` | 25 MiB | Verificação da acção e autorização Works; registo e ciclo de análise no Cofre. |
| Inspect — `upload-inspect-record-evidence` | `record_kind`, `record_id`, `file` | 10 MiB | `inspect_can_upload_record_evidence` ou `inspect_can_upload_audit_evidence`, consoante o tipo de registo. Tipos aceites no código: `monitoring`, `cleaning`, `receipt`, `receipt_item`, `audit`. |
| Perito — `upload-perito-evidence` | `workspace_id`, `observation_id`, `file`; opcionais `caption`, `captured_at` | 10 MiB | RPC `fkt_vault_can_upload_perito_evidence` para workspace e observação. |
| Lex — `upload-lex-document` | `workspace_id`, `process_id`, `file`; opcionais `nome`, `categoria`, `data_documento`, `notas` | 20 MiB | RPC `fkt_vault_can_upload_lex_document` para workspace e processo. |
| Finanças — `upload-finance-document` | `workspace_id`, `record_type`, `record_id`, `file` | 10 MiB | RPC `fkt_vault_can_upload_finance_document` para tipo de registo e identificador. |
| Dossiers legado — `upload-dossier-document` | `dossier_id`, `titulo`, `file`; opcionais `tipo`, `data_documento`, `entidade_origem`, `localizacao`, `descricao` | 10 MiB | Verificação de acesso ao dossier pelo utilizador; contrato legado, distinto de Lex e Cofre. |
| Suporte — `upload-support-attachment` | `ticket_id`, `file` | 10 MiB | Confirma titularidade/acesso ao ticket pelo utilizador autenticado. |

### Tipos de ficheiro e integridade

- Os handlers não confiam apenas na extensão ou no MIME declarado: verificam assinaturas/estrutura do conteúdo antes da análise antimalware. As listas de formatos variam por origem; não existe uma lista universal.
- Works documentos e anexos de acção incluem validações adicionais para arquivos ZIP/Office (limites de entradas e tamanho descomprimido) no código.
- Works fotografias e Inspect evidências calculam SHA-256 e confirmam o objecto promovido; outros handlers também mantêm verificações próprias, mas não se deve assumir o mesmo mecanismo em todos sem inspecção específica.
- O fluxo de upload é: sessão e acesso à conta → autorização contextual → recepção limitada e validação do ficheiro → quarentena → análise antimalware → promoção/registo no bucket final. Os handlers falham fechados quando o scanner não está configurado.
- A publicação ACTIVE de um endpoint não demonstra que o gateway esteja configurado nem que a operação tenha sido concluída em runtime.

### Retenção e revogação — limite documental

Os handlers de upload descrevem aceitação, autorização, análise e registo; não definem uma política transversal de retenção. Remoção lógica de fotografias Works, limpeza de evidência Perito e remoção de documentos de dossiers têm contratos distintos, descritos nas secções anteriores. Não foi encontrada evidência suficiente para afirmar purga automática transversal nem prazos uniformes. A retenção por origem permanece por decidir/documentar onde não existe política explícita.

### Estado

A documentação dos campos multipart, limites e RPCs de autorização dos nove uploads inventariados fica concluída ao nível do código. Não foram feitos uploads nem alterados dados. Os testes autenticados, a disponibilidade real do scanner e a validação de cada percurso continuam pendentes.

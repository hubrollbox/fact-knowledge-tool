# FKT Inspect — reconciliação entre arquitectura e implementação

**Data:** 30/11/2026  
**Base:** migrações presentes na `main` até `20261130033000`.  
**Finalidade:** substituir descrições antigas que ainda tratam entregas integradas como propostas ou PRs em aberto. Este documento é um inventário de implementação, não uma aprovação de segurança nem autorização para aplicar migrações remotamente.

## 1. Implementado no repositório

| Domínio | Entidades / capacidades confirmadas nas migrações | Estado |
|---|---|---|
| Organização e carteira | `inspect_organisations`, `inspect_parties`, `inspect_clients`, `inspect_establishments`, `inspect_client_establishments` | Implementado; permissões da carteira na migração própria |
| Estrutura do estabelecimento | `inspect_establishment_memberships`, `inspect_areas`, `inspect_equipment` | Implementado |
| Plano HACCP | `inspect_food_safety_plans`, versões, processos, etapas, perigos, medidas e parâmetros | Implementado |
| Revisão/publicação HACCP | eventos de versão, submissão, aprovação e publicação transaccional | Implementado |
| Monitorização | controlos, atribuições, cursores, tarefas, registos e eventos de correcção | Implementado |
| Higienização | planos, atribuições, cursores, tarefas, registos e eventos de correcção | Implementado |
| Recepção | fornecedores, produtos, recepções, linhas e eventos de finalização | Implementado |
| Rastreabilidade | lotes, ligações a linhas de recepção, transformações, inputs e eventos | Implementado |
| Abertura e operações de lote | registos de abertura e eventos de utilização/devolução/eliminação | Implementado |
| Histórico de acesso operacional | helpers para distinguir acesso histórico de operações em estados activos; políticas de leitura histórica para recepção e lotes | Implementado nas tabelas abrangidas |

### Migrações de referência

- `20261128182654_fkt_inspect_foundation.sql`
- `20261128182705_fkt_inspect_client_establishments.sql`
- `20261128193443_fkt_inspect_portfolio_permissions.sql`
- `20261128220000_fkt_inspect_establishment_structure.sql`
- `20261129010000_fkt_inspect_haccp_plan_foundation.sql`
- `20261129113609_fkt_inspect_haccp_review_publication.sql`
- `20261129120000_fkt_inspect_daily_monitoring.sql`
- `20261129130000_fkt_inspect_cleaning_hygiene.sql`
- `20261129174000_fkt_inspect_monitoring_role_revocation.sql`
- `20261129182000_fkt_inspect_lifecycle_state_authorization.sql`
- `20261130020000_fkt_inspect_receiving_foundation.sql`
- `20261130021000_fkt_inspect_receipt_finalization.sql`
- `20261130022000_fkt_inspect_lot_traceability.sql`
- `20261130024000_fkt_inspect_package_openings.sql`
- `20261130025000_fkt_inspect_historical_read_access.sql`
- `20261130033000_fkt_inspect_lot_operation_events.sql`

As PRs correspondentes foram integradas na `main`. As suites de CI/Database Tests dessas PRs são a evidência de validação automatizada já existente; não se abre uma nova ronda de testes genéricos nesta reconciliação.

## 2. Segurança já implementada

- RLS e GRANT explícitos para as tabelas da carteira.
- RLS e permissões por tabela para a estrutura do estabelecimento, plano HACCP, monitorização, higienização, recepção e rastreabilidade.
- Escritas operacionais críticas encaminhadas por RPCs controladas; eventos de histórico protegidos contra escrita directa.
- Helpers privados verificam organização/estabelecimento, membership Core e função Inspect activa.
- Acesso de gestão a histórico foi separado da autorização para novas operações quando a organização/estabelecimento deixa de estar activo.
- Acesso operacional de staff depende da função/atribuição activa aplicável.

Isto não equivale a uma aprovação global da matriz RLS: só estão implementadas as tabelas e operações descritas nas migrações acima.

## 3. Lacunas reais — não encontradas nas migrações actuais

As pesquisas às migrações e ao código SQL da `main` não encontraram implementação física para os seguintes domínios:

1. **Auditorias formais:** `inspect_audits`, atribuições por auditoria (`auditor/reviewer/observer`), resultados e medições de auditoria.
2. **Evidências genéricas:** entidade de evidência, ligações tipadas a resultados/findings/respostas e gestão de metadados/hash.
3. **Não conformidades e acções correctivas:** registo central de NC, origens tipadas, acções, respostas externas e verificações de eficácia.
4. **Submissões e relatórios de auditoria:** snapshots imutáveis, versões emitidas, relatórios e adendas.
5. **Partilha externa:** convites, grants por auditoria, permissões, eventos de acesso, projecção de dados publicados e respostas externas.
6. **Storage Inspect:** não foi encontrada criação do bucket privado dedicado nem policies de objecto para evidências Inspect.

Não confundir eventos de monitorização/higienização/rastreabilidade já existentes com o motor de auditorias, evidências e não conformidades acima.

## 4. Decisões de arquitectura a preservar

- Externo não é membro do workspace e nunca deve ser inserido em `workspace_members`.
- Acesso externo é concedido por auditoria/publicação e validado em cada operação; não herda o workspace da consultora.
- Owner gere a organização, mas não recebe automaticamente acesso ao conteúdo de auditorias sem atribuição adequada.
- Dados internos, notas e evidências não publicadas não podem ser expostos pela projecção externa.
- Eventos, submissões e snapshots são imutáveis; correcções criam novo registo/evento.
- FKs compostas devem impedir relações entre organizações/estabelecimentos.
- Storage deve ser privado, com paths opacos e autorização por objecto; não emitir URL bearer como padrão.
- Não codificar limites, frequências, temperaturas ou prazos HACCP universais.

## 5. Sequência de trabalho restante em #158

1. Reconciliar o dicionário físico com as migrações existentes e retirar dos documentos as entidades já implementadas como se ainda fossem propostas.
2. Aprovar o contrato de auditorias formais: estados, atribuições, resultados, medições e relação com a versão HACCP.
3. Aprovar o contrato de evidências e Storage privado, incluindo ligações tipadas e retenção.
4. Aprovar o contrato de NC/acções correctivas e as origens operacionais tipadas.
5. Aprovar submissões, relatórios, publicação e grants externos, com autorização por auditoria.
6. Só depois preparar migrações incrementais para estes domínios, reutilizando os helpers e padrões Inspect já existentes.

## 6. Limites e estado remoto

Este levantamento é feito sobre os ficheiros versionados na `main`. O estado do catálogo remoto foi entretanto confrontado por consulta read-only em 01/12/2026; ver a secção 7 e o documento `production-migration-reconciliation-2026-11-30.md`. Não foi feita qualquer escrita remota.

**Conclusão:** a carteira, o plano HACCP operacional, monitorização, higienização, recepção e rastreabilidade já têm implementação no repositório. #158 deve deixar de acompanhar essas entregas e concentrar-se nos domínios de auditoria, evidência, NC, relatórios, partilha externa e Storage, mais a revisão transversal de segurança desses domínios.


## 7. Estado de produção confirmado — 01/12/2026

Base: Supabase FKT `gllrqrqonwuacjxbtgnp`, consulta read-only; `main` em `9106541677b89c7840bcfed47e7ebd4270c9e02b`.

### Presente em produção
- 39 tabelas-base `inspect_*`, todas com RLS activa.
- Carteira, estabelecimentos, áreas/equipamentos, plano HACCP/versionamento, monitorização e higienização.
- Recepção, lotes, transformações, aberturas de embalagens, eventos de utilização/devolução/eliminação e pesquisa de rastreabilidade.
- A validação de data de abertura usa o fuso IANA do estabelecimento; a constraint dependente do fuso da sessão foi removida.
- As migrações de abertura, timezone, rastreabilidade e operações de lote têm aliases remotos confirmados; consultar o documento de reconciliação de migrações para os pares exactos.

### Ainda não presente / não demonstrado
- Bucket dedicado Inspect e policies Storage por objecto. Existe o bucket privado genérico `documentos`, mas não foi demonstrado contrato de ligação/autorizações de evidências Inspect.
- Domínio formal de auditorias, resultados e medições de auditoria.
- Evidências genéricas com ligações tipadas e hash/metadados.
- Motor único de não conformidades/acções correctivas com origens operacionais tipadas.
- Submissões, snapshots e relatórios de auditoria versionados/adendas.
- Convites e grants externos por auditoria/publicação.

### Limites da verificação
A existência de RLS em todas as tabelas não aprova a matriz de policies. Duas tabelas de cursor de geração têm RLS activa, sem policies e sem grants para `authenticated`, por desenho de acesso mediado por RPC. Os testes pgTAP/CI cobrem os fluxos implementados, mas não substituem validação browser/mobile, sessão real nem validação profissional HACCP.

A migração local `20261201103000_restrict_prepared_module_activation.sql` continua pendente em produção: a função `private.can_manage_workspace_module(uuid,text)` não existe e as policies actuais de `workspace_modules` ainda não usam esse helper. Não aplicar sem autorização específica.

Nenhuma escrita foi feita na Supabase nesta verificação.


## 8. Actualização posterior — evidências operacionais (01/12/2026)

A implementação posterior das PRs #331/#332 e a publicação remota das migrações `20261201174947` e `20261201174952` alteram parcialmente a secção 7:

### Presente agora em produção
- Bucket privado dedicado `inspect-evidencias`, limite 10 MB e MIME PDF/JPEG/PNG.
- Tabela `public.inspect_record_evidence`, com RLS e relações tipadas para registos de monitorização, higienização, cabeçalhos de recepção e artigos recebidos.
- RPC autenticada `inspect_register_record_evidence`, que valida actor, âmbito, path, tipo/tamanho e existência/metadados do objecto.
- Edge Function `upload-inspect-record-evidence` ACTIVE, JWT obrigatório.
- Leitura Storage condicionada à existência de metadados ligados a um registo autorizado.
- PR #333 integrada (estabilidade do refresh da lista) e PR #334 integrada (testes pgTAP adicionais); CI e Supabase Database Tests passaram.

### Limite importante — não confundir com evidência de auditoria
Esta entrega é **evidência operacional**. Não cria ainda o domínio genérico de auditorias:
- não existem `inspect_audits`, resultados/medições de auditoria ou atribuições auditor/reviewer/observer;
- não existem `inspect_evidence` e ligações tipadas a resultados/findings/respostas/publicações;
- não existem submissões, snapshots e relatórios de auditoria;
- não existem NC/acções correctivas transversais nem grants externos por auditoria.

Por isso, a frase anterior «não existe bucket Inspect» fica substituída: o bucket `inspect-evidencias` existe, mas só está ligado aos quatro tipos de registo operacional acima. O contrato genérico de evidências para auditorias continua pendente.

### Validação ainda em falta
- [ ] Upload/download ponta a ponta com sessões reais dos perfis operacionais.
- [ ] Testar autorização com estabelecimento e memberships reais; a consulta de produção anterior encontrou zero estabelecimentos Inspect e zero memberships activos.
- [ ] Não declarar o serviço de evidências genericamente concluído para auditorias.



## 9. Fundação de auditorias, evidências e grants externos — 02/12/2026

Estado do repositório após integração das PRs #358–#361 e da correcção de testes #364:

- #358: modelos versionados, identidade da auditoria e integridade referencial.
- #359: atribuições internas, papéis auditor/reviewer/observer e histórico.
- #360: evidências de auditoria, metadados e política de objecto no bucket privado existente.
- #361: convites externos, grants por auditoria, permissões e eventos.
- #364: corrige a fixture do segundo cliente; a expectativa de visibilidade owner passou de 3 para 4.

Validação em `main`:
- reconstrução integral das migrações e CI: sucesso;
- Supabase Database Tests: sucesso;
- suite pgTAP de auditoria/atribuições/evidências/grants/isolamento por cliente: 103 asserções aprovadas;
- PR #363 encerrada sem merge por estar desfasada; a sua documentação/teste já estavam reconciliados na `main`.

### Migrações preparadas, mas ainda não aplicadas na Supabase remota

As seis migrações abaixo existem na `main`, foram testadas em CI, mas não constam do histórico remoto:

- `20261201190000_fkt_inspect_audit_template_schema.sql`
- `20261201213000_fkt_inspect_audit_template_owner_admin_lifecycle.sql`
- `20261201223000_fkt_inspect_audit_record_foundation.sql`
- `20261201230000_fkt_inspect_audit_assignment_foundation.sql`
- `20261201233000_fkt_inspect_audit_evidence_storage.sql`
- `20261201235900_fkt_inspect_external_access_grants.sql`

A consulta read-only à Supabase confirma que estas seis versões não estão registadas e que não existem ainda as tabelas de auditoria, atribuições, evidências de auditoria ou grants. O bucket privado `inspect-evidencias` já existe, mas só está ligado aos registos operacionais através de `inspect_record_evidence`. A migração de evidências de auditoria reutiliza esse bucket; não cria um segundo bucket.

### Limites que permanecem

- A implementação das seis migrações é código local/CI; não equivale a publicação em produção.
- O serviço operacional de evidências está publicado; o domínio de evidências de auditoria ainda não.
- Os grants são apenas o mecanismo de autorização. Não substituem a projecção de dados publicados nem a rota externa «Partilhado comigo».
- Resultados/medições da auditoria, notas internas, submissões/snapshots, relatórios/adendas, findings, acções correctivas, respostas externas e verificações de eficácia ainda não estão implementados nas migrações.
- Não foi demonstrado upload/download de evidências de auditoria com sessões reais.
- A validação profissional do catálogo de critérios continua dependente de #159; não publicar critérios como legalmente validados antes dessa revisão.

**Estado:** a fundação estrutural de templates, identidade, atribuições, evidências e grants está preparada e testada em CI, mas a aprovação final do modelo transversal, os domínios funcionais dependentes e a publicação remota permanecem pendentes. Não foi feita qualquer escrita na Supabase nesta reconciliação.


## 10. Resultados por critério — 02/12/2026

As PRs #366 e #367 foram integradas na `main`.

### Implementado no repositório e validado em CI

- `inspect_audit_results`: um resultado actual por critério, ligado por FKs compostas à auditoria, à versão exacta do modelo e à organização.
- Estados: `compliant`, `non_compliant`, `not_applicable` e `not_verified`; os dois últimos exigem justificação.
- Escrita limitada ao auditor com atribuição activa, enquanto a auditoria está em execução ou devolvida para alterações.
- Reviewer e observer com leitura no âmbito da atribuição; owner sem atribuição não lêem conteúdo operacional.
- `inspect_audit_result_events`: histórico append-only com actor e instante do servidor; alterações sem mudança de conteúdo não criam eventos redundantes.
- Sem escrita directa no histórico, DELETE ou acesso anon.

### Validação

- PR #366: integrada; implementa os resultados por critério.
- PR #367: integrada; corrige o fixture de teste do observer e alinha o plano pgTAP com as 116 asserções efectivamente executadas.
- CI: sucesso.
- Supabase Database Tests: sucesso.
- Vercel: sucesso.
- Nenhuma migração foi aplicada à Supabase remota.

### Lacunas funcionais que permanecem

- Medições estruturadas associadas a critérios, quando o critério exigir valor/unidade/referência; não assumir que todos os critérios são quantitativos.
- Notas internas separadas das observações/resultados e nunca incluídas na projecção externa.
- Transições controladas da auditoria, com autoria, motivo quando aplicável e histórico append-only.
- Submissões imutáveis/snapshots e relatórios/adendas.
- Findings, não conformidades e acções correctivas.
- Projecção de conteúdo publicado e experiência externa «Partilhado comigo».

**Próximo corte recomendado:** fechar primeiro o contrato das medições e notas internas, distinguindo dados estruturados de observações livres; em paralelo, especificar a máquina de estados e as RPCs de transição sem permitir UPDATE directo do estado. Não criar valores, unidades, limites ou critérios legais universais. A migração remota continua sujeita a revisão e autorização explícita.


## 11. Reconciliação final da fundação de auditorias — 02/12/2026

Esta secção prevalece sobre as notas históricas das secções 9 e 10 quando estas indiquem que as migrações de auditoria ainda não estão aplicadas remotamente.

### Estado remoto confirmado

Consulta read-only ao histórico `supabase_migrations.schema_migrations` da única Supabase `gllrqrqonwuacjxbtgnp` confirma as seguintes migrações:

- `20261202114912_fkt_inspect_audit_template_schema`
- `20261202114935_fkt_inspect_audit_template_owner_admin_lifecycle`
- `20261202115104_fkt_inspect_audit_record_foundation`
- `20261202115425_fkt_inspect_audit_assignment_foundation`
- `20261202115442_fkt_inspect_audit_evidence_storage`
- `20261202115517_fkt_inspect_external_access_grants`
- `20261202115559_fkt_inspect_audit_results`
- `20261202115652_fkt_inspect_audit_measurements_internal_notes`
- `20261202120653_fkt_inspect_audit_state_transitions`
- `20261202120714_fkt_inspect_audit_submission_snapshots`

A mesma consulta confirmou a migração de hardening `20261202114124_harden_four_security_findings`.

O catálogo remoto consultado apresenta 59 tabelas-base `public.inspect_*` e 120 policies RLS associadas a tabelas Inspect. O bucket `inspect-evidencias` existe e é privado, com limite 10 MB e MIME PDF/JPEG/PNG. Estes números não substituem a revisão semântica de cada policy.

### Edge Function e UI de evidências

- `upload-inspect-record-evidence`: ACTIVE, versão 11 na Supabase.
- O conteúdo implantado foi comparado com `supabase/functions/upload-inspect-record-evidence/index.ts` em `main` e coincide exactamente.
- A função valida a sessão no servidor, faz preflight de autorização, valida o conteúdo real PDF/JPEG/PNG, carrega no bucket privado e regista os metadados por RPC autenticada. Aceita `record_kind=audit`.
- PR #376 integrada no commit `ad577ceaf5b5b079df2b23a2bbb775bbbb76ece2`: a página de auditoria lista metadados, chama a Edge Function para upload e permite download conforme atribuição activa.
- A função está configurada com `verify_jwt=false` no gateway, mas valida explicitamente o Bearer token com `auth.getUser(token)` antes de qualquer operação. A validação de segurança deve incluir pedidos sem token, token inválido e token de utilizador sem atribuição.
- Não foi executado upload/download de teste com sessões reais nesta reconciliação.

A afirmação histórica «a Edge Function ainda não foi publicada» na secção 25.2 do modelo relacional está ultrapassada: a função está publicada e ACTIVE na versão 11.

### Não conformidades e desvios

- PR #377 integrada no commit `f1d674ad60effda653db88bba2523a337aaefa87`.
- O contrato `fkt-inspect-nc-canonical-contract.md` fixa um único motor `inspect_nonconformities` para desvios operacionais e NC de auditoria, com origens tipadas, acções e verificação independente.
- A consulta remota confirma que o motor NC ainda não existe: não existem tabelas `inspect_nonconformities`, `inspect_corrective_actions`, ligações `inspect_nc_*` ou funções correspondentes.
- As tabelas de origem operacional e `inspect_audit_results` já existem. As constraints compostas confirmadas permitem definir FKs tipadas para monitorização, higienização, linhas de recepção e resultados de auditoria. Excepção: `inspect_lot_events` só tem PK em `id` e ainda precisa de uma chave UNIQUE composta `(id, inspect_organisation_id, establishment_id)` antes de poder ser referenciada dessa forma. O DDL deve confirmar o caminho composto de auditoria→estabelecimento.

### Estado de integração e publicação

- PRs #376 e #377 estão integradas na `main`.
- A PR #377 teve preview Vercel Ready; o deployment do commit de merge na branch principal continua com falha `build-rate-limit`. Não declarar o site principal actualizado por causa do merge.
- A Edge Function ACTIVE e as migrações remotas confirmam a publicação do backend correspondente; a validação da UI em runtime continua pendente.
- Não foram aplicadas migrações nesta reconciliação; apenas foram consultados metadados e catálogo remoto.

### Pendências prioritárias

1. Testar upload, listagem e download com auditor/reviewer/observer e utilizador sem atribuição, incluindo revogação e isolamento entre estabelecimentos.
2. Rever todas as policies RLS/Storage e as funções `SECURITY DEFINER` abrangidas pela migração de hardening; confirmar GRANT e `search_path`, não apenas contagens.
3. Preparar e testar localmente o motor NC por migrações pequenas e pgTAP, usando o contrato canónico; não aplicar remotamente sem autorização.
4. Implementar relatórios PDF/adendas, publicação/projecção externa e portal «Partilhado comigo».
5. Manter a validação profissional dos critérios HACCP pendente; não afirmar conformidade legal automática.

**Estado:** a fundação estrutural de auditorias, resultados, medições, transições, snapshots e evidências está aplicada na Supabase remota e a função de upload está ACTIVE. O motor NC e os fluxos de relatório/publicação externa ainda não existem. A experiência de evidências aguarda testes por actor e validação de runtime da aplicação.


## 12. Actualização de implementação — 03/12/2026

Esta secção prevalece sobre as lacunas históricas da secção 11 quando exista evidência posterior na `main` e no histórico da Supabase remota.

### Não conformidades — backend e interface presentes

As cinco migrações seguintes constam do histórico remoto da Supabase FKT:

- `20261202153552_fkt_inspect_nonconformity_foundation`
- `20261202153716_fkt_inspect_nonconformity_typed_sources`
- `20261202153753_fkt_inspect_nonconformity_actions`
- `20261202153824_fkt_inspect_nonconformity_evidence_links`
- `20261202154338_fkt_inspect_nonconformity_verified_closure`

O catálogo remoto confirma as tabelas `inspect_nonconformities`, `inspect_nonconformity_events`, `inspect_nonconformity_sources`, `inspect_nonconformity_actions`, `inspect_nonconformity_evidence` e `inspect_nonconformity_verifications`. As tabelas verificadas têm RLS activa.

A interface existe em `src/modules/inspect/pages/InspectNonconformities.tsx` e está ligada à rota `/inspect/nao-conformidades`. O código consultado apresenta:
- criação de NC a partir de resultados de auditoria e de registos operacionais;
- origens tipadas para monitorização, higienização, recepção e eventos de lote;
- associação de evidências;
- criação e atribuição de acções correctivas;
- registo da execução e verificação independente da eficácia;
- fecho controlado da NC.

**Limite:** a presença de código e migrações não substitui ensaios autenticados por perfil nem validação operacional em estabelecimento real.

### Submissões e adendas — backend presente, interface incompleta

O histórico remoto contém:
- `20261203101010_fkt_inspect_submission_metadata_minimum_privilege`
- `20261203123619_fkt_inspect_immutable_audit_amendments`
- `20261203124051_fkt_inspect_amendment_chain_metadata`

O catálogo remoto confirma:
- `inspect_audit_submissions`, com número, tipo, snapshot JSON, hash, autor e data;
- `inspect_audit_submission_amendment_items`;
- `inspect_audit_submission_amendment_events`;
- RPC `inspect_amend_audit_submission`, com predecessor esperado, motivo e itens da adenda.

A função de adenda é transaccional e preserva as submissões anteriores. A documentação técnica do contrato descreve a cadeia de submissões e a protecção contra concorrência.

Na interface consultada (`src/modules/inspect/pages/InspectAudits.tsx`), existe o comando de emissão da submissão imutável através de `inspect_submit_audit`. Não foi encontrado consumo da RPC `inspect_amend_audit_submission`, nem formulário/listagem de adendas. A adenda está, portanto, **implementada no backend, mas não disponível como fluxo completo na interface**.

### Relatórios — não demonstrados como funcionalidade utilizável

A tabela de submissões guarda snapshots e hash, mas o catálogo remoto não apresenta uma entidade de relatório emitido/PDF. A página de auditorias consultada não contém acção de geração, pré-visualização ou download de relatório, e `src/App.tsx` não declara uma rota de relatório Inspect.

Não declarar relatórios PDF ou emissão documental como disponíveis. Falta definir/implementar o artefacto de relatório e o respectivo fluxo de geração, versionamento, consulta e download, sem alterar snapshots já emitidos.

### Partilha externa — fundação de autorização presente, portal ausente

A Supabase remota contém `inspect_access_invitations`, `inspect_access_grants` e `inspect_access_events`, com RLS activa nas tabelas verificadas. Existem RPCs para criar/aceitar/revogar convites, revogar grants e alterar permissões.

Contudo, a revisão de `src/App.tsx` não encontrou rota externa Inspect nem área «Partilhado comigo». A página `InspectAudits.tsx` também não apresenta gestão de convites ou concessões. A matriz de permissões externa continua a identificar como não implementados o envio automático de convite, a rota externa, a projecção de conteúdo publicado e as respostas externas a acções.

**Estado:** a fundação de convites/concessões existe na BD; não está demonstrado um percurso externo ponta a ponta. Não anunciar partilha externa como funcionalidade disponível.

### Verificações efectuadas nesta actualização

- Leitura do código de `src/App.tsx`, `InspectAudits.tsx` e `InspectNonconformities.tsx` na `main`.
- Consulta read-only ao histórico de migrações da Supabase `gllrqrqonwuacjxbtgnp`.
- Consulta read-only ao catálogo de tabelas, colunas, funções públicas, RLS e contagem de policies das tabelas relevantes.
- Não foram executados uploads, submissões, adendas ou convites com sessões reais.
- Não foram feitas escritas, alterações de esquema ou aplicações de migrações na Supabase remota.

### Próximos trabalhos, por dependência

1. Rever a autorização/RLS e os RPCs das NC, incluindo o fluxo de criação, execução, verificação e fecho.
2. Implementar a interface de adendas sobre a RPC já existente, com cadeia visível e controlo de concorrência.
3. Definir e implementar o relatório emitido, ligado ao snapshot exacto e sem mutação de versões anteriores.
4. Implementar a projecção externa publicada e a área «Partilhado comigo»; só depois ligar convites, respostas e evidências externas.
5. Executar testes ponta a ponta com perfis internos e externos reais, incluindo revogação, isolamento entre organizações e acesso após expiração.

**Conclusão actualizada:** as NC já têm backend e interface; as adendas têm backend mas não interface; relatórios PDF e portal externo não estão demonstrados como implementados. A fundação de grants/convites não equivale à partilha externa funcional.


## 13. Actualização de adendas e relatórios — 03/12/2026

### Adendas — interface integrada

A PR #444 introduziu a consulta da cadeia de submissões e a emissão de adendas na página `InspectAudits.tsx`. A PR #445 corrigiu um erro de sintaxe detectado pelo CI; foi integrada por squash no commit `dcdfd1f75bbeaf8c2f7ee0b8649f96dbcd16f3f4`.

A interface apresenta a sequência original/adendas e permite emitir correcção de resultado, esclarecimento ou referência a evidência já anexada. O backend mantém a validação de owner, motivo, predecessor esperado e transacção append-only. A interface de adendas está integrada no repositório; a validação autenticada em runtime continua por executar.

### Relatórios PDF — fotografia histórica da branch de implementação

> Esta secção regista o desenho anterior à integração da PR #446. O estado actual está documentado na secção 15.1, acrescentada em 13/12/2026.

A branch `feat/inspect-immutable-audit-pdf-reports` preparava:
- migração para tabela `inspect_reports`, FK para a submissão concreta, metadados de integridade e trigger append-only;
- bucket Storage privado `inspect-relatorios`;
- RPCs autenticadas para obter o snapshot após validação SHA-256 e registar o artefacto;
- Edge Function `generate-inspect-audit-report`, que gera PDF A4 no servidor, calcula SHA-256, guarda o ficheiro, verifica novamente o hash e emite URL assinada de cinco minutos;
- acções na cadeia de submissões para gerar/abrir o PDF;
- testes pgTAP de autorização, imutabilidade e ligação à submissão exacta;
- contrato funcional em `fkt-inspect-audit-report-generation-contract.md`.

**Estado histórico da branch:** implementação ainda não integrada à data desta nota. Foi posteriormente integrada pela PR #446 e publicada na Supabase; ver secção 15.1. 

### Limites da versão inicial do relatório

O snapshot actualmente emitido não contém nome nem morada do estabelecimento. O PDF identifica a referência UUID e declara a ausência desses dados, sem consultar o estado vivo. Os ficheiros de evidência são listados por metadados, não incorporados. NC/acções que não constem do snapshot, assinatura electrónica e certificação não fazem parte do PDF v1.

### Validação pendente

- CI de build e testes da nova PR;
- validação da migração por reconstrução local e pgTAP;
- verificação da compilação da Edge Function;
- ensaio autenticado por owner, auditor atribuído e utilizador sem atribuição;
- confirmação do bucket privado, hash do PDF e isolamento entre organizações.

Nenhuma alteração foi aplicada à Supabase remota nesta etapa.



## 14. Reconciliação posterior — adendas e relatórios PDF — fotografia histórica de 03/12/2026

Esta secção prevalece sobre as afirmações anteriores da secção 12 e actualiza o estado da secção 13, com base na leitura directa do código da `main`, nas PRs integradas e no histórico remoto previamente consultado.

### Adendas — interface presente

- PR #444 introduziu a consulta da cadeia de submissões e a emissão de adendas em `src/modules/inspect/pages/InspectAudits.tsx`.
- PR #445 corrigiu a sintaxe e foi integrada no commit `dcdfd1f75bbeaf8c2f7ee0b8649f96dbcd16f3f4`.
- A página consulta `inspect_get_audit_submission_chain_metadata`, apresenta submissões originais/adendas e disponibiliza o formulário «Emitir nova adenda».
- O formulário suporta correcção de resultado, esclarecimento e referência a evidência já associada, invocando `inspect_amend_audit_submission` com o ID da submissão mais recente como predecessor esperado.
- A validação autenticada em runtime, os ensaios concorrentes e a validação desktop/mobile continuam pendentes.

### Relatórios PDF — fotografia histórica de 04/12/2026 (superada)

- PR #446 foi integrada na `main` com snapshots imutáveis e geração de relatório PDF.
- A implementação inclui `inspect_reports`, bucket privado `inspect-relatorios`, RPCs autenticadas para payload/registo do relatório e Edge Function `generate-inspect-audit-report`.
- A interface apresenta a acção de gerar/abrir PDF para cada submissão concreta e consulta os relatórios já registados.
- O relatório fica ligado à submissão exacta; a integridade é verificada por SHA-256 e o artefacto é protegido contra alteração/eliminação.
- **Não está operacional em produção nesta data:** a migração específica da PR #446 não foi aplicada remotamente e a Edge Function não foi publicada. Não executar essas operações sem autorização explícita.

### Segurança e validação pendentes

- Ensaiar a cadeia de adendas com sessões reais e atribuições activas, incluindo predecessor desactualizado/concorrência.
- Confirmar que owner sem atribuição apenas vê metadados e não o snapshot.
- Testar geração e download do PDF com utilizadores autorizados e não autorizados, isolamento entre organizações, correspondência do PDF com o snapshot e imutabilidade do artefacto.
- Validar paginação A4 e utilização em desktop/mobile.
- Actualizar este documento quando a migração e a Edge Function forem publicadas e os ensaios reais passarem. **Nota:** este critério foi parcialmente cumprido pela publicação posterior; a validação autenticada/browser continua pendente.

**Conclusão histórica de 04/12/2026 — supersedida:** nessa data a migration ainda não constava do histórico remoto e a Edge Function estava na versão 1. A evidência posterior da Supabase oficial, consultada read-only em 13/12/2026, confirma a migration `20261203171000_fkt_inspect_immutable_audit_pdf_reports` aplicada e as Edge Functions de geração/descarga ACTIVE. Não usar a conclusão de 04/12 como estado actual.

## 15.1. Estado actual dos relatórios PDF — verificação read-only de 13/12/2026

- A migration `20261203171000_fkt_inspect_immutable_audit_pdf_reports` está aplicada na Supabase oficial, conforme reconciliação read-only do ledger.
- `generate-inspect-audit-report` está ACTIVE v20 e `download-inspect-audit-report` ACTIVE v11; ambas exigem JWT.
- `src/modules/inspect/pages/InspectAudits.tsx` invoca a geração e, separadamente, a descarga. A geração devolve metadados; a descarga volta a autenticar o actor, revalida autorização da submissão, descarrega com service role, verifica tamanho e SHA-256 e transmite o PDF directamente. O fluxo actual não emite URL Storage reutilizável.
- O bucket `inspect-relatorios` é privado e não tem policies directas em `storage.objects`; o acesso é mediado pelas Edge Functions.
- O teste `fkt_inspect_audit_record_foundation.test.sql` cobre a fundação/tabela/bucket e os controlos de base. Não foi encontrado teste E2E dedicado às Edge Functions de geração/descarga.

**Estado:** implementação e publicação confirmadas; validação autenticada/browser, revogação em runtime, isolamento entre organizações e falhas/órfãos continuam pendentes. Não foram executadas operações de escrita nesta verificação.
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
- Owner/admin gere a organização, mas não recebe automaticamente acesso ao conteúdo de auditorias sem atribuição adequada.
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

Este levantamento é feito sobre os ficheiros versionados na `main`. Não confirma o estado actual do catálogo remoto. As notas históricas da issue indicam que várias migrações operacionais não foram aplicadas à BD remota; essa situação tem de ser reconciliada separadamente, por consulta read-only e com autorização antes de qualquer escrita.

**Conclusão:** a carteira, o plano HACCP operacional, monitorização, higienização, recepção e rastreabilidade já têm implementação no repositório. #158 deve deixar de acompanhar essas entregas e concentrar-se nos domínios de auditoria, evidência, NC, relatórios, partilha externa e Storage, mais a revisão transversal de segurança desses domínios.

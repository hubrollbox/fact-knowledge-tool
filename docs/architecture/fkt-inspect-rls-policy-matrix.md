# FKT Inspect — matriz de políticas RLS e Storage

> **Estado actualizado — 18/12/2026:** os princípios de autorização Inspect MVP foram formalmente aprovados. A matriz é a referência normativa de desenho; não constitui prova de que cada policy esteja correcta em runtime. A implementação efectiva, incluindo o que está integrado/publicado e as lacunas, está no [documento de reconciliação](fkt-inspect-implementation-reconciliation.md). Não repetir implementação já integrada nem aplicar alterações à Supabase remota sem autorização específica.

## Estado

**Matriz de autorização aprovada como referência do Inspect MVP em 18/12/2026.** As regras de menor privilégio, membership interna activa + atribuição para conteúdo de auditoria, grants externos por auditoria concreta, separação de conteúdo interno/publicado, RLS deny-by-default e Storage privado estão aprovadas. As tabelas abaixo são orientação por domínio; a verificação de cada policy executável e dos fluxos runtime continua a ser feita contra as migrações e a reconciliação, não por esta especificação isolada.

## 1. Princípios de implementação

- RLS activa em todas as tabelas expostas no schema `public`.
- Privilégios SQL explícitos: não conceder `ALL` a `authenticated`; conceder apenas SELECT/INSERT/UPDATE/DELETE necessários por tabela.
- Negação por defeito, sem política genérica que dê acesso a todos os membros do workspace.
- Helpers privados em schema `private`, não expostos na API, com `SECURITY DEFINER` apenas quando necessário, `search_path` fixo (`pg_catalog, public, auth, private` conforme dependências), owner controlado e privilégios revogados a `PUBLIC`/`anon`.
- Derivar actor sempre de `auth.uid()`; nunca aceitar actor, workspace, organização ou utilizador-alvo como autoridade fornecida pelo frontend.
- Preferir `SECURITY INVOKER`; qualquer `SECURITY DEFINER` deve ter revisão dedicada, assinatura mínima e testes de abuso.
- Políticas não devem consultar recursivamente tabelas sujeitas às próprias políticas sem helper cuidadosamente desenhado.
- Não usar `service_role` no cliente. Edge Functions devem validar JWT e autorização explicitamente; service role não substitui a validação do actor.
- Não usar `FOR ALL` como atalho. Separar SELECT, INSERT, UPDATE e DELETE e evitar DELETE físico em dados históricos.
- RLS não esconde colunas. Dados internos e partilhados têm tabelas distintas ou uma projecção de servidor com grants mínimos.

## 2. Helpers de autorização propostos

Nomes conceptuais, não SQL final:

- `private.inspect_is_org_member(_organisation_id)`: verifica que `auth.uid()` é owner/membro do workspace ligado à organização.
- `private.inspect_can_manage_org(_organisation_id)`: Owner Core autorizado para gestão da organização.
- `private.inspect_can_work_audit(_audit_id)`: auditor/equipa interna com atribuição e permissão de trabalho.
- `private.inspect_has_active_grant(_audit_id)`: concessão aceite, activa e não expirada para `auth.uid()`.
- `private.inspect_has_grant_permission(_audit_id, _permission)`: grant activo mais permissão explícita.
- `private.inspect_audit_is_submitted(_audit_id)`: auditoria submetida e não anulada.
- `private.inspect_evidence_is_published(_evidence_id, _audit_id)`: publicação válida da evidência para a auditoria consultada.
- `private.inspect_can_respond_to_action(_action_id)`: grant, permissão de resposta, atribuição da acção ao destinatário e estado aberto.

Todos os helpers externos derivam identidade de `auth.uid()`. Não devem aceitar `user_id` arbitrário. As funções têm de ser estáveis/imutáveis apenas quando a semântica o permita; não marcar como IMMUTABLE verificações dependentes de tabelas.

## 2.1. Mapeamento provisório dos papéis Core para Inspect

Não criar papéis globais novos no Core para o MVP. Usar os papéis actuais do workspace como limite máximo e exigir atribuição explícita nas auditorias:

| Papel Core | Capacidades Inspect no MVP | Limites |
|---|---|---|
| Owner do workspace / `owner` | Gere organização, carteira, equipa, modelos, convites e grants. Acede ao conteúdo de auditoria apenas se tiver atribuição activa ou se uma operação administrativa explicitamente auditada o exigir | Ser owner não equivale a ser auditor; não altera resultados submetidos nem contorna o histórico |
| `editor` | Executa e edita rascunhos apenas nas auditorias em que esteja explicitamente atribuído como `auditor`; regista resultados, evidências, findings e propostas de acção | Não gere membros, modelos publicados ou grants; submissão/publicação exige permissão e transição explícitas |
| `viewer` | Só consulta auditorias para as quais tenha atribuição activa `observer`; acesso a metadados organizacionais é limitado ao necessário | Sem criação, edição, submissão, publicação ou gestão de acessos |

A atribuição deve ser uma relação própria com a auditoria, actor, função e datas de vigência. Owner podem gerir a organização e atribuições, mas não obtêm por isso acesso irrestrito ao conteúdo operacional de todas as auditorias. Para consultar ou executar uma auditoria, necessitam de atribuição activa adequada (`auditor`, `reviewer` ou `observer`). Ser `editor` no workspace não torna automaticamente o utilizador auditor de todas as auditorias. Um utilizador externo nunca recebe um destes papéis nem é inserido em `workspace_members`.

O Administrador Global é uma identidade da plataforma, não um papel Core nem uma membership do workspace. A autorização operacional equivalente ao Owner é concedida por `private.workspace_has_owner_access(uuid)` e aplicada às operações Inspect que usam os helpers correspondentes, incluindo gestão organizacional e de templates. Esta equivalência não cria membership, não altera a titularidade e não atribui automaticamente funções Inspect de auditor, reviewer, observer ou manager. O acesso ao conteúdo operacional de cada auditoria continua sujeito às atribuições e aos estados próprios do domínio.

## 3. Matriz RLS por grupo de tabelas

| Tabelas/grupo | SELECT interno | SELECT externo | INSERT | UPDATE | DELETE |
|---|---|---|---|---|---|
| `inspect_organisations` | Membros da organização | Negado | Owner cria via activação controlada | Owner, campos permitidos | Negado; desactivação lógica |
| `inspect_parties`, `inspect_clients`, `inspect_establishments` | Membros autorizados | Negado | Owner/Editor conforme permissão Inspect explícita | Owner/Editor conforme permissão Inspect explícita | Negado; arquivo lógico |
| Templates, versões, secções, critérios | Membros com permissão de modelo | Negado | Owner/Editor com permissão de modelo | Draft apenas; versão publicada imutável | Negado em versões publicadas |
| `inspect_audits` | Gestores: metadados mínimos; conteúdo apenas para atribuição activa | Negado em SELECT directo | Auditor atribuído | Auditor/reviewer atribuído conforme estado; transições controladas | Negado; cancelar/arquivar |
| Resultados e medições | Apenas auditor/reviewer/observer com atribuição activa e âmbito adequado | Negado em tabelas base | Auditor atribuído | Auditor atribuído antes da submissão; revisão por reviewer | Negado após submissão; correcção por nova versão/adenda |
| Notas internas | Apenas auditor/reviewer explicitamente atribuídos | Sempre negado | Auditor/reviewer atribuído | Auditor/reviewer atribuído com histórico | Negado; evento/arquivo |
| Evidência não publicada | Apenas equipa com atribuição activa à auditoria | Sempre negado | Auditor atribuído ou fluxo de upload validado | Metadados restritos por actor atribuído | Sem delete directo; retenção |
| Publicações e resultados publicados | Equipa autorizada | Grant + permissão específica + auditoria submetida | RPC de publicação | Revogação via evento/RPC | Negado |
| Findings e acções | Auditor/reviewer/observer atribuído conforme operação | Só projecção publicada/atribuída | Auditor atribuído | Auditor/reviewer atribuído; estado via RPC | Negado |
| Respostas externas | Equipa autorizada | Autor e equipa da auditoria; externo apenas próprias respostas | Externo apenas acção atribuída + permissão + auditoria submetida | Sem update directo; nova resposta/submissão | Negado |
| Verificações de eficácia | Auditor/reviewer atribuído | Sempre negado | Auditor atribuído com competência para verificar | Append-only; nova verificação | Negado |
| Submissões e relatórios | Snapshot integral: atribuição activa auditor/reviewer/observer; owner sem atribuição: apenas metadados/estado via RPC dedicada | Apenas versão publicada e permissão específica | RPC de submissão/emissão | Sem update; nova versão/adenda | Negado |
| Convites | Owner autorizado | Destinatário apenas por fluxo de aceitação, sem enumeração | RPC de convite | RPC de reenvio/revogação | Negado |
| Grants e permissões | Owner autorizado | Sem SELECT directo; estado mínimo do próprio via RPC | RPC após aceitação | RPC para alteração/revogação | Negado |
| Eventos de segurança | Owner autorizado | Negado | Triggers/RPC | Negado | Negado |

### Nota sobre permissões internas

A tabela acima não define uma nova hierarquia completa de equipa. O desenho físico deve mapear os papéis Core Owner/Editor/Viewer para permissões Inspect explícitas. Não presumir que `editor` do workspace equivale automaticamente a auditor responsável, gestor de modelos ou gestor de partilhas.

## 4. Projecção de dados externos

Não conceder SELECT directo nas tabelas internas de auditoria, resultados, evidências ou notas ao utilizador externo.

Criar uma camada de leitura externa, por exemplo RPCs `SECURITY INVOKER` ou views com permissões cuidadosamente configuradas, que:
1. derive o utilizador de `auth.uid()`;
2. valide grant aceite, activo e não expirado;
3. valide a permissão exacta;
4. valide auditoria submetida;
5. devolva apenas publicações activas e campos permitidos;
6. não exponha notas internas, IDs de outros clientes, dados de workspace, paths Storage ou metadados internos.

Uma view não é automaticamente segura só por ser view: confirmar comportamento de RLS (security invoker quando aplicável), grants sobre tabelas subjacentes e versão PostgreSQL/Supabase. Preferir RPC invoker explícita ou tabela de publicação com RLS própria se houver ambiguidade.

## 5. INSERT/UPDATE: não confiar no payload

- Em INSERT, `created_by`/`actor_id` deve ser derivado por trigger/RPC de `auth.uid()`; se coluna for enviada, CHECK/trigger garante igualdade.
- Organização e workspace derivam do registo pai, nunca de campo livre enviado pelo cliente.
- Em UPDATE, validar tanto `USING` como `WITH CHECK`; impedir mudança de organização, auditoria, autor, destinatário, estado protegido ou caminho Storage.
- Respostas externas são INSERT-only. Para corrigir uma resposta, criar nova versão/submissão ligada à anterior; não alterar nem apagar a anterior.
- Transições críticas (submeter, publicar, revogar, fechar, verificar eficácia) passam por operações transaccionais que validam pré-condições e registam evento.
- Evitar políticas UPDATE permissivas sobre grants, publicações, relatórios ou auditorias submetidas.

## 6. Storage — política específica

### Bucket

Bucket dedicado `fkt-inspect-private`, sempre privado, com limite de tamanho e MIME permitidos configurados. Os limites exactos dependem dos tipos de evidência aprovados.

### Estrutura de objecto

Caminho opaco, gerado no servidor, por exemplo:
`<organisation_uuid>/<audit_uuid>/<opaque_object_uuid>`

Não incluir email, nome, cliente, morada ou nome original no caminho. O caminho não substitui validação de ownership/grant.

### Leitura externa

Preferência de segurança: **download autenticado através de Storage com RLS por objecto**, verificando grant e publicação em cada pedido, sem emitir URL assinada bearer para utilizadores externos.

A política SELECT em `storage.objects` deve exigir:
- bucket correcto;
- objecto ligado a metadado de evidência existente;
- organização/auditoria coerentes;
- auditoria submetida;
- evidência publicada;
- grant activo e permissão `view_published_evidence` do `auth.uid()`.

Se o fluxo de visualização exigir URL assinada, usar Edge Function/proxy autenticado que revalide o grant em cada pedido. Não prometer revogação imediata de URL assinada prévia. URLs assinadas de curta duração são fallback operacional, não a opção de segurança preferida para ficheiros externos sensíveis.

### Upload externo

O cliente externo não recebe INSERT genérico no bucket. Criar uma intenção de upload associada a uma acção atribuída e grant válido; o servidor gera o caminho opaco e valida:
- acção aberta e atribuída ao destinatário;
- permissão `upload_assigned_action_evidence`;
- MIME/tamanho/quantidade;
- quota e rate limit;
- sessão e concessão activas.

A política Storage INSERT valida a intenção ainda válida e o actor. Após upload, uma operação de finalização verifica que o objecto existe, confere metadados/tamanho e associa-o atomicamente à resposta. Objectos sem finalização são limpos por rotina controlada após prazo curto.

Não permitir UPDATE/DELETE directo pelo cliente externo. A substituição é novo objecto/versão. Remoção por retenção é processo privilegiado e auditado.

### URLs e caches

- Não persistir URL assinada.
- Não colocar URLs bearer em logs, analytics ou eventos.
- Respostas de download sensíveis devem usar headers de não cache quando aplicável.
- O cliente não pode enumerar o bucket nem listar prefixos.
- Considerar thumbnails derivados como objectos separados, com a mesma política de autorização.

## 7. Convites e grants

- Tabela de convite não expõe token_hash nem destinatários a listagem externa.
- Aceitação é RPC transaccional: normalizar email, confirmar no servidor o email da conta através do Supabase Auth (incluindo `email_confirmed_at`), validar hash/expiração/uso, consumir token e criar grant com `auth.uid()`.
- Não permitir que a função receba destinatário `user_id`.
- Reenvio invalida convite anterior e cria token novo.
- Revogação altera estado e cria evento; não elimina grant.
- A autorização deve consultar o estado actual do grant em cada operação, sem cache de permissões no frontend.

## 8. Padrões do repositório a reutilizar — e limites

A revisão das migrações actuais identificou:
- helpers privados `private.workspace_can_read/write` com `auth.uid()` e `search_path` fixo no hardening do Lex;
- constraints compostas para impedir referências cruzadas no Lex/Vet/Works;
- bucket privado e validação de path em Storage;
- RPC controlada de anexos Works com verificação de metadados e ligação transaccional;
- testes pgTAP com `SET LOCAL ROLE authenticated` e claims de utilizador, em vez de testar apenas como service_role.

Não copiar directamente:
- helpers `workspace_can_read` como autorização externa Inspect;
- políticas de Storage baseadas apenas em workspace;
- acesso de todos os membros do workspace a todos os ficheiros;
- modelo de anexos `obras_*` como domínio Inspect.

O utilizador externo Inspect não é workspace member e a autorização depende de grant + publicação + estado + permissão por operação.

## 9. Plano de testes RLS por actor

| Actor | Deve conseguir | Não pode conseguir |
|---|---|---|
| Owner da consultora | Gerir organização, clientes, modelos, partilhas e auditorias | Contornar histórico/imutabilidade |
| Auditor atribuído | Executar auditorias atribuídas e publicar conforme permissão | Aceder a outra organização |
| Viewer interno | Consultar dados permitidos | Criar/alterar resultados |
| Externo com grant de leitura | Ver apenas publicações da auditoria concedida | Ler tabelas internas, outras auditorias ou ficheiros não publicados |
| Externo com resposta de acção | Inserir resposta na acção atribuída | Alterar acção/finding/resultado ou verificar eficácia |
| Externo com upload de evidência | Anexar ficheiro à resposta autorizada | Upload genérico, path arbitrário, outro audit/action |
| Externo sem workspace | Ver apenas partilhas próprias | Descobrir workspaces, clientes, membros ou módulo interno |
| Externo com workspace próprio | Manter contexto próprio e partilhas separadas | Misturar permissões entre organizações |
| Utilizador de outra consultora | Nada sobre organização alheia | Enumerar ou aceder por IDs conhecidos |

Testes devem incluir SELECT, INSERT, UPDATE, DELETE, RPC, Storage GET/POST/PUT e manipulação de IDs/path. A expectativa é negar no servidor, não apenas esconder elementos de UI.

## 10. Limites e próximos passos

Esta matriz é a referência de desenho aprovada; não é uma migração nem uma certificação de segurança runtime. Para qualquer trabalho futuro:
1. rever tabelas e privilégios existentes no esquema Core real;
2. validar assinatura/ownership de helpers e grants;
3. desenhar matriz exacta para cada tabela física;
4. implementar em Supabase local;
5. testar pgTAP com roles e claims reais;
6. executar testes negativos de Storage e RPC;
7. rever migrações e resultados em PR;
8. só aplicar à instância remota com autorização explícita.

A revisão combinou análise estática das migrações versionadas com consulta read-only ao catálogo da única BD remota em 28/11/2026. Confirmou-se que não existem tabelas Inspect nem bucket Inspect, e que a constraint `workspaces_modulo_check` ainda não permite `inspect`. Foram também verificadas as policies e constraints actuais de `workspaces` e `workspace_members`. Não foram executados testes RLS Inspect nem testes em runtime, porque o módulo ainda não tem tabelas/policies. Não declarar estas políticas seguras até aos testes locais/CI passarem.


## 11. Integridade de relações e publicações

Não implementar autorização baseada em identificadores polimórficos `resource_type/resource_id` sem FK real. Para evidências, usar associações tipadas com FKs compostas para organização/auditoria e recurso, ou tabelas de ligação separadas por tipo.

A publicação de resultados deve referir uma submissão/snapshot concreta; relatórios referem a submissão que os originou; evidências têm publicação própria. As funções de autorização recebem IDs de publicação/evidência tipados, não pares arbitrários de tipo e ID fornecidos pelo browser.

As constraints compostas devem garantir que auditoria, versão de modelo, critério, resultado, finding, acção, resposta, evidência e publicação pertencem ao mesmo âmbito. A aplicação não substitui estas constraints.


## 12. Regra de acesso interno — princípio de menor privilégio

A gestão da organização e o acesso ao conteúdo operacional de auditorias são capacidades distintas. Owner podem gerir a carteira, equipa, modelos e concessões, mas não recebem automaticamente acesso a notas internas, medições, evidências não publicadas ou resultados de todas as auditorias.

O acesso ao conteúdo de uma auditoria exige atribuição activa:
- `auditor`: execução e registo;
- `reviewer`: revisão, devolução e aprovação dentro das transições permitidas;
- `observer`: leitura;
- a atribuição pode coexistir com qualquer papel Core compatível, mas nunca substitui a membership Core activa.

A RLS deve testar explicitamente owner sem atribuição, editor sem atribuição e atribuição revogada. Todos devem ser negados no conteúdo da auditoria. As operações de gestão administrativa ficam limitadas aos metadados estritamente necessários e devem gerar eventos de auditoria quando afectem permissões ou estado.


## 13. Estado, revisão e publicação — autorização por transição

A autorização deve validar o estado actual, a atribuição activa e a operação pedida. Não basta validar o papel Core.

| Transição | Actor autorizado | Condições |
|---|---|---|
| `draft -> in_progress` | Auditor atribuído | Atribuição activa |
| `in_progress -> in_review` | Auditor atribuído | Autosave concluído; sem gravações pendentes |
| `in_review -> changes_requested` | Reviewer atribuído | Motivo obrigatório |
| `changes_requested -> in_review` | Auditor atribuído | Alterações guardadas |
| `in_review -> approved` | Reviewer atribuído | Revisão concluída |
| `approved -> submitted` | RPC transaccional | Snapshot/hash/número sequencial criados atomicamente |
| `submitted -> closed` | Actor interno autorizado | Acompanhamento concluído; evento de fecho |
| `* -> cancelled` | Owner ou reviewer autorizado | Motivo e evento obrigatório; não apagar dados |

A publicação externa é independente da submissão: exige permissão específica e aponta para uma submissão imutável. Revogar publicação não reabre nem altera auditoria submetida.

A auto-revisão é opção explícita da organização para equipas pequenas; deve ficar registada como excepção com actor e motivo. Nunca assumir auto-revisão silenciosa.

Os endpoints/RPC devem impedir transições inválidas, concorrência de submissão e actualização directa de estado pelo cliente. As operações de transição escrevem evento append-only na mesma transacção.

## 14. Extensão provisória da matriz — operação HACCP

Esta matriz acrescenta o domínio operacional. É uma proposta de autorização para #175, não SQL nem confirmação de que estes papéis já existem no Core.

| Domínio | Gerente do estabelecimento | Responsável HACCP | Colaborador | Consultor autorizado | Auditor atribuído |
|---|---|---|---|---|---|
| Dados do estabelecimento/áreas/equipamentos | Gerir | Consultar/editar conforme delegação | Consultar o necessário | Consultar/editar apenas com grant operacional explícito | Consultar se necessário à auditoria |
| Plano HACCP e versões | Consultar/aprovar internamente; não substituir validação técnica | Preparar/editar e submeter para aprovação | Consultar instruções aplicáveis | Consultar/rever apenas com grant; propor alterações | Consultar versão aplicável |
| Parâmetros e frequências | Aprovar configuração operacional | Configurar/propor segundo plano validado | Não alterar | Rever/configurar apenas com autorização expressa | Não alterar parâmetros operacionais |
| Tarefas e controlos previstos | Consultar/atribuir | Configurar e acompanhar | Consultar tarefas atribuídas | Consultar quando grant inclui operação | Consultar evidência amostrada |
| Registos de execução | Consultar e rever | Consultar/rever e validar | Criar registo para tarefa atribuída; corrigir apenas por evento justificado | Ler apenas com grant específico; sem reescrita | Ler amostras autorizadas |
| Higienização | Gerir plano e rever | Configurar/rever | Executar tarefas atribuídas | Ler/rever se autorizado | Ler amostras |
| Fornecedores/recepção/lotes | Gerir e consultar | Consultar/rever | Registar recepção e eventos atribuídos | Acesso mínimo concedido | Consultar amostras |
| Validades/preparações | Consultar/gerir | Configurar procedimento e rever | Registar abertura/preparação/eliminação atribuída | Consultar se autorizado | Consultar amostras |
| Não conformidades/acções | Atribuir e acompanhar | Gerir e verificar conforme competência | Reportar desvio e executar acção atribuída | Acompanhar apenas se grant e acção atribuída | Criar constatação de auditoria; não altera registo operacional |
| Auditorias | Consultar relatórios autorizados | Apoiar e responder | Sem acesso por defeito | Executar conforme papel/contrato | Executar/rever se atribuído |
| Administração de utilizadores | Gerir utilizadores do estabelecimento | Sem gestão global por defeito | Sem gestão | Sem gestão do workspace cliente | Sem gestão do workspace cliente |

### Regras obrigatórias
- Os papéis acima são funções Inspect atribuídas por organização/estabelecimento; não presumir que correspondem a owner/editor/viewer do workspace.
- Uma pessoa pode acumular funções, mas cada operação deve verificar atribuição activa e âmbito do estabelecimento.
- Consultor e auditor não recebem acesso operacional por pertencerem à carteira nem por terem acesso a uma auditoria partilhada.
- Registos submetidos não são alterados directamente; correcções geram evento com valor anterior/novo, actor, instante e motivo.
- O colaborador não altera plano, parâmetros, limites ou frequências.
- O gerente não pode transformar um parâmetro interno em obrigação legal nem dispensar validação profissional quando esta for necessária.
- O acesso externo é revogável e verificado no servidor em cada operação.
- A matriz final deve ser convertida em policies por tabela/operação e testes pgTAP negativos antes de DDL operacional.


## 15. Decisões de autorização fechadas para o MVP

### 15.1 Papéis e âmbito

- **Gerente:** administra utilizadores, áreas, equipamentos e configuração operacional do estabelecimento; consulta registos e acompanha NC. O primeiro gerente é nomeado por owner Core, apenas quando ainda não existe gerente activo. Depois do bootstrap, o gerente activo pode atribuir e terminar funções `haccp_responsible` e `staff`.
- **Responsável HACCP:** prepara/revê plano e procedimentos, configura controlos, valida registos, gere NC e verifica acções correctivas.
- **Colaborador:** consulta instruções necessárias, executa tarefas atribuídas, regista medições/higienização/recepção/óleos e reporta desvios.
- **Consultor:** não é papel geral do restaurante; recebe concessão explícita por estabelecimento/domínio/operação/período.
- **Auditor:** acede apenas ao âmbito e às amostras da auditoria atribuída, sem leitura geral do histórico operacional.

Regras de bootstrap e gestão de memberships:
- O utilizador alvo tem de pertencer ao mesmo workspace Core Inspect.
- Owner Core só pode nomear o primeiro gerente, se não existir nenhum gerente activo; não pode nomear outro gerente enquanto existir um activo.
- Um gerente activo pode atribuir ou terminar funções `haccp_responsible` e `staff`; não pode criar, substituir ou terminar a sua própria função de gerente.
- Owner Core pode terminar a função de gerente. Depois de terminada, pode nomear um novo primeiro gerente.
- É proibida a autoatribuição e a autorrevogação de qualquer função.
- Owner/editor Core sem membership Inspect não obtém acesso operacional por inerência.
- A função de autorização Inspect exige também que o utilizador continue a pertencer ao workspace Core associado; a remoção da membership Core retira o acesso operacional.
- A leitura da lista de memberships fica limitada a owner Core e gerente Inspect activo.

### 15.2 Matriz CRUD mínima

| Tipo de dado | Gerente | Responsável HACCP | Colaborador | Consultor com grant | Auditor atribuído |
|---|---|---|---|---|---|
| Configuração do estabelecimento, áreas e equipamentos | CRUD | R limitado; U apenas se delegado | R mínimo | Operações explicitadas no grant | R apenas amostra |
| Plano e versões em rascunho | R/U; publicação sujeita a aprovação definida | CRUD; submete para aprovação | R | R/propor alterações se grant | R versão ligada à auditoria |
| Versão publicada | R; não altera conteúdo | R; não altera conteúdo | R instruções | R se grant | R se auditoria |
| Controlos e parâmetros | CRUD operacional, sem alterar versão publicada | CRUD em nova versão | R | R/U só se grant expresso | R |
| Tarefas atribuídas | R e reatribuição | R e gestão | R; executar | R se grant | R amostral |
| Registos submetidos | R; sem reescrita | R/rever; correcção por evento | Criar; sem UPDATE/DELETE | R se grant; sem reescrita | R amostral |
| Recepção/lotes/validades/óleos | CRUD de configuração e R | R/rever; configuração aplicável | Criar eventos atribuídos; sem apagar histórico | R ou operação explicitada | R amostral |
| NC/acções correctivas | Gerir/atribuir/acompanhar | Gerir/verificar | Reportar e executar atribuídas | Acompanhar se grant explícito | Criar finding, sem editar registos de origem |
| Utilizadores/memberships | Gerir | Sem gestão geral | Sem gestão | Sem gestão | Sem gestão |

R = leitura; C = criação; U = actualização; D = eliminação. D não é permitido para registos históricos, tarefas executadas, versões publicadas, medições submetidas, eventos, lotes com movimentos ou evidências referenciadas.

### 15.3 Regras de enforcement

1. Toda a policy valida `auth.uid()`, organização e estabelecimento através de relações de servidor; nunca confiar em `user_id`, `role` ou tenant enviados no payload.
2. Gerente/responsável/colaborador só têm acesso enquanto membership activa e dentro da vigência.
3. Consultor/auditor só têm acesso com grant activo, scope de estabelecimento, domínio, operação e intervalo temporal. Revogação produz efeito na próxima query/RPC.
4. Owner do workspace Core e Administrador Global não recebem acesso automático ao conteúdo operacional privado das auditorias; esse conteúdo continua sujeito a atribuição explícita e aos restantes gates do domínio.
5. Escrita de registos submetidos, publicação de versão, geração de tarefas e transições NC/acções ocorre por RPC transaccional com validação de estado, actor e motivo.
6. Storage é privado; autorização de download consulta a autorização do registo pai. Não basta conhecer o caminho do objecto.
7. Testes pgTAP obrigatórios: utilizador sem membership; membership expirada/revogada; utilizador de outro estabelecimento; consultor sem grant; grant fora do período; auditor de outra auditoria; owner Core sem função Inspect; colaborador a tentar editar parâmetro ou registo submetido.
8. O desenho desta matriz ainda exige revisão de compatibilidade com as funções Core existentes antes de escrever policies SQL.


## 16. Estado da implementação da carteira — 28/11/2026

A matriz acima descreve o alvo de autorização do Inspect completo. A única parte já implementada é a carteira: `inspect_organisations`, `inspect_parties`, `inspect_clients`, `inspect_establishments` e `inspect_client_establishments`. A migração `20261128193443_fkt_inspect_portfolio_permissions` concede SELECT/INSERT/UPDATE mínimos a `authenticated` conforme policies e grants por coluna; `anon`/`PUBLIC` não têm acesso e não há DELETE. `inspect_parties` permanece read-only. A gestão de organização é owner para criação e owner para renomear; a carteira permite escrita a owner/editor nas restantes tabelas, limitada aos campos concedidos.

A migração local `20261128220000_fkt_inspect_establishment_structure.sql` define memberships, áreas e equipamentos, com RLS e funções de autorização Inspect. A política de bootstrap/gestão descrita na secção 15.1 está implementada na branch de revisão e é coberta por testes comportamentais pgTAP. A migração continua sem aplicação remota; a aprovação depende da CI completa e da revisão das restantes dependências de segurança. As permissões de consultor/auditor, registos HACCP e Storage continuam por implementar. Não reutilizar `workspace_can_write` isoladamente para autorizar conteúdo operacional.


## 14. Política aprovada — estados da organização e do estabelecimento (29/11/2026)

**Decisão de produto/segurança aprovada:** suspender ou arquivar uma organização, ou inactivar/arquivar um estabelecimento, bloqueia novas operações. O histórico é conservado e permanece consultável apenas pela gestão Inspect autorizada. A função Inspect terminada ou a membership Core removida revoga o acesso operacional do colaborador.

### 14.1 Estados e capacidades

| Estado | Gestão Inspect (manager / haccp_responsible com membership Core activa) | Staff com função activa | Escrita operacional |
|---|---|---|---|
| Organização `active` + estabelecimento `active` | Consulta histórico e opera conforme papel | Consulta/actua conforme atribuição e papel | Permitida conforme papel e workflow |
| Organização `suspended` | Consulta histórico existente | Sem acesso operacional | Bloqueada |
| Organização `archived` | Consulta histórico existente, em modo de leitura | Sem acesso operacional | Bloqueada |
| Estabelecimento `inactive` | Consulta histórico desse estabelecimento | Sem acesso operacional | Bloqueada nesse estabelecimento |
| Estabelecimento `archived` | Consulta histórico desse estabelecimento, em modo de leitura | Sem acesso operacional | Bloqueada nesse estabelecimento |

A gestão histórica significa os papéis Inspect activos `manager` e `haccp_responsible`, desde que o actor continue a pertencer ao workspace Core ligado à organização. Não concede acesso automático ao owner Core sem membership Inspect. A suspensão/arquivamento não apaga memberships, tarefas, registos, eventos ou evidências.

### 14.2 Separação obrigatória de helpers

Não acrescentar a condição de estado ao helper actual e assumir que isso resolve todas as operações: o helper actual é usado tanto por SELECT como por escrita e bloquearia também a consulta histórica.

A implementação deve separar claramente:

- **Autorização operacional activa:** actor autenticado, membership Core activa, membership Inspect temporal activa e organização + estabelecimento ambos `active`. Usada para INSERT/UPDATE, RPCs operacionais e acesso staff a dados operacionais.
- **Consulta de histórico pela gestão:** actor autenticado, membership Core activa, membership Inspect temporal activa com papel `manager` ou `haccp_responsible`, sem exigir que a organização/estabelecimento estejam activos. Usada apenas em SELECT histórico.
- **Acesso staff:** exige estado activo da organização e estabelecimento, função Inspect activa e atribuição activa quando o recurso a exige. Nunca herda a excepção de consulta histórica da gestão.
- **Gestão administrativa de metadados:** operações de gestão de organização/carteira são distintas do acesso operacional e devem seguir as permissões Core já definidas; não usar esta excepção para reactivar uma organização/estabelecimento.
- **Offboarding:** revogar/terminar uma função Inspect continua permitido durante suspensão, inactivação ou arquivo, por manager activo ou owner Core conforme a hierarquia existente. Conceder novas funções operacionais fica bloqueado enquanto a organização ou estabelecimento não estiver activo.

### 14.3 Aplicação por domínio

- HACCP: gestão consulta versões, processos, perigos, medidas e parâmetros históricos; escrita/edição/publicação bloqueada fora de estados activos.
- Monitorização: gestão consulta controlos, atribuições, tarefas, registos e eventos; staff não consulta nem submete registos quando a organização/estabelecimento deixa de estar activo.
- Higienização: gestão consulta planos, atribuições, tarefas, registos e eventos; staff não consulta nem executa tarefas quando a organização/estabelecimento deixa de estar activo.
- Atribuições históricas não restauram acesso de um colaborador cuja função Inspect terminou. A consulta de atribuições pela própria pessoa também exige função activa; a gestão pode consultar o histórico.
- A gestão Inspect mantém consulta histórica das memberships do estabelecimento durante suspensão/inactivação; manager pode revogar funções inferiores durante esse período, mas não conceder novas funções operacionais. Owner Core mantém a gestão da função manager conforme a hierarquia existente.
- RPCs de geração, submissão, correcção, aprovação e publicação devem validar estado activo no servidor, independentemente da RLS ou da visibilidade da interface.

### 14.4 Testes pgTAP obrigatórios

Para organização `suspended` e `archived`, e estabelecimento `inactive` e `archived`, testar separadamente:

1. Manager e responsável HACCP com membership Core e Inspect activas conseguem SELECT do histórico.
2. Staff com função/atribuição activa deixa de consultar dados operacionais.
3. INSERT/UPDATE e RPCs operacionais são recusados para todos os papéis, incluindo gestão.
4. RPCs de publicação/aprovação não podem alterar estado nem publicar versões.
5. Actor sem membership Inspect, com função terminada ou com membership Core removida não obtém acesso histórico.
6. Regressar o estado a `active` não reabre funções Inspect terminadas nem atribuições expiradas.
7. Nenhum registo histórico é eliminado ou reescrito pela mudança de estado.

Cobertura mínima em HACCP, monitorização e higienização. Testar chamadas directas às RPCs, não apenas UI/RLS.

### 14.5 Estado da implementação

Esta secção regista a decisão aprovada; não significa que o SQL já a implemente. A implementação deve ser feita em nova migração, com testes locais pgTAP e CI. Não alterar migrações históricas nem aplicar alterações à BD remota sem autorização explícita.


## Correcção de estado — 01/12/2026

As notas de baseline de 28/11 abaixo são históricas. A constraint do módulo Inspect e a fundação operacional já foram aplicadas; existe agora o bucket privado `inspect-evidencias` para anexos operacionais de monitorização, higienização e recepção. Isto não implementa evidências genéricas de auditoria. Para o estado actual, consultar `fkt-inspect-implementation-reconciliation.md`. A matriz abaixo continua a ser uma especificação candidata e não deve ser tratada como prova de políticas já implementadas.
\n\n## 17. RLS por tabela — primeira fase de templates de auditoria (01/12/2026)

O contrato detalhado está em `fkt-inspect-audit-template-contract.md`. Esta matriz substitui a proposta preliminar abaixo e não autoriza DDL adicional. A migration `20261208161000_global_admin_owner_equivalent_workspace_access.sql` introduziu `private.workspace_has_owner_access(uuid)` e o helper dedicado `private.inspect_can_manage_audit_templates(uuid)`. Este último valida a identidade autenticada, o acesso Owner-equivalente (Owner ou Administrador Global), o estado `active` da organização e a activação do módulo Inspect. As policies de templates/versões devem usar o helper dedicado, não inferir a capacidade editorial apenas de `workspace_can_write`; a execução de auditorias continua sujeita a atribuições Inspect próprias.

| Tabela | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `inspect_audit_templates` | Apenas utilizador autenticado com capacidade Inspect explícita de consultar/gerir modelos e membership Core/Inspect activa; nunca externo | Capacidade Inspect explícita de criar modelos + workspace Core activo + organização `active` | Mesmas condições; apenas campos de metadados permitidos | Negado |
| `inspect_audit_template_versions` | Acesso autorizado ao modelo e às versões, segundo capacidade Inspect explícita; leitura histórica separada da escrita | Capacidade explícita de criar versão draft + workspace Core/Inspect activos + organização `active` | Apenas conteúdo editorial enquanto `draft`; colunas de estado/publicação/retirada/hash protegidas e alteradas apenas por RPC transaccional | Negado |
| `inspect_audit_sections` | Herdado da autorização de SELECT da versão-pai | Capacidade explícita de gerir modelos e versão-pai em `draft` | Capacidade explícita de gerir modelos e versão-pai em `draft` | Negado directamente |
| `inspect_audit_criteria` | Herdado da autorização de SELECT da versão-pai | Capacidade explícita de gerir modelos e versão-pai em `draft` | Capacidade explícita de gerir modelos e versão-pai em `draft` | Negado directamente |

### Condições comuns e limites

- A autorização de escrita do catálogo valida `auth.uid()`, membership Core efectiva, papel Core `owner` e organização `active`. Não exige membership Inspect por estabelecimento: os templates são organizacionais e o esquema actual só modela memberships Inspect por estabelecimento. A execução operacional de auditorias exige, separadamente, função Inspect e atribuição à auditoria.
- Não inferir capacidade de gerir modelos de `editor`, `manager` ou `haccp_responsible`. A decisão aprovada reserva-a a Core `owner`, validada pelo helper Core e pelo estado da organização.
- A leitura histórica, se aprovada para determinados papéis Inspect, é separada da escrita e não permite criar/alterar modelos quando a organização está `suspended` ou `archived`.
- Versões `in_review`, `published` ou `retired` não permitem edição directa de conteúdo. A devolução a `draft`, publicação e retirada são transições transaccionais com actor derivado de `auth.uid()`, motivo quando aplicável e evento append-only.
- As quatro tabelas têm RLS activa, grants mínimos a `authenticated`, sem privilégios `anon`/`PUBLIC` e sem DELETE. As FKs compostas têm de impedir referências cruzadas entre organização, template e versão.
- O acesso externo por auditoria não concede acesso a templates ou versões.
- Testes pgTAP devem cobrir papéis Core sem capacidade Inspect, membership Core ausente, organização suspensa/arquivada; testar expressamente que owner sem membership Inspect por estabelecimento conseguem gerir templates, versão fora de draft, tentativas de alteração de colunas protegidas e acesso externo directo.

**Gate:** não criar nem aplicar migração até estar aprovada a matriz de papéis/capacidades para gerir modelos e os testes locais cobrirem as regras acima.


## 18. Papéis aprovados para gestão de modelos de auditoria — decisão inicial de 01/12/2026, actualizada em 08/12/2026

A decisão inicial reservava a gestão editorial ao Owner do workspace. A regra vigente da issue #576 concede também ao Administrador Global capacidade operacional equivalente à do Owner, através de `private.workspace_has_owner_access(uuid)` e do helper Inspect dedicado `private.inspect_can_manage_audit_templates(uuid)`. Não existe papel `admin` de workspace; memberships `admin` legadas não conferem autoridade.

| Operação | Core Owner | Administrador Global | Core Editor | Core Viewer |
|---|---:|---:|---:|---:|
| SELECT de templates/versões | Sim, com autorização activa | Sim, via helper dedicado | Conforme policy de leitura | Conforme policy de leitura |
| Criar template/versão draft | Sim | Sim, se organização e módulo estiverem activos | Não | Não |
| Editar draft | Sim | Sim, se organização e módulo estiverem activos | Não | Não |
| Submeter para revisão | Sim | Sim, se organização e módulo estiverem activos | Não | Não |
| Devolver a draft com motivo | Sim | Sim, se organização e módulo estiverem activos | Não | Não |
| Publicar/retirar | Sim | Sim, se organização e módulo estiverem activos | Não | Não |
| Executar auditoria | Só com atribuição activa | Só com atribuição activa; sem função Inspect automática | Só com atribuição activa | Não |
| Ler conteúdo operacional privado | Só com âmbito/atribuição autorizada | Só com âmbito/atribuição autorizada | Só com âmbito/atribuição autorizada | Só leitura no âmbito autorizado |
| INSERT/UPDATE/DELETE de conteúdo operacional | Conforme atribuição e operação | Conforme atribuição e operação, sem contornar os gates de domínio | Conforme atribuição e operação | Nunca |

Condições cumulativas para gestão editorial: `auth.uid()`, acesso Owner-equivalente pelo helper central, organização Inspect `active` e módulo Inspect activo. O helper dedicado calcula estas condições no servidor/BD; não exigir membership Inspect por estabelecimento para gerir o catálogo organizacional. Não aceitar claims/payload do cliente como autoridade.

A atribuição de auditoria nunca concede gestão do catálogo. Nem Owner nem Administrador Global recebem acesso automático às notas, medições ou evidências privadas de uma auditoria concreta: o conteúdo operacional continua sujeito a atribuição explícita. O Administrador Global não recebe automaticamente funções Inspect de auditor, reviewer, observer ou manager. Viewer não executa auditorias nem chama RPCs de escrita.

As transições editoriais são transaccionais e auditadas. Não há UPDATE directo de estado, metadados de publicação/hash, nem DELETE. O conteúdo só é editável em `draft`; publicação congela a versão e exige snapshot/hash, actor/data e evento append-only. A organização suspensa/arquivada ou o módulo inactivo bloqueiam as escritas editoriais.

Testes pgTAP devem provar Owner e Administrador Global autorizados através do helper dedicado, Editor/Viewer e membership `admin` legada recusados em gestão de modelos, Editor limitado à auditoria atribuída, Viewer read-only, ausência de acesso automático a conteúdo privado e bloqueio por organização/módulo inactivos.



## 19. Policies implementadas para auditorias e acesso externo — 01/12/2026

As PRs #358–#361 acrescentam as seguintes regras executáveis:

| Recurso | SELECT | Escrita |
|---|---|---|
| `inspect_audits` | Owner para metadados históricos; utilizador interno com atribuição activa | RPCs/fluxos controlados; sem alteração directa de estado ou tenant |
| `inspect_audit_assignments` | Owner e destinatário da atribuição | Apenas RPCs de atribuir/revogar |
| `inspect_audit_assignment_events` | Owner e destinatário | Append-only; sem UPDATE/DELETE |
| `inspect_audit_evidence` | Owner para metadados; utilizador com atribuição activa | Registo via RPC após preflight |
| `storage.objects` no bucket Inspect | Objecto ligado a evidência operacional autorizada ou a auditoria com atribuição activa | Sem INSERT directo autenticado; upload via Edge Function |
| `inspect_access_invitations` | Owner; SELECT por colunas, excluindo `token_hash` | RPCs de criação/reenvio/revogação |
| `inspect_access_grants` | Owner | RPCs de aceitação/revogação |
| `inspect_access_grant_permissions` | Owner | RPC de alteração com motivo |
| `inspect_access_events` | Owner | Append-only; sem UPDATE/DELETE |

### 19.1. Regras críticas

- Não atribuir auditorias a utilizadores fora do workspace da organização.
- Core viewer só pode receber `observer`; auditor/reviewer exige owner/editor.
- Reavaliar o papel Core actual em cada pedido.
- Revogação corta imediatamente o acesso operacional; gestores conservam histórico e podem fazer offboarding durante suspensão.
- Evidência binária exige atribuição activa, mesmo quando owner consegue consultar metadados.
- Convites externos não criam membership em `workspace_members`.
- Aceitação exige email confirmado e correspondência exacta; token de uso único, hash-only em repouso e TTL máximo de 7 dias.
- Grants externos não dão SELECT directo às tabelas internas.
- `inspect_has_active_access_grant` é apenas entitlement; o consumidor deve ainda exigir publicação concreta e verificar a permissão do recurso.

A suite pgTAP de auditoria/atribuições/evidências/grants cobre 103 asserções após a extensão de isolamento por cliente na PR #363. A reconstrução integral das migrações e os testes de base de dados passaram em CI. A matriz não substitui os testes de UI nem a validação de rotas/publicações externas.

## 20. Reconciliação do catálogo remoto — 18/12/2026

Consulta read-only à instância Supabase FKT, projecto `gllrqrqonwuacjxbtgnp`:

| Superfície | Estado observado |
|---|---|
| Tabelas `public.inspect_*` | 68; RLS activa em todas |
| Policies | 268; nenhuma tabela Inspect sem policy |
| GRANTs directos de tabelas | Apenas `SELECT` para `authenticated`; sem GRANT directo observado para `anon`/ `PUBLIC` |
| Escritas | Mediadas por RPCs/Edge Functions; sem DML directo concedido ao cliente |
| Cursores de tarefas | Sem privilégios directos concedidos a `authenticated`, `anon` ou `PUBLIC` |
| `inspect-evidencias` | Privado; uma policy SELECT autenticada, condicionada à evidência e autorização |
| `inspect-relatorios` | Privado; sem policy directa em `storage.objects`; download mediado por Edge Function |
| Edge Functions de evidência/relatório | Upload, geração e download activos; `verify_jwt=true` |

As RPCs Inspect consultadas têm `EXECUTE` para `authenticated`, sem `EXECUTE` para `anon`. As funções `SECURITY DEFINER` Inspect identificadas usam `search_path` vazio/fixado. Isto confirma a configuração de catálogo, não a correcção de cada validação interna.

A revisão estática dos três fluxos Edge Function confirmou validação de sessão/conta, autorização por RPC, validação de tipo/tamanho no upload e verificação SHA-256 do PDF gerado/descarregado. Não foram executados pedidos autenticados de runtime.

A política de retenção/eliminação continua pendente e é coordenada com a issue #473. Não executar purge nem definir prazos arbitrários.


---

## Fotografia de policies public.inspect_* — 27/12/2026

**Fonte:** consulta read-only a `pg_policies` na Supabase oficial `gllrqrqonwuacjxbtgnp`.

- 68 tabelas `public.inspect_*` identificadas.
- 268 policies no total.
- As 68 tabelas têm RLS activa (inventário físico em `fkt-inspect-physical-data-dictionary.md`).
- Todas as policies observadas indicam o role `authenticated`; não foi observada policy dirigida a `anon` ou `PUBLIC` nesta superfície.
- As duas tabelas de cursores (`inspect_cleaning_schedule_cursors` e `inspect_monitoring_schedule_cursors`) têm uma policy `ALL` cada; o acesso efectivo continua limitado por GRANTs/RPCs e não se deve criar acesso directo apenas para silenciar avisos.

| Tabela | Policies | Comandos declarados | Roles |
|---|---:|---|---|
| `inspect_access_events` | 3 | ALL, SELECT | authenticated |
| `inspect_access_grant_permissions` | 3 | ALL, SELECT | authenticated |
| `inspect_access_grants` | 3 | ALL, SELECT | authenticated |
| `inspect_access_invitations` | 3 | ALL, SELECT | authenticated |
| `inspect_areas` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_audit_assignment_events` | 3 | ALL, SELECT | authenticated |
| `inspect_audit_assignments` | 3 | ALL, SELECT | authenticated |
| `inspect_audit_criteria` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_audit_evidence` | 3 | ALL, SELECT | authenticated |
| `inspect_audit_internal_notes` | 4 | ALL, INSERT, SELECT | authenticated |
| `inspect_audit_measurements` | 4 | ALL, INSERT, SELECT | authenticated |
| `inspect_audit_result_events` | 3 | ALL, SELECT | authenticated |
| `inspect_audit_results` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_audit_sections` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_audit_state_events` | 3 | ALL, SELECT | authenticated |
| `inspect_audit_submission_amendment_events` | 3 | ALL, SELECT | authenticated |
| `inspect_audit_submission_amendment_items` | 3 | ALL, SELECT | authenticated |
| `inspect_audit_submissions` | 3 | ALL, SELECT | authenticated |
| `inspect_audit_template_events` | 3 | ALL, SELECT | authenticated |
| `inspect_audit_template_versions` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_audit_templates` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_audits` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_cleaning_assignments` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_cleaning_plans` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_cleaning_record_events` | 3 | ALL, SELECT | authenticated |
| `inspect_cleaning_records` | 3 | ALL, SELECT | authenticated |
| `inspect_cleaning_schedule_cursors` | 1 | ALL | authenticated |
| `inspect_cleaning_tasks` | 3 | ALL, SELECT | authenticated |
| `inspect_client_establishments` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_clients` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_control_measures` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_control_parameters` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_equipment` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_establishment_memberships` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_establishments` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_food_products` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_food_safety_plan_versions` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_food_safety_plans` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_haccp_version_events` | 3 | ALL, SELECT | authenticated |
| `inspect_hazards` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_lot_events` | 3 | ALL, SELECT | authenticated |
| `inspect_lot_openings` | 3 | ALL, SELECT | authenticated |
| `inspect_lot_receipt_items` | 4 | ALL, INSERT, SELECT | authenticated |
| `inspect_lot_transformation_inputs` | 4 | ALL, INSERT, SELECT | authenticated |
| `inspect_lot_transformations` | 4 | ALL, INSERT, SELECT | authenticated |
| `inspect_lots` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_monitoring_assignments` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_monitoring_controls` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_monitoring_record_events` | 3 | ALL, SELECT | authenticated |
| `inspect_monitoring_records` | 3 | ALL, SELECT | authenticated |
| `inspect_monitoring_schedule_cursors` | 1 | ALL | authenticated |
| `inspect_monitoring_tasks` | 3 | ALL, SELECT | authenticated |
| `inspect_nonconformities` | 4 | ALL, INSERT, SELECT | authenticated |
| `inspect_nonconformity_actions` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_nonconformity_events` | 3 | ALL, SELECT | authenticated |
| `inspect_nonconformity_evidence` | 4 | ALL, INSERT, SELECT | authenticated |
| `inspect_nonconformity_sources` | 4 | ALL, INSERT, SELECT | authenticated |
| `inspect_nonconformity_verifications` | 3 | ALL, SELECT | authenticated |
| `inspect_organisations` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_parties` | 3 | ALL, SELECT | authenticated |
| `inspect_process_steps` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_processes` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_receipt_events` | 3 | ALL, SELECT | authenticated |
| `inspect_receipt_items` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_receipts` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |
| `inspect_record_evidence` | 3 | ALL, SELECT | authenticated |
| `inspect_reports` | 3 | ALL, SELECT | authenticated |
| `inspect_suppliers` | 5 | ALL, INSERT, SELECT, UPDATE | authenticated |

**Limite:** esta fotografia enumera metadados de policies (tabela, comando e roles), não reproduz nem valida as expressões `USING`/`WITH CHECK`, permissões de funções, triggers ou comportamento efectivo por JWT. A matriz semântica por operação continua por reconciliar; não marcar a aceitação de #158 como concluída apenas com estes números. Não foram alteradas policies, grants, funções ou dados.


## GRANTs directos e Storage — fotografia read-only de 27/12/2026

- Nas 68 tabelas `public.inspect_*`, o role `authenticated` tem apenas `SELECT` directo em 65 tabelas; não tem GRANT directo de tabela em `inspect_access_invitations`, `inspect_cleaning_schedule_cursors` e `inspect_monitoring_schedule_cursors`.
- Não foram observados GRANTs directos de tabela para `anon` ou `PUBLIC` nas 68 tabelas Inspect.
- Buckets `inspect-evidencias` e `inspect-relatorios` confirmados privados. Limites observados: 10 MiB para PDF/JPEG/PNG em evidências; 20 MiB para PDF em relatórios.
- Policy Storage observada: `inspect_evidencias_read_linked` permite SELECT autenticado quando o objecto está ligado a evidência operacional autorizada ou a evidência de auditoria autorizada, através dos helpers Inspect. Não foi observada policy directa para o bucket de relatórios; a descarga continua mediada por Edge Function, conforme reconciliação de implementação.

**Limite:** GRANTs e policies são camadas distintas. A ausência de GRANT directo não significa ausência de acesso por RPC/Edge Function; esta fotografia não testa tokens/JWT nem valida o corpo de todas as funções. Não foram alterados GRANTs, policies, buckets ou ficheiros.


## Schema `private` e EXECUTE de funções Inspect — fotografia read-only de 27/12/2026

- O catálogo PostgreSQL confirma `USAGE` no schema `private` para `authenticated`; `anon` e `service_role` não têm esse privilégio. Não existe privilégio `CREATE` para estes papéis.
- Foram encontradas 101 rotinas `private.inspect_*`; 64 são `SECURITY DEFINER`.
- 45 das 101 rotinas têm `EXECUTE` explícito para `authenticated`; nenhuma tem `EXECUTE` para `PUBLIC` ou `anon`.
- O repositório não define em `supabase/config.toml` a lista de schemas expostos pelo PostgREST; essa configuração é externa ao ficheiro versionado. Por isso, esta consulta SQL **não confirma** se `private` está ou não exposto pela Data API do projecto.

**Conclusão limitada:** os ACLs SQL não mostram execução anónima/pública, mas também não permitem afirmar que as funções privadas sejam inacessíveis por API. Antes de aprovar esta fronteira, confirmar a lista efectiva de schemas expostos no Supabase Dashboard/API settings e, se `private` estiver exposto, restringi-lo/retirar exposição; não alterar grants em produção sem revisão do impacto nos helpers usados por policies e RPCs. Esta nota não reabre a revisão geral de funções `SECURITY DEFINER`; regista apenas a fronteira de exposição do schema.


### Verificação adicional da configuração PostgREST — 27/12/2026

- Consultados `pg_db_role_setting` para o role `authenticator`, role `postgres` e configuração ao nível da base de dados: não foi encontrada definição `pgrst.db_schemas` nestes catálogos.
- `current_setting('pgrst.db_schemas', true)` também devolveu NULL na sessão SQL usada.
- Isto **não revela a lista efectiva de schemas expostos**: a configuração pode ser gerida pelo serviço PostgREST/Supabase fora destes parâmetros SQL consultáveis. A documentação oficial do Supabase indica que a lista de schemas expostos é gerida em Dashboard → Integrations → Data API → Exposed schemas.
- Resultado: a exposição de `private` permanece **não confirmada**. Não é correcto inferir que está exposto, nem que está protegido, a partir destes resultados.

Referência operacional: [Supabase — Securing your API](https://supabase.com/docs/guides/api/securing-your-api). Não foram alteradas configurações.


## Catálogo literal de policies do catálogo remoto — 27/12/2026

Fonte: `pg_policies`, schema `public`, tabelas `inspect_%`, consulta read-only. Total: 268 policies. As expressões abaixo são transcritas do catálogo; a sua presença não equivale a validação semântica. A revisão deve considerar composição permissive/restrictive, herança de gates, funções chamadas, operação e transições de estado.

| Tabela | Policy | Tipo | Roles | Operação | USING | WITH CHECK |
|---|---|---|---|---|---|---|
| `inspect_access_events` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_access_events` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_access_events` | `inspect_access_events_select_manager` | PERMISSIVE | authenticated | SELECT | private.inspect_is_audit_workspace_manager(audit_id) |  |
| `inspect_access_grant_permissions` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_access_grant_permissions` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_access_grant_permissions` | `inspect_access_grant_permissions_select_manager` | PERMISSIVE | authenticated | SELECT | private.inspect_is_audit_workspace_manager(audit_id) |  |
| `inspect_access_grants` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_access_grants` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_access_grants` | `inspect_access_grants_select_manager` | PERMISSIVE | authenticated | SELECT | private.inspect_is_audit_workspace_manager(audit_id) |  |
| `inspect_access_invitations` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_access_invitations` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_access_invitations` | `inspect_access_invitations_select_manager` | PERMISSIVE | authenticated | SELECT | private.inspect_is_audit_workspace_manager(audit_id) |  |
| `inspect_areas` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_areas` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_areas` | `inspect_areas_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) |
| `inspect_areas` | `inspect_areas_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['staff'::text])) |  |
| `inspect_areas` | `inspect_areas_update` | PERMISSIVE | authenticated | UPDATE | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) |
| `inspect_audit_assignment_events` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audit_assignment_events` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audit_assignment_events` | `inspect_audit_assignment_events_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_is_audit_workspace_manager(audit_id) OR ((user_id = ( SELECT auth.uid() AS uid)) AND private.inspect_is_audit_workspace_member(audit_id))) |  |
| `inspect_audit_assignments` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audit_assignments` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audit_assignments` | `inspect_audit_assignments_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_is_audit_workspace_manager(audit_id) OR ((user_id = ( SELECT auth.uid() AS uid)) AND private.inspect_is_audit_workspace_member(audit_id))) |  |
| `inspect_audit_criteria` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audit_criteria` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audit_criteria` | `inspect_audit_criteria_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_can_edit_audit_template_version(inspect_organisation_id, template_version_id) |
| `inspect_audit_criteria` | `inspect_audit_criteria_select` | PERMISSIVE | authenticated | SELECT | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_audit_criteria.inspect_organisation_id) AND private.workspace_can_read(io.workspace_id)))) |  |
| `inspect_audit_criteria` | `inspect_audit_criteria_update` | PERMISSIVE | authenticated | UPDATE | private.inspect_can_edit_audit_template_version(inspect_organisation_id, template_version_id) | private.inspect_can_edit_audit_template_version(inspect_organisation_id, template_version_id) |
| `inspect_audit_evidence` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audit_evidence` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audit_evidence` | `inspect_audit_evidence_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_is_audit_workspace_manager(audit_id) OR private.inspect_can_access_audit_evidence(audit_id)) |  |
| `inspect_audit_internal_notes` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audit_internal_notes` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audit_internal_notes` | `inspect_audit_internal_notes_insert_auditor_reviewer` | PERMISSIVE | authenticated | INSERT |  | private.inspect_can_access_internal_audit_notes(audit_id) |
| `inspect_audit_internal_notes` | `inspect_audit_internal_notes_select_auditor_reviewer` | PERMISSIVE | authenticated | SELECT | private.inspect_can_access_internal_audit_notes(audit_id) |  |
| `inspect_audit_measurements` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audit_measurements` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audit_measurements` | `inspect_audit_measurements_insert_auditor` | PERMISSIVE | authenticated | INSERT |  | private.inspect_can_edit_audit_results(audit_id) |
| `inspect_audit_measurements` | `inspect_audit_measurements_select_assigned` | PERMISSIVE | authenticated | SELECT | private.inspect_has_active_audit_assignment(audit_id, ARRAY['auditor'::text, 'reviewer'::text, 'observer'::text]) |  |
| `inspect_audit_result_events` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audit_result_events` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audit_result_events` | `inspect_audit_result_events_select_assigned` | PERMISSIVE | authenticated | SELECT | private.inspect_has_active_audit_assignment(audit_id, ARRAY['auditor'::text, 'reviewer'::text, 'observer'::text]) |  |
| `inspect_audit_results` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audit_results` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audit_results` | `inspect_audit_results_insert_auditor` | PERMISSIVE | authenticated | INSERT |  | private.inspect_can_edit_audit_results(audit_id) |
| `inspect_audit_results` | `inspect_audit_results_select_assigned` | PERMISSIVE | authenticated | SELECT | private.inspect_has_active_audit_assignment(audit_id, ARRAY['auditor'::text, 'reviewer'::text, 'observer'::text]) |  |
| `inspect_audit_results` | `inspect_audit_results_update_auditor` | PERMISSIVE | authenticated | UPDATE | private.inspect_can_edit_audit_results(audit_id) | private.inspect_can_edit_audit_results(audit_id) |
| `inspect_audit_sections` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audit_sections` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audit_sections` | `inspect_audit_sections_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_can_edit_audit_template_version(inspect_organisation_id, template_version_id) |
| `inspect_audit_sections` | `inspect_audit_sections_select` | PERMISSIVE | authenticated | SELECT | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_audit_sections.inspect_organisation_id) AND private.workspace_can_read(io.workspace_id)))) |  |
| `inspect_audit_sections` | `inspect_audit_sections_update` | PERMISSIVE | authenticated | UPDATE | private.inspect_can_edit_audit_template_version(inspect_organisation_id, template_version_id) | private.inspect_can_edit_audit_template_version(inspect_organisation_id, template_version_id) |
| `inspect_audit_state_events` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audit_state_events` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audit_state_events` | `inspect_audit_state_events_select_assigned` | PERMISSIVE | authenticated | SELECT | private.inspect_can_read_audit(audit_id) |  |
| `inspect_audit_submission_amendment_events` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audit_submission_amendment_events` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audit_submission_amendment_events` | `inspect_audit_submission_amendment_events_select_assigned` | PERMISSIVE | authenticated | SELECT | private.inspect_has_active_audit_assignment(audit_id, ARRAY['auditor'::text, 'reviewer'::text, 'observer'::text]) |  |
| `inspect_audit_submission_amendment_items` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audit_submission_amendment_items` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audit_submission_amendment_items` | `inspect_audit_submission_amendment_items_select_assigned` | PERMISSIVE | authenticated | SELECT | private.inspect_has_active_audit_assignment(audit_id, ARRAY['auditor'::text, 'reviewer'::text, 'observer'::text]) |  |
| `inspect_audit_submissions` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audit_submissions` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audit_submissions` | `inspect_audit_submissions_select_assigned` | PERMISSIVE | authenticated | SELECT | private.inspect_has_active_audit_assignment(audit_id, ARRAY['auditor'::text, 'reviewer'::text, 'observer'::text]) |  |
| `inspect_audit_template_events` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audit_template_events` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audit_template_events` | `inspect_audit_template_events_select` | PERMISSIVE | authenticated | SELECT | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_audit_template_events.inspect_organisation_id) AND private.workspace_can_read(io.workspace_id)))) |  |
| `inspect_audit_template_versions` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audit_template_versions` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audit_template_versions` | `inspect_audit_template_versions_insert` | PERMISSIVE | authenticated | INSERT |  | ((status = 'draft'::text) AND private.inspect_can_manage_audit_templates(inspect_organisation_id)) |
| `inspect_audit_template_versions` | `inspect_audit_template_versions_select` | PERMISSIVE | authenticated | SELECT | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_audit_template_versions.inspect_organisation_id) AND private.workspace_can_read(io.workspace_id)))) |  |
| `inspect_audit_template_versions` | `inspect_audit_template_versions_update` | PERMISSIVE | authenticated | UPDATE | ((status = 'draft'::text) AND private.inspect_can_manage_audit_templates(inspect_organisation_id)) | ((status = 'draft'::text) AND private.inspect_can_manage_audit_templates(inspect_organisation_id)) |
| `inspect_audit_templates` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audit_templates` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audit_templates` | `inspect_audit_templates_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_can_manage_audit_templates(inspect_organisation_id) |
| `inspect_audit_templates` | `inspect_audit_templates_select` | PERMISSIVE | authenticated | SELECT | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_audit_templates.inspect_organisation_id) AND private.workspace_can_read(io.workspace_id)))) |  |
| `inspect_audit_templates` | `inspect_audit_templates_update` | PERMISSIVE | authenticated | UPDATE | private.inspect_can_manage_audit_templates(inspect_organisation_id) | private.inspect_can_manage_audit_templates(inspect_organisation_id) |
| `inspect_audits` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_audits` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_audits` | `inspect_audits_insert_management` | PERMISSIVE | authenticated | INSERT |  | ((status = 'draft'::text) AND private.inspect_can_create_audit(inspect_organisation_id, establishment_id, template_version_id)) |
| `inspect_audits` | `inspect_audits_select_authorized` | PERMISSIVE | authenticated | SELECT | private.inspect_can_read_audit(id) |  |
| `inspect_audits` | `inspect_audits_update_draft_metadata` | PERMISSIVE | authenticated | UPDATE | ((status = 'draft'::text) AND private.inspect_can_manage_audit_templates(inspect_organisation_id)) | ((status = 'draft'::text) AND private.inspect_can_manage_audit_templates(inspect_organisation_id)) |
| `inspect_cleaning_assignments` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_cleaning_assignments` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_cleaning_assignments` | `inspect_cleaning_assignments_insert` | PERMISSIVE | authenticated | INSERT |  | (private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) AND private.inspect_can_manage_establishment_membership(inspect_organisation_id, establishment_id, user_id, 'staff'::text, 'grant'::text) AND (EXISTS ( SELECT 1    FROM inspect_establishment_memberships m   WHERE ((m.inspect_organisation_id = inspect_cleaning_assignments.inspect_organisation_id) AND (m.establishment_id = inspect_cleaning_assignments.establishment_id) AND (m.user_id = inspect_cleaning_assignments.user_id) AND (m.role = ANY (ARRAY['manager'::text, 'haccp_responsible'::text, 'staff'::text])) AND (m.valid_from <= clock_timestamp()) AND ((m.valid_until IS NULL) OR (m.valid_until > clock_timestamp())))))) |
| `inspect_cleaning_assignments` | `inspect_cleaning_assignments_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR ((user_id = ( SELECT auth.uid() AS uid)) AND private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['staff'::text]))) |  |
| `inspect_cleaning_assignments` | `inspect_cleaning_assignments_update` | PERMISSIVE | authenticated | UPDATE | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) |
| `inspect_cleaning_plans` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_cleaning_plans` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_cleaning_plans` | `inspect_cleaning_plans_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |
| `inspect_cleaning_plans` | `inspect_cleaning_plans_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['staff'::text])) |  |
| `inspect_cleaning_plans` | `inspect_cleaning_plans_update` | PERMISSIVE | authenticated | UPDATE | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |
| `inspect_cleaning_record_events` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_cleaning_record_events` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_cleaning_record_events` | `inspect_cleaning_record_events_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR (EXISTS ( SELECT 1    FROM inspect_cleaning_records r   WHERE ((r.id = inspect_cleaning_record_events.cleaning_record_id) AND (r.inspect_organisation_id = inspect_cleaning_record_events.inspect_organisation_id) AND (r.establishment_id = inspect_cleaning_record_events.establishment_id) AND (r.performed_by = ( SELECT auth.uid() AS uid)) AND private.inspect_has_active_establishment_role(r.inspect_organisation_id, r.establishment_id, ARRAY['staff'::text]))))) |  |
| `inspect_cleaning_records` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_cleaning_records` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_cleaning_records` | `inspect_cleaning_records_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR ((performed_by = ( SELECT auth.uid() AS uid)) AND private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['staff'::text]))) |  |
| `inspect_cleaning_schedule_cursors` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_cleaning_tasks` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_cleaning_tasks` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_cleaning_tasks` | `inspect_cleaning_tasks_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR (private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['staff'::text]) AND (EXISTS ( SELECT 1    FROM inspect_cleaning_assignments a   WHERE ((a.cleaning_plan_id = inspect_cleaning_tasks.cleaning_plan_id) AND (a.inspect_organisation_id = inspect_cleaning_tasks.inspect_organisation_id) AND (a.establishment_id = inspect_cleaning_tasks.establishment_id) AND (a.user_id = ( SELECT auth.uid() AS uid)) AND (a.valid_from <= clock_timestamp()) AND ((a.valid_until IS NULL) OR (a.valid_until > clock_timestamp()))))))) |  |
| `inspect_client_establishments` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_client_establishments` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_client_establishments` | `inspect_client_establishments_insert` | PERMISSIVE | authenticated | INSERT |  | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_client_establishments.inspect_organisation_id) AND private.workspace_can_write(io.workspace_id)))) |
| `inspect_client_establishments` | `inspect_client_establishments_select` | PERMISSIVE | authenticated | SELECT | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_client_establishments.inspect_organisation_id) AND private.workspace_can_read(io.workspace_id)))) |  |
| `inspect_client_establishments` | `inspect_client_establishments_update` | PERMISSIVE | authenticated | UPDATE | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_client_establishments.inspect_organisation_id) AND private.workspace_can_write(io.workspace_id)))) | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_client_establishments.inspect_organisation_id) AND private.workspace_can_write(io.workspace_id)))) |
| `inspect_clients` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_clients` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_clients` | `inspect_clients_insert` | PERMISSIVE | authenticated | INSERT |  | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_clients.inspect_organisation_id) AND private.workspace_can_write(io.workspace_id)))) |
| `inspect_clients` | `inspect_clients_select` | PERMISSIVE | authenticated | SELECT | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_clients.inspect_organisation_id) AND private.workspace_can_read(io.workspace_id)))) |  |
| `inspect_clients` | `inspect_clients_update` | PERMISSIVE | authenticated | UPDATE | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_clients.inspect_organisation_id) AND private.workspace_can_write(io.workspace_id)))) | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_clients.inspect_organisation_id) AND private.workspace_can_write(io.workspace_id)))) |
| `inspect_control_measures` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_control_measures` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_control_measures` | `inspect_control_measures_insert` | PERMISSIVE | authenticated | INSERT |  | (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND (EXISTS ( SELECT 1    FROM inspect_food_safety_plan_versions v   WHERE ((v.id = inspect_control_measures.plan_version_id) AND (v.inspect_organisation_id = inspect_control_measures.inspect_organisation_id) AND (v.establishment_id = inspect_control_measures.establishment_id) AND (v.plan_id = inspect_control_measures.plan_id) AND (v.status = 'draft'::text))))) |
| `inspect_control_measures` | `inspect_control_measures_select` | PERMISSIVE | authenticated | SELECT | private.inspect_can_read_food_safety_plan(inspect_organisation_id, establishment_id) |  |
| `inspect_control_measures` | `inspect_control_measures_update` | PERMISSIVE | authenticated | UPDATE | (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND (EXISTS ( SELECT 1    FROM inspect_food_safety_plan_versions v   WHERE ((v.id = inspect_control_measures.plan_version_id) AND (v.inspect_organisation_id = inspect_control_measures.inspect_organisation_id) AND (v.establishment_id = inspect_control_measures.establishment_id) AND (v.plan_id = inspect_control_measures.plan_id) AND (v.status = 'draft'::text))))) | (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND (EXISTS ( SELECT 1    FROM inspect_food_safety_plan_versions v   WHERE ((v.id = inspect_control_measures.plan_version_id) AND (v.inspect_organisation_id = inspect_control_measures.inspect_organisation_id) AND (v.establishment_id = inspect_control_measures.establishment_id) AND (v.plan_id = inspect_control_measures.plan_id) AND (v.status = 'draft'::text))))) |
| `inspect_control_parameters` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_control_parameters` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_control_parameters` | `inspect_control_parameters_insert` | PERMISSIVE | authenticated | INSERT |  | (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND (EXISTS ( SELECT 1    FROM inspect_food_safety_plan_versions v   WHERE ((v.id = inspect_control_parameters.plan_version_id) AND (v.inspect_organisation_id = inspect_control_parameters.inspect_organisation_id) AND (v.establishment_id = inspect_control_parameters.establishment_id) AND (v.plan_id = inspect_control_parameters.plan_id) AND (v.status = 'draft'::text))))) |
| `inspect_control_parameters` | `inspect_control_parameters_select` | PERMISSIVE | authenticated | SELECT | private.inspect_can_read_food_safety_plan(inspect_organisation_id, establishment_id) |  |
| `inspect_control_parameters` | `inspect_control_parameters_update` | PERMISSIVE | authenticated | UPDATE | (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND (EXISTS ( SELECT 1    FROM inspect_food_safety_plan_versions v   WHERE ((v.id = inspect_control_parameters.plan_version_id) AND (v.inspect_organisation_id = inspect_control_parameters.inspect_organisation_id) AND (v.establishment_id = inspect_control_parameters.establishment_id) AND (v.plan_id = inspect_control_parameters.plan_id) AND (v.status = 'draft'::text))))) | (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND (EXISTS ( SELECT 1    FROM inspect_food_safety_plan_versions v   WHERE ((v.id = inspect_control_parameters.plan_version_id) AND (v.inspect_organisation_id = inspect_control_parameters.inspect_organisation_id) AND (v.establishment_id = inspect_control_parameters.establishment_id) AND (v.plan_id = inspect_control_parameters.plan_id) AND (v.status = 'draft'::text))))) |
| `inspect_equipment` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_equipment` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_equipment` | `inspect_equipment_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) |
| `inspect_equipment` | `inspect_equipment_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['staff'::text])) |  |
| `inspect_equipment` | `inspect_equipment_update` | PERMISSIVE | authenticated | UPDATE | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) |
| `inspect_establishment_memberships` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_establishment_memberships` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_establishment_memberships` | `inspect_establishment_memberships_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_can_manage_establishment_membership(inspect_organisation_id, establishment_id, user_id, role, 'grant'::text) |
| `inspect_establishment_memberships` | `inspect_establishment_memberships_select` | PERMISSIVE | authenticated | SELECT | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_establishment_memberships.inspect_organisation_id) AND (private.workspace_has_owner_access(io.workspace_id) OR private.inspect_can_read_establishment_history(inspect_establishment_memberships.inspect_organisation_id, inspect_establishment_memberships.establishment_id))))) |  |
| `inspect_establishment_memberships` | `inspect_establishment_memberships_update` | PERMISSIVE | authenticated | UPDATE | private.inspect_can_manage_establishment_membership(inspect_organisation_id, establishment_id, user_id, role, 'revoke'::text) | private.inspect_can_manage_establishment_membership(inspect_organisation_id, establishment_id, user_id, role, 'revoke'::text) |
| `inspect_establishments` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_establishments` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_establishments` | `inspect_establishments_insert` | PERMISSIVE | authenticated | INSERT |  | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_establishments.inspect_organisation_id) AND private.workspace_can_write(io.workspace_id)))) |
| `inspect_establishments` | `inspect_establishments_select` | PERMISSIVE | authenticated | SELECT | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_establishments.inspect_organisation_id) AND private.workspace_can_read(io.workspace_id)))) |  |
| `inspect_establishments` | `inspect_establishments_update` | PERMISSIVE | authenticated | UPDATE | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_establishments.inspect_organisation_id) AND (private.workspace_can_write(io.workspace_id) OR private.inspect_has_active_establishment_role(inspect_establishments.inspect_organisation_id, inspect_establishments.id, ARRAY['manager'::text]))))) | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_establishments.inspect_organisation_id) AND (private.workspace_can_write(io.workspace_id) OR private.inspect_has_active_establishment_role(inspect_establishments.inspect_organisation_id, inspect_establishments.id, ARRAY['manager'::text]))))) |
| `inspect_food_products` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_food_products` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_food_products` | `inspect_food_products_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) |
| `inspect_food_products` | `inspect_food_products_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['staff'::text])) |  |
| `inspect_food_products` | `inspect_food_products_update` | PERMISSIVE | authenticated | UPDATE | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) |
| `inspect_food_safety_plan_versions` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_food_safety_plan_versions` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_food_safety_plan_versions` | `inspect_food_safety_plan_versions_insert` | PERMISSIVE | authenticated | INSERT |  | ((status = 'draft'::text) AND (approved_by IS NULL) AND (approved_at IS NULL) AND private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id)) |
| `inspect_food_safety_plan_versions` | `inspect_food_safety_plan_versions_select` | PERMISSIVE | authenticated | SELECT | private.inspect_can_read_food_safety_plan(inspect_organisation_id, establishment_id) |  |
| `inspect_food_safety_plan_versions` | `inspect_food_safety_plan_versions_update` | PERMISSIVE | authenticated | UPDATE | ((status = 'draft'::text) AND private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id)) | ((status = 'draft'::text) AND private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id)) |
| `inspect_food_safety_plans` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_food_safety_plans` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_food_safety_plans` | `inspect_food_safety_plans_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) |
| `inspect_food_safety_plans` | `inspect_food_safety_plans_select` | PERMISSIVE | authenticated | SELECT | private.inspect_can_read_food_safety_plan(inspect_organisation_id, establishment_id) |  |
| `inspect_food_safety_plans` | `inspect_food_safety_plans_update` | PERMISSIVE | authenticated | UPDATE | private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) | private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) |
| `inspect_haccp_version_events` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_haccp_version_events` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_haccp_version_events` | `inspect_haccp_version_events_select` | PERMISSIVE | authenticated | SELECT | private.inspect_can_read_food_safety_plan(inspect_organisation_id, establishment_id) |  |
| `inspect_hazards` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_hazards` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_hazards` | `inspect_hazards_insert` | PERMISSIVE | authenticated | INSERT |  | (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND (EXISTS ( SELECT 1    FROM inspect_food_safety_plan_versions v   WHERE ((v.id = inspect_hazards.plan_version_id) AND (v.inspect_organisation_id = inspect_hazards.inspect_organisation_id) AND (v.establishment_id = inspect_hazards.establishment_id) AND (v.plan_id = inspect_hazards.plan_id) AND (v.status = 'draft'::text))))) |
| `inspect_hazards` | `inspect_hazards_select` | PERMISSIVE | authenticated | SELECT | private.inspect_can_read_food_safety_plan(inspect_organisation_id, establishment_id) |  |
| `inspect_hazards` | `inspect_hazards_update` | PERMISSIVE | authenticated | UPDATE | (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND (EXISTS ( SELECT 1    FROM inspect_food_safety_plan_versions v   WHERE ((v.id = inspect_hazards.plan_version_id) AND (v.inspect_organisation_id = inspect_hazards.inspect_organisation_id) AND (v.establishment_id = inspect_hazards.establishment_id) AND (v.plan_id = inspect_hazards.plan_id) AND (v.status = 'draft'::text))))) | (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND (EXISTS ( SELECT 1    FROM inspect_food_safety_plan_versions v   WHERE ((v.id = inspect_hazards.plan_version_id) AND (v.inspect_organisation_id = inspect_hazards.inspect_organisation_id) AND (v.establishment_id = inspect_hazards.establishment_id) AND (v.plan_id = inspect_hazards.plan_id) AND (v.status = 'draft'::text))))) |
| `inspect_lot_events` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_lot_events` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_lot_events` | `inspect_lot_events_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text, 'staff'::text])) |  |
| `inspect_lot_openings` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_lot_openings` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_lot_openings` | `inspect_lot_openings_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text, 'staff'::text])) |  |
| `inspect_lot_receipt_items` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_lot_receipt_items` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_lot_receipt_items` | `inspect_lot_receipt_items_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |
| `inspect_lot_receipt_items` | `inspect_lot_receipt_items_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text, 'staff'::text])) |  |
| `inspect_lot_transformation_inputs` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_lot_transformation_inputs` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_lot_transformation_inputs` | `inspect_lot_transformation_inputs_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |
| `inspect_lot_transformation_inputs` | `inspect_lot_transformation_inputs_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text, 'staff'::text])) |  |
| `inspect_lot_transformations` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_lot_transformations` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_lot_transformations` | `inspect_lot_transformations_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |
| `inspect_lot_transformations` | `inspect_lot_transformations_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text, 'staff'::text])) |  |
| `inspect_lots` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_lots` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_lots` | `inspect_lots_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |
| `inspect_lots` | `inspect_lots_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text, 'staff'::text])) |  |
| `inspect_lots` | `inspect_lots_update` | PERMISSIVE | authenticated | UPDATE | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |
| `inspect_monitoring_assignments` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_monitoring_assignments` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_monitoring_assignments` | `inspect_monitoring_assignments_insert` | PERMISSIVE | authenticated | INSERT |  | (private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) AND private.inspect_can_manage_establishment_membership(inspect_organisation_id, establishment_id, user_id, 'staff'::text, 'grant'::text) AND (EXISTS ( SELECT 1    FROM inspect_establishment_memberships m   WHERE ((m.inspect_organisation_id = inspect_monitoring_assignments.inspect_organisation_id) AND (m.establishment_id = inspect_monitoring_assignments.establishment_id) AND (m.user_id = inspect_monitoring_assignments.user_id) AND (m.role = ANY (ARRAY['manager'::text, 'haccp_responsible'::text, 'staff'::text])) AND (m.valid_from <= clock_timestamp()) AND ((m.valid_until IS NULL) OR (m.valid_until > clock_timestamp())))))) |
| `inspect_monitoring_assignments` | `inspect_monitoring_assignments_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR ((user_id = ( SELECT auth.uid() AS uid)) AND private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['staff'::text]))) |  |
| `inspect_monitoring_assignments` | `inspect_monitoring_assignments_update` | PERMISSIVE | authenticated | UPDATE | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) |
| `inspect_monitoring_controls` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_monitoring_controls` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_monitoring_controls` | `inspect_monitoring_controls_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |
| `inspect_monitoring_controls` | `inspect_monitoring_controls_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['staff'::text])) |  |
| `inspect_monitoring_controls` | `inspect_monitoring_controls_update` | PERMISSIVE | authenticated | UPDATE | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |
| `inspect_monitoring_record_events` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_monitoring_record_events` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_monitoring_record_events` | `inspect_monitoring_record_events_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR (EXISTS ( SELECT 1    FROM inspect_monitoring_records r   WHERE ((r.id = inspect_monitoring_record_events.monitoring_record_id) AND (r.inspect_organisation_id = inspect_monitoring_record_events.inspect_organisation_id) AND (r.establishment_id = inspect_monitoring_record_events.establishment_id) AND (r.recorded_by = ( SELECT auth.uid() AS uid)) AND private.inspect_has_active_establishment_role(r.inspect_organisation_id, r.establishment_id, ARRAY['staff'::text]))))) |  |
| `inspect_monitoring_records` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_monitoring_records` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_monitoring_records` | `inspect_monitoring_records_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR ((recorded_by = ( SELECT auth.uid() AS uid)) AND private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['staff'::text]))) |  |
| `inspect_monitoring_schedule_cursors` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_monitoring_tasks` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_monitoring_tasks` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_monitoring_tasks` | `inspect_monitoring_tasks_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR (private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['staff'::text]) AND (EXISTS ( SELECT 1    FROM inspect_monitoring_assignments a   WHERE ((a.monitoring_control_id = inspect_monitoring_tasks.monitoring_control_id) AND (a.inspect_organisation_id = inspect_monitoring_tasks.inspect_organisation_id) AND (a.establishment_id = inspect_monitoring_tasks.establishment_id) AND (a.user_id = ( SELECT auth.uid() AS uid)) AND (a.valid_from <= clock_timestamp()) AND ((a.valid_until IS NULL) OR (a.valid_until > clock_timestamp()))))))) |  |
| `inspect_nonconformities` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_nonconformities` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_nonconformities` | `inspect_nonconformities_insert_management` | PERMISSIVE | authenticated | INSERT |  | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |
| `inspect_nonconformities` | `inspect_nonconformities_select_management` | PERMISSIVE | authenticated | SELECT | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |  |
| `inspect_nonconformity_actions` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_nonconformity_actions` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_nonconformity_actions` | `inspect_nonconformity_actions_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |
| `inspect_nonconformity_actions` | `inspect_nonconformity_actions_select` | PERMISSIVE | authenticated | SELECT | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text, 'staff'::text]) |  |
| `inspect_nonconformity_actions` | `inspect_nonconformity_actions_update` | PERMISSIVE | authenticated | UPDATE | (((responsible_user_id = ( SELECT auth.uid() AS uid)) AND private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['staff'::text, 'manager'::text, 'haccp_responsible'::text])) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text])) | (((responsible_user_id = ( SELECT auth.uid() AS uid)) AND private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['staff'::text, 'manager'::text, 'haccp_responsible'::text])) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text])) |
| `inspect_nonconformity_events` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_nonconformity_events` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_nonconformity_events` | `inspect_nonconformity_events_select_management` | PERMISSIVE | authenticated | SELECT | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |  |
| `inspect_nonconformity_evidence` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_nonconformity_evidence` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_nonconformity_evidence` | `inspect_nonconformity_evidence_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |
| `inspect_nonconformity_evidence` | `inspect_nonconformity_evidence_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) OR (EXISTS ( SELECT 1    FROM inspect_nonconformity_actions a   WHERE ((a.nonconformity_id = inspect_nonconformity_evidence.nonconformity_id) AND (a.inspect_organisation_id = inspect_nonconformity_evidence.inspect_organisation_id) AND (a.establishment_id = inspect_nonconformity_evidence.establishment_id) AND (a.responsible_user_id = ( SELECT auth.uid() AS uid)) AND private.inspect_has_active_establishment_role(a.inspect_organisation_id, a.establishment_id, ARRAY['staff'::text, 'manager'::text, 'haccp_responsible'::text]))))) |  |
| `inspect_nonconformity_sources` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_nonconformity_sources` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_nonconformity_sources` | `inspect_nonconformity_sources_insert_management` | PERMISSIVE | authenticated | INSERT |  | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |
| `inspect_nonconformity_sources` | `inspect_nonconformity_sources_select_management` | PERMISSIVE | authenticated | SELECT | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |  |
| `inspect_nonconformity_verifications` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_nonconformity_verifications` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_nonconformity_verifications` | `inspect_nonconformity_verifications_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) OR (EXISTS ( SELECT 1    FROM inspect_nonconformity_actions a   WHERE ((a.id = inspect_nonconformity_verifications.action_id) AND (a.nonconformity_id = inspect_nonconformity_verifications.nonconformity_id) AND (a.inspect_organisation_id = inspect_nonconformity_verifications.inspect_organisation_id) AND (a.establishment_id = inspect_nonconformity_verifications.establishment_id) AND (a.responsible_user_id = ( SELECT auth.uid() AS uid)))))) |  |
| `inspect_organisations` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_organisations` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.workspace_module_access_allowed(workspace_id, 'inspect'::text) | private.workspace_module_access_allowed(workspace_id, 'inspect'::text) |
| `inspect_organisations` | `inspect_organisations_insert` | PERMISSIVE | authenticated | INSERT |  | (private.workspace_has_owner_access(workspace_id) AND (EXISTS ( SELECT 1    FROM workspaces w   WHERE ((w.id = inspect_organisations.workspace_id) AND ((EXISTS ( SELECT 1            FROM workspace_modules wm           WHERE ((wm.workspace_id = w.id) AND (wm.module_slug = 'inspect'::text) AND (wm.is_active = true)))) OR ((w.modulo = 'inspect'::text) AND (NOT (EXISTS ( SELECT 1            FROM workspace_modules wm           WHERE ((wm.workspace_id = w.id) AND (wm.module_slug = 'inspect'::text))))))))))) |
| `inspect_organisations` | `inspect_organisations_select` | PERMISSIVE | authenticated | SELECT | private.workspace_can_read(workspace_id) |  |
| `inspect_organisations` | `inspect_organisations_update` | PERMISSIVE | authenticated | UPDATE | private.workspace_has_owner_access(workspace_id) | private.workspace_has_owner_access(workspace_id) |
| `inspect_parties` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_parties` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_parties` | `inspect_parties_select` | PERMISSIVE | authenticated | SELECT | (EXISTS ( SELECT 1    FROM inspect_organisations io   WHERE ((io.id = inspect_parties.inspect_organisation_id) AND private.workspace_can_read(io.workspace_id)))) |  |
| `inspect_process_steps` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_process_steps` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_process_steps` | `inspect_process_steps_insert` | PERMISSIVE | authenticated | INSERT |  | (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND (EXISTS ( SELECT 1    FROM inspect_food_safety_plan_versions v   WHERE ((v.id = inspect_process_steps.plan_version_id) AND (v.inspect_organisation_id = inspect_process_steps.inspect_organisation_id) AND (v.establishment_id = inspect_process_steps.establishment_id) AND (v.plan_id = inspect_process_steps.plan_id) AND (v.status = 'draft'::text))))) |
| `inspect_process_steps` | `inspect_process_steps_select` | PERMISSIVE | authenticated | SELECT | private.inspect_can_read_food_safety_plan(inspect_organisation_id, establishment_id) |  |
| `inspect_process_steps` | `inspect_process_steps_update` | PERMISSIVE | authenticated | UPDATE | (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND (EXISTS ( SELECT 1    FROM inspect_food_safety_plan_versions v   WHERE ((v.id = inspect_process_steps.plan_version_id) AND (v.inspect_organisation_id = inspect_process_steps.inspect_organisation_id) AND (v.establishment_id = inspect_process_steps.establishment_id) AND (v.plan_id = inspect_process_steps.plan_id) AND (v.status = 'draft'::text))))) | (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND (EXISTS ( SELECT 1    FROM inspect_food_safety_plan_versions v   WHERE ((v.id = inspect_process_steps.plan_version_id) AND (v.inspect_organisation_id = inspect_process_steps.inspect_organisation_id) AND (v.establishment_id = inspect_process_steps.establishment_id) AND (v.plan_id = inspect_process_steps.plan_id) AND (v.status = 'draft'::text))))) |
| `inspect_processes` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_processes` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_processes` | `inspect_processes_insert` | PERMISSIVE | authenticated | INSERT |  | (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND (EXISTS ( SELECT 1    FROM inspect_food_safety_plan_versions v   WHERE ((v.id = inspect_processes.plan_version_id) AND (v.inspect_organisation_id = inspect_processes.inspect_organisation_id) AND (v.establishment_id = inspect_processes.establishment_id) AND (v.plan_id = inspect_processes.plan_id) AND (v.status = 'draft'::text))))) |
| `inspect_processes` | `inspect_processes_select` | PERMISSIVE | authenticated | SELECT | private.inspect_can_read_food_safety_plan(inspect_organisation_id, establishment_id) |  |
| `inspect_processes` | `inspect_processes_update` | PERMISSIVE | authenticated | UPDATE | (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND (EXISTS ( SELECT 1    FROM inspect_food_safety_plan_versions v   WHERE ((v.id = inspect_processes.plan_version_id) AND (v.inspect_organisation_id = inspect_processes.inspect_organisation_id) AND (v.establishment_id = inspect_processes.establishment_id) AND (v.plan_id = inspect_processes.plan_id) AND (v.status = 'draft'::text))))) | (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND (EXISTS ( SELECT 1    FROM inspect_food_safety_plan_versions v   WHERE ((v.id = inspect_processes.plan_version_id) AND (v.inspect_organisation_id = inspect_processes.inspect_organisation_id) AND (v.establishment_id = inspect_processes.establishment_id) AND (v.plan_id = inspect_processes.plan_id) AND (v.status = 'draft'::text))))) |
| `inspect_receipt_events` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_receipt_events` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_receipt_events` | `inspect_receipt_events_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text, 'staff'::text])) |  |
| `inspect_receipt_items` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_receipt_items` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_receipt_items` | `inspect_receipt_items_insert` | PERMISSIVE | authenticated | INSERT |  | (private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) AND (EXISTS ( SELECT 1    FROM inspect_receipts r   WHERE ((r.id = inspect_receipt_items.receipt_id) AND (r.inspect_organisation_id = inspect_receipt_items.inspect_organisation_id) AND (r.establishment_id = inspect_receipt_items.establishment_id) AND (r.overall_status = 'pending_review'::text))))) |
| `inspect_receipt_items` | `inspect_receipt_items_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text, 'staff'::text])) |  |
| `inspect_receipt_items` | `inspect_receipt_items_update` | PERMISSIVE | authenticated | UPDATE | (private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) AND (EXISTS ( SELECT 1    FROM inspect_receipts r   WHERE ((r.id = inspect_receipt_items.receipt_id) AND (r.inspect_organisation_id = inspect_receipt_items.inspect_organisation_id) AND (r.establishment_id = inspect_receipt_items.establishment_id) AND (r.overall_status = 'pending_review'::text))))) | (private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) AND (EXISTS ( SELECT 1    FROM inspect_receipts r   WHERE ((r.id = inspect_receipt_items.receipt_id) AND (r.inspect_organisation_id = inspect_receipt_items.inspect_organisation_id) AND (r.establishment_id = inspect_receipt_items.establishment_id) AND (r.overall_status = 'pending_review'::text))))) |
| `inspect_receipts` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_receipts` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_receipts` | `inspect_receipts_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |
| `inspect_receipts` | `inspect_receipts_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text, 'staff'::text])) |  |
| `inspect_receipts` | `inspect_receipts_update` | PERMISSIVE | authenticated | UPDATE | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text, 'haccp_responsible'::text]) |
| `inspect_record_evidence` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_record_evidence` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_record_evidence` | `inspect_record_evidence_select` | PERMISSIVE | authenticated | SELECT |  CASE record_kind     WHEN 'monitoring'::text THEN private.inspect_can_access_record_evidence('monitoring'::text, monitoring_record_id)     WHEN 'cleaning'::text THEN private.inspect_can_access_record_evidence('cleaning'::text, cleaning_record_id)     WHEN 'receipt'::text THEN private.inspect_can_access_record_evidence('receipt'::text, receipt_id)     WHEN 'receipt_item'::text THEN private.inspect_can_access_record_evidence('receipt_item'::text, receipt_item_id)     ELSE false END |  |
| `inspect_reports` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_reports` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_reports` | `inspect_reports_select_internal` | PERMISSIVE | authenticated | SELECT | (private.inspect_is_audit_workspace_manager(audit_id) OR private.inspect_has_active_audit_assignment(audit_id, ARRAY['auditor'::text, 'reviewer'::text, 'observer'::text])) |  |
| `inspect_suppliers` | `fkt_account_access_gate` | RESTRICTIVE | authenticated | ALL | private.fkt_account_is_approved() | private.fkt_account_is_approved() |
| `inspect_suppliers` | `fkt_module_access_gate` | RESTRICTIVE | authenticated | ALL | private.inspect_workspace_module_access_allowed(inspect_organisation_id) | private.inspect_workspace_module_access_allowed(inspect_organisation_id) |
| `inspect_suppliers` | `inspect_suppliers_insert` | PERMISSIVE | authenticated | INSERT |  | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) |
| `inspect_suppliers` | `inspect_suppliers_select` | PERMISSIVE | authenticated | SELECT | (private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id) OR private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['staff'::text])) |  |
| `inspect_suppliers` | `inspect_suppliers_update` | PERMISSIVE | authenticated | UPDATE | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) | private.inspect_has_active_establishment_role(inspect_organisation_id, establishment_id, ARRAY['manager'::text]) |


## Funções privadas chamadas pelas policies — catálogo remoto — 27/12/2026

Consulta read-only às expressões de `pg_policies`, resolvidas contra `pg_proc` no schema `private`:

- Foram identificadas **22 funções privadas distintas** chamadas directamente pelas 268 policies Inspect/Core aplicadas às tabelas Inspect.
- As 22 estão marcadas `SECURITY DEFINER` e configuram `search_path = ''`.
- `has_function_privilege` confirmou EXECUTE para `authenticated` nas 22; sem EXECUTE para `anon` e para `PUBLIC` nas 22.
- Funções identificadas: `fkt_account_is_approved`, `inspect_can_access_audit_evidence`, `inspect_can_access_internal_audit_notes`, `inspect_can_access_record_evidence`, `inspect_can_create_audit`, `inspect_can_edit_audit_results`, `inspect_can_edit_audit_template_version`, `inspect_can_edit_food_safety_plan`, `inspect_can_manage_audit_templates`, `inspect_can_manage_establishment_membership`, `inspect_can_read_audit`, `inspect_can_read_establishment_history`, `inspect_can_read_food_safety_plan`, `inspect_has_active_audit_assignment`, `inspect_has_active_establishment_role`, `inspect_is_audit_workspace_manager`, `inspect_is_audit_workspace_member`, `inspect_workspace_module_access_allowed`, `workspace_can_read`, `workspace_can_write`, `workspace_has_owner_access`, `workspace_module_access_allowed`.

**Limite:** esta lista cobre chamadas directas encontradas no texto das policies. Não é uma análise completa da árvore de chamadas transitivas, dos privilégios do owner das funções ou da exposição do schema pela Data API. A função `fkt_account_is_approved()` tem semântica a confirmar: a definição observada aceita estados `pending` e `approved`; não concluir que isso é defeito sem reconciliar a regra de negócio de aprovação de conta.


## Árvore transitiva de helpers RLS — 27/12/2026

A análise recursiva dos corpos das funções privadas chamadas pelas policies identificou **28 funções distintas**, até profundidade 5 (inclui as 22 chamadas directamente pelas policies):

- 28/28 são `SECURITY DEFINER`.
- 28/28 têm `search_path` configurado; 27 usam `search_path = ''` e uma função usa explicitamente `pg_catalog, public, auth`.
- 28/28 pertencem ao owner `postgres`.
- 27/28 permitem EXECUTE a `authenticated`; 0/28 permitem EXECUTE a `anon` ou `PUBLIC`.
- A única função sem EXECUTE directo para `authenticated` é `private.workspace_role_for_user(uuid, uuid)`; é chamada por helpers privilegiados, não directamente pelas policies. Não alargar o grant sem necessidade demonstrada.

A análise é estática dos corpos SQL/PLpgSQL obtidos por `pg_get_functiondef`; não substitui testes com sessões/roles reais nem prova todos os caminhos dinâmicos possíveis. A ambiguidade funcional em `fkt_account_is_approved()` mantém-se: aceita `pending` e `approved`, carecendo de reconciliação com a regra de aprovação de conta.


## Reconciliação do gate de elegibilidade da conta e configuração PostgREST — 27/12/2026

### `pending` em `private.fkt_account_is_approved()`

A condição não é um desvio acidental. Foi reconciliada com:

- Migration `20261213180000_separate_account_core_trial_and_module_access.sql`: comentário e cabeçalho declaram que `pending` é o estado normal após registo; apenas `rejected` é bloqueado pelo gate global. A mesma migration separa explicitamente elegibilidade da conta, trial Core, membership e entitlement dos módulos.
- Migration `20261212120000_fkt_account_approval_gate.sql`: cria o estado inicial `pending` para novas contas e o fluxo de revisão do Administrador Global.
- Teste `supabase/tests/fkt_account_approval_gate.test.sql`: verifica explicitamente que uma conta pendente passa o gate de elegibilidade; o teste de separação Core repete essa expectativa.
- Implementação cliente `supabase/functions/_shared/account-approval.ts`: conjunto de estados elegíveis inclui `pending` e `approved`.

**Conclusão:** `pending` significa conta registada ainda sem decisão administrativa, mas elegível para a camada de conta/Core; não significa aprovação de módulos nem acesso automático a workspaces. O estado `rejected` é o bloqueado. Não alterar esta regra como correcção de RLS.

### Configuração PostgREST observável na BD

Consulta read-only à BD oficial:

- `authenticator` tem `pgrst.db_pre_request=public.fkt_enforce_account_approval` na configuração de role; confirma que o hook de pré-pedido está configurado.
- `current_setting('pgrst.db_schemas', true)` e `current_setting('pgrst.db_extra_search_path', true)` devolvem NULL na sessão SQL usada para a consulta.
- A configuração de role observada para `authenticator` não contém `pgrst.db_schemas` nem `pgrst.db_extra_search_path`.

**Conclusão limitada:** estes dados não revelam a lista efectiva de schemas expostos pelo serviço PostgREST gerido pela Supabase. A exposição de `private` continua por confirmar nas definições da API do projecto. Não inferir que está exposto ou não exposto a partir de USAGE/ACL ou destes `current_setting`.

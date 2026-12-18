# FKT Inspect — modelo relacional lógico e integridade

## Estado

**Princípios do modelo aprovados em 18/12/2026.** O utilizador aprovou como base definitiva do Inspect MVP: uma Organização Inspect por workspace; separação entre clientes, estabelecimentos e operador alimentar; relação N:M cliente–estabelecimento; auditoria como unidade de trabalho/partilha; permissões internas dependentes de membership activa e atribuição; acesso externo limitado a auditoria/publicação concreta; RLS deny-by-default, Storage privado e histórico imutável; submissões/relatórios preservados por revisão/adenda.

A aprovação é arquitectural e não equivale a aprovação indiscriminada de cada coluna/constraint SQL, nem autoriza alterações à BD remota. O dicionário e o ERD devem ser lidos em conjunto com `fkt-inspect-implementation-reconciliation.md`, que prevalece para distinguir código integrado, publicação e lacunas. Retenção/eliminação e ensaios autenticados em runtime permanecem pendentes.

## 1. Princípios

1. Uma única instância Supabase FKT e a regra Core actual de workspace principal mantêm-se.
2. Uma Organização Inspect pertence a um workspace FKT. A relação proposta é 1:1, com `workspace_id` único e obrigatório.
3. Clientes, entidades operadoras e estabelecimentos são conceitos distintos.
4. A auditoria é a unidade de trabalho e de concessão externa no MVP.
5. Cada relação filha transporta as chaves de âmbito necessárias para constraints compostas; não confiar apenas em IDs isolados.
6. RLS deny-by-default complementa, mas não substitui, constraints e validações de domínio.
7. Dados internos e dados publicados externamente têm separação física.
8. Registos submetidos/publicados são versionados e não reescritos silenciosamente.

## 2. Modelo de entidades de referência

### 2.1. `inspect_organisations`

Uma organização que usa o módulo:
- `id uuid primary key`
- `workspace_id uuid not null unique references workspaces(id)`
- `organisation_type` — `consultant`, `operator` ou `hybrid`
- `display_name`
- `status`
- timestamps e actor de criação

A relação 1:1 é deliberada para não contornar o modelo Core. Não criar organizações Inspect por cliente nem workspaces por estabelecimento.

### 2.2. `inspect_parties`

Entidades legais/organizacionais envolvidas:
- `id`
- `inspect_organisation_id`
- designação e identificadores estritamente necessários;
- tipo de entidade e estado;
- timestamps.

Uma party pode assumir diferentes papéis na relação comercial e operacional. Evitar duplicar a mesma entidade quando cliente contratual e operador são a mesma pessoa colectiva/singular.

### 2.3. `inspect_clients`

Representa a relação de cliente contratual gerida pela organização Inspect:
- `id`
- `inspect_organisation_id`
- `party_id` (parte contratante)
- referência/estado da relação comercial;
- timestamps.

A party do cliente pertence à mesma Organização Inspect por constraint composta. A tabela não concede acesso externo.

### 2.4. `inspect_establishments`

Representa o local físico:
- `id`
- `inspect_organisation_id`
- `operator_party_id nullable` (entidade que opera o estabelecimento); quando desconhecida na criação, registar a pendência e impedir que a auditoria a apresente como identificada
- nome, morada, actividade e estado;
- timestamps.

Para uma consultora, o estabelecimento pertence à sua carteira e identifica o operador. Para uma empresa que audita internamente, a party operadora pertence à própria organização Inspect e não é necessário inventar um cliente contratual.

A carteira de cada cliente exige a relação `inspect_client_establishments`:
- `id`, `inspect_organisation_id`, `client_id`, `establishment_id`;
- estado e datas de vigência da relação;
- referência contratual opcional e timestamps;
- unicidade por cliente/estabelecimento/organização e FKs compostas.

A relação é N:M: um cliente pode abranger vários estabelecimentos e um estabelecimento pode estar associado a mais do que um cliente contratual ao longo da carteira. A auditoria continua a identificar o cliente contratual concreto.

### 2.5. `inspect_audit_templates`, `inspect_audit_template_versions`, `inspect_audit_sections`, `inspect_audit_criteria`

Modelo de auditoria versionado:
- template pertence à organização;
- versão é imutável depois de publicada;
- secções e critérios pertencem a uma versão concreta;
- cada critério guarda código estável, texto, instrução, tipo de resposta, aplicabilidade e referência normativa versionada;
- uma versão publicada não é alterada; uma alteração cria versão nova.
- versões devem ter chave única composta `(id, inspect_organisation_id)`; critérios devem ter chave única composta `(id, template_version_id, inspect_organisation_id)`.

Critérios normativos não devem guardar apenas um URL genérico. Preservar diploma/fonte, artigo/ponto, versão/data de consulta e nota de aplicabilidade.

### 2.6. `inspect_audits`

Unidade de auditoria:
- `id`
- `inspect_organisation_id`
- `establishment_id`
- `contract_client_id nullable`
- `operator_party_id nullable` (snapshot da entidade operadora à data da auditoria)
- `operator_identity_pending_reason nullable` (obrigatório quando o operador não está identificado)
- `template_version_id`
- âmbito, datas, estado, auditor responsável;
- `submitted_at`, `closed_at`, versão/submissão;
- timestamps.

Constraints compostas garantem que estabelecimento, cliente contratual e versão de modelo pertencem à mesma organização. Quando `contract_client_id` não é nulo, a combinação cliente/estabelecimento tem de existir em `inspect_client_establishments`. A FK da versão usa `(template_version_id, inspect_organisation_id)`. O operador é copiado para a auditoria como snapshot histórico, para que alterações posteriores no estabelecimento não reescrevam quem foi identificado como operador na data auditada. `contract_client_id` pode ser nulo em auditorias internas do operador.

### 2.7. Atribuições de auditoria

`inspect_audit_assignments`:
- `id`, `inspect_organisation_id`, `audit_id`, `user_id`;
- `assignment_role` controlado: `auditor`, `reviewer` ou `observer`;
- actor que atribuiu, início/fim de vigência, estado e timestamps;
- unicidade por auditoria/utilizador, com histórico append-only para alterações/revogação.

Regras:
- owner gere atribuições;
- `auditor` executa a auditoria atribuída e regista resultados/evidências/findings;
- `reviewer` revê a execução, pode devolver para correcção e autorizar submissão/publicação;
- `observer` tem leitura interna da auditoria atribuída;
- a separação auditor/reviewer é suportada, mas não obrigatória em todas as organizações no MVP;
- o papel `editor` do workspace, por si só, não concede acesso a todas as auditorias.

A autorização interna de trabalho deve validar simultaneamente membership Core activa, papel permitido e atribuição activa à auditoria. Não confiar apenas em `user_id` guardado no registo.

### 2.8. Resultados e medições

- `inspect_audit_results`: uma linha por critério da versão aplicada, estado, observação partilhável/factual, autor e timestamps. Cada resultado deve incluir `template_version_id` e usar FKs compostas para provar que a auditoria e o critério pertencem à mesma versão e organização.
- `inspect_audit_measurements`: valor, unidade, parâmetro, equipamento/local, instante de recolha, autor, limite/regra aplicável e referência/versão da regra.

As notas internas do auditor ficam em `inspect_audit_internal_notes`, separadas das tabelas de resultados partilháveis. Não confiar em RLS para esconder colunas.

### 2.9. Evidências

- `inspect_evidence`: metadados do objecto privado, organização, auditoria, autor, hash, MIME, tamanho, estado e retenção. Não usar `resource_type + resource_id` como única ligação relacional.
- `inspect_evidence_links`: associação interna tipada a resultado, finding, resposta ou relatório, através de FKs reais e constraints compostas; alternativa: tabelas de ligação separadas por tipo. Não aceitar IDs polimórficos sem FK.
- A publicação externa da evidência é feita por `inspect_publication_evidence`, ligada a uma publicação concreta; não criar uma segunda tabela de publicação de evidências com ciclo de vida concorrente.

O caminho Storage não contém PII nem nomes de clientes. Constraint composta liga evidência e recurso à mesma auditoria/organização. A autorização de download é verificada por pedido.

### 2.10. Não conformidades e acções

- `inspect_findings`: auditoria, resultado de origem, descrição factual, classificação/metodologia, estado, prazo e responsável.
- `inspect_corrective_actions`: finding, descrição, responsável interno/externo, prazo e estado.
- `inspect_action_responses`: submissão externa separada, autor autenticado, texto, instante do servidor e estado de revisão.
- `inspect_action_response_evidence`: liga evidência submetida à resposta concreta.
- `inspect_action_verifications`: registos internos append-only de verificação de implementação/eficácia.

O utilizador externo não altera o finding nem a acção original; cria uma resposta. Só auditor autorizado pode verificar eficácia ou fechar.

### 2.11. Relatórios e publicações

- `inspect_audit_submissions`: snapshot imutável da submissão, número/versão, actor, instante, hash do payload.
- `inspect_reports`: ficheiro emitido, versão do template, hash, emissor, instante e estado.
- `inspect_publications`: publicação externa de uma submissão concreta, com `audit_id`, `submission_id`, número, actor, instante e eventual revogação. Não usar `resource_type/resource_id`.
- `inspect_publication_evidence`: associação entre publicação e evidência que pode ser descarregada nessa publicação; FKs compostas garantem a mesma organização e auditoria.

O relatório final é um artefacto imutável. Correcções geram adenda ou nova emissão ligada à anterior.

### 2.12. Convites e concessões

Separar convite pendente de concessão activa:

- `inspect_access_invitations`: organização, auditoria, email normalizado, token_hash, validade, estado, autor, consumo; sem `user_id` fornecido pelo browser.
- `inspect_access_grants`: organização, auditoria, destinatário `user_id`, estado, criado/aceite/revogado/expirado, autor e motivo.
- `inspect_access_grant_permissions`: concessão e permissão enum/controlada.
- `inspect_access_events`: eventos append-only de envio, reenvio, aceitação, alteração de permissões, expiração e revogação.

Aceitação através de RPC/Edge Function autenticada: confirmar no servidor o estado de verificação do email da conta (não presumir que existe um claim `email_verified` no JWT), comparar o email normalizado com o destinatário, validar token válido e não consumido; consumir atomicamente; derivar `auth.uid()`; criar concessão. Não aceitar `user_id` do cliente como autoridade.

A concessão é por auditoria concreta. Uma associação a cliente/contacto nunca é suficiente para autorizar acesso.

## 3. Diagrama de relações

```mermaid
erDiagram
  WORKSPACES ||--|| INSPECT_ORGANISATIONS : owns
  INSPECT_ORGANISATIONS ||--o{ INSPECT_PARTIES : registers
  INSPECT_ORGANISATIONS ||--o{ INSPECT_CLIENTS : manages
  INSPECT_PARTIES ||--o{ INSPECT_CLIENTS : contracts
  INSPECT_ORGANISATIONS ||--o{ INSPECT_ESTABLISHMENTS : manages
  INSPECT_PARTIES ||--o{ INSPECT_ESTABLISHMENTS : operates
  INSPECT_CLIENT_ESTABLISHMENTS {
    uuid id
    uuid inspect_organisation_id
    uuid client_id
    uuid establishment_id
  }
  INSPECT_CLIENTS ||--o{ INSPECT_CLIENT_ESTABLISHMENTS : contracts
  INSPECT_ESTABLISHMENTS ||--o{ INSPECT_CLIENT_ESTABLISHMENTS : included_in_client
  INSPECT_ORGANISATIONS ||--o{ INSPECT_AUDIT_TEMPLATES : owns
  INSPECT_AUDIT_TEMPLATES ||--o{ INSPECT_AUDIT_TEMPLATE_VERSIONS : versions
  INSPECT_AUDIT_TEMPLATE_VERSIONS ||--o{ INSPECT_AUDIT_CRITERIA : defines
  INSPECT_ORGANISATIONS ||--o{ INSPECT_AUDITS : conducts
  INSPECT_AUDITS ||--o{ INSPECT_AUDIT_ASSIGNMENTS : assigns
  INSPECT_ESTABLISHMENTS ||--o{ INSPECT_AUDITS : audited_at
  INSPECT_CLIENTS o|--o{ INSPECT_AUDITS : contracted_by
  INSPECT_AUDITS ||--o{ INSPECT_AUDIT_RESULTS : records
  INSPECT_AUDIT_CRITERIA ||--o{ INSPECT_AUDIT_RESULTS : evaluated
  INSPECT_AUDITS ||--o{ INSPECT_EVIDENCE : supports
  INSPECT_AUDITS ||--o{ INSPECT_FINDINGS : identifies
  INSPECT_FINDINGS ||--o{ INSPECT_CORRECTIVE_ACTIONS : requires
  INSPECT_CORRECTIVE_ACTIONS ||--o{ INSPECT_ACTION_RESPONSES : receives
  INSPECT_AUDITS ||--o{ INSPECT_AUDIT_SUBMISSIONS : snapshots
  INSPECT_AUDITS ||--o{ INSPECT_REPORTS : emits
  INSPECT_AUDITS ||--o{ INSPECT_ACCESS_INVITATIONS : invites
  INSPECT_AUDITS ||--o{ INSPECT_ACCESS_GRANTS : shares
  INSPECT_ACCESS_GRANTS ||--o{ INSPECT_ACCESS_GRANT_PERMISSIONS : permits
```

O diagrama representa o modelo lógico aprovado nos seus princípios. Para cardinalidades e integridade física, prevalecem as FKs/constraints efectivamente implementadas e os testes pgTAP descritos no documento de reconciliação; não inferir que cada relação conceptual corresponde a uma tabela física com o mesmo nome.

## 4. Constraints e integridade

### 4.1. Escopo composto

Usar unique constraints e foreign keys compostas, por exemplo:
- `inspect_clients (id, inspect_organisation_id)`;
- `inspect_establishments (id, inspect_organisation_id)`;
- `inspect_client_establishments (client_id, establishment_id, inspect_organisation_id)` e chave única equivalente;
- `inspect_audits (id, inspect_organisation_id)`;
- `inspect_audits (establishment_id, inspect_organisation_id)` referencia estabelecimento no mesmo âmbito;
- `inspect_audits (contract_client_id, establishment_id, inspect_organisation_id)` referencia a relação cliente/estabelecimento no mesmo âmbito quando o cliente contratual não é nulo;
- `inspect_audits (operator_party_id, inspect_organisation_id)` referencia a party operadora snapshot no mesmo âmbito;
- atribuições, resultados, evidências, findings, acções, relatórios, grants e publicações carregam `inspect_organisation_id` e referenciam a auditoria no mesmo âmbito.

Usar `ON DELETE RESTRICT` para dados históricos e relações referenciadas; evitar cascatas destrutivas sobre auditorias submetidas, relatórios, evidências e eventos.

### 4.2. Unicidade e cardinalidade

- `inspect_organisations.workspace_id UNIQUE NOT NULL`.
- Uma organização por workspace.
- Um resultado por (audit_id, criterion_id).
- Uma submissão por (audit_id, submission_number).
- Um convite activo por auditoria/email, com política de reenvio que invalida o token anterior.
- Grants sem duplicados activos para (audit_id, user_id).
- Permissões limitadas a enumeração controlada e únicas por grant.
- Hash de token único; token em claro nunca persistido.

### 4.3. Integridade de estado

- Resultado `not_applicable` exige justificação.
- Resultado `not_verified` exige motivo.
- Auditoria submetida exige snapshot consistente e timestamp.
- Relatório emitido referencia submissão concreta.
- Resposta externa só pode referir acção atribuída ao grant e auditoria correspondente.
- Acção fechada não aceita novas respostas, salvo reabertura interna explícita e auditada.
- Evidência publicada tem de pertencer à auditoria e versão correctas.

Constraints simples devem ser CHECK/FK/UNIQUE; regras transversais complexas são validadas por RPC/transacção e testes.

## 5. RLS — desenho por grupos de tabelas

A matriz RLS aprovada define os limites de autorização do MVP. A implementação efectiva é faseada e deve ser confirmada por tabela/RPC/Storage no documento de reconciliação; esta tabela não substitui a leitura das policies executáveis. Direcção obrigatória:

| Grupo | Equipa interna | Utilizador externo |
|---|---|---|
| Organização/clientes/estabelecimentos | Conforme workspace e papel Inspect | Sem leitura geral |
| Templates e versões | Gestão conforme papel | Sem acesso |
| Auditorias em rascunho/em execução | Equipa atribuída | Sem acesso |
| Resultados e medições internas | Auditor/equipa autorizada | Sem leitura de rascunho |
| Resultados publicados | Equipa autorizada | Só através da publicação/grant |
| Notas internas | Equipa autorizada | Nunca |
| Evidências privadas não publicadas | Equipa autorizada | Nunca |
| Evidências publicadas | Equipa autorizada | Só grant + publicação + permissão |
| Findings/acções | Equipa autorizada | Apenas versão publicada/atribuída |
| Respostas externas | Leitura e revisão interna | Inserção limitada na acção atribuída; sem update/delete |
| Verificações de eficácia | Auditor autorizado | Nunca |
| Relatórios | Equipa autorizada | Apenas relatório emitido e publicado |
| Convites/grants | Administradores autorizados | Apenas aceitação/consulta mínima do próprio convite; sem enumeração |
| Eventos de segurança | Administradores autorizados | Sem acesso geral |

Não expor tabelas internas directamente a utilizadores externos se a projecção de dados partilhados não estiver garantida. Preferir funções RPC/views com grants SQL mínimos e RLS nas tabelas subjacentes.

## 6. Storage

- Bucket dedicado privado para Inspect.
- Prefixos gerados pelo servidor e opacos; o caminho não confere autorização.
- Metadados de evidência ligam objecto, auditoria, organização e visibilidade.
- Upload externo apenas para resposta de acção atribuída.
- Validar MIME real, tamanho, extensão, hash e quota.
- Preferir download autenticado com RLS por objecto; se URL assinada for inevitável, usar TTL mínimo operacional e documentar a janela de validade.
- Para cada download, validar novamente concessão e publicação.
- Não prometer revogação instantânea de URL já emitida; avaliar proxy autenticado se o risco justificar.

## 7. Histórico e imutabilidade

Eventos append-only para:
- concessões, convites, permissões e revogações;
- submissão, publicação e despublicação;
- emissão/substituição de relatório;
- respostas externas e anexos;
- decisões do auditor sobre acções e eficácia.

Rascunhos podem ser editáveis por utilizadores internos autorizados, com histórico. Submissões, versões de modelos e relatórios emitidos não são alterados no local.

## 8. Testes pgTAP/CI obrigatórios

Criar fixtures para duas consultoras A/B; dois clientes A1/A2 em A; operadores distintos; dois estabelecimentos; auditorias partilhadas e não partilhadas; utilizadores externos com concessões diferentes; conta externa sem workspace e com workspace próprio.

Cobrir:
1. leitura interna dentro da organização correcta;
2. isolamento A/B;
3. isolamento A1/A2;
4. utilizador externo só lê a auditoria concedida e conteúdos publicados;
5. grant a uma auditoria não dá acesso a outra auditoria do mesmo cliente;
6. convite pendente/expirado/consumido/revogado não autoriza;
7. email não confirmado no servidor ou divergente não aceita convite;
8. grant sem `view_published_evidence` não descarrega evidência;
9. `respond_assigned_actions` não permite alterar finding, acção, resultado ou eficácia;
10. upload apenas na acção atribuída e com MIME/tamanho válidos;
11. IDs trocados em RPC, filtros e caminhos Storage não contornam autorização;
12. revogação bloqueia novos downloads/uploads; URL previamente emitida respeita o TTL documentado;
13. constraints rejeitam ligações cruzadas entre organizações;
14. submissões/relatórios/modelos publicados são imutáveis;
15. utilizador externo não consegue enumerar tabelas internas, clientes ou membros da organização.

Testar com roles reais (`anon`, `authenticated`) e claims reais de sessão nos testes locais. Não usar apenas chamadas com `service_role`, porque isso contorna RLS.

## 9. Pontos de revisão antes da migração

- Confirmar nomes e tipos reais de PK/FK no Core e workspace.
- Rever políticas existentes e evitar conflito com helpers/policies actuais.
- Decidir se notas internas e resultados partilháveis exigem tabelas separadas ou snapshot publicado; preferência por tabelas separadas para conteúdo confidencial.
- Confirmar comportamento de convite/entrega de email e recuperação de conta.
- **Pendente:** confirmar política legal e operacional de retenção e eliminação.
- Não assumir TTL fixo para URLs assinadas; preferir download autenticado com autorização revalidada em cada pedido. Se URL bearer for inevitável, definir o TTL mínimo compatível com o uso móvel e documentar que a revogação não é imediata.
- Rever cardinalidade da relação cliente contratual/estabelecimento para contratos que abrangem múltiplos locais.



## Nota histórica — estado de 28/11/2026

A secção 10 abaixo descreve apenas o estado observado em 28/11/2026 e está desactualizada quanto à existência de tabelas Inspect, bucket e activação do módulo. Para o estado actual, prevalece `fkt-inspect-implementation-reconciliation.md`, actualizado em 01/12/2026. A proposta lógica continua a ser referência para os domínios de auditoria, NC, relatórios e partilha externa ainda não implementados.

## 10. Limites e validação efectuada

Este documento é um modelo lógico-relacional proposto, não migração SQL. Foi feita revisão estática do repositório e consulta read-only ao catálogo da única BD remota. Confirmou-se que não existem tabelas/bucket Inspect e que a constraint actual de módulos não permite ainda `inspect`. Foram também verificadas as políticas e constraints actuais de `workspaces` e `workspace_members`.

Não foram executados testes RLS Inspect, porque o módulo ainda não tem tabelas nem políticas. Os testes CI actualmente verdes cobrem o estado existente do Core, não o Inspect. A implementação deve começar localmente, com pgTAP/CI, após fechar o modelo físico. A BD remota única não deve ser alterada sem autorização específica.


## 11. Compatibilidade com a cardinalidade actual de memberships do Core

A revisão do esquema e da implementação actual confirmou:
- `workspaces_user_id_unique` limita a um workspace próprio por utilizador;
- `workspace_members` tem unicidade por par `(workspace_id, user_id)`, permitindo memberships em vários workspaces;
- não existe unicidade global de `user_id` em `workspace_members`, nem deve ser acrescentada apenas para contornar a resolução do contexto;
- `useModuloActivo.ts` carrega todas as memberships do utilizador e combina-as com o workspace de que é proprietário;
- `resolveWorkspaceId()` respeita a selecção persistida se continuar acessível; sem selecção válida, escolhe o workspace próprio; se existir exactamente uma opção, escolhe-a; perante várias memberships sem workspace próprio ou selecção explícita, devolve `null` em vez de escolher arbitrariamente;
- `AppLayout` apresenta selector de workspace quando existem várias opções, e `ConfiguracaoInicial` permite a escolha quando ainda não existe contexto activo.

A resolução múltipla está coberta por `src/test/workspaceSelection.test.ts`: zero workspaces, uma membership, workspace próprio, múltiplas memberships, selecção explícita, selecção revogada e ausência de escolha arbitrária. A discrepância originalmente descrita na issue #173 já não corresponde ao código actual.

Consequências para este modelo:
- manter memberships múltiplas permitidas; não adicionar `UNIQUE(user_id)`;
- utilizadores externos Inspect nunca são adicionados a `workspace_members` da organização consultora;
- o contexto «Partilhado comigo» não depende de `useModuloActivo` nem muda o workspace activo; o fluxo externo é acompanhado separadamente na issue #172;
- os membros internos da organização Inspect continuam sujeitos ao modelo Core e à selecção explícita do workspace quando necessário.


## 12. Integridade entre versão do modelo e resultados

A revisão identificou uma constraint composta ainda necessária no desenho:
- `inspect_audit_template_versions` deve ter chave única composta por `(id, inspect_organisation_id)`;
- `inspect_audits` deve referenciar essa versão com `(template_version_id, inspect_organisation_id)`;
- `inspect_audit_criteria` deve ter chave única composta por `(id, template_version_id, inspect_organisation_id)`;
- `inspect_audit_results` deve referenciar a auditoria e o critério com o mesmo `template_version_id` e `inspect_organisation_id`.

Isto impede que um resultado de auditoria use, por erro ou manipulação, um critério de outra versão de checklist ou de outra organização. A constraint final deve ser validada com o ERD e os nomes SQL definitivos antes da migração.

## 13. Verificação de email em convites

Não assumir a existência de um claim JWT chamado `email_verified`. A aceitação deve ser autenticada e a verificação do estado do email deve ser feita no servidor através da identidade validada pelo Supabase Auth, confirmando o campo `email_confirmed_at` do utilizador autenticado e comparando o endereço normalizado com o destinatário do convite. O token é consumido atomicamente e o actor é derivado da sessão; o browser não escolhe o `user_id`.


## 14. Evitar relações polimórficas sem integridade referencial

A revisão identificou que expressões genéricas como `resource_type + resource_id` não criam uma FK real para cada tipo de recurso. Não devem ser a única forma de ligar evidências, publicações ou eventos a entidades.

Preferência:
- evidências ligadas por tabela de associação tipada, com FKs para os recursos suportados e CHECK que exige exactamente uma relação válida; ou
- tabelas de associação separadas por tipo de recurso.

Aplicar o mesmo princípio a publicações: evitar `resource_type/resource_id` sem FK. Resultados publicados devem estar ligados a uma submissão/snapshot concreta; relatórios a uma submissão; evidências a uma publicação de evidência; respostas a uma acção concreta.

Constraints compostas devem preservar simultaneamente `inspect_organisation_id`, `audit_id` e, quando aplicável, `template_version_id`. O modelo físico não pode depender apenas da validação na aplicação.


## 15. Ciclo de submissão e publicação externa — decisão de desenho

Para evitar duas fontes de verdade e impedir que uma alteração posterior no rascunho mude o que o cliente já viu:

1. A submissão cria um snapshot imutável, identificado por auditoria, número, instante, actor e hash.
2. O snapshot contém apenas campos destinados ao relatório/partilha. Notas internas, comentários privados e dados de gestão não entram no payload.
3. O relatório PDF é sempre gerado a partir desse snapshot e guarda FK para a submissão concreta; nunca é reconstruído a partir do estado vivo da auditoria.
4. A publicação externa referencia uma submissão concreta. A publicação pode ser revogada sem apagar a submissão nem o relatório.
5. Evidências externas são explicitamente associadas à publicação através de `inspect_publication_evidence`. A existência de um objecto no bucket ou de uma ligação interna não o torna público.
6. Respostas externas são novos registos associados a acções atribuídas; não alteram o snapshot original nem a constatação do auditor.
7. Uma correcção cria nova submissão/adenda e, se necessário, nova publicação. A versão anterior mantém-se auditável.

A tabela `inspect_publications` não deve conter um par polimórfico `resource_type/resource_id`. O modelo físico deve usar FKs reais para `inspect_audits` e `inspect_audit_submissions`; a associação de ficheiros usa a tabela tipada `inspect_publication_evidence`.

Esta decisão substitui qualquer interpretação anterior de publicação genérica por recurso. Não criar simultaneamente `inspect_evidence_publications` e `inspect_publication_evidence`.


## 16. Relação cliente–estabelecimento e snapshot do operador

A gestão de carteira exige uma associação explícita entre clientes e estabelecimentos, mesmo antes de existir uma auditoria. Por isso, `inspect_client_establishments` faz parte do modelo MVP e não é uma extensão futura.

A associação é N:M e tem vigência/estado. Para o mesmo par cliente/estabelecimento não são permitidos períodos de vigência sobrepostos; intervalos usam semântica semiaberta `[valid_from, valid_until)` para permitir transição sem ambiguidade. Se o negócio exigir contratos simultâneos distintos para o mesmo par, deve existir entidade `inspect_contracts` própria antes de permitir duplicação. A auditoria referencia a associação concreta e guarda snapshot do identificador/referência contratual e do intervalo vigente à data da auditoria, através de FK composta; não basta validar cada ID isoladamente. A consulta read-only ao catálogo remoto confirmou que `btree_gist` não está actualmente instalada (estão instaladas `pgcrypto`, `uuid-ossp` e `pg_stat_statements`). A opção preferida é uma exclusion constraint GiST sobre `(inspect_organisation_id, client_id, establishment_id, tstzrange(valid_from, valid_until, '[)'))`, instalando `btree_gist` numa migração local dedicada e validando a compatibilidade com Supabase/CI. Se a extensão não puder ser usada, a alternativa é trigger transaccional com lock advisory por par organização/cliente/estabelecimento e teste concorrente explícito. Nunca deixar esta regra apenas na aplicação.

O operador alimentar é uma entidade distinta do cliente contratual. O estabelecimento guarda o operador actualmente identificado, mas cada auditoria conserva um snapshot de `operator_party_id` (ou uma pendência justificada) no momento da sua criação/submissão. Uma alteração posterior do operador não modifica auditorias históricas.

Não inferir o operador a partir do cliente contratual. Se for desconhecido, guardar a pendência e tornar explícita essa limitação no relatório.


## 17. Atribuição e separação de funções

A autorização interna de auditoria não pode depender apenas do papel geral do workspace. Cada auditoria tem atribuições explícitas (`auditor`, `reviewer`, `observer`) ligadas ao utilizador e à organização. A policy deve confirmar membership activa no workspace, papel Core compatível e atribuição activa.

O modelo suporta revisão por pessoa diferente do auditor, mas não impõe essa separação como requisito universal do MVP. A organização pode configurar a revisão conforme a sua dimensão e procedimento. Owner conserva poderes de gestão, sem contornar as transições nem o histórico.

Separar o estado operacional da trilha histórica:
- `inspect_audit_assignments` representa a atribuição actual, com `valid_from`, `valid_until`, `status`, actor de concessão e actor/motivo de revogação;
- `inspect_audit_assignment_events` é append-only e regista criação, alteração de função, suspensão, reactivação e revogação, com actor, instante, motivo e snapshot dos valores relevantes;
- a alteração/revogação da atribuição e a inserção do evento ocorrem na mesma transacção;
- uma atribuição revogada ou fora da vigência bloqueia imediatamente novas operações, sem apagar autoria histórica.

Não declarar a própria linha de atribuição simultaneamente append-only e mutável. O evento é imutável; o registo operacional mantém o estado actual.


## 18. Máquina de estados da auditoria e submissão

Estados operacionais propostos:
- `draft`: criada, ainda não iniciada;
- `in_progress`: execução em curso;
- `in_review`: enviada para revisão, sem edição pelo auditor até devolução;
- `changes_requested`: devolvida pelo reviewer, com motivo;
- `approved`: revisão aprovada, pronta para submissão;
- `submitted`: snapshot imutável criado;
- `closed`: acompanhamento encerrado;
- `cancelled`: cancelada com motivo e actor.

Transições permitidas:
- `draft -> in_progress`: auditor atribuído;
- `in_progress -> in_review`: auditor atribuído, sem gravações pendentes;
- `in_review -> changes_requested`: reviewer atribuído, com motivo obrigatório;
- `changes_requested -> in_review`: auditor atribuído, após alterações;
- `in_review -> approved`: reviewer atribuído;
- `approved -> submitted`: operação de submissão transaccional, com snapshot/hash e número sequencial;
- `submitted -> closed`: actor interno autorizado, após conclusão do acompanhamento;
- estados não finais -> `cancelled`: owner ou reviewer autorizado, com motivo e evento.

A submissão cria o snapshot na mesma transacção que altera o estado. Não permitir edição do conteúdo-base depois de `submitted`; alterações posteriores são adenda/submissão nova. A publicação externa é um acto separado de `submitted`, exige permissão específica e referencia a submissão concreta. A publicação pode ser revogada sem reabrir nem alterar a submissão.

Para organizações sem pessoa revisora distinta, permitir configuração explícita de auto-revisão pelo owner/auditor principal, com evento que identifica a excepção. Não presumir que toda a consultora tem equipa suficiente para segregação de funções.

Testar todas as transições válidas e inválidas, concorrência de submissão, duplicação de números, tentativas de alteração após submissão e publicação de snapshot diferente do relatório.

## 19. Extensão candidata — gestão operacional HACCP (28/11/2026)

A arquitectura operacional completa está descrita em fkt-inspect-haccp-operational-architecture.md. O modelo relacional anterior cobre sobretudo carteira, auditorias e partilha; **não é suficiente, por si só, para um produto HACCP operacional**. As entidades seguintes são candidatas para revisão em #175, não SQL aprovado.

### Plano e conhecimento HACCP
- inspect_food_safety_plans: plano por organização/estabelecimento e estado.
- inspect_food_safety_plan_versions: versão, snapshot, aprovação, autor e vigência.
- inspect_processes, inspect_process_steps: processos e etapas reais do estabelecimento.
- inspect_hazards: perigo identificado, categoria, etapa, fundamento e estado de validação.
- inspect_control_measures: medida, classificação atribuída no plano, justificação e responsável.
- inspect_control_parameters: parâmetro, valor/intervalo, unidade, tipo de limite, fonte, âmbito e versão.
- inspect_haccp_documents: procedimentos, instruções e documentos ligados à versão do plano.

### Operação
- inspect_areas, inspect_equipment: locais e equipamentos do estabelecimento.
- inspect_monitoring_plans, inspect_monitoring_assignments: controlos configurados e atribuições.
- inspect_monitoring_records, inspect_monitoring_record_events: execução e histórico append-only.
- inspect_cleaning_plans, inspect_cleaning_tasks, inspect_cleaning_records: plano, tarefas e execução de higienização.
- inspect_suppliers, inspect_food_products: fornecedores e produtos alimentares.
- inspect_receipts, inspect_receipt_items: recepção e itens recebidos.
- inspect_lots, inspect_lot_events: lotes e eventos de rastreabilidade.
- inspect_product_life_records: abertura/preparação, data de utilização definida pelo procedimento, responsável e estado.
- inspect_oil_control_records: registos manuais básicos de controlo de óleos incluídos no MVP; critérios e frequências são definidos pelo plano validado do estabelecimento.

### Integridade e histórico
- Cada registo operacional pertence a uma organização e estabelecimento e, quando aplicável, referencia o plano/versão e controlo que o originou.
- O registo concreto preserva snapshot do parâmetro/regra/unidade aplicados no momento; alterações posteriores ao plano não alteram medições históricas.
- Eventos de execução, correcção, validação, lote e acção são append-only ou versionados.
- A origem de uma não conformidade deve ser tipada com FK real. Não usar source_type + source_id sem integridade referencial; usar tabelas de ligação tipadas ou FKs opcionais mutuamente exclusivas com CHECK.
- Consultores não recebem acesso operacional por pertencerem à carteira: é necessária concessão explícita, com âmbito e permissões definidos.
- Não codificar temperaturas, frequências, prazos de validade ou classificações universais.

### Relação com auditorias
Auditorias continuam como processo distinto. Podem referenciar uma versão do plano e amostras/registos operacionais, mas não devem duplicar a fonte operacional nem substituir o registo diário.

A lista é um ponto de partida. Cardinalidades, campos, chaves compostas, políticas RLS, GRANT e retenção têm de ser revistos em #175 e validados com o esquema Core antes do DDL.


## 20. Revisão técnica da fundação e decisões para o modelo operacional — 28/11/2026

### 20.1. Estado real da fundação

A migração `20261128170000_fkt_inspect_foundation.sql` cria apenas:
- `inspect_organisations`;
- `inspect_clients`;
- `inspect_establishments`;
- `inspect_client_establishments`.

Não cria `inspect_parties`, nem liga `inspect_clients` a uma entidade legal, nem guarda o operador alimentar em `inspect_establishments`. A fundação é, portanto, uma carteira mínima, não o modelo completo descrito nas secções 2.2–2.4.

A migração usa `organisation_type = consultant | operator | hybrid`. A documentação funcional deve usar exactamente estes valores. Os termos `consultancy` e `both` não são valores SQL válidos nesta migração.

A migração de fundação ainda não aplicada à BD remota pode ser revista antes de lançamento. Qualquer alteração deve preservar a interface de carteira já construída e os testes existentes.

### 20.2. Parte legal, cliente contratual e operador alimentar

Manter três conceitos distintos:
1. **Party:** pessoa singular/colectiva ou entidade identificável que assume um papel legal/comercial.
2. **Client:** relação de cliente contratual gerida pela organização Inspect; não é, por si, prova de que essa entidade opera o estabelecimento.
3. **Establishment operator:** entidade responsável pela exploração do estabelecimento, identificada no registo do estabelecimento e copiada como snapshot na auditoria quando necessário.

Decisão adoptada para o MVP:
- introduzir `inspect_parties` com chave composta por organização, sem identidade global nem partilha transversal entre organizações;
- associar `inspect_clients.party_id` a uma party da mesma organização;
- acrescentar `inspect_establishments.operator_party_id` nullable, com FK composta à party;
- permitir que a party operadora seja a entidade da própria empresa utilizadora, sem criar um cliente contratual fictício;
- manter `inspect_client_establishments` como relação comercial/gestão de carteira, sem inferir dela a identidade do operador;
- preservar na auditoria o operador identificado à data, incluindo motivo explícito quando desconhecido.

A introdução deve ser compatível com registos existentes: migração de dados não pode inventar parties ou operadores. Registos existentes ficam por reconciliar até confirmação pelo utilizador, ou recebem estado de identificação pendente claramente explícito.

### 20.3. Modelo de versionamento do plano

O plano é agregado por estabelecimento. A versão publicada é o conjunto imutável que contém processos/etapas, perigos, medidas, parâmetros e procedimentos aplicáveis.

Recomendação:
- `inspect_food_safety_plans` identifica o plano estável e o estabelecimento;
- `inspect_food_safety_plan_versions` guarda número, estado, autor, datas, aprovação e snapshot;
- filhos que compõem o conteúdo técnico do plano referenciam a versão concreta, não apenas o plano estável;
- publicação de nova versão não altera controlos nem registos históricos da versão anterior;
- uma versão em rascunho pode ser editada; uma versão publicada só pode ser substituída por nova versão/adenda conforme o processo definido;
- guardar autoria e identidade de quem validou tecnicamente, sem presumir que é utilizador FKT se a validação for externa (usar nome/qualificação e evidência documental quando não existir conta).

Não usar um único JSONB como modelo relacional de perigos, etapas, parâmetros e controlos. O snapshot JSONB pode ser adicional para reprodução/exportação, nunca substituto das FKs.

### 20.4. Controlos programados e registos executados

Separar:
- definição/configuração do controlo ligado à versão do plano;
- atribuição do controlo a uma função/utilizador e vigência;
- ocorrência/tarefa prevista (instância programada);
- registo de execução/medição;
- eventos de correcção, validação ou rejeição.

O sistema deve conseguir distinguir «não foi executado», «foi executado e está dentro do parâmetro», «foi executado e gerou desvio», «foi corrigido» e «foi revisto». Não representar ausência de registo como valor normal.

Cada execução preserva o plano/versão, controlo, parâmetro, unidade e regra em vigor. O instante do servidor e o instante declarado da medição devem ser campos distintos quando se admitir registo posterior; registos retroactivos devem ser identificados, justificados e auditados.

### 20.5. Higienização: evitar duplicação de tarefa e registo

A tarefa prevista e a execução não são o mesmo conceito. Uma tarefa programada tem estado próprio (pendente, executada, falhada, dispensada com motivo, vencida); a execução guarda actor, hora, resultado e evidência. Uma tarefa pode ter tentativas/eventos, mas não pode ser marcada como executada sem registo válido. A estrutura final pode reutilizar o motor de tarefas comum se este não introduzir dependência indevida de outros módulos.

### 20.6. Recepção, lotes e rastreabilidade

Separar documento/evento de recepção, linha de produto recebida e lote. Uma recepção pode conter várias linhas e lotes. Não assumir que um produto corresponde sempre a um único lote.

Para transformações/preparações, usar relação explícita entre lotes de entrada e lote resultante, com quantidades/unidades apenas quando necessárias à rastreabilidade. Eventos devem preservar actor, instante e tipo; não modelar rastreabilidade como texto livre nem como stock contabilístico.

A identificação do lote deve admitir a referência externa do fornecedor e identificador interno, sem assumir unicidade global do código do lote.

### 20.7. Validades e produtos preparados

Não duplicar lote para cada abertura se o processo não gerar novo lote. Modelar separadamente eventos de abertura/preparação e a identificação interna resultante. Uma preparação/transformação que crie lote novo deve ligar os lotes de origem ao lote resultante. Datas de utilização são definidas por procedimento aplicável e preservadas com a respectiva versão/fonte.

### 20.8. Não conformidades transversais

Manter distinção entre:
- constatação de auditoria (`inspect_findings`);
- desvio operacional detectado num registo diário;
- não conformidade formal que exige tratamento e acção.

Recomendação de desenho: entidade central de não conformidade com ciclo de vida e acções correctivas comuns, ligada à origem através de relações tipadas com FKs reais. Não duplicar um motor de acções por cada domínio. Definir se uma constatação de auditoria pode originar uma não conformidade formal sem duplicar evidência ou estado.

### 20.9. Identidade e autorização dos perfis do restaurante

Não equiparar automaticamente papel Core (owner/editor) a função HACCP. Definir papéis Inspect por organização/estabelecimento e permissões por operação:
- gerente: configuração e gestão de utilizadores;
- responsável HACCP: gestão/revisão de planos e controlos, validação de registos e acções;
- colaborador: execução dos controlos/tarefas atribuídos e reporte de desvios;
- consultor: apenas âmbito concedido e operações explicitamente autorizadas;
- auditor: execução/revisão de auditorias conforme atribuição.

A mesma pessoa pode acumular funções; a autorização é a união controlada das atribuições activas, nunca um bypass por ser owner. Separar gestão de workspace de acesso a conteúdo operacional.

### 20.10. Estado após fecho das decisões

As decisões de arquitectura anteriormente pendentes foram fechadas na secção 21 e no dicionário físico. O DDL genérico pode avançar quando a integridade relacional, RLS/GRANT e testes locais/CI estiverem fechados. A validação profissional (#176) bloqueia a publicação de planos, limites, frequências e parâmetros concretos, não a criação de estruturas configuráveis sem defaults universais. Antes de DDL, concluir também comparação com o Core e resolução das lacunas identificadas no dicionário. Não aplicar migrações remotas sem autorização explícita.


## 21. Decisões fechadas para o modelo físico do MVP — 28/11/2026

Ficam adoptadas as decisões do dicionário físico:
- parties locais à organização Inspect, sem identidade global nem partilha transversal entre consultoras; cliente e operador podem referir a mesma party na organização;
- tarefas persistidas geradas on-demand por RPC idempotente, com cursor/watermark e lock transaccional; sem dependência de Cron no MVP;
- quantidades/unidades opcionais em recepção/rastreabilidade, mas sempre em par; obrigatórias apenas em transformações quando o procedimento o exigir;
- uma NC agrega várias origens tipadas; cada origem liga-se a uma só NC durante o seu ciclo de vida;
- perfis internos: gerente, responsável HACCP e colaborador; consultor/auditor através de atribuições/grants específicos;
- registos retroactivos permitidos com motivo, timestamps separados e evento auditável; janela configurável;
- controlo manual de óleos incluído no MVP, sem sensores ou limites universais codificados.

Permanecem dependentes de validação profissional os parâmetros, frequências, limites, procedimentos e prazos específicos de cada estabelecimento. O FKT não os pré-preenche como obrigações universais.


## 22. Contrato relacional adoptado para o MVP HACCP — 28/11/2026

Esta secção consolida as decisões fechadas no dicionário físico. Em caso de divergência, prevalece o dicionário físico mais recente.

- **Parties:** scoped por organização Inspect; sem tabela global ou pesquisa transversal entre consultoras. Cliente contratual e operador alimentar são papéis distintos e podem referir a mesma party local.
- **Operador:** `inspect_establishments.operator_party_id` é nullable até identificação confirmada; a carteira cliente-estabelecimento não determina o operador.
- **Plano:** agregado estável por estabelecimento; conteúdo técnico em versões imutáveis. Não manter ponteiro mutável `current_published_version_id`; a versão publicada é garantida por índice único parcial e publicação transaccional.
- **Monitorização:** separar controlo configurado, atribuição, tarefa persistida, medição submetida e eventos de revisão/correcção. Tarefas geradas on-demand por RPC idempotente, cursor específico com FK real e lock transaccional; sem Cron obrigatório no MVP.
- **Higienização:** separar plano, tarefa e execução; cada tarefa preserva versão e snapshot da instrução apresentada.
- **Recepção/rastreabilidade:** cabeçalho, linhas, lotes, ligação de linha a lote e transformações N:M; quantidades/unidades opcionais mas em par, obrigatórias apenas quando o procedimento de transformação assim o exigir.
- **Validades:** abertura/preparação não cria automaticamente lote novo; prazo deriva do procedimento aplicável e é preservado com a versão.
- **Não conformidades:** uma NC agrega várias origens tipadas por FKs reais; cada origem liga-se a uma única NC ao longo do ciclo de vida.
- **Óleos:** registo manual básico integra o MVP, sem sensores nem limites universais codificados.
- **Perfis:** gerente, responsável HACCP e colaborador; consultor/auditor através de grants/atribuições explícitos.
- **Registos retroactivos:** permitidos com motivo obrigatório, tempos de ocorrência/registo separados, identificação explícita e evento auditável; janela configurável por estabelecimento.

As decisões não autorizam a criação de parâmetros legais universais. Perigos, limites, frequências, métodos e prazos são configurados por estabelecimento/versão e carecem de validação profissional competente.

O dicionário físico especifica campos e constraints. Este modelo relacional não substitui a comparação final com o Core nem a validação do DDL, RLS e testes locais.


## 23. Estado após Fase 3 da carteira — 28/11/2026

A fundação e as permissões da carteira estão aplicadas no Supabase remoto. A migração `20261128193443_fkt_inspect_portfolio_permissions` abre apenas as cinco tabelas da carteira. Os dados operacionais HACCP permanecem sem tabelas e sem grants. O modelo lógico das secções 19–22 continua proposta de implementação; a issue #175 é a próxima etapa para reconciliar lacunas e preparar DDL faseado. A validação de limites, frequências, perigos e procedimentos concretos continua dependente de #176.


## 24. Decisão de papéis para modelos de auditoria — 01/12/2026

Decisão aprovada: Core `owner` são os únicos papéis autorizados a gerir modelos e versões (criar, editar drafts, submeter, devolver, publicar e retirar). Core `editor` executa apenas auditorias atribuídas; Core `viewer` tem apenas leitura no âmbito autorizado e nunca executa ou escreve.

A gestão de modelos exige membership Core efectiva, papel Core `owner` e organização Inspect `active`; não exige membership Inspect por estabelecimento, porque os templates são organizacionais e o esquema actual só define memberships Inspect por estabelecimento. A autorização é derivada no servidor/BD. Atribuições de auditoria não conferem gestão do catálogo. Owner não têm acesso automático a conteúdo operacional privado de auditorias sem atribuição explícita. Viewer não tem acesso de escrita nem a RPCs de mutação.

As transições de estado são transaccionais, com actor `auth.uid()`, motivo quando aplicável e eventos append-only. Não existe DELETE directo; versões publicadas/retiradas são imutáveis. Ver contrato físico e matriz RLS para operações e testes pgTAP. Esta decisão não autoriza migração remota.



## 25. Fundação de atribuições, evidências e grants externos — 01/12/2026

A implementação nas PRs #358–#361 materializa uma parte do modelo de auditoria e acesso externo:

- `inspect_audit_assignments`: uma atribuição actual por par auditoria/utilizador, com papel `auditor`, `reviewer` ou `observer`, vigência e estado.
- `inspect_audit_assignment_events`: histórico append-only das atribuições, alterações, reativações e revogações.
- `inspect_audit_evidence`: metadados tipados por auditoria, organização e estabelecimento; FK composta para impedir ligações cruzadas.
- `inspect_access_invitations`: convite por email normalizado, token aleatório de 256 bits gerado no servidor e armazenado apenas como SHA-256, validade máxima de 7 dias e aceitação de uso único.
- `inspect_access_grants`: concessão por auditoria/utilizador; não cria membership Core.
- `inspect_access_grant_permissions`: permissões granulares normalizadas por concessão.
- `inspect_access_events`: histórico append-only de convites, aceitação, alteração de permissões e revogação.

### 25.1. Autorizações internas

- Owner gerem modelos, atribuições e grants.
- Editor só consulta/executa auditorias com atribuição activa `auditor` ou `reviewer`.
- Viewer só recebe `observer`, com leitura sem escrita.
- O papel Core actual é reavaliado em cada pedido; downgrade para viewer retira acesso de auditor/reviewer.
- Organização ou estabelecimento inactivo suspendem o acesso operacional; owner mantêm consulta dos metadados/estado necessários à gestão histórica e podem revogar/offboard, mas não obtêm acesso automático ao conteúdo operacional nem aos snapshots integrais.
- Em `inspect_audit_submissions`, o snapshot integral só é legível por utilizadores com atribuição activa `auditor`, `reviewer` ou `observer`. Owner sem atribuição usam a RPC `inspect_get_audit_submission_metadata(uuid)`, que devolve apenas metadados e estado; não devolve snapshot nem hash.


### 25.2. Evidências

O bucket privado existente `inspect-evidencias` é reutilizado. O upload de evidência de auditoria exige atribuição `auditor` activa e auditoria em execução/correcção; o preflight e o registo final revalidam a autorização. A leitura dos bytes exige atribuição activa; owner sem atribuição só vê metadados.

A Edge Function `upload-inspect-record-evidence` aceita agora `record_kind=audit`. Não existe política de INSERT directo em `storage.objects`; o upload passa pela Edge Function com preflight autenticado e finalização via RPC autenticada. A Edge Function ainda não foi publicada na Supabase remota.

### 25.3. Grants externos

O convite é endereçado por email; a aceitação exige sessão autenticada, `auth.users.email_confirmed_at` e correspondência exacta do email normalizado. O `user_id` é sempre derivado de `auth.uid()`. O token claro é devolvido uma única vez ao owner; não é guardado nem exposto por SELECT. Reenvio invalida convites pendentes anteriores; convite e grant podem ser revogados explicitamente.

O helper `inspect_has_active_access_grant` só confirma entitlement para auditorias submetidas/fechadas, com organização, estabelecimento e módulo activos. **Não comprova que um recurso concreto foi publicado.** Qualquer rota externa tem ainda de exigir uma publicação/submissão concreta e permissões do recurso. A entrega automática por email e as rotas «Partilhado comigo» continuam fora desta fundação.

### 25.4. Limites

As migrações estão no repositório e passaram a reconstrução local/CI; não foram aplicadas à BD remota. A fundação não implementa ainda resultados por critério, submissões/snapshots, publicações, relatórios, NC/acções correctivas nem a experiência externa completa.
 
## 26. Reconciliação do catálogo remoto — 18/12/2026

Consulta read-only à instância Supabase FKT, projecto `gllrqrqonwuacjxbtgnp`:

- 68 tabelas `public.inspect_*`; RLS activa em todas.
- 268 policies associadas; nenhuma tabela Inspect com RLS activa sem policy.
- Os GRANTs directos observados para `authenticated` nas 68 tabelas são apenas `SELECT`; não foram observados GRANTs directos para `anon` ou `PUBLIC`.
- As mutações são mediadas por RPCs/Edge Functions. Os dois cursores de geração de tarefas não têm privilégios directos concedidos a `authenticated`, `anon` ou `PUBLIC`.
- Os buckets `inspect-evidencias` e `inspect-relatorios` existem e são privados. O primeiro permite leitura autenticada condicionada à evidência e autorização do registo; o segundo não tem policy directa em `storage.objects`, sendo o download mediado por Edge Function.
- `upload-inspect-record-evidence`, `generate-inspect-audit-report` e `download-inspect-audit-report` estão activos com `verify_jwt=true`.

Esta fotografia confirma cobertura estrutural, privilégios e configuração publicada no momento da consulta. Não substitui testes autenticados de runtime nem demonstra a semântica integral de cada RPC/policy. A reconciliação detalhada e os limites da revisão estão registados na issue #158.

A política de retenção/eliminação permanece pendente e deve alinhar com a matriz transversal de privacidade da issue #473. Não inferir prazos legais nem executar eliminação de históricos imutáveis sem decisão jurídica e operacional.

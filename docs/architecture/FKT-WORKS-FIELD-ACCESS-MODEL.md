# FKT Works — Modelo de acesso limitado para utilizadores de Campo

**Data:** 03-12-2026  
**Estado:** proposta de arquitectura e segurança; não implementada  
**Base:** código de `main` e consulta read-only ao Supabase remoto em 03-12-2026.

## 1. Decisão principal

**Não adicionar um quinto papel a `workspace_members` para resolver o Campo Works.**

A tabela `workspace_members` e os helpers `workspace_can_read` / `workspace_can_write` são transversais. A leitura Works actual permite a qualquer membro do workspace consultar as obras; o papel `viewer` não é um perfil de leitura mínima por tarefa. O teste `supabase/tests/fkt_works_workspace_permissions.test.sql` confirma expressamente que viewer pode consultar as obras do workspace, embora não possa inserir nem alterar.

Adicionar `field_worker` a `workspace_members.role` e integrá-lo nos helpers genéricos arrisca alargar acesso a outros módulos e não limita a leitura a acções atribuídas. Reutilizar viewer também não resolve a confidencialidade: esse membro continua a conseguir consultar as obras abrangidas pela policy geral.

A solução proposta é uma **identidade operacional Works separada da membership geral**, com acesso apenas através de operações controladas e dados mínimos.

## 2. Modelo proposto

### 2.1 Acesso de Campo por workspace

Criar, após aprovação e migração testada, uma tabela dedicada (nome lógico proposto: `obras_acessos_campo`) com:
- `id`;
- `workspace_id`;
- `user_id` (utilizador autenticado);
- `estado` (`active`, `revoked`);
- `criado_por`, `criado_em`;
- `revogado_por`, `revogado_em`;
- eventual validade temporal (`valid_from`, `valid_until`).

Constraints:
- unique parcial para um acesso activo por workspace/user;
- FK para workspace e auth user;
- actor de criação/revogação derivado de `auth.uid()`, nunca do payload;
- RLS sem SELECT/INSERT/UPDATE/DELETE directo pelo cliente; gestão apenas por RPC de owner/admin autorizada;
- sem grants para `anon`; sem `service_role` no browser.

A membership operacional não dá acesso genérico ao workspace, ao Core ou a outros módulos. Um utilizador de Campo pode não ser membro de `workspace_members`.

### 2.2 Atribuição da acção

Manter `obras_acoes.responsavel_user_id` como identidade responsável já existente. Ajustar o trigger de validação da atribuição, de forma estrita, para aceitar:
1. owner/admin/editor do workspace, como hoje; ou
2. utilizador com acesso Works Campo activo no mesmo workspace.

Apenas owner/admin/editor podem criar/alterar acções e atribuições. A atribuição a utilizador de Campo não concede direito de alterar a acção, o estado, o prazo, a prioridade ou a análise.

A revogação do acesso de Campo deve bloquear imediatamente novas consultas/submissões, mesmo que a acção continue com `responsavel_user_id` preenchido. A UI de Escritório deve assinalar atribuições a utilizadores sem acesso activo.

### 2.3 Leitura mínima por RPC

Não conceder SELECT directo nas tabelas `obras`, `obras_acoes`, `obras_ocorrencias`, `obras_visitas` ou `obras_fotos` ao utilizador externo de Campo.

Criar RPCs `SECURITY DEFINER` pequenas, com `search_path` fixo, EXECUTE apenas a `authenticated`, que derivam o actor de `auth.uid()` e validam acesso activo:
- `obras_campo_minhas_acoes()`: apenas acções atribuídas ao actor, estado não terminal, workspace autorizado e campos mínimos para executar a tarefa;
- `obras_campo_contexto_acao(action_id)`: apenas dados da obra/ocorrência estritamente necessários à acção atribuída;
- sem listagem geral de obras, membros, clientes, orçamento, medições, documentos ou outras acções.

As RPCs não aceitam `user_id` nem `workspace_id` do cliente como fonte de autorização. IDs enviados são apenas referências e todas as relações são revalidadas no servidor.

### 2.4 Escrita controlada — sem DML genérico

Para utilizadores de Campo, não abrir policies genéricas de INSERT nas tabelas Works. Criar RPCs específicas, por exemplo:
- `obras_campo_registar_visita(...)`;
- `obras_campo_registar_ocorrencia(...)`.

Cada RPC:
- valida JWT e `auth.uid()`;
- confirma acesso de Campo activo;
- confirma que a acção está atribuída ao actor e continua executável;
- confirma workspace/obra/ocorrência e integridade de relações;
- aceita apenas campos permitidos de captura;
- define actor, workspace, timestamps e IDs no servidor ou valida IDs idempotentes;
- insere registo e evento de histórico numa transacção;
- não altera nem conclui a acção atribuída;
- não permite UPDATE/DELETE de registos já submetidos.

Owner/admin/editor continuam a usar os fluxos existentes e as policies actuais. As novas RPCs não devem enfraquecer os controlos existentes.

### 2.5 Fotografias e Storage

O bucket `obras-fotos` é privado, mas as policies actuais de escrita usam a permissão geral `obras_can_write`. Não conceder essa permissão ao utilizador de Campo.

Opções a validar no desenho de implementação:
- Edge Function autenticada que valida acesso, acção, obra e ocorrência/visita, faz upload com credencial administrativa apenas no servidor e regista metadados; ou
- fluxo de signed upload URL emitido por RPC/Edge Function com path e validade restritos.

Em ambos os casos:
- o cliente nunca recebe SERVICE ROLE;
- o path é gerado/validado no servidor e ligado a workspace + registo + actor;
- tamanho/MIME são verificados;
- leitura de imagem é limitada à acção/registo autorizado;
- upload sem metadados finalizados fica recuperável e não é apresentado como evidência concluída;
- revogação bloqueia novos uploads e leituras que não estejam cobertas por política de histórico aprovada.

Não reutilizar cegamente as policies de Storage existentes para membros de workspace.

## 3. O que o utilizador de Campo pode fazer

| Capacidade | Campo |
|---|---|
| Ver lista das suas acções atribuídas | Sim, por RPC mínima |
| Ver nome/código da obra e contexto mínimo | Sim, apenas para acção atribuída |
| Ver outras acções/obras | Não |
| Registar visita/nota de terreno | Sim, por RPC |
| Registar ocorrência ligada à obra/acção | Sim, por RPC |
| Anexar fotografia à captura | Sim, fluxo de upload controlado |
| Consultar o estado de sincronização da sua captura | Sim |
| Alterar responsável, prazo, prioridade ou estado da acção | Não |
| Alterar análise, causa, recomendação ou orçamento | Não |
| Consultar documentos, medições ou dados financeiros | Não |
| Editar/eliminar registos já submetidos | Não |
| Aceder a Core, Lex, Vet, Inspect ou outros módulos por esta autorização | Não |

A capacidade de captura é uma permissão funcional, não um papel genérico de workspace.

## 4. Gestão e ciclo de vida

- **Apenas Owner e Admin** podem conceder ou revogar acessos Campo no contexto Works.
- **Editor pode atribuir acções**, mas apenas a utilizadores Campo que já tenham acesso activo ao mesmo workspace. O Editor não pode criar, convidar, activar, suspender ou revogar identidades/acessos Campo.
- A validação desta elegibilidade tem de ocorrer no servidor, tanto na UI como no trigger/RPC de atribuição; esconder opções na interface não é suficiente.
- Revogação deve produzir efeito no servidor imediatamente; cache local é bloqueada e marcada para tratamento.
- O acesso expirado/revogado não pode sincronizar operações novas.
- Operações offline criadas enquanto o acesso era válido necessitam de política explícita: por defeito, revalidar autorização no momento da sincronização e bloquear para revisão se revogada; não aceitar automaticamente nem apagar payload.
- Registar auditoria de concessão, revogação, atribuição, submissão e tentativa recusada, sem duplicar o histórico existente.

## 5. Matriz de testes obrigatória

Executar com JWTs separados e utilizadores reais de teste, nunca apenas service_role.

| Cenário | Resultado esperado |
|---|---|
| Owner/admin cria e revoga acesso | Permitido; evento auditado |
| Editor tenta gerir acesso de Campo | Negado |
| Campo activo consulta acção atribuída | Apenas campos mínimos |
| Campo activo consulta acção de outro | Negado/sem resultado |
| Campo activo consulta tabela `obras` directamente | Negado |
| Campo activo consulta `obras_acoes` directamente | Negado |
| Campo activo tenta consultar orçamento/documentos | Negado |
| Campo activo submete visita para acção atribuída | Permitido |
| Campo activo submete ocorrência noutra obra | Negado |
| Campo activo tenta alterar acção/estado | Negado |
| Campo activo tenta UPDATE/DELETE de registo submetido | Negado |
| Campo revogado tenta ler ou submeter | Negado |
| Campo de workspace A usa ID de workspace B | Negado |
| Cliente altera actor/workspace no payload | Ignorado ou rejeitado |
| Upload com MIME/tamanho/path inválido | Negado |
| Upload órfão ou metadados falhados | Recuperável; nunca falso sucesso |
| Submissão repetida com mesma chave idempotente | Um único registo |
| Sessão expirada ou token de outro utilizador | Negado |
| Acesso Campo não cria permissões em outros módulos | Negado |

Adicionar pgTAP para RLS/RPC/constraints e testes de integração Edge Function/Storage; testes UI não substituem autorização no servidor.

## 6. Sequência de implementação

1. Rever o contrato de dados de `obras_acoes`, `obras_visitas`, `obras_ocorrencias`, `obras_fotos` e histórico.
2. Desenhar tabela de acesso Campo, gestão owner/admin e auditoria.
3. Implementar RPCs de leitura mínima e testes de negação directa.
4. Implementar RPCs de captura transaccionais e idempotentes.
5. Definir e implementar upload controlado de fotografias.
6. Só depois ligar a UI `/m/obras` e o ecrã Hoje.
7. Definir comportamento de fila offline e revogação antes de activar offline para utilizadores externos.
8. Testar tenant isolation, papel, revogação e Storage antes de piloto.

## 7. Alternativas rejeitadas

- **Adicionar `field_worker` a `workspace_members`:** mistura permissão transversal com capacidade específica do Works e arrisca herança de leitura genérica.
- **Usar `viewer`:** o viewer actual pode consultar as obras do workspace; não é leitura limitada por atribuição.
- **Dar `editor`:** permite escrita genérica no workspace e excede a necessidade de captura.
- **Só esconder botões na UI:** não é controlo de segurança.
- **Permitir INSERT directo com policy ampla:** aumenta a superfície de escrita e torna difícil validar atribuição, relações e campos permitidos.

## 8. Limites e aprovações

Esta proposta não é migração SQL e não foi aplicada. Antes de escrever migrações:
- validar se o utilizador de Campo pode ser uma conta externa à membership geral;
- regra aprovada pelo utilizador: apenas Owner/Admin gerem concessão e revogação; Editor atribui acções apenas a utilizadores Campo já autorizados;
- aprovar os campos mínimos que a RPC expõe;
- aprovar a política de sincronização após revogação;
- reconciliar ledger de migrações local/remoto.

Nenhuma alteração de BD, RLS, Storage, Edge Function, código ou deployment foi feita por este documento.


## 9. Dependência de segurança global identificada em 03-12-2026

A consulta read-only ao catálogo remoto confirmou que os grants estruturais excessivos identificados na issue #461 continuam presentes na instância consultada:
- `anon` mantém grants directos amplos em relações públicas;
- `authenticated` mantém `TRUNCATE`, `REFERENCES` e `TRIGGER` em tabelas públicas, incluindo tabelas Works e `workspace_members`.

**Não foi demonstrada leitura anónima de linhas privadas via RLS/PostgREST.** O risco confirmado é a divergência entre os privilégios directos e o princípio de privilégio mínimo; `TRUNCATE` não é filtrado por RLS.

Já existe trabalho registado:
- issue [#461 — revisão de privilégios excessivos](https://github.com/hubrollbox/fact-knowledge-tool/issues/461);
- PR [#462 — redução de privilégios directos](https://github.com/hubrollbox/fact-knowledge-tool/pull/462), **já integrada em main**.

A PR #462 inclui a migração e o teste pgTAP. Os checks visíveis na PR (`validate` e `FKT Vet database tests (local)`) terminaram com sucesso. A leitura dos logs confirmou que o teste pgTAP específico `fkt_public_client_privileges.test.sql` foi executado e passou.

A consulta read-only ao ledger remoto, depois da integração, não encontrou a versão `20261203200000`; a última migração remota continua em `20261203171518`. Os grants excessivos continuam, portanto, presentes na BD consultada.

**Bloqueio:** não criar uma nova migração de permissões Campo nem alargar grants Works até a migração #462 ser aplicada de forma controlada e o ACL remoto ser novamente verificado. Depois disso, a implementação Campo deve acrescentar apenas RPCs/grants mínimos, sem reintroduzir DML directo.

## 10. Auditoria do modelo de dados existente — 03-12-2026

Leitura dos ficheiros de migração e hooks de `main`; não representa uma consulta nova ao catálogo remoto.

### 10.1 Modelo e integridade já existentes

- `obras_visitas`: registo por obra/workspace, com data/hora, técnico, meteorologia e notas; migrações posteriores acrescentam tipo de registo e campos do diário (trabalhos, equipa, equipamentos, materiais, condicionantes e atrasos).
- `obras_ocorrencias`: ligada a obra/workspace e opcionalmente a visita; inclui título, descrição, localização, gravidade e estado, com campos de classificação técnica acrescentados posteriormente.
- `obras_fotos`: ligada a workspace e obrigatoriamente a visita ou ocorrência; guarda caminho Storage, legenda, instante de captura e coordenadas. O bucket `obras-fotos` é privado.
- `obras_acoes`: ligada a obra/workspace e opcionalmente a ocorrência/visita; tem responsável textual e `responsavel_user_id`, prazo, estado e prioridade.
- `obras_historico_eventos`: recebe eventos de visitas/ocorrências/acções/fotografias através de triggers existentes; não criar outro histórico paralelo para Campo.

Os triggers de integridade existentes validam a relação obra/workspace e as relações visita/ocorrência/fotografia. A migração de comunicação de tarefas acrescenta validação de `responsavel_user_id`: actualmente aceita o proprietário do workspace ou membros com papel `admin`/ `editor`. **Não aceita ainda uma identidade Campo externa à membership geral.** A alteração futura terá de ser feita neste trigger, mantendo os critérios existentes e acrescentando a validação de acesso Campo activo.

### 10.2 Limitações concretas da implementação actual

- `useCriarVisita` e `useCriarOcorrencia` usam INSERT directo via Supabase; o fluxo Campo externo não pode reutilizá-los sem mudar a fronteira de autorização.
- `useEditarRegistoOffline` e a fila actual permitem UPDATE de visitas/ocorrências já sincronizadas. A futura UI Campo deve ficar limitada a novos rascunhos/submissões, sem remover a capacidade Office existente.
- `useUploadFoto` faz upload directo ao Storage e depois INSERT de metadados. São duas operações separadas; o fluxo Campo precisa de endpoint controlado e de recuperação de falha entre objecto e metadados.
- A fila offline sincroniza por INSERT/UPDATE directo e não revalida um acesso Campo dedicado, porque esse modelo ainda não existe.
- O hook de atribuição de acções e o selector de responsáveis usam membros do workspace; a UI e o trigger têm de passar a reconhecer elegibilidade Campo sem conceder membership genérica.

### 10.3 Consequência para o desenho

Não criar uma segunda família de tabelas para visitas, ocorrências, fotografias ou histórico. A implementação deve reutilizar as entidades existentes, mas expor ao utilizador Campo apenas RPCs/Edge Functions de capacidade limitada. O contexto mínimo deve ser produzido por consulta ao conjunto de acções atribuídas ao actor; a validação da atribuição, da obra e do workspace deve acontecer dentro da mesma transacção da submissão.

A primeira entrega deve continuar online-first para a nova identidade Campo. O offline só pode ser activado depois de existir validação de autorização no momento da sincronização, política de revogação e política de retenção local. A fila actual não constitui, por si só, uma fronteira de segurança para utilizadores externos.

### 10.4 Decisões ainda por fechar

- Confirmado pelo utilizador: identidade Campo pode ter conta FKT sem membership geral no workspace.
- Confirmado pelo utilizador: apenas Owner/Admin concedem e revogam acessos Campo; Editor pode atribuir acções apenas a utilizadores Campo já autorizados.
- A definir antes da migração: campos mínimos exactos expostos pela RPC, se Campo pode criar visita e ocorrência independentemente ou apenas dentro de uma acção atribuída, e se a submissão de Campo pode anexar fotografia em operação única ou em fluxo recuperável.
- A sincronização offline após revogação mantém-se bloqueada para revisão; não apagar automaticamente operações pendentes.

## 11. Contrato de relações e operações Campo — proposta para implementação

### 11.1 Cardinalidade: decisão de desenho

A estrutura actual contém relações singulares:
- `obras_ocorrencias.visita_id`: uma ocorrência pode estar associada a uma visita;
- `obras_acoes.visita_id` e `obras_acoes.ocorrencia_id`: uma acção pode apontar directamente para uma visita e uma ocorrência.

Isto não representa bem o cenário em que uma acção gera várias visitas, várias ocorrências ou capturas sucessivas. Não se deve sobrescrever o identificador anterior nem criar uma nova visita para cada fotografia.

**Proposta:** adicionar uma tabela de associação, sem substituir nem apagar as colunas legadas:

`obras_acoes_registos`
- `id` UUID;
- `workspace_id`, `obra_id`, `acao_id`;
- `visita_id` nullable;
- `ocorrencia_id` nullable;
- `criado_por`, `created_at`;
- CHECK que exige exactamente um dos campos `visita_id` ou `ocorrencia_id`;
- FK composta para acção, visita ou ocorrência, incluindo workspace e obra;
- índices únicos parciais para impedir duplicação da mesma associação acção/visita e acção/ocorrência.

Uma visita pode assim ser ligada a várias acções quando isso for legítimo, e uma acção pode acumular várias visitas/ocorrências. A ocorrência continua ligada à sua visita através de `obras_ocorrencias.visita_id`; a associação à acção é explícita e independente.

As colunas singulares existentes mantêm-se por compatibilidade com Office e dados antigos. Não serão copiadas automaticamente para a nova tabela nesta fase. As leituras que precisem de histórico completo devem projectar a união das relações legadas com a nova tabela, eliminando duplicados. Novos registos Campo usam exclusivamente a tabela de associação. Uma migração de dados legados só será proposta após medir cardinalidades e validar todos os consumidores existentes.

### 11.2 Contrato de leitura

`obras_campo_minhas_acoes()`
- actor sempre `auth.uid()`;
- apenas acessos Campo activos e acções atribuídas ao actor;
- excluir acções canceladas/concluídas da lista de trabalho, mas permitir consulta mínima de estado para capturas já submetidas;
- devolver identificador da acção, descrição operacional, prazo, prioridade, estado e nome/código da obra;
- não devolver dados financeiros, documentos, membros, outras acções ou dossiers completos.

`obras_campo_contexto_acao(p_acao_id)`
- validar acesso activo e atribuição exacta;
- devolver contexto estritamente necessário à captura e apenas registos ligados à acção;
- não aceitar workspace, obra ou actor como parâmetros de autorização;
- não usar `SECURITY DEFINER` sem `search_path = ''`, ACL explícita e testes de execução como utilizador autenticado.

### 11.3 Contrato de escrita

A proposta é usar uma operação por registo, com chave idempotente gerada no cliente antes de qualquer tentativa de envio:

- `obras_campo_registar_visita(p_acao_id, p_idempotency_key, p_payload)`;
- `obras_campo_registar_ocorrencia(p_acao_id, p_visita_id, p_idempotency_key, p_payload)`.

O servidor:
1. deriva actor de `auth.uid()`;
2. confirma acesso Campo activo e atribuição da acção;
3. valida estado executável da acção;
4. deriva workspace e obra da própria acção;
5. valida estritamente as chaves/tipos/tamanhos do payload;
6. cria o registo e a associação em `obras_acoes_registos` na mesma transacção;
7. deixa os triggers existentes produzir o histórico, sem inserir um segundo evento manual;
8. devolve o mesmo resultado se a mesma chave idempotente for repetida pelo mesmo actor/operação.

A chave idempotente deve ter unicidade por actor e operação. A sua persistência e o hash do payload têm de impedir que a mesma chave seja reutilizada com conteúdo diferente. Não aceitar `created_by`, `workspace_id`, `obra_id`, `actor_id` ou `responsavel_user_id` fornecidos como autoridade pelo cliente.

A ocorrência submetida por Campo deve pertencer à obra da acção. Se tiver `p_visita_id`, essa visita tem de pertencer à mesma obra/workspace e estar ligada à acção. Não permitir associar a acção a ocorrência de outra obra nem reatribuir ocorrências existentes.

### 11.4 Fotografias

A fotografia é carregada através de Edge Function autenticada, com uma autorização curta e específica para a acção e captura. O servidor valida JWT, acesso activo, atribuição, MIME, tamanho e path. Depois do upload, grava metadados em `obras_fotos` com workspace/visita/ocorrência derivados dos registos validados.

Storage e PostgreSQL não partilham uma transacção. O fluxo tem, portanto, de prever compensação:
- se o upload falhar, não criar metadados;
- se o upload terminar e a gravação de metadados falhar, apagar o objecto ou marcá-lo para limpeza/reconciliação;
- só devolver sucesso final depois de objecto e metadados estarem confirmados;
- repetição com a mesma chave não cria fotografia duplicada.

Não aceitar path arbitrário do cliente. O path é construído no servidor e a leitura deve passar por verificação da mesma autorização/captura.

### 11.5 Histórico, estados e limites

- O histórico existente continua a ser a fonte de auditoria.
- O estado de sincronização local (pendente, enviado, bloqueado) não é o estado da acção nem da ocorrência.
- Campo cria registos; não altera nem elimina registos submetidos.
- A acção não é concluída automaticamente quando Campo envia uma visita ou ocorrência.
- A aprovação/rejeição de uma captura, se necessária, é um estado separado do estado da acção e exige decisão funcional antes da implementação.
- Primeira versão online-first; não incluir offline neste contrato inicial.

### 11.6 Testes de aceitação adicionais

- uma acção aceita duas ou mais visitas sem perder as anteriores;
- uma acção aceita várias ocorrências e mantém cada ocorrência ligada à visita correcta;
- repetição da chave idempotente não duplica visita, ocorrência, associação ou fotografia;
- mesma chave com payload diferente é rejeitada;
- associação de registos de outra obra/workspace é rejeitada por FK e validação RPC;
- registo legado continua visível e não é duplicado na projecção;
- revogação entre upload e finalização bloqueia a finalização e activa compensação/limpeza;
- falha de metadados nunca é apresentada como upload concluído.

## 12. Confirmação de CI da PR #462

A leitura dos logs do job pgTAP confirmou que `fkt_public_client_privileges.test.sql` foi executado e passou. O conjunto terminou com **100 ficheiros e 1 547 testes aprovados**. A migração `20261203200000` continua, contudo, ausente do ledger remoto consultado; CI verde não equivale a aplicação em produção.

### 11.7 Persistência de idempotência

A chave idempotente não deve depender apenas de memória local ou de um cabeçalho HTTP. Proposta de tabela privada `obras_campo_idempotencia`, sem acesso directo do cliente:
- `id`;
- `actor_id`;
- `operacao` (lista fechada de operações Campo);
- `idempotency_key` (UUID gerado no cliente);
- `payload_hash` (hash calculado no servidor sobre payload normalizado);
- `resultado_tipo`, `resultado_id`;
- `created_at`.

Constraint única em `(actor_id, operacao, idempotency_key)`. A RPC bloqueia/insere a chave dentro da mesma transacção da criação do registo e associação. Se a chave já existir:
- mesmo hash: devolver o resultado original;
- hash diferente: rejeitar conflito;
- operação ainda em execução: serialização/transacção deve impedir criação concorrente duplicada.

A tabela deve ter retenção definida e não guardar fotografias nem cópias integrais dos payloads. O histórico de domínio continua nas tabelas Works existentes. A chave idempotente protege repetição técnica; não substitui auditoria nem autorização.


## 13. Decisão funcional aprovada — registos por acção atribuída

**Aprovado pelo utilizador em 03-12-2026.** Esta decisão fecha a cardinalidade e as condições funcionais de criação para a primeira versão Campo:

1. Uma acção atribuída pode originar directamente uma ou várias visitas.
2. Uma acção atribuída pode originar directamente uma ou várias ocorrências, sem exigir visita prévia.
3. Uma ocorrência pode, opcionalmente, ficar associada a uma visita.
4. Várias visitas e ocorrências podem coexistir na mesma acção; nenhum registo anterior é substituído ou sobrescrito.
5. O utilizador Campo não pode criar visitas nem ocorrências sem uma acção atribuída a si e elegível para execução.

Consequências para implementação:
- manter a associação múltipla proposta em `obras_acoes_registos`; não usar as colunas singulares legadas como fonte exclusiva para novos registos Campo;
- permitir a RPC de ocorrência com `p_visita_id = NULL`; quando não nulo, validar que a visita pertence à mesma obra/workspace e está associada à acção;
- cada submissão cria um registo novo, com chave idempotente própria; a repetição técnica da mesma operação não cria duplicados;
- a autorização é verificada no servidor no momento da submissão; a existência de uma visita anterior não é pré-condição para criar ocorrência;
- manter a proibição de criação sem acção atribuída, mesmo que o utilizador tenha uma conta FKT e acesso Campo activo.

Esta decisão funcional não aprova, por si só, a migração, a implementação das RPCs, alterações de RLS/Storage, activação de offline ou deployment. Esses passos continuam sujeitos à sequência de segurança e validação definida neste documento.


## 14. Decisão funcional aprovada — associação de fotografias

**Aprovado pelo utilizador em 03-12-2026.** Cada fotografia anexada pelo utilizador Campo tem exactamente um registo de origem:

1. Fotografia de visita: fica ligada à visita.
2. Fotografia de ocorrência: fica ligada à ocorrência.
3. Quando uma ocorrência está associada a uma visita, as fotografias da ocorrência continuam ligadas à ocorrência; não são duplicadas automaticamente na visita.
4. Cada visita e cada ocorrência podem ter várias fotografias.
5. Não são permitidas fotografias soltas directamente associadas à acção, sem visita ou ocorrência.

Consequências para implementação:
- respeitar a integridade já prevista em `obras_fotos`: cada fotografia referencia uma visita ou uma ocorrência, nunca ambas nem nenhuma;
- a autorização de upload valida a acção atribuída e o registo de destino (visita/ocorrência), incluindo obra e workspace;
- a ligação opcional ocorrência-visita fornece contexto sem duplicar ficheiros, metadados ou eventos;
- a UI deve iniciar o anexo a partir da visita ou ocorrência correspondente e apresentar claramente esse destino;
- upload e criação de metadados continuam sujeitos a confirmação conjunta; não apresentar sucesso se uma das operações falhar.

Esta decisão funcional não aprova a implementação do upload, alterações de Storage/RLS, migrações ou deployment.


## 15. Decisão funcional aprovada — consulta e correcção de fotografias submetidas

**Aprovado pelo utilizador em 03-12-2026.**

1. O utilizador Campo pode consultar as fotografias dos seus próprios registos enquanto mantiver acesso Campo activo e a autorização sobre a acção/registo se mantiver válida.
2. O utilizador Campo não pode substituir nem eliminar fotografias já submetidas.
3. Se uma fotografia estiver incorrecta, o utilizador Campo pode anexar uma nova fotografia, identificada como correcção; a fotografia original permanece no histórico.
4. A remoção excepcional de uma fotografia fica reservada a Owner/Admin, exige motivo obrigatório e gera registo de auditoria.
5. A remoção não deve apagar silenciosamente o rasto histórico: deve preservar metadados do acto de remoção e a referência auditável ao objecto, de acordo com a política de retenção e obrigações legais aplicáveis.

Consequências para implementação:
- leitura de fotografias Campo limitada aos registos abrangidos pela autorização, sem acesso geral ao bucket;
- a operação de correcção cria uma nova fotografia e uma relação explícita com a fotografia corrigida, sem alterar a original;
- remoção administrativa deve ser uma operação controlada no servidor, com validação Owner/Admin, motivo, actor e timestamp;
- definir antes da implementação se a remoção física do objecto Storage é imediata ou sujeita a retenção/quarentena; a auditoria não pode depender apenas do objecto continuar armazenado;
- testar revogação, acesso cruzado entre workspaces, tentativa de substituição/eliminação por Campo e remoção sem motivo/permissão.

Esta decisão funcional não aprova, por si só, implementação, alteração de Storage/RLS, migrações ou deployment.

## 16. Recomendação técnica pendente — remoção física de fotografias

**Estado: recomendação para decisão; não aprovada como política de retenção.**

Recomenda-se que a remoção administrativa seja inicialmente uma **remoção lógica**, com acesso normal à fotografia imediatamente bloqueado, mantendo o objecto em quarentena privada até existir uma política de retenção aprovada. A eliminação física só deverá ocorrer por processo controlado, após validação de obrigações legais, contratuais, litígios/averiguações e necessidade de conservação da evidência.

A quarentena não deve ser confundida com acesso corrente: a fotografia removida deixa de aparecer nas vistas normais e só fica acessível a funções administrativas/auditoria estritamente autorizadas. O registo de auditoria deve conservar actor, instante, motivo, identificador do objecto e resultado da operação, sem expor o ficheiro a utilizadores não autorizados.

Não fixar um prazo de retenção por suposição. O prazo e os critérios de eliminação física têm de ser definidos por política do produto e validados para os contextos legais aplicáveis. Até essa decisão, não executar purge automático.

Esta recomendação não altera a decisão aprovada na secção 15 nem autoriza qualquer operação real de remoção, alteração de Storage, migração ou deployment.


## 17. Auditoria adicional — eliminação de registos e fotografias

Leitura das migrações `20261117175547_...` e `20261120110636_add_obras_history_traceability.sql`, bem como do hook `useFotosObra.ts` em `main`.

Factos confirmados no código:
- `obras_fotos.visita_id` e `obras_fotos.ocorrencia_id` usam `ON DELETE CASCADE`; apagar uma visita ou ocorrência elimina em cascata os respectivos metadados de fotografia.
- O bucket `obras-fotos` é Storage separado da tabela PostgreSQL. A FK em `obras_fotos` não elimina automaticamente o objecto armazenado.
- Existe trigger de histórico `AFTER INSERT OR UPDATE OR DELETE` em `obras_fotos`; a função `private.registar_obras_historico()` guarda snapshots JSONB anterior/novo, incluindo o caminho do objecto no caso de DELETE.
- O hook actual `useUploadFoto` carrega o objecto e insere os metadados em duas operações separadas; em falha de INSERT não recuperável tenta remover o objecto. Não existe neste hook um fluxo de remoção administrativa auditada.
- O hook `useFotos` gera URLs assinados e mantém cache local de blobs para uso offline. A política de acesso Campo terá de considerar revogação e limpeza/bloqueio dessa cache.

Riscos e consequências:
1. Não usar DELETE físico da linha `obras_fotos` como mecanismo normal de remoção: perde-se a linha operacional e o objecto Storage pode ficar órfão, embora o trigger grave um evento histórico.
2. Não apagar uma visita/ocorrência para remover uma fotografia; o efeito em cascata pode eliminar também outros metadados ligados ao registo.
3. A remoção lógica proposta precisa de estado explícito e de regras de leitura que excluam fotografias removidas das vistas normais, mantendo acesso administrativo/auditoria restrito.
4. A quarentena do objecto deve ser uma operação controlada e verificável; mover/apagar o objecto sem actualizar o estado e o histórico pode deixar inconsistência entre Storage e PostgreSQL.
5. O cache IndexedDB existente é uma cópia adicional: a revogação tem de impedir novas consultas/URLs e definir como bloquear ou limpar cópias locais, sem apagar operações pendentes legítimas silenciosamente.

Conclusão de desenho:
- preferir manter a linha de metadados e marcar a fotografia como removida/quarentenada, com actor, timestamp e motivo;
- não efectuar hard delete de fotografia nem de visita/ocorrência como rotina de remoção;
- definir a operação de quarentena e a reconciliação Storage/BD antes de implementar;
- manter o evento de auditoria como complemento, não como substituto do estado actual da fotografia.

Esta secção é uma auditoria e recomendação; não altera o esquema nem autoriza qualquer operação na BD ou Storage.


## 18. Modelo proposto — ligação entre fotografia original e correcção

**Estado: proposta técnica para revisão; não implementada nem aprovada como esquema SQL.** Desenvolve a decisão funcional aprovada na secção 15.

### 18.1 Opção preferida

Acrescentar à própria linha de `obras_fotos` uma referência opcional à fotografia original que está a ser corrigida:

- `corrige_foto_id UUID NULL`: nulo numa fotografia original; preenchido numa fotografia que corrige outra;
- `motivo_correcao TEXT NULL`: obrigatório quando `corrige_foto_id` não é nulo; texto curto a explicar a correcção.

A referência deve ser uma FK para `obras_fotos.id`. A validação no servidor/trigger deve ainda garantir:
1. original e correcção pertencem ao mesmo workspace;
2. ambas pertencem ao mesmo registo-pai exacto — mesma visita ou mesma ocorrência, nunca uma visita e uma ocorrência diferentes;
3. a fotografia apontada é original (tem `corrige_foto_id IS NULL`), evitando cadeias ambíguas de correcções;
4. a nova fotografia não aponta para si própria;
5. a fotografia original não é alterada nem eliminada pela criação da correcção.

Não impor unicidade sobre `corrige_foto_id`: pode ser necessário anexar mais do que uma fotografia de correcção à mesma original, sem apagar tentativas anteriores. Cada correcção é um novo registo com o seu próprio ID, caminho Storage, instante, actor e evento de histórico.

### 18.2 Apresentação e consulta

- A fotografia original mantém-se identificada como original.
- A nova fotografia surge identificada como «correcção de [ID/data da original]».
- A vista normal apresenta a sequência original + correcções, sem substituir visualmente o original no histórico.
- A consulta de uma correcção deve permitir navegar para a original e vice-versa, respeitando a autorização Campo/Admin aplicável.
- O motivo da correcção é visível no contexto do registo e fica incluído no histórico.

### 18.3 Testes obrigatórios

- criar original sem referência de correcção;
- criar correcção válida para original do mesmo workspace e do mesmo registo-pai;
- rejeitar referência a fotografia de outro workspace;
- rejeitar referência a fotografia de outra visita/ocorrência;
- rejeitar correcção de uma fotografia que já seja correcção;
- rejeitar motivo em falta ou vazio;
- permitir várias correcções da mesma original sem alterar qualquer fotografia anterior;
- confirmar que histórico e consulta apresentam toda a cadeia original/correcções;
- confirmar que Campo não consegue alterar a referência nem o motivo depois da submissão.

### 18.4 Alternativa não escolhida nesta proposta

Uma tabela autónoma de relações entre fotografias permitiria metadados de relação mais complexos, mas acrescentaria joins, policies e superfície de autorização sem necessidade demonstrada para a regra actual. Reavaliar apenas se surgirem relações muitos-para-muitos ou vários tipos de derivação de evidência.

A decisão sobre o modelo SQL final deve ser validada na revisão técnica e nos testes de integridade antes de qualquer migração. Esta proposta não autoriza alterações à BD, Storage, RLS, código ou deployment.


## 19. Política proposta — revogação, cache local e sessão

**Estado: proposta de segurança; não aprovada como política final nem implementada.** Esta secção fecha o desenho necessário antes de activar Field offline. A primeira versão Field mantém-se online-first.

### 19.1 Limite técnico essencial

A revogação no servidor impede novas operações autorizadas, mas **não apaga remotamente dados já descarregados para um dispositivo que esteja offline**. Também não é correcto prometer eliminação imediata de cópias locais: o servidor só pode ordenar a limpeza quando o dispositivo voltar a comunicar.

A auditoria identificou IndexedDB com operações, snapshots e blobs de fotografias sem encriptação ao nível da aplicação. Os índices por utilizador/workspace são isolamento lógico, não protecção criptográfica. Por isso, não activar consulta offline de fotografias ou contexto sensível Campo enquanto não existir uma política e implementação de protecção local adequadas.

### 19.2 Comportamento obrigatório quando há revogação

Quando o cliente recebe confirmação de revogação, ou uma RPC/Edge Function devolve falta de autorização:
1. bloquear imediatamente a navegação e novas consultas Campo;
2. invalidar o estado de autorização em memória e URLs assinados ainda não utilizados, quando tecnicamente possível;
3. impedir novos uploads e submissões;
4. marcar operações pendentes como `blocked_auth`, sem tentar sincronizar;
5. limpar snapshots e blobs de fotografias Campo em cache;
6. manter apenas o mínimo de metadados técnicos necessário para diagnóstico, sem conteúdo da captura;
7. registar localmente que a limpeza ficou concluída ou pendente, para reconciliação.

A UI não deve continuar a mostrar conteúdo em cache como se a autorização permanecesse válida. Se a revogação for detectada enquanto o dispositivo está offline, a aplicação não pode conhecê-la em tempo real; por isso, a versão inicial online-first exige validação no servidor antes de cada leitura protegida e não disponibiliza modo offline para esses dados.

### 19.3 Logout, troca de conta e dispositivo partilhado

- No logout, bloquear a interface privada e revogar o estado de sessão local antes de navegar para o ecrã público.
- Limpar snapshots e blobs em cache pertencentes à sessão/utilizador, incluindo stores e referências derivadas.
- Não apagar silenciosamente operações pendentes. Se existirem, bloquear e apresentar que há submissões por resolver; não as expor a outra conta.
- Na troca de conta, nunca apresentar dados, fotografias ou operações da conta anterior à conta seguinte.
- Uma operação pendente só pode ser retomada pela mesma identidade autenticada e após revalidação da autorização no servidor.
- Se o dispositivo for partilhado, o produto deve assumir que logout é obrigatório no fim da utilização; não prometer protecção contra leitura forense do armazenamento do browser.

### 19.4 Política para operações pendentes

Uma operação local não é evidência submetida até o servidor confirmar a gravação. Deve manter estado técnico distinto do estado do domínio.

- `pending_sync`: operação criada localmente, ainda não confirmada pelo servidor;
- `blocked_auth`: autorização revogada/expirada ou impossível de validar; sem tentativa automática de envio;
- `conflict`: o servidor rejeitou por conflito de estado ou integridade;
- `synced`: confirmação inequívoca do servidor.

Na revogação:
- preservar a operação pendente sem a tornar acessível à nova sessão;
- não a sincronizar automaticamente se o acesso for posteriormente reactivado; exigir nova validação e decisão explícita do Owner/Admin ou utilizador autorizado;
- não permitir editar o payload original para contornar a autorização;
- qualquer descarte definitivo deve ser uma acção explícita e auditável, sujeita à política de retenção aplicável.

Como a implementação actual não oferece encriptação aplicacional do IndexedDB, a preservação de payloads pendentes em dispositivos partilhados tem risco residual. Esse risco reforça a decisão de não activar offline Campo na primeira versão.

### 19.5 Testes de aceitação

- revogação detectada durante uma sessão bloqueia imediatamente novas leituras e escritas;
- utilizador revogado não obtém novas URLs assinadas nem consegue reutilizar endpoints de upload;
- logout limpa snapshots/blobs da sessão e não deixa dados visíveis após login de outra conta;
- troca de conta não expõe operações ou fotografias da conta anterior;
- operação pendente fica bloqueada e não é apagada nem sincronizada silenciosamente;
- reactivação de acesso não envia automaticamente operações anteriormente bloqueadas;
- sessão expirada exige nova autenticação e revalidação de acesso;
- revogação enquanto dispositivo está offline é descrita como não detectável até reconexão; a UI não apresenta cache protegida como autorização actual;
- limpeza incompleta é detectável e repetível, sem declarar sucesso prematuro.

### 19.6 Decisão de produto recomendada

Para o primeiro piloto Campo Works:
- manter captura online-first;
- não disponibilizar cache offline de fotografias nem de contexto de obra;
- não permitir submissões offline;
- limpar snapshots e blobs no logout/troca de conta;
- bloquear e preservar operações pendentes sem as expor a outra sessão;
- só reabrir a discussão offline depois de implementar protecção local, reconciliação de revogação e testes de dispositivo partilhado.

Esta recomendação reduz risco e evita transformar a fila offline existente numa fronteira de segurança que ela ainda não garante. Não autoriza alterações ao código, IndexedDB, autenticação, Storage, BD ou deployment.

## 20. Plano de implementação e critérios de aceitação — primeiro piloto Campo Works

**Estado: plano proposto, baseado nas decisões funcionais aprovadas e nas auditorias anteriores.** Não autoriza execução de migrações, alterações de código, Storage ou deployment.

### 20.1 Objectivo do piloto

Validar um fluxo limitado, com utilizadores reais de Campo, sem transformar o módulo Works num ERP nem abrir permissões genéricas:

**Owner/Admin autoriza utilizador Campo → Editor atribui acção → Campo consulta apenas essa acção → regista visita ou ocorrência → anexa fotografias → Escritório consulta os mesmos registos e histórico.**

O piloto não pretende validar offline, gestão integral de obra, orçamento, medições, documentos ou todos os fluxos de Works.

### 20.2 Fase 0 — bloqueios de segurança e preparação

**Trabalho**
- reconciliar migrações locais e remotas por conteúdo, não apenas pelo número da versão;
- planear aplicação controlada da migração 20261203200000 da PR #462, actualmente ausente do ledger remoto conforme auditoria de 03-12-2026;
- após aplicação, consultar novamente ACLs e confirmar que os grants excessivos foram removidos;
- rever políticas RLS e Storage efectivas para as tabelas e bucket Works;
- confirmar estratégia de teste com contas separadas Owner, Admin, Editor, Campo autorizado, Campo revogado e utilizador externo sem acesso;
- definir dados de teste não produtivos e procedimento de limpeza.

**Aceitação**
- ledger local/remoto reconciliado e diferenças explicadas;
- migração #462 aplicada por procedimento aprovado e ACL remoto verificado;
- nenhuma permissão directa genérica concedida ao utilizador Campo;
- testes demonstram que Campo não consulta tabelas Works directamente nem acede a outros módulos;
- nenhum teste depende de service_role para provar autorização do utilizador final.

**Bloqueio:** não iniciar implementação de acesso Campo antes desta fase estar concluída.

### 20.3 Fase 1 — identidade e gestão de acesso Campo

**Trabalho**
- criar o registo de acesso Campo separado de workspace_members;
- implementar concessão/revogação apenas por Owner/Admin;
- implementar validação de atribuição pelo Editor apenas a utilizadores Campo activos do mesmo workspace;
- adaptar o trigger de elegibilidade de responsável;
- auditar concessões, revogações e tentativas recusadas.

**Aceitação**
- Owner/Admin concede e revoga; Editor não consegue gerir acessos;
- Editor atribui a acção apenas a Campo activo no mesmo workspace;
- Campo sem membership geral consegue autenticar-se, mas não recebe acesso Core/workspace/outros módulos;
- utilizador revogado perde acesso às operações Campo no servidor;
- atribuição a Campo revogado/inactivo é recusada;
- UI de Escritório identifica atribuições sem acesso Campo activo;
- testes negativos cobrem IDs de outros workspaces e alteração de actor no payload.

### 20.4 Fase 2 — leitura mínima e interface Campo

**Trabalho**
- implementar RPCs de lista e contexto mínimo;
- criar a entrada explícita Campo/Escritório, sem detecção automática por breakpoint ou papel;
- criar /m/obras e a lista «As minhas acções»;
- mostrar apenas acções atribuídas e elegíveis, estado, prazo, prioridade e contexto estritamente necessário;
- não apresentar dados financeiros, documentos, medições, membros ou outras acções.

**Aceitação**
- lista contém apenas acções do utilizador autenticado com acesso Campo activo;
- consulta directa às tabelas continua negada;
- IDs manipulados não revelam obra, acção ou registo de outro workspace;
- a interface não confunde estado de sincronização com estado da acção;
- o utilizador pode abrir Escritório num telefone ou Campo num computador por escolha explícita;
- ausência de autorização produz estado bloqueado claro, sem mostrar cache anterior.

### 20.5 Fase 3 — criação de visitas e ocorrências

**Trabalho**
- implementar RPCs transaccionais e idempotentes;
- criar a associação múltipla obras_acoes_registos, preservando colunas legadas;
- permitir visita e ocorrência directamente a partir de acção atribuída;
- permitir ocorrência sem visita e associação opcional a visita elegível;
- reutilizar histórico existente, sem eventos duplicados;
- manter os registos submetidos imutáveis para Campo.

**Aceitação**
- uma acção aceita múltiplas visitas e ocorrências;
- ocorrência pode ser criada sem visita;
- ocorrência ligada a visita só aceita visita da mesma obra/workspace e ligada à acção;
- registo sem acção atribuída é recusado;
- repetição da mesma chave idempotente devolve o registo original;
- mesma chave com payload diferente é recusada;
- falha a meio da transacção não deixa registo parcial nem associação órfã;
- Escritório apresenta os novos registos e os legados sem duplicação;
- Campo não consegue alterar ou eliminar registos submetidos.

### 20.6 Fase 4 — fotografias e correcções

**Trabalho**
- implementar upload autenticado e controlado pelo servidor;
- validar acção, registo de destino, workspace, MIME, tamanho e path;
- adicionar relação entre fotografia original e correcção, conforme decisão técnica final;
- implementar remoção lógica administrativa com motivo obrigatório e auditoria;
- definir reconciliação de objectos Storage e metadados.

**Aceitação**
- fotografia fica ligada exclusivamente à visita ou ocorrência de origem;
- várias fotografias por registo são suportadas;
- fotografia de ocorrência não é duplicada na visita associada;
- correcção cria novo registo e preserva original;
- fotografia de outro workspace/registo não pode ser consultada ou usada como original;
- Campo não substitui nem elimina fotografias submetidas;
- remoção administrativa exige Owner/Admin e motivo, desaparece das vistas normais e mantém rasto auditável;
- upload só é apresentado como concluído depois de objecto e metadados confirmados;
- falhas entre Storage e BD são recuperáveis e detectáveis.

### 20.7 Fase 5 — validação operacional e piloto controlado

**Trabalho**
- executar testes automatizados e manuais com os perfis definidos;
- testar em telemóvel real e computador;
- testar rede instável, sessão expirada, logout e troca de conta;
- confirmar acessibilidade básica, legibilidade e mensagens de erro;
- preparar instruções curtas para Owner/Admin, Editor e Campo;
- activar apenas num workspace piloto e com utilizadores identificados.

**Aceitação**
- todos os testes críticos de autorização, isolamento, idempotência, histórico e Storage passam;
- nenhuma falha crítica ou alta de segurança permanece aberta;
- um utilizador Campo completa o fluxo sem assistência técnica;
- Editor consegue atribuir uma acção e consultar o resultado no Escritório;
- Owner/Admin consegue conceder e revogar acesso e confirmar o efeito;
- logout/troca de conta não expõe dados da sessão anterior;
- não existe funcionalidade offline Campo activa;
- existe procedimento de suporte e recuperação de uploads incompletos.

### 20.8 Métricas do piloto

Medir sem recolher conteúdo desnecessário:
- número de utilizadores Campo autorizados e activos;
- acções atribuídas e percentagem com visita/ocorrência submetida;
- tempo entre atribuição e primeira captura;
- taxa de submissões concluídas à primeira tentativa;
- uploads incompletos/recuperados;
- recusas de autorização e conflitos;
- utilização efectiva do fluxo Campo e consulta posterior no Escritório.

Não fixar metas numéricas antes de existir baseline e duração de piloto acordada. As metas comerciais globais do FKT Works (3–5 utilizadores activos e pelo menos 2 conversões pagas) são critérios de validação comercial, não substituem os critérios técnicos desta secção.

### 20.9 Fora do primeiro piloto

- sincronização offline e captura sem ligação;
- cache offline de fotografias ou contexto de obra;
- edição de visitas/ocorrências já submetidas por Campo;
- conclusão automática de acções;
- orçamento, medições, documentos, recepções e gestão integral da obra;
- extensão do modelo Campo a Inspect ou outros módulos;
- aplicação nativa;
- alterações não relacionadas no Core ou nos restantes módulos.

### 20.10 Regra de passagem entre fases

Cada fase só avança depois dos critérios de aceitação da fase anterior estarem demonstrados por testes e evidência verificável. Uma falha de segurança bloqueia a passagem, mesmo que a interface funcione. Qualquer alteração ao âmbito ou às decisões aprovadas deve ficar registada antes de implementação.

O plano não declara nenhuma fase executada. As secções anteriores continuam a distinguir decisões aprovadas, recomendações pendentes e propostas técnicas.

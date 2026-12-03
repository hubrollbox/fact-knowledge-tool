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

- Owner/admin autoriza ou revoga acesso Campo no contexto Works.
- Editor pode atribuir tarefas apenas a identidades elegíveis, mas não gerir convites/acessos, salvo decisão expressa posterior.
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
- aprovar owner/admin como únicos gestores de acesso;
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

A PR #462 inclui a migração e o teste pgTAP. Os checks visíveis na PR (`validate` e `FKT Vet database tests (local)`) terminaram com sucesso. Isto não prova, por si só, que o teste pgTAP específico da allowlist foi executado: essa confirmação deve ser feita nos logs do workflow.

A consulta read-only ao ledger remoto, depois da integração, não encontrou a versão `20261203200000`; a última migração remota continua em `20261203171518`. Os grants excessivos continuam, portanto, presentes na BD consultada.

**Bloqueio:** não criar uma nova migração de permissões Campo nem alargar grants Works até a migração #462 ser aplicada de forma controlada e o ACL remoto ser novamente verificado. Depois disso, a implementação Campo deve acrescentar apenas RPCs/grants mínimos, sem reintroduzir DML directo.

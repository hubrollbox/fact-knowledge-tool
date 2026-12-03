# FKT — Auditoria operacional Campo / Escritório

**Data:** 03-12-2026  
**Repositório:** `hubrollbox/fact-knowledge-tool`, branch `main`  
**Supabase:** `gllrqrqonwuacjxbtgnp` — consulta apenas de leitura  
**Escopo:** Core, Works e Inspect; aplicação, esquema remoto, RLS, RPCs, Storage e Edge Functions  
**Limite:** não foi executado qualquer DDL, DML, deploy, seed ou alteração de configuração.

## 1. Estado do projecto remoto

- Projecto Supabase: `ACTIVE_HEALTHY`.
- PostgreSQL: `17.6.1.063`.
- Histórico remoto consultado: 227 migrações; versão mais recente `20261203171518`.
- Buckets `obras-fotos` e `inspect-evidencias`: ambos privados.
- `obras-fotos`: limite de 20 MiB.
- `inspect-evidencias`: limite de 10 MiB e MIME PDF/JPEG/PNG.
- Edge Function `upload-inspect-record-evidence`: ACTIVE, versão 14, JWT obrigatório.
- A reconciliação do histórico de migrações continua necessária: o número de migrações locais e as versões temporais não correspondem de forma simples ao histórico remoto. Não executar `db push`, `migration repair` ou novas migrações sem reconciliação por conteúdo.

A presença de tabelas/RPCs no esquema remoto confirma que a fundação Inspect está aplicada, mesmo quando documentos anteriores no repositório ainda diziam que certas migrações não tinham sido aplicadas. O estado remoto prevalece para a descrição do que está actualmente disponível.

## 2. Core — estado funcional real

### Core Planner
Ficheiros:
- `src/pages/CoreDashboard.tsx`
- `src/components/dashboard/CorePlanner.tsx`
- `supabase/migrations/20261129184655_core_tasks_workspace.sql`

O dashboard Core apresenta `CountdownWidgetsBoard` e `CorePlanner`. O Planner:
- lê tarefas de `core_tasks` no workspace activo;
- cria tarefas com título, descrição, prazo e prioridade;
- permite marcar como concluída/reabrir e eliminar, conforme papel;
- não tem atribuição individual nem fila de execução pessoal.

### Esquema e autorização remotos
A tabela `core_tasks` contém: `id`, `workspace_id`, `title`, `description`, `due_date`, `priority`, `status`, `created_by`, `related_module`, `related_record_id`, `created_at`, `updated_at`.

Não existe coluna `assigned_to`/equivalente no esquema remoto consultado. A RLS tem políticas de SELECT/INSERT/UPDATE/DELETE por workspace; o INSERT valida `created_by = auth.uid()`. Os grants de INSERT/UPDATE são limitados a colunas específicas. Não alargar privilégios para construir atribuição.

### Consequência
O Core tem tarefas próprias e funcionais, mas ainda não consegue responder à pergunta «o que me foi atribuído para hoje?». A capacidade de atribuição exige modelo, descoberta de membros, regras de papel, revogação/reafectação, histórico e testes de isolamento. A issue #456/#458 e o contrato de actividade existente devem ser considerados; não criar outro planner.

Os contadores decrescentes são marcos configuráveis, não tarefas nem pendências operacionais.

## 3. Works — capacidades e limites

### Operações existentes
- Visitas e ocorrências são criadas online por INSERT directo sujeito a RLS; podem ser guardadas localmente quando offline.
- Fotografias podem ficar em fila local e são carregadas para o bucket privado `obras-fotos`; os metadados são depois inseridos em `obras_fotos`.
- O offline store `fkt-works-offline` versão 4 tem stores `operations`, `snapshots` e `photos`, com índices por `userId` e `workspaceId`.
- A fila suporta operações create e update para visitas/ocorrências, comparação de campos com a base remota e resolução keep-local/keep-remote.
- A cache de leitura guarda snapshots de obra, visitas, ocorrências e acções; a cache de fotografias tem limites de 20 MiB por foto, 100 MiB e 50 fotos, com expiração de 30 dias.
- As acções e actividades de planeamento têm `responsavel_user_id`, pelo que já existe atribuição de domínio em Works, independente de `core_tasks`.

### Limites relevantes
- A fila não cobre todas as entidades Works. Não declarar medições, orçamentos, documentos, recepções, formulários ou acções como offline sem inventário específico.
- A fila actual não corresponde exactamente ao princípio «Campo só cria/anexa»: também aceita actualizações offline de visitas/ocorrências já existentes, com detecção optimista de conflito. A regra transversal deve decidir explicitamente se mantém esta capacidade, a limita a rascunhos próprios ou exige edição apenas online.
- A fotografia e os metadados são operações separadas; a conclusão da fila depende de ambos.
- O caminho Storage é `workspaceId/photoId.ext`; as policies de Storage validam o workspace através da primeira pasta.
- As operações locais são filtradas por userId/workspaceId antes do envio, mas a autorização definitiva continua a ser do servidor/RLS.

## 4. Segurança e ciclo de vida dos dados locais Works

Foi identificado um ponto a resolver antes de alargar offline:
- `AuthContext.signOut()` termina a sessão e limpa a sessão persistida quando necessário, mas não chama a limpeza de dados Works.
- `limparOperacoesOfflineDoUtilizador(userId)` existe, mas não foi encontrado chamador.
- A função limpa apenas o object store `operations`; não limpa `snapshots` nem `photos`.
- Não foi encontrada limpeza equivalente de snapshots/fotografias por logout, mudança de conta ou retenção.
- IndexedDB contém payloads e blobs em armazenamento local do browser; o âmbito por user/workspace é isolamento lógico, não encriptação.

Isto não prova exposição entre contas na interface actual, mas significa que o ciclo de retenção/eliminação local não está fechado. Antes de suportar Lex/Vet/Inspect offline, definir política de dispositivo partilhado, logout, troca de conta, revogação, limpeza selectiva e eventual encriptação. Não apagar pendências silenciosamente: é necessária uma política que preserve recuperação sem expor dados a outra sessão.

## 5. Inspect — fluxo operacional já implementado

### Monitorização
Tabelas remotas:
- `inspect_monitoring_controls`
- `inspect_monitoring_assignments`
- `inspect_monitoring_tasks`
- `inspect_monitoring_records`
- `inspect_monitoring_record_events`

### Higienização
Tabelas remotas:
- `inspect_cleaning_plans`
- `inspect_cleaning_assignments`
- `inspect_cleaning_tasks`
- `inspect_cleaning_records`
- `inspect_cleaning_record_events`

### Fluxo
1. Gestor/responsável HACCP define controlos/planos e atribuições.
2. RPC de geração cria tarefas com janela limitada a 14 dias e protecção contra duplicados por chave de agenda.
3. O utilizador consulta tarefas autorizadas; as policies permitem leitura ao gestor/histórico e ao staff com atribuição activa.
4. Submissão por `inspect_submit_monitoring_record` ou `inspect_submit_cleaning_record`.
5. A RPC revalida sessão, papel/atribuição, estado pendente, data/hora e requisitos do registo; grava actor, instante, snapshot e evento, e fecha a tarefa.
6. Correcção posterior só por gestor/responsável HACCP, com motivo, através de RPC que acrescenta evento sem alterar o registo original.

As RPCs de submissão/correcção são `SECURITY DEFINER`, mas o ACL observado concede EXECUTE a `authenticated` (não a `anon`) e o corpo valida `auth.uid()`, papel e atribuição. Manter a análise de segurança por função; não chamar directamente DML de cliente para contornar os fluxos.

### Evidências
- Bucket privado `inspect-evidencias`.
- Edge Function `upload-inspect-record-evidence` ACTIVE, JWT obrigatório.
- A Edge Function usa cliente autenticado para preflight e registo final, valida o utilizador e usa credencial administrativa apenas no servidor para o upload/limpeza do objecto.
- RPC `inspect_register_record_evidence` valida autorização, path, tipo, tamanho e existência/metadados do objecto antes de inserir os metadados.
- A policy Storage de leitura liga o objecto à evidência e ao acesso autorizado ao registo.
- Limite confirmado: 10 MiB, PDF/JPEG/PNG.

### Implicação para Campo
Inspect é candidato forte a Campo, mas não é um formulário genérico offline. A interface móvel deve usar as RPCs de submissão existentes, conservar a versão/instrução do plano e respeitar atribuições activas. O modo offline só pode ser introduzido com um contrato que preserve hora observada vs. hora de registo, submissões duplicadas, expiração da tarefa, revogação de membership e prova de que a atribuição continuava válida no momento da submissão. A política actual limita registos retroactivos e exige justificação; o modo offline não pode contornar essa regra.

## 6. Modelo de «Hoje» recomendado

Não criar uma tabela agregadora editável. Construir uma leitura agregada por adaptadores, com proveniência e rota para a fonte:

- **Core:** tarefas Core apenas depois de existir atribuição individual; até lá, mostrar tarefas do workspace numa secção distinta, sem as rotular «minhas».
- **Works:** acções e actividades com `responsavel_user_id = auth.uid()`, prazo/estado e obra relacionada. Confirmar RLS e regras de atribuição no adaptador.
- **Inspect:** tarefas de monitorização/higienização visíveis ao utilizador por atribuição activa ou papel gestor/HACCP, com hora devida e estado.
- **Outros módulos:** só depois de existir contrato de tarefa/agenda e autorização própria.

Cada item deve transportar módulo, entidade, ID de origem, tipo, estado de domínio, data relevante e proveniência. Estado de sincronização é separado do estado de negócio.

## 7. Decisões necessárias antes do primeiro vertical slice

1. **Atribuição Core:** confirmar se a atribuição de tarefas Core entra já na primeira fase ou se «Hoje» começa por Works + Inspect e mostra tarefas Core sem atribuição numa área separada.
2. **Works offline update:** decidir se se preserva a actualização offline optimista de visitas/ocorrências ou se Campo passa a criar/anexar e editar apenas rascunhos locais não submetidos.
3. **Logout e dados locais:** definir comportamento para operações pendentes, snapshots e fotos quando há logout/troca de conta; nunca apagar pendências sem opção de recuperação aprovada.
4. **Inspect offline:** decidir se o primeiro lançamento é online-first com captura móvel e submissão RPC imediata; deixar offline para fase posterior, depois de desenhada a idempotência e a validação de validade temporal.
5. **Core Hoje:** definir filtros e estados sem copiar dados dos módulos para `core_tasks`.

## 8. Ordem de implementação recomendada

1. Fechar os cinco pontos acima e actualizar matriz/contratos.
2. Especificar adaptador de leitura «Hoje» para Works e Inspect; sem escrita agregada.
3. Construir Campo Works para visita/ocorrência/fotografia usando os serviços actuais, com testes offline e recuperação.
4. Proteger o ciclo de vida IndexedDB (logout, troca de conta, quota, retenção).
5. Criar Campo Inspect online-first usando RPCs e evidências actuais; só depois desenhar fila offline específica.
6. Introduzir atribuição Core e integrar tarefas Core no «Hoje» quando a autorização estiver pronta.
7. Expandir a outros módulos após análise de sensibilidade e operações.

## 9. Estado da auditoria

**Concluída para o escopo inicial Core + Works + Inspect a nível de código e metadados remotos.** Não inclui ensaio E2E em dispositivos reais, auditoria exaustiva de todas as policies/tabelas, nem validação de desempenho sob carga. Não se declara offline seguro para novos módulos. Nenhuma alteração remota foi executada.
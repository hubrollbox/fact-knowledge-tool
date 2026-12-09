# FKT — Contrato transversal de armazenamento local e sincronização

**Estado:** proposta de contrato lógico; sem migrações nem alterações à Supabase  
**Referência:** auditoria de 03/12/2026 · Issue #468

## 1. Objectivo

Definir a fronteira entre serviços comuns do FKT Core e adaptadores offline de cada módulo. Generalizar capacidades úteis já existentes no Works sem transformar o Core num repositório de regras de negócio de todos os módulos.

## 2. Estado actual observado

### PWA
- Registo do Service Worker em src/main.tsx.
- Service Worker em public/sw.js; manifesto em public/manifest.json.
- Cache actual: app shell, fallback de navegação e assets same-origin.
- O Service Worker exclui pedidos Supabase/API/auth/storage e outros domínios.
- Manifesto com start_url "/", display "standalone" e ícone favicon.

### Offline Works
- src/modules/obras/offline/offlineStore.ts
- src/modules/obras/offline/useWorksOfflineQueue.ts
- src/modules/obras/components/OfflineSyncStatus.tsx
- IndexedDB: fkt-works-offline, versão 4.
- Object stores: operations, snapshots e photos.
- Índices de âmbito por userId e workspaceId.
- Entidades offline declaradas: visita, ocorrencia e foto.
- A fila trata criação/actualização, tentativas, erros, payload base, campos alterados e dados remotos em conflito.
- A sincronização é específica de tabelas Works e do bucket obras-fotos.
- Upload de fotografia e inserção de metadados são operações distintas.
- Esta implementação não é um serviço offline multi-módulo.

### Limitações observadas
- O Service Worker não pré-carrega dados operacionais autenticados.
- Core Planner não utiliza a fila offline Works nem tem sincronização offline demonstrada.
- Não foi encontrada fila transversal nem rota /m/*.
- Não há fundamento para afirmar que a aplicação funciona integralmente offline.

## 3. Arquitectura proposta

### 3.1 Core — serviços genéricos
O Core é responsável por:
- abrir e versionar IndexedDB;
- gerir isolamento por utilizador/workspace;
- persistir operações e anexos locais;
- expor estados de sincronização;
- ordenar e iniciar tentativas;
- garantir idempotência no cliente e exigir idempotência no servidor;
- retry com backoff e limites;
- detectar sessão/contexto alterado;
- registar erros técnicos sem copiar payloads sensíveis para logs;
- fornecer diagnóstico e recuperação.

### 3.2 Adaptadores de domínio
Cada módulo declara:
- módulo e versão do contrato;
- tipos de entidade/operação suportados;
- validação local e servidor;
- geração de chave idempotente;
- política de anexos;
- pré-condições de sincronização;
- operação de envio;
- reconciliação de resposta incerta;
- política de conflito;
- invalidação/actualização de queries;
- classificação de erro recuperável ou terminal.

O adaptador não contorna RLS nem executa SQL privilegiado no cliente.

## 4. Contrato lógico da operação

Representação ilustrativa; não é esquema SQL nem instrução para criar já uma tabela.

    type SyncState =
      | 'draft_local'
      | 'pending_sync'
      | 'syncing'
      | 'synced'
      | 'blocked_auth'
      | 'conflict'
      | 'failed_retryable'
      | 'failed_terminal';

    interface OfflineOperation<TPayload = unknown> {
      id: string;
      idempotencyKey: string;
      userId: string;
      workspaceId: string;
      module: string;
      entityType: string;
      entityId: string;
      operation: string;
      payload: TPayload;
      schemaVersion: number;
      createdAtLocal: string;
      updatedAtLocal: string;
      state: SyncState;
      attempts: number;
      nextAttemptAt?: string;
      lastErrorCode?: string;
      lastErrorAt?: string;
      baseVersion?: string | number;
      attachmentIds?: string[];
    }

Requisitos:
- IDs e chave de idempotência são criados uma vez e preservados em retry.
- O servidor valida utilizador, workspace, membership, papel, entidade e estado actual.
- createdAtLocal é informação do dispositivo, não prova de hora oficial.
- Hora oficial é gerada/confirmada no servidor.
- Payload não contém access tokens, refresh tokens ou segredos.
- Payload tem versão para permitir migração local de dados pendentes.
- O contrato físico pode separar operações, anexos e snapshots em stores distintos.

## 5. Estados e transições

| Estado | Significado | Transição normal |
|---|---|---|
| draft_local | Rascunho ainda não submetido | pending_sync ou eliminação pelo autor segundo regra |
| pending_sync | Pronto para envio | syncing |
| syncing | Pedido em curso | synced, conflict, failed_* |
| synced | Servidor confirmou e devolveu referência/versão | Terminal técnico |
| blocked_auth | Sessão/autorização não permite enviar | pending_sync após autenticação e revalidação |
| conflict | Estado remoto incompatível | Resolução de domínio |
| failed_retryable | Falha temporária | pending_sync após retry |
| failed_terminal | Rejeição que exige intervenção | Correcção/novo rascunho conforme domínio |

A fila não trata qualquer erro HTTP como recuperável. Erros de validação, autorização ou estado de negócio são normalmente terminais até intervenção. Falhas de rede, timeout e indisponibilidade podem repetir, mas a operação tem de ser idempotente.

## 6. Idempotência e consistência

- A chave de idempotência é estável por operação.
- O servidor garante que repetir a mesma chave não cria duas entidades/decisões.
- Para criação, o adaptador reconcilia resposta perdida por referência criada sob RLS.
- Para actualização, usar versão/base version ou comparação optimista.
- Não usar upsert sem confirmar grants e policies para o update pretendido.
- Não considerar sincronizada uma operação apenas porque o pedido foi enviado.
- Resposta incerta deve ser reconciliada antes de repetir efeitos não idempotentes.

## 7. Anexos

Um anexo tem ciclo de vida próprio:
1. criado e guardado localmente;
2. metadados mínimos associados à operação;
3. upload para Storage autorizado;
4. verificação de existência/integridade;
5. criação/confirmação dos metadados na tabela do domínio;
6. operação pai só concluída quando dependências exigidas estiverem confirmadas.

O caminho Storage deve ser determinístico ou recuperável por ID estável. Storage e Postgres não participam na mesma transacção. Definir limites de tamanho, MIME, compressão, quota, retenção, remoção e tratamento de upload interrompido. Não eliminar a única cópia local antes da confirmação do servidor e da política de retenção.

## 8. Sessão, autorização e mudança de contexto

Antes de sincronizar:
- confirmar sessão válida;
- confirmar que userId actual corresponde ao proprietário da operação;
- confirmar workspace e membership actual;
- deixar o servidor aplicar RLS e validações de domínio;
- não usar credenciais privilegiadas no browser.

Se membership foi revogada:
- bloquear a operação;
- preservar dados locais;
- mostrar que a operação não foi enviada;
- não tentar enviar com outra conta;
- permitir recuperação/exportação apenas segundo política de segurança aprovada.

Na mudança de workspace/conta, a fila é filtrada pelo contexto e não mistura dados. Logout não apaga pendências silenciosamente.

## 9. Conflitos

O Core fornece estado, persistência e interface genérica para sinalizar conflito. O adaptador decide o significado.

Classes:
- criação duplicada/resposta incerta: reconciliar por chave/ID e workspace;
- actualização concorrente: comparar versão base e campos alterados;
- versão submetida/aprovada: não fazer merge automático;
- registo removido/arquivado: preservar local e pedir decisão;
- permissão alterada: bloquear, não classificar como conflito de conteúdo;
- anexo órfão: retry/limpeza apenas com confirmação e regra do domínio.

Não permitir merge automático de campos clínicos, jurídicos, medições validadas ou decisões sem regra explícita.

## 10. Cache de leitura e pré-carregamento

Cache de leitura não é fila de escrita.

Pré-carregar apenas:
- agenda/Hoje do utilizador;
- entidades atribuídas necessárias às operações do dia;
- referências e modelos activos indispensáveis;
- contexto mínimo para identificar workspace e entidade.

Cada conjunto tem utilizador/workspace, timestamp de obtenção, versão/validade quando disponível, expiração, indicação de desactualização e política de invalidação.

Não cachear indiscriminadamente respostas autenticadas ou dados de todos os módulos. Não apresentar informação desactualizada como actual sem indicação.

## 11. PWA e ciclo de vida

O Service Worker actual pode continuar responsável pelo app shell e assets estáticos. Não deve tornar-se sincronizador de dados privados.

A sincronização é iniciada pela aplicação quando:
- arranca com sessão válida;
- recupera conectividade;
- regressa ao primeiro plano;
- o utilizador pede sincronização;
- termina operação online que liberta a fila.

O browser pode suspender ou terminar execução. A aplicação recupera a fila ao reabrir. Background Sync pode ser optimização opcional, nunca única garantia.

Actualização do Service Worker e schema IndexedDB deve preservar operações pendentes. Não activar versão incompatível sem migração ou estratégia de bloqueio/recuperação.

## 12. Observabilidade

A interface mostra:
- número de operações pendentes;
- operação em curso;
- último sucesso;
- erros recuperáveis;
- bloqueios de autorização;
- conflitos que exigem intervenção;
- anexos por carregar.

Logs técnicos usam IDs de operação e códigos de erro, evitando payloads, documentos, notas clínicas/jurídicas ou outros dados pessoais.

## 13. Migração do Works

Não reescrever primeiro. Caracterizar e proteger a implementação existente.

1. Adicionar/confirmar testes de contrato do comportamento actual.
2. Mapear operações WorksOfflineOperation e chamadores.
3. Definir adaptador Works com as mesmas garantias.
4. Criar camada comum mantendo armazenamento Works durante transição.
5. Migrar dados locais de forma versionada, preservando operações pendentes.
6. Testar resposta perdida, duplicação, conflitos, troca de workspace e permissões revogadas.
7. Só remover código duplicado depois de demonstrar equivalência.

Não mudar nome da IndexedDB nem schema sem plano que preserve dados pendentes dos utilizadores.

## 14. Testes obrigatórios

### Unitários
- transições válidas/inválidas;
- geração/reutilização de chave idempotente;
- backoff e classificação de erro;
- migração de schema local;
- conflito por versão;
- quota e armazenamento indisponível.

### Integração
- criação com resposta perdida;
- upload duplicado/interrompido;
- falha entre upload e metadados;
- sessão expirada;
- membership revogada;
- troca de conta/workspace;
- RLS a negar operação;
- reabertura com operações pendentes.

### End-to-end e dispositivos
- modo avião antes/durante captura;
- fechar e reabrir browser/app;
- rede intermitente;
- pouco armazenamento;
- actualização do Service Worker;
- dois utilizadores a alterar a mesma entidade;
- dados locais não expostos após logout/login de outra conta.

## 15. Critérios para aprovação técnica

- [ ] Contrato lógico validado pelos responsáveis dos módulos.
- [ ] Estratégia IndexedDB e migração aprovada.
- [ ] Contratos de idempotência servidor definidos por operação.
- [ ] RLS/autorização verificadas por testes negativos.
- [ ] Política de anexos aprovada.
- [ ] Política de revogação/logout/dispositivo partilhado aprovada.
- [ ] Adaptador Works demonstra paridade com comportamento actual.
- [ ] Core Planner e outras capacidades Core têm estratégia própria; não reutilizar tabelas Works.
- [ ] CI, integração e E2E aprovados.
- [ ] Ciclo real validado em dispositivos suportados.

## 16. Fora de âmbito

Migrações SQL; alterações remotas à Supabase; SERVICE ROLE no cliente; replicação integral de tabelas; sincronização garantida em background; merge genérico de qualquer conflito; apagar dados locais automaticamente ao falhar autorização; declarar todos os módulos offline-ready.

## 17. Estado

Contrato lógico criado a partir da implementação Works observada no commit 6483b2c7f8d8e3d1d0cb400fe0fa9695f59434e6. É uma especificação para revisão, não um contrato físico aprovado nem uma declaração de implementação concluída. 

## 18. Lacunas confirmadas na implementação Works (03/12/2026)

A auditoria operacional posterior confirmou:
- `AuthContext.signOut()` não chama limpeza offline.
- `limparOperacoesOfflineDoUtilizador` existe sem chamador encontrado e elimina apenas `operations`.
- Não foram encontradas rotinas equivalentes para limpar `snapshots` e `photos` por utilizador.
- A IndexedDB contém payloads e blobs sem encriptação ao nível da aplicação. Os índices por user/workspace são isolamento lógico, não protecção criptográfica.
- A fila Works actual suporta create e update offline de visitas/ocorrências; a actualização remota usa comparação de campos e `updated_at` para detectar concorrência.

**Consequência:** não generalizar já o código existente como contrato aprovado. Antes de acrescentar módulos, implementar e testar ciclo de vida de dados locais (logout, troca de conta, revogação, retenção e dispositivo partilhado) e decidir explicitamente se updates offline de registos sincronizados continuam permitidos. Operações pendentes não podem ser apagadas silenciosamente; snapshots e caches sem pendências podem ter política de limpeza mais restritiva.

A implementação Inspect não deve usar esta fila sem um adaptador próprio: a submissão passa por RPCs que validam tarefa pendente, atribuição activa, papel, hora observada e justificação retroactiva. Uma submissão offline pode deixar de ser válida quando regressar a rede.


## Direcção de implementação confirmada — serviço Core e adaptadores (09/12/2026)

O contrato passa a orientar a implementação incremental da arquitectura transversal. A fila Works existente é a primeira implementação a adaptar, não o serviço partilhado final.

Regras de implementação:
- Extrair primeiro interfaces estáveis para armazenamento, persistência de operações/anexos, consulta por identidade/workspace, actualização de estado e remoção confirmada.
- Preservar a IndexedDB `fkt-works-offline` e as stores/índices actuais durante a primeira tranche. Não renomear a base de dados nem migrar operações pendentes sem uma migração local testada.
- A camada Core recebe operações tipadas por módulo, mas não importa tabelas, RPCs, buckets, nomes de colunas nem políticas de conflito de Works.
- O adaptador Works conserva as regras existentes de visitas, ocorrências, fotografias, contexto de acção, chave idempotente e autorização. A captura Campo não deve ser ligada à fila até existir um adaptador testado que preserve estas garantias.
- O ciclo de vida comum deve continuar a respeitar logout, troca de conta/workspace, sessão expirada, quota, retenção e revogação. A revogação bloqueia sincronização e preserva pendências para decisão segura.
- Um módulo só declara uma operação offline quando o respectivo servidor suporta idempotência e revalidação da autorização. Caso contrário, a operação permanece online-first ou rascunho local, conforme decisão do domínio.
- Não activar offline para Inspect, Perito, Vet, Lex ou Compliance por simples reutilização da infraestrutura. Cada adaptador exige classificação de dados, testes negativos RLS/RPC/Storage e estratégia de conflito.

**Primeiro resultado de código esperado:** extracção de um runtime Core mínimo + adaptador Works sem alteração funcional observável, com testes de contrato e migração/compatibilidade IndexedDB. A extensão de fotografias Campo é posterior a esta extracção.

Não são autorizadas migrations remotas, alteração de RLS/Storage na Supabase oficial ou activação de módulos nesta fase.

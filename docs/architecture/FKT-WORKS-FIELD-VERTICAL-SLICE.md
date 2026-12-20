# FKT Works — Vertical slice Campo → sincronização → Escritório

**Data:** 03-12-2026  
**Estado:** especificação técnica para implementação; não é código implementado  
**Base:** auditoria operacional Core / Works / Inspect, commit main `f1c8ef1750aa5d2084fb805094db3e187cb1eb0b`.

## 1. Objectivo e limite

Entregar o primeiro fluxo de Campo sem criar uma aplicação paralela, sem duplicar tarefas no Core e sem substituir os serviços Works existentes.

O primeiro fluxo deve permitir:
1. O utilizador abre Campo e vê acções Works que lhe foram atribuídas.
2. Abre uma acção e consulta a obra e a ocorrência relacionada.
3. Regista no terreno uma visita/entrada no diário ou uma ocorrência, com fotografia opcional.
4. Se estiver sem rede, a captura elegível fica localmente pendente e identificada como não sincronizada.
5. Quando a rede regressa, a fila existente sincroniza segundo as suas regras e apresenta sucesso, conflito ou erro.
6. No Escritório, o registo aparece na obra e nos relatórios/filas já existentes, com a mesma identidade e histórico.

**Não faz parte desta fatia:** atribuição Core, sincronização offline Inspect, edição offline de registos remotos, novo sistema de tarefas, novo bucket, reescrita integral da fila, alterações de schema, nova aplicação nativa.

## 2. Reutilização confirmada

- Rotas Works existentes em `src/App.tsx`: `/obras`, `/obras/acoes`, `/obras/:id`, `/obras/:id/visita/:visitaId`, `/obras/:id/ocorrencia/:ocorrenciaId`.
- Captura de diário: `src/modules/obras/components/VisitaDialog.tsx`.
- Captura de ocorrência e foto: `src/modules/obras/components/OcorrenciaDialog.tsx`.
- Fila de acções e atribuição: `src/modules/obras/pages/FilaAcoes.tsx`, `src/modules/obras/hooks/useFilaAcoes.ts`.
- Atribuição já existe em `obras_acoes.responsavel_user_id`; a lista de membros é obtida em `useMembrosFilaAcoes`.
- Persistência/sincronização offline: `src/modules/obras/offline/offlineStore.ts`, `useWorksOfflineQueue.ts`.
- Consulta e tratamento de registos no Escritório: `ObraDetail.tsx`, `VisitaDetail.tsx`, `OcorrenciaDetail.tsx`, fila de acções e relatórios.

A implementação deve compor estes serviços/componentes antes de criar novos.

## 3. Superfície Campo

### Entrada
Adicionar uma superfície semântica de Campo (rota proposta `/m/obras`) sob a autenticação e protecção de módulo já existentes. A escolha Campo/Escritório é explícita; não depende automaticamente do tamanho do ecrã nem do papel do utilizador.

A rota não deve contornar `ProtectedRoute module="obras"`, workspace activo, RLS ou permissões actuais.

### Ecrã «Hoje»
Secções:
1. **Acções atribuídas a mim:** `obras_acoes` filtradas no servidor por workspace e `responsavel_user_id = auth.uid()`; excluir estados terminais `concluida` e `cancelada` do grupo de pendentes, sem esconder acesso ao histórico.
2. **Atrasadas:** acções abertas com `prazo < data local`.
3. **Próximas:** acções abertas com prazo hoje ou nos próximos três dias.
4. **Sem prazo:** acções atribuídas sem data definida.
5. **Registos pendentes de sincronização:** contagem/estado da fila Works para user + workspace, separada do estado de negócio.

Cada cartão mostra obra, descrição da acção, prazo, prioridade/estado e ligação à ocorrência quando existe. Não expor dados de outra workspace nem assumir que nome livre `responsavel` equivale a atribuição autenticada.

### Abertura da acção
- Abrir a obra/ocorrência de origem e mostrar apenas o contexto necessário.
- Permitir criar visita/entrada no diário ou ocorrência relacionada com a obra.
- Se a acção estiver ligada a ocorrência, preservar `ocorrencia_id` e contexto; não alterar o registo original por defeito.
- Não permitir alterar atribuição, análise técnica, recomendação, orçamento, planeamento ou estado estrutural no Campo nesta primeira fatia.

## 4. Captura no terreno

### Diário / visita
Reutilizar `VisitaDialog` e `useCriarVisita`. O fluxo actual exige `trabalhos_executados`, gera ID antes de inserir e aceita fila offline em caso de falha de ligação. Para a primeira versão Campo:
- reduzir a vista inicial a data/hora e descrição factual do observado/executado;
- manter informação complementar acessível, não eliminá-la;
- preservar campos obrigatórios e tipos actuais;
- apresentar explicitamente «guardado neste dispositivo — por sincronizar» quando a mutação foi enfileirada;
- não navegar para uma página que dependa exclusivamente de leitura remota antes da sincronização.

### Ocorrência
Reutilizar `OcorrenciaDialog`, `useCriarOcorrencia` e `useUploadFoto`.
- A ocorrência e a fotografia são duas operações diferentes; a interface já trata o caso em que a ocorrência foi criada mas o upload falhou.
- Não mostrar «fotografia enviada» quando só está na fila local.
- Preservar ID estável e metadados de captura (data, legenda, localização quando autorizada).
- A compressão não deve remover metadados de proveniência necessários; confirmar comportamento de EXIF/GPS antes de usar geolocalização.
- O utilizador deve poder repetir o envio da fotografia sem criar outra ocorrência.

### Regra de edição
Primeira fatia: Campo cria novos registos e permite corrigir apenas rascunhos ainda não sincronizados. Não expor update offline de registos remotos existentes, apesar de a fila actual suportar essa operação. O fluxo actual de edição offline fica fora da nova superfície Campo até decisão e testes específicos. A capacidade existente não deve ser removida de todo o módulo sem análise de impacto.

## 5. Contrato de sincronização

Usar a fila Works existente, sem a renomear nem alterar o schema IndexedDB nesta fatia.

- Chave estável gerada no dispositivo antes da gravação.
- Operação vinculada a `userId` e `workspaceId`.
- Repetição idempotente conforme `inserirSeAindaNaoExiste`.
- Estados técnicos visíveis separados do estado de visita/ocorrência/acção.
- Conflitos e erros preservam payload local; nunca eliminar automaticamente uma operação que falhou.
- Fotografia: upload Storage e inserção de metadados são passos distintos; estado só é «sincronizado» depois de ambos confirmados.
- A sincronização é tentada ao recuperar rede, foco e visibilidade; não prometer sincronização em background garantida.

### Bloqueio prévio: ciclo de vida IndexedDB
Antes de activar a nova superfície para utilizadores reais:
1. definir comportamento de logout e troca de conta;
2. impedir leitura de operações de outra identidade;
3. limpar snapshots/fotos cacheados segundo política aprovada;
4. preservar ou exportar pendências antes de qualquer limpeza;
5. testar logout com fila pendente, sessão expirada, membership revogada e login de outra conta;
6. adicionar limites/telemetria de quota e falhas de IndexedDB.

A implementação actual não fecha estes pontos: `AuthContext.signOut()` não chama limpeza offline; a função de limpeza encontrada cobre apenas `operations`, sem chamador encontrado.

## 6. Escritório — recepção e tratamento

Não criar novo backoffice. Os registos sincronizados devem surgir nos ecrãs existentes:
- visita em `ObraDetail` → Diário e `VisitaDetail`;
- ocorrência em `ObraDetail` → Ocorrências e `OcorrenciaDetail`;
- fotografia na galeria/evidências da entidade;
- acções permanecem na Fila de acções e conservam atribuição/estado.

A análise, conclusão, recomendação, alteração de prioridade, atribuição e encerramento permanecem no Escritório e usam os fluxos existentes. Um registo de Campo não encerra automaticamente uma acção ou ocorrência.

## 7. Segurança e autorização

- A filtragem do ecrã Hoje é feita no servidor e reforçada por RLS; filtro de cliente não é controlo de segurança.
- Confirmar que policies SELECT de `obras_acoes` permitem ao membro atribuído consultar apenas os dados de que precisa. A consulta actual da fila carrega todas as acções visíveis ao workspace e executa `sincronizar_alertas_obras_acoes`; o ecrã Campo não deve reutilizar essa query com efeitos laterais nem carregar análises completas desnecessárias.
- Verificar permissões efectivas de INSERT em `obras_visitas`, `obras_ocorrencias`, Storage `obras-fotos` e INSERT em `obras_fotos` para cada papel suportado.
- Revalidar workspace e identidade na sincronização; nunca confiar apenas nos IDs guardados no browser.
- Não guardar segredos nem usar SERVICE ROLE no cliente.

## 8. Sequência de implementação

### F0 — bloqueios e caracterização
- [ ] Rever policies RLS de leitura/insert/update de acções, visitas, ocorrências e fotografias.
- [ ] Confirmar quais os papéis que podem criar registos no terreno.
- [ ] Definir política IndexedDB para logout/troca de conta/retensão.
- [ ] Definir claramente diferença entre rascunho local, pendente, sincronizado, conflito e erro.
- [ ] Adicionar testes de regressão para fila actual antes de alterar os componentes.

### F1 — ecrã Hoje Campo (online-first)
- [ ] Criar hook de leitura atribuições Works sem RPC de geração de alertas.
- [ ] Consultar por workspace + utilizador autenticado no servidor.
- [ ] Criar rota/superfície `/m/obras` com layout mobile e opção explícita para Escritório.
- [ ] Mostrar contagens e estados técnicos sem os confundir com estado da acção.
- [ ] Garantir estados loading, vazio, erro, sem sessão e workspace não activo.

### F2 — captura ligada à acção
- [ ] Abrir contexto de obra/acção.
- [ ] Ligar visita/ocorrência à obra e, quando aplicável, à ocorrência original.
- [ ] Reutilizar hooks existentes e IDs estáveis.
- [ ] Desactivar edição de registos remotos no Campo.
- [ ] Distinguir confirmação local de confirmação remota.

### F3 — fila, recuperação e segurança local
- [ ] Completar limpeza/retensão de operations, snapshots e photos.
- [ ] Testar upload interrompido e falha entre Storage e metadados.
- [ ] Testar resposta perdida e repetição idempotente.
- [ ] Testar conflito e recuperação sem perda.
- [ ] Testar sessão expirada e membership revogada.
- [ ] Testar logout e login com utilizador diferente no mesmo dispositivo.

### F4 — validação do ciclo
- [ ] Teste E2E: atribuir acção no Escritório → abrir no Campo → registar visita → sincronizar → ver no Diário.
- [ ] Teste E2E: criar ocorrência + foto online e offline → sincronizar → consultar no Escritório.
- [ ] Verificar que não há duplicados após repetir a sincronização.
- [ ] Verificar isolamento entre workspaces/utilizadores.
- [ ] Testar em Android real, rede intermitente e browser instalado como PWA.
- [ ] Validar com 3–5 utilizadores do piloto Works antes de ampliar.

## 9. Critérios de aceitação

A fatia só é aceite se:
1. O utilizador vê apenas acções efectivamente atribuídas à sua identidade.
2. A consulta Campo não gera alertas nem altera dados.
3. Uma captura offline permanece recuperável após fechar/reabrir a PWA.
4. A interface nunca afirma sincronização antes da confirmação de todos os passos.
5. Repetir sincronização não cria duplicados.
6. Falhas e conflitos não perdem dados locais.
7. Outro utilizador que entre no mesmo dispositivo não consegue ver dados locais da sessão anterior.
8. O Escritório recebe o registo na entidade original, sem duplicação no Core.
9. A análise e encerramento continuam sob as permissões e fluxos de Escritório.
10. Nenhum fluxo usa permissões privilegiadas no cliente.

## 10. Fora do escopo e decisões futuras

- Atribuição individual de `core_tasks` e integração de tarefas Core no Hoje.
- Campo Inspect: começar online-first, usando RPCs HACCP existentes.
- Offline Inspect: desenho separado para validade temporal, tarefas expiradas, atribuição revogada e evidências.
- Campo Lex/Vet: bloqueado até política de dados locais e confidencialidade por domínio.
- Alterações SQL: apenas após reconciliação do ledger local/remoto e aprovação específica.
- Deploy: apenas depois de CI e testes E2E; build Vercel pode estar limitado por quota de plano.

## 11. Estado

Documento de implementação proposto, não código funcional. Nenhuma rota, componente, migração, policy, configuração remota ou deployment foi alterado por este registo.


## 12. Resultado da verificação RLS — condição de entrada

Consulta read-only às policies e funções efectivamente aplicadas no Supabase remoto:

- SELECT em `obras_acoes`, `obras_visitas`, `obras_ocorrencias` e `obras_fotos` usa `private.obras_can_read(workspace_id)`.
- INSERT/UPDATE/DELETE nestas tabelas usa `private.obras_can_write(workspace_id)`.
- `private.obras_can_read` aceita qualquer membro com papel no workspace.
- `private.obras_can_write` aceita apenas `owner`, `admin` e `editor`.
- A lista de membros usada pelo ecrã actual de atribuição também filtra `owner`, `admin` e `editor`.

**Consequência funcional:** atribuição de uma acção não concede, por si só, autorização de escrita. Com o modelo actual, os utilizadores que podem ser atribuídos já pertencem a papéis com escrita; não existe papel separado de trabalhador de campo com permissão limitada. Não alargar RLS implicitamente para fazer o Campo funcionar.

Antes de implementar F1/F2, decidir se:
1. o piloto aceita que apenas owner/admin/editor façam capturas; ou
2. se introduz um papel/capacidade explícita de captura no terreno, com policies e testes negativos próprios, sem dar acesso de editor a gestão de obra, acções, planeamento e dados financeiros.

A segunda opção é a mais coerente para equipas de campo com permissões limitadas, mas exige desenho e alteração controlada do modelo de autorização. Esta fatia não deve avançar para utilizadores com papel viewer até existir essa capacidade.


## 13. Modelo de acesso Campo — decisão de arquitectura proposta

A auditoria dos testes e helpers confirmou que o papel `viewer` pode consultar as obras do workspace. Portanto, viewer não equivale a leitura mínima por tarefa. Também não se deve adicionar `field_worker` à membership transversal `workspace_members` sem redesenhar todos os consumidores dessa role.

A proposta passou a ser uma identidade operacional Works separada, sem membership geral no workspace:
- acesso por workspace numa tabela dedicada `obras_acessos_campo`;
- atribuição de acções aceita membros editoriais actuais ou utilizadores com acesso Campo activo;
- leitura de tarefas/contexto apenas por RPCs SECURITY DEFINER de projecção mínima;
- escrita de visitas/ocorrências apenas por RPCs específicas e transaccionais;
- fotografia por Edge Function/signed upload controlado;
- sem SELECT/DML directo nas tabelas Works para o utilizador Campo externo;
- gestão do acesso por owner/admin e revogação imediata no servidor.

A especificação detalhada, incluindo matriz negativa de testes, está em `FKT-WORKS-FIELD-ACCESS-MODEL.md`. Esta substitui a formulação genérica anterior de «capacidade de captura» como mera extensão de papel. Não foi implementada nem aplicada à BD.


### Fotografia Campo — quarentena e sincronização recuperável

- Capturas online e offline usam a Edge Function `upload-works-photo`; o browser não escreve directamente no bucket final nem em `obras_fotos`.
- A fila offline conserva o mesmo ID da fotografia, chave idempotente, nome original, visita/ocorrência e contexto da acção.
- O servidor revalida conta, workspace, módulo Works, acesso Campo, atribuição da acção e associação à visita/ocorrência.
- Os bytes entram em `fkt-vault-quarantine`; o scanner antimalware existente analisa o conteúdo. Só um resultado limpo permite promoção para `obras-fotos` e registo atómico de metadados/associação.
- Repetições verificam o conteúdo armazenado e reutilizam o registo existente; a fotografia só é apresentada como submetida após confirmação do servidor.
- Código e testes locais validados em `main`; a Edge Function e a migration ainda não foram publicadas/aplicadas na Supabase oficial.

# FKT Works — remoção excepcional e preservação de fotografias

**Estado:** política funcional aprovada e regra de indisponibilidade offline de fotografias submetidas aprovada em 2026-12-04; implementação em validação.  
**Aprovação do produto:** 2026-12-04, confirmação explícita do utilizador.  
**Relacionada com:** #475, #473, #476

## 1. Política funcional aprovada

As seguintes regras estão aprovadas para o FKT Works:

1. **Remoção lógica:** a aplicação não apaga fisicamente fotografias submetidas.
2. **Autorização excepcional:** apenas Owner/Admin podem iniciar a remoção, com motivo obrigatório.
3. **Auditoria:** cada remoção regista, no mínimo, actor, instante, motivo, fotografia e resultado da operação. O motivo original não pode ser substituído por nova tentativa.
4. **Acesso:** uma fotografia marcada como removida deixa de estar acessível aos utilizadores normais, mesmo que o ficheiro continue no bucket privado.
5. **Preservação das relações:** visitas e ocorrências com fotografias associadas não podem ser apagadas fisicamente, nem a eliminação de uma obra pode destruir a cadeia documental das fotografias.
6. **Correcção:** uma fotografia incorrecta é corrigida através de uma nova fotografia relacionada com a anterior; o ficheiro original não é substituído nem apagado.
7. **Purga física:** fica fora do âmbito desta implementação. Só poderá ser considerada depois de aprovada uma política de conservação e validada a necessidade jurídica/contratual.

A aprovação é de produto e não significa que a funcionalidade já esteja implementada ou que a segurança esteja validada.

## 2. Factos confirmados no estado actual

- `obras_fotos` tem políticas RLS de SELECT, INSERT, UPDATE e DELETE para `authenticated`, baseadas em permissões de escrita no workspace.
- O helper de escrita aceita Owner/Admin/Editor. Logo, Editor consegue actualmente alterar e apagar metadados.
- O bucket privado `obras-fotos` tem políticas SELECT, INSERT e DELETE; a policy DELETE também aceita quem tenha escrita no workspace.
- `obras_fotos.visita_id` e `ocorrencia_id` usam `ON DELETE CASCADE`. Apagar a visita/ocorrência pode eliminar os metadados das fotografias sem acção explícita sobre cada fotografia.
- Existe trigger de histórico `AFTER INSERT OR UPDATE OR DELETE` que regista snapshots. Isto não impede a eliminação.
- O ficheiro no Storage não é eliminado automaticamente por uma cascata PostgreSQL. Pode ficar órfão.
- O upload actual executa Storage upload e INSERT PostgreSQL em duas operações. A aplicação tenta remover o objecto se o INSERT falhar, mas não existe transacção atómica entre Storage e PostgreSQL.

## 3. Desenho técnico a validar

### 3.1 Metadados e estado lógico

Adicionar estado de remoção lógica à fotografia, em vez de executar DELETE físico na tabela. Campos candidatos:

- `removed_at timestamptz NULL`
- `removed_by uuid NULL`
- `removal_reason text NULL`

Restrições candidatas:
- os três campos têm de estar todos preenchidos ou todos nulos;
- motivo não vazio, com limite definido;
- actor tem de ser um utilizador autenticado existente;
- o cliente não pode alterar directamente estes campos.

A aplicação normal consulta apenas fotografias sem `removed_at`. O mecanismo de auditoria deve preservar o motivo e o actor, sem permitir alteração posterior pelo cliente. Antes de escolher entre trigger histórico existente e tabela de eventos dedicada, confirmar exactamente o que o trigger grava e se a sua política de leitura satisfaz a necessidade.

### 3.2 Operação autorizada

Criar RPC/Edge Function específica para remoção excepcional:
- valida sessão;
- valida Owner/Admin no workspace no momento da operação, de acordo com o modelo real de papéis;
- valida ID da fotografia e workspace;
- exige motivo após trim;
- executa a transição lógica uma única vez;
- regista actor, timestamp e motivo;
- não aceita caminho Storage arbitrário fornecido pelo cliente;
- não permite repetição que sobrescreva o motivo original.

Não expor UPDATE/DELETE directo de `obras_fotos` a `authenticated`. Não expor DELETE directo de `storage.objects` no bucket `obras-fotos` a utilizadores da aplicação.

### 3.3 Acesso ao objecto Storage

A policy SELECT do bucket deve confirmar a existência de metadado de fotografia activo associado ao caminho e workspace, além da autorização do utilizador.

Após remoção lógica, o ficheiro deixa de ser legível por utilizadores normais, embora permaneça privado no Storage para conservação pendente de política própria.

Testes obrigatórios:
- URL assinada anteriormente à remoção;
- URL assinada depois da remoção;
- acesso directo ao objecto com sessão válida;
- utilizador sem workspace;
- Owner/Admin e Editor;
- objecto sem metadados (órfão).

As URLs assinadas já emitidas podem continuar válidas até expirarem; usar duração curta e não prometer revogação instantânea de URLs já emitidas.

### 3.4 Integridade de visitas, ocorrências e obras

A política aprovada é preservar as fotografias e as respectivas relações. A implementação deve impedir que DELETE físico de visita, ocorrência ou obra destrua os metadados/ligação documental.

A solução concreta (bloqueio de DELETE com FK RESTRICT/NO ACTION, ou arquivo lógico dos registos-pai) deve ser escolhida após inventário das FKs, fluxos de eliminação e histórico existentes. Não converter automaticamente FKs para SET NULL sem preservar a relação original.

### 3.5 Fotografias de correcção

A regra funcional está aprovada: corrigir significa criar uma nova fotografia relacionada com a anterior, mantendo a original.

O esquema ainda requer validação:
- relação auto-referencial `corrige_foto_id uuid NULL` e motivo; ou
- tabela própria de relações/versões.

A implementação deve garantir:
- ambas as fotografias pertencem ao mesmo workspace e à mesma entidade;
- não existem ciclos;
- a original não é alterada nem apagada;
- uma cadeia de correcções permanece consultável.

## 4. Sequência de implementação

1. Testes de caracterização de policies, cascatas, trigger de histórico, caminhos Storage e fluxos de eliminação de obra/visita/ocorrência.
2. Escolha do modelo de auditoria e esquema após leitura integral das migrações e código.
3. Migration aditiva para estado lógico, constraints e relações de correcção, se necessárias.
4. RPC de remoção com autorização Owner/Admin, motivo obrigatório e auditoria imutável.
5. Revogar UPDATE/DELETE directo da tabela para `authenticated`; preservar apenas operações necessárias e seguras de INSERT.
6. Revogar DELETE directo no bucket e reforçar SELECT para apenas fotografias activas.
7. Proteger visitas/ocorrências/obras contra cascatas destrutivas.
8. Actualizar UI para não mostrar acções de alteração/remoção a Editor/Field; UI nunca substitui RLS.
9. Testes negativos, concorrência, Storage, URLs assinadas e migração com dados legados.
10. Só depois de política de conservação aprovada poderá existir proposta separada de purga física.

## 5. Testes mínimos

- Editor não consegue UPDATE nem DELETE metadados.
- Editor não consegue DELETE objecto Storage.
- Field não consegue UPDATE/DELETE nem chamar RPC administrativa.
- Owner/Admin sem motivo não consegue remover.
- Owner/Admin com motivo consegue marcar remoção lógica uma única vez.
- Motivo e actor ficam auditáveis e não podem ser alterados pelo cliente.
- Fotografia removida deixa de ser listada e descarregável para utilizador normal.
- URL assinada prévia expira conforme TTL; URL nova não é emitida para foto removida.
- Apagar visita/ocorrência/obra com fotos não elimina metadados nem relações documentais.
- Histórico da foto permanece consultável para os papéis autorizados.
- Falha entre upload e INSERT é reconciliada sem apagar evidência válida.
- Objectos órfãos são detectáveis sem eliminação automática.
- Migrations são repetíveis no pipeline e funcionam com dados legados.

## 6. Decisões ainda em aberto

A política funcional acima está aprovada. Permanecem decisões técnicas e operacionais que não devem ser inventadas:

- confirmação exacta dos papéis Owner/Admin e do helper de autorização no modelo Works;
- escolha entre trigger histórico existente e tabela dedicada para o evento de remoção;
- escolha entre FK restrictiva e arquivo lógico de visitas/ocorrências/obras;
- modelo técnico da relação de correcção;
- prazo de conservação e acesso excepcional a fotografias removidas;
- procedimento e prazo de resposta a pedidos de remoção por parte do titular/cliente;
- duração máxima das URLs assinadas.

## 7. Cache local e limite de revogação

O FKT Works mantém actualmente cópias locais de fotografias em IndexedDB para consulta offline. Um dispositivo que esteja totalmente desligado da rede não consegue receber uma remoção lógica efectuada noutro dispositivo.

A primeira implementação deve:
- purgar a cópia local quando uma consulta online bem-sucedida confirmar que a fotografia já não está activa;
- limpar os dados locais do utilizador no logout, conforme a PR #476, sujeita a teste manual em browser;
- não apresentar a revogação como instantânea em dispositivos offline.

**Limite residual:** até voltar a sincronizar ou terminar sessão com limpeza local bem-sucedida, uma cópia previamente descarregada pode continuar acessível nesse dispositivo. A revogação imediata exigiria desactivar a cache offline de fotografias ou adoptar um mecanismo criptográfico de chaves revogáveis; nenhuma destas opções está aprovada nesta fase.

## 8. Limites

Este documento regista uma decisão de produto e propõe um desenho técnico. Não é uma opinião jurídica, não declara conformidade GDPR e não substitui a validação de segurança. Não foram aplicadas alterações à base de dados, policies, Storage, produção ou utilizadores.

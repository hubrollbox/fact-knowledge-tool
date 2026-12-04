# FKT Works — desenho de remoção excepcional e preservação de fotografias

**Estado:** proposta técnica para revisão. Não aprovada para aplicação.  
**Data:** 2026-12-04  
**Relacionada com:** #475, #473, #476

## 1. Objectivo

Garantir que uma fotografia submetida no Works é um registo documental imutável para utilizadores normais. Uma correcção deve criar uma nova fotografia relacionada com a anterior; não deve substituir o ficheiro original. A remoção excepcional deve ser restrita a Owner/Admin, exigir motivo e deixar rasto auditável.

Esta proposta não define prazos de conservação legais nem autoriza eliminação física de ficheiros.

## 2. Factos confirmados no estado actual

- `obras_fotos` tem políticas RLS de SELECT, INSERT, UPDATE e DELETE para `authenticated`, baseadas em permissões de escrita no workspace.
- O helper de escrita aceita Owner/Admin/Editor. Logo, Editor consegue actualmente alterar e apagar metadados.
- O bucket privado `obras-fotos` tem políticas SELECT, INSERT e DELETE; a policy DELETE também aceita quem tenha escrita no workspace.
- `obras_fotos.visita_id` e `ocorrencia_id` usam `ON DELETE CASCADE`. Apagar a visita/ocorrência pode eliminar os metadados das fotografias sem acção explícita sobre cada fotografia.
- Existe trigger de histórico `AFTER INSERT OR UPDATE OR DELETE` que regista snapshots. Isto não impede a eliminação.
- O ficheiro no Storage não é eliminado automaticamente por uma cascata PostgreSQL. Pode ficar órfão.
- O upload actual executa Storage upload e INSERT PostgreSQL em duas operações. A aplicação tenta remover o objecto se o INSERT falhar, mas não existe transacção atómica entre Storage e PostgreSQL.

## 3. Regras funcionais a preservar

1. Field, Editor e restantes utilizadores não podem substituir nem eliminar uma fotografia submetida.
2. Uma fotografia incorrecta é corrigida através de nova fotografia marcada como correcção; a original mantém-se.
3. Owner/Admin podem iniciar uma remoção excepcional, com motivo obrigatório.
4. A operação tem actor, instante, motivo, identificador do registo e resultado auditável.
5. O histórico da fotografia não deve desaparecer por eliminação de visita, ocorrência ou obra.
6. A eliminação física só pode ocorrer após aprovação de política de retenção e validação de obrigações legais/contratuais.
7. A autorização de leitura de fotografias removidas deve ser revogada para utilizadores comuns, mesmo que o objecto permaneça fisicamente guardado.

## 4. Desenho técnico recomendado

### 4.1 Metadados e estado lógico

Adicionar estado de remoção lógica à fotografia, em vez de executar DELETE físico na tabela:

- `removed_at timestamptz NULL`
- `removed_by uuid NULL`
- `removal_reason text NULL`

Restrições:
- os três campos têm de estar todos preenchidos ou todos nulos;
- motivo não vazio, com limite razoável definido na implementação;
- actor tem de ser um utilizador autenticado existente;
- não permitir que cliente altere directamente estes campos.

A aplicação normal consulta apenas fotografias sem `removed_at`. O histórico existente deve registar a transição. Avaliar uma tabela de eventos dedicada apenas se o histórico genérico não garantir motivo obrigatório e imutabilidade do motivo.

### 4.2 Operação autorizada

Criar RPC/Edge Function específica para remoção excepcional:
- valida sessão;
- valida Owner/Admin no workspace no momento da operação;
- valida ID da fotografia e workspace;
- exige motivo após trim;
- executa transição lógica uma única vez;
- regista actor, timestamp e motivo;
- não aceita caminho Storage arbitrário fornecido pelo cliente;
- não permite repetição que sobrescreva o motivo original.

Não expor UPDATE/DELETE directo de `obras_fotos` a `authenticated`. Não expor DELETE directo de `storage.objects` no bucket `obras-fotos` a utilizadores da aplicação.

### 4.3 Acesso ao objecto Storage

A policy SELECT do bucket deve deixar de autorizar apenas pela pasta/workspace. Deve também confirmar que existe metadado de fotografia activo associado ao caminho e workspace.

Consequência: após remoção lógica, o ficheiro deixa de ser legível por utilizadores normais, embora permaneça privado no Storage para eventual conservação/consulta restrita.

A implementação deve testar explicitamente:
- URL assinada anteriormente à remoção;
- URL assinada depois da remoção;
- acesso directo ao objecto com sessão válida;
- utilizador sem workspace;
- Owner/Admin e Editor;
- objecto sem metadados (órfão).

As URLs assinadas já emitidas podem continuar válidas até expirarem; usar duração curta e não prometer revogação instantânea de URLs já emitidas.

### 4.4 Integridade de visitas e ocorrências

Substituir o comportamento destrutivo das FKs das fotografias:
- não permitir apagar visita/ocorrência enquanto existirem fotografias ligadas, ou
- evoluir visitas/ocorrências para arquivo/remoção lógica, preservando os registos relacionados.

Recomendação inicial: impedir DELETE físico de visitas e ocorrências com evidência associada e usar estados de arquivo. Não converter automaticamente FKs para SET NULL sem guardar a relação histórica original.

### 4.5 Fotografias de correcção

A relação de correcção proposta anteriormente deve ser validada com o modelo de dados actual antes de criar migração:
- `corrige_foto_id uuid NULL`
- `motivo_correcao text NULL`

Regras:
- foto corrigida e nova foto pertencem ao mesmo workspace e à mesma entidade (visita/ocorrência);
- não permitir ciclos;
- a original não é alterada nem apagada;
- uma nova correcção pode corrigir uma fotografia anterior, preservando toda a cadeia.

Esta é ainda uma proposta de esquema, não uma decisão final aprovada.

## 5. Alternativas rejeitadas

- **DELETE directo só para Owner/Admin:** insuficiente, porque cascatas e Storage podem deixar evidência incompleta.
- **Apagar o ficheiro imediatamente:** não há política de retenção aprovada nem garantia de que o apagamento físico seja reversível.
- **Mover automaticamente para outro bucket e apagar o original:** exige processo robusto de cópia/verificação/remoção e gestão de falhas; não é necessário para o primeiro piloto se a policy de leitura puder bloquear o objecto removido.
- **Permitir Editor corrigir por UPDATE:** viola a regra de preservação do registo original.

## 6. Sequência de implementação

1. Testes de caracterização das policies, cascatas, trigger de histórico e acesso Storage.
2. Migration aditiva com campos de remoção lógica e constraints.
3. RPC de remoção com autorização Owner/Admin, motivo obrigatório e histórico.
4. Revogar UPDATE/DELETE directo da tabela para `authenticated`; limitar INSERT às colunas necessárias.
5. Revogar DELETE directo no bucket e reforçar SELECT para apenas fotografias activas.
6. Proteger visitas/ocorrências contra cascatas destrutivas.
7. Actualizar UI para não mostrar acções de edição/remoção a Editor/Field; UI nunca substitui RLS.
8. Testes negativos e concorrência; teste de URLs assinadas.
9. Só depois definir retenção e eventual purga física através de processo controlado, com auditoria.

## 7. Testes mínimos

- Editor não consegue UPDATE nem DELETE metadados.
- Editor não consegue DELETE objecto Storage.
- Field não consegue UPDATE/DELETE nem chamar RPC administrativa.
- Owner/Admin sem motivo não consegue remover.
- Owner/Admin com motivo consegue marcar remoção lógica uma única vez.
- Motivo e actor ficam auditáveis e não podem ser alterados pelo cliente.
- Fotografia removida deixa de ser listada e descarregável para utilizador comum.
- URL assinada prévia expira conforme TTL; URL nova não é emitida para foto removida.
- Apagar visita/ocorrência com fotos não elimina metadados por cascata.
- Histórico da foto permanece consultável.
- Falha entre upload e INSERT é reconciliada sem apagar evidência válida.
- Objectos órfãos são detectáveis sem eliminação automática.

## 8. Decisões em aberto

- Aprovar remoção lógica como regra, em vez de quarentena física imediata.
- Definir quais os papéis Owner/Admin exactos no modelo global e de workspace, confirmando o helper actual.
- Definir retenção por categoria e quem pode aceder a evidência removida.
- Confirmar se visitas/ocorrências passam a arquivo em vez de DELETE.
- Confirmar se a relação de correcção é auto-referencial ou usa tabela própria de versões.

## 9. Limites

Este documento é uma proposta técnica, não uma opinião jurídica, não declara conformidade GDPR e não substitui a validação de segurança. Não foram aplicadas alterações à base de dados, policies, Storage, produção ou utilizadores.

# FKT Compliance — decisões de arquitectura F0 e matriz de testes

**Estado:** proposta para revisão; não constitui aprovação de DDL, alteração de produção ou activação.  
**Data:** 03/12/2026  
**Relaciona-se com:** [issue #433](https://github.com/hubrollbox/fact-knowledge-tool/issues/433) e [modelo de dados](fkt-compliance-data-model.md).

## 1. Objectivo e limites

Este documento fecha recomendações técnicas para as decisões F0 que impedem avançar com segurança para F1. Mantém-se o âmbito aprovado: RGPD (Regulamento (UE) 2016/679) e Lei n.º 58/2019, PME portuguesas, sem incidentes, pedidos de titulares, AIPD ou portal multi-cliente no MVP.

Não aprova:
- migrações, DDL, alterações de grants, policies, Storage ou dados na Supabase;
- inclusão de `compliance` na constraint de módulos ou activação;
- publicação de catálogo jurídico;
- retenções legais ou prazos não confirmados;
- declarações automáticas de conformidade.

## 2. Reconciliação obrigatória: tarefas Core

A auditoria física read-only de 03/12/2026 encontrou `core_tasks` com SELECT concedido a `authenticated`, mas INSERT, UPDATE e DELETE não concedidos (a auditoria também identificou DELETE como concedido; validar a combinação exacta de grants antes de qualquer reutilização). A presença de policies não substitui privilégios SQL.

**Consequência:** não afirmar que o utilizador consegue criar ou actualizar tarefas directamente nesta tabela. Antes de a reutilizar no Compliance, verificar os grants efectivos, as policies, as RPCs e os fluxos de UI no mesmo commit/ambiente. Se o contrato actual não suportar o caso de uso, não alterar o Core global por conveniência: decidir uma RPC Core transversal ou acções específicas Compliance e documentar o impacto nos restantes módulos.

O documento de produto deve manter a distinção entre capacidade conceptual do Core e operação efectivamente autorizada no ambiente auditado.

## 3. Decisões propostas

### D1 — fronteira e identidade

**Decisão proposta:** um workspace continua a ser a fronteira de segurança e colaboração. Reutilizar `workspaces`, `workspace_members` e os helpers de autorização existentes apenas através de operações server-side verificadas.

- Todas as tabelas operacionais Compliance incluem `workspace_id`.
- As relações privadas usam FKs compostas que incluem `workspace_id`.
- Não criar utilizadores, workspaces ou autenticação próprios.
- Não confiar em estado da interface, `user_metadata` ou IDs fornecidos pelo cliente para autorizar operações.

**Condição:** confirmar cada helper e grant no ambiente-alvo e testar com sessões reais antes da activação.

### D2 — papel funcional de avaliador

**Decisão proposta:** não criar um novo papel global do Core nesta fase. Separar:
1. papel de acesso ao workspace (owner/admin/editor/viewer);
2. capacidade funcional de avaliar/validar decisões Compliance.

Matriz inicial recomendada:
- owner: gestão do espaço e dados; pode avaliar, salvo restrição contratual da organização;
- admin: gestão operacional; avaliação apenas se lhe for atribuída a capacidade;
- editor: preparar rascunhos e anexar evidência; não valida avaliações por defeito;
- viewer: leitura autorizada, sem escrita nem decisões;
- Administrador Global: gere catálogo global e activação; não acede por defeito aos dados privados dos clientes nem decide em seu nome.

A capacidade de avaliador deve ser explícita, atribuída a membros do workspace por utilizador autorizado e verificada no servidor. A atribuição, revogação e utilização dessa capacidade devem gerar eventos auditáveis. Não inferir que o cargo profissional de EPD/DPO equivale automaticamente a uma permissão técnica.

**Pendente de decisão de produto:** se o owner é sempre avaliador por defeito ou se todas as avaliações exigem atribuição explícita. A recomendação é atribuição explícita para admin/editor e owner como gestor, sem assumir competência profissional.

### D3 — perfil organizacional e cardinalidade

**Decisão proposta para o MVP:** um perfil organizacional principal por workspace (1:1), com papel no tratamento e campos institucionais mínimos. Esta escolha corresponde ao público PME com uma organização por workspace e evita introduzir já uma estrutura multi-entidade semelhante a um portal de consultoria.

- Não usar o nome do utilizador como nome da entidade.
- Distinguir responsável pelo tratamento, subcontratante e outros papéis apenas quando o modelo funcional e a revisão jurídica os suportarem.
- Não recolher dados pessoais de titulares; contactos institucionais apenas quando necessários.
- Não modelar vários clientes/entidades sob o mesmo workspace no MVP.

**Porta de revisão:** se o piloto exigir duas ou mais pessoas colectivas autónomas no mesmo workspace, rever a cardinalidade antes do DDL. Não resolver esse caso com campos JSON ou duplicação de workspaces sem análise.

### D4 — evidências e Storage

**Decisão proposta:** no primeiro MVP, manter metadados e autorização de evidências no domínio Compliance e usar armazenamento privado próprio do módulo, sem reutilizar buckets legados de outros módulos. Isto é uma decisão de contenção de risco, não uma decisão de abandonar o Core comum.

Contrato mínimo:
- metadados incluem workspace, entidade de domínio associada, autor, data, tipo, nome apresentado, tamanho, MIME validado, checksum e estado;
- objecto privado; sem URL pública nem URL assinada persistida;
- caminho de Storage não é autorização;
- cada leitura, criação, substituição e remoção verifica membership, capacidade, módulo e associação ao registo;
- ligações entre evidência e entidades Compliance são tipadas e protegidas por FKs; evitar FKs polimórficas sem integridade referencial;
- remoção lógica e evento de remoção preservam a referência histórica, de acordo com a política de retenção aprovada.

Não criar ainda um serviço genérico de anexos Core. A futura camada comum deve nascer de requisitos comparados de Works, Inspect, Perito, Lex e Compliance, com API, ownership, autorização e migração definidos. Até lá, a implementação Compliance deve ser isolada e migrável, não acoplada a buckets alheios.

### D5 — histórico e imutabilidade

**Decisão proposta:** manter estado actual para consulta rápida e eventos append-only para decisões e transições relevantes. Snapshots/versionamentos preservam o conteúdo que fundamentou cada avaliação.

Cada evento deve registar, no mínimo:
- workspace e entidade afectada;
- tipo de evento e versão do esquema do payload;
- actor obtido no servidor;
- timestamp do servidor;
- estado anterior e novo, ou referência ao snapshot;
- motivo/fundamento quando a transição o exigir;
- correlação com a operação transaccional.

A imutabilidade tem de ser imposta na base de dados: privilégios mínimos, sem UPDATE/DELETE para os papéis aplicacionais, triggers/rotinas de guarda e escrita transaccional controlada. Uma tabela chamada `audit` ou uma UI sem botão de editar não prova imutabilidade.

O histórico não deve guardar cópias desnecessárias de dados pessoais ou conteúdo integral de ficheiros. Guardar referências, hashes e metadados mínimos quando suficientes.

### D6 — retenção, arquivo e eliminação

**Decisão proposta:** não fixar prazos universais nesta fase. Separar políticas para:
1. dados operacionais e perfis;
2. evidências/documentos;
3. eventos de auditoria e snapshots;
4. exportações geradas;
5. cópias de segurança e registos técnicos.

Antes do DDL, definir por categoria: finalidade, responsável, evento inicial do prazo, regra de arquivo, regra de eliminação/anonimização, excepções de preservação e prova da execução. A política deve ser configurável por workspace apenas dentro de limites aprovados pelo produto e pela revisão jurídica.

Não prometer eliminação imediata de backups nem apagar eventos que tenham de permanecer para demonstrar a própria operação de eliminação. A solução deve documentar os limites técnicos de retenção de backups e o procedimento de expiração.

**Bloqueio:** sem política aprovada, não implementar um botão de eliminação definitiva nem anunciar prazos de conservação padrão.

### D7 — catálogo normativo e revisão

**Decisão proposta:** separar a gestão técnica global da validação jurídica.

Cada versão de fonte/requisito deve identificar:
- fonte oficial e URL;
- jurisdição e instrumento;
- artigo/alínea ou referência exacta;
- identificador/versão e datas relevantes confirmadas;
- tipo de conteúdo: texto legal, orientação oficial, interpretação profissional ou política interna;
- estado editorial;
- autor e revisor identificados, data e âmbito da revisão;
- histórico de substituição/retirada.

Só versões revistas e publicadas podem ser usadas como referência predefinida pelos workspaces. Uma publicação não deve ser interpretada como parecer jurídico nem como prova de aplicabilidade ao cliente.

**Bloqueio:** não semear requisitos interpretativos nem marcar conteúdo como revisto sem profissional qualificado identificado e fontes verificadas. A ferramenta pode registar a revisão, mas não certificar a competência do revisor.

## 4. Matriz de testes de segurança e integridade

Os testes abaixo são critérios de aceitação para F1/F2. Devem existir como testes automatizados (pgTAP sempre que aplicável) e, para autenticação/Storage, testes de integração com JWTs e objectos reais em ambiente de teste. Não são considerados concluídos por mera existência do ficheiro de teste.

| ID | Cenário | Resultado obrigatório |
|---|---|---|
| SEC-01 | Utilizador do workspace A consulta registos de B | Zero linhas e sem metadados laterais que revelem existência |
| SEC-02 | Utilizador autenticado sem membership tenta consultar A | Negado |
| SEC-03 | Viewer tenta INSERT/UPDATE/DELETE e RPC de decisão | Negado |
| SEC-04 | Editor tenta publicar catálogo ou validar avaliação sem capacidade | Negado |
| SEC-05 | Admin sem capacidade de avaliador tenta decidir | Negado |
| SEC-06 | Membro com capacidade de avaliador faz avaliação permitida | Aceite; actor e timestamp são atribuídos pelo servidor |
| SEC-07 | Cliente altera `workspace_id` ou ID de entidade-pai para registo de B | Negado por autorização e integridade referencial |
| SEC-08 | Utilizador tenta alterar `workspace_id` após criação | Negado |
| SEC-09 | Utilizador chama RPC com actor/user_id de terceiro | Ignorado ou recusado; identidade deriva da sessão autenticada |
| SEC-10 | Requisito aponta para versão normativa não publicada/retirada | Recusado para novas avaliações, preservando referências históricas |
| SEC-11 | Aplicabilidade `not_applicable` sem fundamento | Recusado |
| SEC-12 | Avaliação `conformant` com aplicabilidade pendente ou sem fundamento exigido | Recusado |
| SEC-13 | Nova avaliação substitui ou apaga a anterior | Recusado; cria novo snapshot/evento |
| SEC-14 | Utilizador com caminho de Storage conhecido, mas sem autorização | Leitura e escrita negadas |
| SEC-15 | Utilizador de A tenta associar evidência de B | Negado |
| SEC-16 | Link assinado expirado ou revogado é reutilizado | Acesso negado após expiração/revogação, segundo o comportamento documentado |
| SEC-17 | Membership é revogada e o utilizador repete pedido/API/Storage | Acesso negado em pedidos subsequentes |
| SEC-18 | Utilizador não autenticado tenta qualquer RPC privada | Negado |
| SEC-19 | Utilizador comum tenta activar Compliance | Negado, sem alteração de estado |
| SEC-20 | Administrador Global activa módulo por operação autorizada | Aceite uma vez; repetição idempotente; evento append-only |
| SEC-21 | Owner/admin/editor/viewer tenta publicar fonte global | Negado |
| SEC-22 | Tentativa de UPDATE/DELETE directo a eventos/snapshots | Negada para papéis aplicacionais |
| SEC-23 | RPC falha a meio da operação | Rollback integral; sem estado parcial ou evento órfão |
| SEC-24 | Exportação é gerada e depois os dados de origem mudam | Exportação anterior mantém âmbito, versão, data e checksum reproduzíveis |
| SEC-25 | Remoção/expiração de evidência | Evento preservado; objecto tratado segundo política de retenção aprovada |
| SEC-26 | Duas operações concorrentes alteram a mesma avaliação/acção | Sem perda silenciosa; conflito/transição serializada e auditada |

### Regras de execução

- Executar testes com pelo menos dois workspaces e contas separadas por papel.
- Testar SQL directo, RPC, API e Storage; não testar apenas a interface.
- Testar grants e policies em conjunto: ambos condicionam o acesso.
- Incluir testes de regressão para cada correção de RLS/Storage.
- Guardar no CI o resultado, commit, ambiente e versão do schema.
- Distinguir: teste escrito, teste executado com sucesso, teste manual autenticado e teste ainda não realizado.
- Nenhum teste deve usar dados pessoais reais de clientes.

## 5. Portas de saída F0

F0 só pode ser considerada fechada quando existirem evidências documentadas para todos os pontos:

- [ ] D1–D7 revistos e decisões de produto pendentes resolvidas.
- [ ] Modelo ERD com cardinalidades, chaves e relações tipadas.
- [ ] Contrato de evidências e Storage aprovado.
- [ ] Política de retenção por categoria aprovada.
- [ ] Matriz final de permissões e capacidade de avaliador aprovada.
- [ ] Catálogo inicial de requisitos preparado com fontes oficiais e revisão profissional identificada.
- [ ] Matriz SEC-01 a SEC-26 mapeada para testes automatizados/manuais e critérios de CI.
- [ ] Diferenças entre Product Brief, modelo de dados, grants reais e código reconciliadas.
- [ ] Plano de migração aditiva e rollback revisto; ainda sem execução remota.

## 6. Sequência após F0

1. Rever este documento e o modelo de dados em conjunto.
2. Desenhar ERD e dicionário físico sem executar SQL remoto.
3. Preparar migrações locais e testes pgTAP em ambiente isolado.
4. Validar RLS/grants/Storage com testes automatizados.
5. Rever as RPCs e transacções.
6. Só depois de aprovação específica, planear publicação na única Supabase autorizada.
7. Activação continua reservada ao Administrador Global e separada da publicação de código.

**Estado final:** F0 permanece em curso. Este documento é uma proposta técnica; não aprova DDL, deploy, alterações Supabase, catálogo jurídico publicado ou activação do FKT Compliance.

# FKT Compliance — decisões de arquitectura F0 e matriz de testes

> **Nota de contexto (07-12-2026):** Este documento contém decisões históricas de desenho. Todas as referências a `admin` como papel Core de workspace estão supersedidas pela issue #576. O modelo actual distingue o Administrador Global único dos papéis de workspace Owner, Editor e Viewer. Não há correspondência automática entre o antigo `admin` e qualquer papel actual; as capacidades funcionais de avaliação Compliance têm de ser atribuídas explicitamente e verificadas no servidor. As linhas antigas com `admin` não são uma matriz de autorização activa.


**Estado:** decisões técnicas F0 aprovadas pelo responsável do produto em 03/12/2026; F1 pode avançar em ambiente local/CI. Não constitui aprovação de DDL remoto, deploy, publicação jurídica ou activação.  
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

A leitura inicial de 03/12/2026 verificou SELECT e DELETE ao nível da tabela, mas não encontrou INSERT/UPDATE ao mesmo nível. A reconciliação posterior documentada na issue [#456](https://github.com/hubrollbox/fact-knowledge-tool/issues/456) confirmou privilégios de INSERT/UPDATE apenas nas colunas operacionais previstas, intencionais e suficientes para o fluxo actual. A ausência de grants ao nível da tabela não é, por si só, um defeito.

**Consequência:** preservar os grants por coluna existentes. Não alargar INSERT/UPDATE nem usar `core_tasks` como fonte de verdade das acções Compliance. A reutilização futura para tarefas simples depende do contrato Core, da autorização por workspace e da validação de módulo activo; o histórico e as transições Compliance permanecem no domínio próprio.

A auditoria posterior corrige a interpretação inicial dos privilégios.

## 3. Decisões aprovadas

As decisões D1–D7 abaixo ficam aprovadas como orientação técnica do MVP. Onde a decisão depende de revisão jurídica, política organizacional ou validação de segurança, essa dependência mantém-se como porta de saída antes de dados reais/piloto. A aprovação não transforma hipóteses em requisitos legais.

### D1 — fronteira e identidade

**Decisão aprovada:** um workspace continua a ser a fronteira de segurança e colaboração. Reutilizar `workspaces`, `workspace_members` e os helpers de autorização existentes apenas através de operações server-side verificadas.

- Todas as tabelas operacionais Compliance incluem `workspace_id`.
- As relações privadas usam FKs compostas que incluem `workspace_id`.
- Não criar utilizadores, workspaces ou autenticação próprios.
- Não confiar em estado da interface, `user_metadata` ou IDs fornecidos pelo cliente para autorizar operações.

**Condição:** confirmar cada helper e grant no ambiente-alvo e testar com sessões reais antes da activação.

### D2 — papel funcional de avaliador

**Decisão aprovada:** não criar um novo papel global do Core nesta fase. Separar:
1. papel de acesso ao workspace (owner/editor/viewer);
2. capacidade funcional de avaliar/validar decisões Compliance.

Matriz inicial recomendada:
- owner: gestão do espaço e dados; pode avaliar, salvo restrição contratual da organização;
- admin: gestão operacional; avaliação apenas se lhe for atribuída a capacidade;
- editor: preparar rascunhos e anexar evidência; não valida avaliações por defeito;
- viewer: leitura autorizada, sem escrita nem decisões;
- Administrador Global: gere catálogo global e activação; não acede por defeito aos dados privados dos clientes nem decide em seu nome.

A capacidade de avaliador deve ser explícita, atribuída a membros do workspace por utilizador autorizado e verificada no servidor. A atribuição, revogação e utilização dessa capacidade devem gerar eventos auditáveis. Não inferir que o cargo profissional de EPD/DPO equivale automaticamente a uma permissão técnica.

**Decisão aprovada:** nenhum papel de workspace recebe capacidade de avaliador implicitamente. Owner, admin ou editor só pode validar quando a capacidade funcional lhe for atribuída explicitamente. A atribuição não certifica competência profissional; essa qualificação é uma responsabilidade organizacional.

### D3 — perfil organizacional e cardinalidade

**Decisão aprovada para o MVP:** um perfil organizacional principal por workspace (1:1), com papel no tratamento e campos institucionais mínimos. Esta escolha corresponde ao público PME com uma organização por workspace e evita introduzir já uma estrutura multi-entidade semelhante a um portal de consultoria.

- Não usar o nome do utilizador como nome da entidade.
- Distinguir responsável pelo tratamento, subcontratante e outros papéis apenas quando o modelo funcional e a revisão jurídica os suportarem.
- Não recolher dados pessoais de titulares; contactos institucionais apenas quando necessários.
- Não modelar vários clientes/entidades sob o mesmo workspace no MVP.

**Porta de revisão:** se o piloto exigir duas ou mais pessoas colectivas autónomas no mesmo workspace, rever a cardinalidade antes do DDL. Não resolver esse caso com campos JSON ou duplicação de workspaces sem análise.

### D4 — evidências e Storage

**Decisão aprovada:** no primeiro MVP, manter metadados e autorização de evidências no domínio Compliance e usar armazenamento privado próprio do módulo, sem reutilizar buckets legados de outros módulos. Isto é uma decisão de contenção de risco, não uma decisão de abandonar o Core comum.

Contrato mínimo:
- metadados incluem workspace, entidade de domínio associada, autor, data, tipo, nome apresentado, tamanho, MIME validado, checksum e estado;
- objecto privado; sem URL pública nem URL assinada persistida;
- caminho de Storage não é autorização;
- cada leitura, criação, substituição e remoção verifica membership, capacidade, módulo e associação ao registo;
- ligações entre evidência e entidades Compliance são tipadas e protegidas por FKs; evitar FKs polimórficas sem integridade referencial;
- remoção lógica e evento de remoção preservam a referência histórica, de acordo com a política de retenção aprovada.

Não criar ainda um serviço genérico de anexos Core. A futura camada comum deve nascer de requisitos comparados de Works, Inspect, Perito, Lex e Compliance, com API, ownership, autorização e migração definidos. Até lá, a implementação Compliance deve ser isolada e migrável, não acoplada a buckets alheios.

### D5 — histórico e imutabilidade

**Decisão aprovada:** manter estado actual para consulta rápida e eventos append-only para decisões e transições relevantes. Snapshots/versionamentos preservam o conteúdo que fundamentou cada avaliação.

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

**Decisão aprovada:** não fixar prazos universais nesta fase. Separar políticas para:
1. dados operacionais e perfis;
2. evidências/documentos;
3. eventos de auditoria e snapshots;
4. exportações geradas;
5. cópias de segurança e registos técnicos.

Antes do DDL, definir por categoria: finalidade, responsável, evento inicial do prazo, regra de arquivo, regra de eliminação/anonimização, excepções de preservação e prova da execução. A política deve ser configurável por workspace apenas dentro de limites aprovados pelo produto e pela revisão jurídica.

Não prometer eliminação imediata de backups nem apagar eventos que tenham de permanecer para demonstrar a própria operação de eliminação. A solução deve documentar os limites técnicos de retenção de backups e o procedimento de expiração.

**Decisão aprovada:** não definir prazos universais nem executar eliminação automática no MVP inicial. Não disponibilizar eliminação definitiva de evidências, snapshots ou eventos. Antes de recolher dados reais ou iniciar piloto, aprovar uma política por categoria, finalidade e base jurídica, incluindo retenção de backups. A ausência de prazo definido não autoriza conservação ilimitada; é uma dependência de conformidade que permanece aberta.

### D7 — catálogo normativo e revisão

**Decisão aprovada:** separar a gestão técnica global da validação jurídica.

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

- [x] D1–D7 aprovados como decisões técnicas do MVP; dependências legais e de operação permanecem registadas.
- [ ] Modelo ERD com cardinalidades, chaves e relações tipadas.
- [x] Contrato de evidências e Storage aprovado como arquitectura de referência; detalhes de pipeline, limites e segurança dependem de auditoria antes de implementação.
- [ ] Política de retenção por categoria aprovada.
- [x] Matriz de permissões e capacidade de avaliador aprovada.
- [ ] Catálogo inicial de requisitos preparado com fontes oficiais e revisão profissional identificada.
- [ ] Matriz SEC-01 a SEC-26 mapeada para testes automatizados/manuais e critérios de CI.
- [x] Diferenças conhecidas entre Product Brief, modelo de dados, grants reais e código reconciliadas; cada grant/helper continua sujeito a confirmação no ambiente de teste.
- [ ] Plano de migração aditiva e rollback revisto; ainda sem execução remota.

## 6. Sequência após F0

1. Rever este documento e o modelo de dados em conjunto.
2. Desenhar ERD e dicionário físico sem executar SQL remoto.
3. Preparar migrações locais e testes pgTAP em ambiente isolado.
4. Validar RLS/grants/Storage com testes automatizados.
5. Rever as RPCs e transacções.
6. Só depois de aprovação específica, planear publicação na única Supabase autorizada.
7. Activação continua reservada ao Administrador Global e separada da publicação de código.

**Estado final — 03/12/2026:** F0 de arquitectura está aprovado para avançar para F1 local/CI. Não se considera concluída a validação jurídica do catálogo, a política de retenção para dados reais, a auditoria final do pipeline de ficheiros nem a execução dos testes de integração com sessões/Storage reais. Estes pontos são portas obrigatórias antes do piloto. Continuam proibidos, sem autorização específica, DDL/migrações na Supabase remota, deploy, publicação do catálogo normativo e activação do módulo.


## 7. Registo de autorização — 03/12/2026

O responsável do produto autorizou expressamente a adopção das decisões técnicas D1–D7 descritas nesta versão e o avanço para implementação F1 em ambiente local/CI, mantendo bloqueadas as operações na Supabase remota até reconciliação do histórico de migrações e autorização específica. Esta autorização não inclui merge da PR #455, deploy, activação de Compliance, publicação de conteúdo jurídico nem utilização de dados reais.

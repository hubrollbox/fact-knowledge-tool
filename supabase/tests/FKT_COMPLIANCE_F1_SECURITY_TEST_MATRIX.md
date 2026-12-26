# FKT Compliance F1 — matriz de testes de segurança SEC-01 a SEC-26

**Estado:** execução parcial em CI (26/12/2026); não constitui aprovação SEC-01 a SEC-26.  
**Objectivo:** transformar os requisitos RLS/RPC/Storage em casos positivos e negativos verificáveis antes de piloto.


## Estado de execução — 26/12/2026

O ficheiro `fkt_compliance_f1_authorization.test.sql` cobre parcialmente os seguintes cenários, com fixtures locais e JWTs simulados pelo contexto PostgreSQL:

- Leitura isolada por workspace para Owner, Editor e Viewer; leitura negada a utilizador externo (cobertura parcial SEC-03 a SEC-06 e SEC-08).
- Criação de tratamento por Owner/Editor e recusa de Viewer/utilizador externo (parte de SEC-09 e SEC-11; não testa operações reservadas a avaliador).
- Recusa de escrita quando o módulo está inactivo (parte de SEC-13; o comportamento de SELECT com módulo inactivo continua por decidir/testar).
- Recusa, pela RPC, de alteração de tratamento de outro workspace (parte de SEC-14/SEC-17; não substitui testes directos das FKs compostas).
- Trigger de revisões rejeita UPDATE e DELETE (parte de SEC-19).

**Execução:** CI `51952868201` passou; o passo pgTAP da execução Database Tests `51952868157` passou no commit `33d2fd85352a071cf8aad4a8f3ae72f2c20745da`. A execução global ainda estava a concluir verificações de concorrência de outros módulos. Os restantes cenários continuam pendentes; não declarar 26/26.

## Fixtures obrigatórias

- Workspace A e Workspace B, ambos com Compliance activo.
- Workspace C sem Compliance activo.
- Utilizadores: owner A, editor A, viewer A, membro removido A, owner B e utilizador sem workspace.
- Um conjunto mínimo de tratamentos, partes, controlos, revisões e evidências por workspace.
- Dados de teste fictícios, sem informação pessoal real.
- Executar com JWTs reais de cada papel em ambiente local/CI, não com service_role para simular utilizadores.

## Matriz

| ID | Área | Cenário | Resultado esperado |
|---|---|---|---|
| SEC-01 | Auth | Pedido sem sessão | Negado; nenhuma linha ou metadado exposto |
| SEC-02 | Auth | `anon` tenta SELECT/INSERT/UPDATE/DELETE | Negado por grants/RLS |
| SEC-03 | Workspace | Owner A lê registos A | Permitido |
| SEC-04 | Workspace | Owner A lê registos B | Zero linhas/negado |
| SEC-05 | Workspace | Editor A lê registos B | Zero linhas/negado |
| SEC-06 | Workspace | Viewer A lê registos A | Permitido |
| SEC-07 | Workspace | Utilizador removido tenta ler A | Negado após remoção efectiva |
| SEC-08 | Workspace | Utilizador sem membership tenta invocar RPC com UUID de A | Negado |
| SEC-09 | Role | Viewer tenta criar/alterar tratamento | Negado |
| SEC-10 | Role | Editor tenta operação reservada a owner/admin | Negado |
| SEC-11 | Role | Owner executa operação permitida no próprio workspace | Permitido e auditado quando aplicável |
| SEC-12 | Module | Compliance inactivo: SELECT de dados operacionais | Comportamento conforme política aprovada, sem exposição indevida |
| SEC-13 | Module | Compliance inactivo: INSERT/UPDATE/RPC de escrita | Negado |
| SEC-14 | FK | Registo A referencia parte/control B | Rejeitado por FK composta |
| SEC-15 | FK | Revisão A referencia tratamento B | Rejeitado por FK composta |
| SEC-16 | RPC | Cliente tenta definir `created_by`/actor de terceiro | Ignorado ou rejeitado; actor vem de `auth.uid()` |
| SEC-17 | RPC | Cliente tenta fornecer workspace diferente do contexto autorizado | Negado |
| SEC-18 | RPC | Parâmetros inválidos, estados desconhecidos ou texto acima do limite | Rejeitados com erro controlado |
| SEC-19 | History | Tentativa de UPDATE/DELETE a revisão publicada | Negada; nova revisão/aditamento é o caminho permitido |
| SEC-20 | History | Duas alterações concorrentes ao mesmo agregado | Sem perda silenciosa; concorrência detectada/serializada |
| SEC-21 | Storage | Upload para workspace B por utilizador A | Negado |
| SEC-22 | Storage | Leitura de objecto sem linha de evidência registada | Negada |
| SEC-23 | Storage | Leitura de evidência A por membro B | Negada |
| SEC-24 | Storage | MIME, extensão ou tamanho não permitido | Rejeitado; não cria evidência registada |
| SEC-25 | Storage | Falha entre upload e registo / limpeza | Objecto não fica publicamente acessível; recuperação/limpeza auditável |
| SEC-26 | Grants | EXECUTE de RPC privilegiada por `anon`/PUBLIC e acesso directo às tabelas | Negado; só grants explícitos mínimos a `authenticated` para leitura e RPCs aprovadas |

## Regras de execução

1. Cada teste deve correr numa transacção isolada e fazer rollback das fixtures.
2. Testes de RLS devem usar `SET LOCAL ROLE authenticated` e claims JWT coerentes com o ambiente de teste; nunca substituir o teste de sessão por `service_role`.
3. Testes de Storage devem testar as policies reais do schema `storage` e os caminhos gerados pela aplicação.
4. Testes de RPC devem confirmar efeitos laterais e ausência de alterações parciais em caso de erro.
5. Cada teste deve falhar se a tabela/função/policy esperada não existir; não converter ausência de implementação em teste verde.
6. Os casos SEC-12 e SEC-13 dependem da política final para histórico quando o módulo é desactivado; não fechar até essa regra estar decidida.
7. SEC-24/25 dependem do mecanismo efectivo de validação de conteúdo/checksum e do processo de limpeza.

## Critério de aprovação

- 26/26 testes passam no ambiente local/CI.
- Nenhum teste de isolamento é ignorado ou marcado como sucesso por falta de tabela.
- Migrações e testes correm a partir de uma base limpa, e também contra a sequência completa de migrations do projecto.
- Evidência CI ligada ao commit exacto da migração F1.
- Revisão independente das policies e RPCs antes de qualquer activação.

**Não executar estes testes contra a Supabase de produção.**

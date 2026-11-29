# FKT Inspect — ciclo de vida dos planos HACCP

## Estado e âmbito

Esta documentação descreve o fluxo introduzido pela migração
`20261129113609_fkt_inspect_haccp_review_publication.sql` e pela interface
`InspectHaccpPlanEditor`.

A interface foi integrada pela PR #206 e a correcção da bateria pgTAP pela PR #207. A migração foi aplicada à BD de produção e a presença das RPCs, tabela de eventos, RLS e privilégios foi verificada. O Inspect continua sem disponibilidade comercial até concluir os restantes fluxos e o piloto.

## 1. Preparação do plano

Cada plano pertence a uma organização Inspect e a um estabelecimento. A criação
do plano e da primeira versão é feita através de
`public.inspect_create_haccp_plan`, numa única transação, evitando deixar um
plano sem versão inicial.

A versão inicial fica em `draft`. Enquanto estiver neste estado, gerente ou
responsável HACCP podem preparar e editar:

- processos e etapas;
- perigos por etapa, categoria e avaliação do risco;
- medidas de controlo e respetivos responsáveis;
- parâmetros, operadores, valores, unidades, classificação, fonte, versão da
  fonte e aplicabilidade;
- âmbito, nota e dados de vigência da versão.

A aplicação não preenche limites, temperaturas, frequências ou outros critérios
técnicos universais. A identificação, fundamentação e validação dos parâmetros
são responsabilidade dos profissionais competentes para o estabelecimento e
processo concretos.

## 2. Submissão para revisão

A operação `public.inspect_submit_haccp_version` chama a função privada
`private.inspect_submit_haccp_version`. A função verifica no servidor:

1. autenticação e papel ativo de gerente ou responsável HACCP;
2. âmbito e atividade do plano;
3. existência de processos e etapas;
4. existência de perigos e avaliação fundamentada, sem decisões pendentes;
5. associação de medidas de controlo a todos os perigos;
6. identificação da função responsável e do método de verificação;
7. fonte dos parâmetros, unidade para valores numéricos e versão da fonte
   quando a classificação é legal ou orientação;
8. existência de parâmetros para medidas classificadas como PCC.

Se as condições forem satisfeitas, a versão transita de `draft` para
`in_review`. A alteração de estado e a criação do evento de auditoria
`submitted_for_review` ocorrem na mesma transação.

A partir da submissão, os registos de conteúdo deixam de poder ser alterados.

## 3. Aprovação e publicação

A operação `public.inspect_approve_publish_haccp_version` executa num único
fluxo transacional:

- confirma que a versão está em revisão;
- confirma que o aprovador tem papel ativo de gerente ou responsável HACCP;
- impede que o preparador ou o autor da submissão aprove a mesma versão;
- exige uma data de início de vigência;
- constrói um snapshot JSON do plano e do conteúdo da versão;
- calcula o hash SHA-256 do snapshot;
- regista a aprovação, a publicação e, quando aplicável, a substituição da
  versão publicada anterior;
- atualiza o estado do plano.

A sequência de estados é:

`draft → in_review → approved → published`

O estado `approved` é transitório dentro da transação de aprovação/publicação;
não é apresentado como uma etapa manual separada. Se qualquer operação falhar,
a transação é revertida e a versão publicada anteriormente mantém-se.

## 4. Histórico e imutabilidade

A tabela `inspect_haccp_version_events` conserva eventos append-only com:

- organização, estabelecimento, plano e versão;
- tipo de evento e estados de origem/destino;
- utilizador responsável e instante do servidor;
- hash do snapshot, quando aplicável;
- nota do evento.

Os eventos são consultáveis por utilizadores com acesso ao estabelecimento,
mas não podem ser inseridos, alterados ou eliminados directamente pelo cliente.

Uma versão publicada não é reescrita. A criação de uma versão seguinte usa
`public.inspect_create_haccp_version`, que:

- bloqueia a linha do plano para serializar a numeração;
- impede ciclos de rascunho/revisão sobrepostos;
- cria a versão seguinte em rascunho;
- copia processos, etapas, perigos, medidas e parâmetros da versão publicada
  anterior, preservando as relações entre os registos.

Quando a nova versão é publicada, a anterior passa a `superseded`, na mesma
transação. O histórico e o snapshot anterior são preservados.

## 5. Segurança

- RLS e privilégios SQL continuam a ser a fronteira efectiva de autorização.
- As funções públicas são wrappers `SECURITY INVOKER`; as operações privadas
  executam a lógica transacional com `SECURITY DEFINER` e `search_path` vazio.
- As funções privadas usam nomes de esquema explícitos.
- O trigger da versão bloqueia promoção directa de estado e alterações directas
  a identidade, aprovação, submissão, snapshot e hash.
- O conteúdo fica bloqueado fora do estado `draft`.
- O histórico não concede escrita directa ao papel `authenticated`.
- A separação entre preparador/submissor e aprovador é verificada no servidor,
  não apenas na interface.

## 6. Limites conhecidos

Este fluxo fornece versionamento, rastreabilidade e controlo de aprovação. Não
constitui certificação HACCP, validação legal do plano, auditoria oficial ou
garantia de conformidade do estabelecimento. A aprovação no FKT regista uma
decisão interna de utilizador autorizado; não substitui a avaliação técnica,
a responsabilidade do operador alimentar ou a intervenção de autoridade
competente quando legalmente exigida.

Os campos de validador externo registam informação declarada; não verificam
automaticamente identidade, qualificações ou acreditação.

## 7. Validação e disponibilização

A PR #206 acrescenta testes pgTAP para criação atómica, submissão, separação de
funções, snapshot/hash, imutabilidade, clonagem de versão e substituição da
versão publicada anterior.

A migração foi aplicada à Supabase de produção em 29/11/2026, depois das migrações prerequisite. A versão remota ficou registada como `20261129113609`. A migração seguinte `20261129120000_fkt_inspect_daily_monitoring.sql` pertence à primeira fatia de monitorização e permanece em revisão na PR #208.

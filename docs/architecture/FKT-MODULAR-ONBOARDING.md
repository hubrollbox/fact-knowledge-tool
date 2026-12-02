# FKT — Registo, acesso e onboarding modular

## Estado verificado em 29-11-2026

Auditoria do código em `main` e leitura da base Supabase de produção.

- O registo recolhe apenas email e palavra-passe.
- A confirmação de email usa a raiz da aplicação como destino.
- O login e o redireccionamento de utilizador autenticado apontam para `/dashboard`.
- `ProtectedRoute` encaminha utilizadores sem workspace para `/configuracao-inicial`.
- A configuração inicial recolhe o nome do workspace e um módulo; não recolhe dados operacionais do módulo.
- `useModuloActivo` lê e altera `workspaces.modulo`.
- `workspaces.modulo` funciona actualmente como módulo activo e como única indicação de módulo associado ao workspace.
- A base de dados não contém tabelas `profiles`, `workspace_modules`, `workspace_module_settings` ou `onboarding_progress`.
- A constraint actual de `workspaces.modulo` permite `juridico`, `canil`, `dev` (legado), `perito`, `obras` e `inspect`; o tipo TypeScript não inclui `inspect`.
- A base consultada contém 2 contas Auth, 1 workspace, 1 membro e 1 workspace com `modulo = obras`.
- A tabela `workspaces` tem índice único em `user_id`, coerente com a regra actual de um workspace principal por proprietário.
- As políticas RLS existentes de `workspaces` e `workspace_members` usam funções de autorização no schema privado.

## Princípios de arquitectura

1. Uma identidade Auth por pessoa.
2. Um workspace principal por conta, mantendo a regra e os dados existentes.
3. Os módulos são activados ao nível do workspace.
4. Cada utilizador escolhe o módulo em que está a trabalhar; essa escolha não deve alterar a escolha dos restantes membros.
5. A configuração operacional é específica do módulo e pertence ao workspace, não à conta pessoal.
6. A mudança de módulo não elimina nem substitui configurações ou dados de outros módulos.
7. O onboarding pode ser interrompido e retomado.
8. Um passo opcional não bloqueia o acesso ao que já está configurado.
9. As permissões são verificadas no servidor/base de dados; nunca confiar em metadados editáveis pelo utilizador para conceder acesso.
10. A migração é aditiva. Não apagar nem renomear `workspaces.modulo` nesta fase.

## Modelo de dados proposto

### Manter

- `auth.users`: identidade e autenticação.
- `workspaces`: workspace principal e proprietário.
- `workspace_members`: associação de membros e papéis.
- Todas as tabelas operacionais actuais dos módulos.

### Acrescentar

- `workspace_modules`: módulos activados por workspace, com estado, data de activação e actor. Chave única por workspace e módulo.
- `user_workspace_preferences`: módulo activo/preferido por utilizador dentro do workspace. Chave única por utilizador e workspace. O módulo escolhido tem obrigatoriamente de estar activado em `workspace_modules`.
- `workspace_module_onboarding`: estado de configuração por workspace e módulo (estado, etapa actual, conclusão e datas). Não guardar aqui dados operacionais.
- Configurações específicas devem ficar em tabelas relacionais do módulo quando o domínio o exigir. Não introduzir um JSON genérico como substituto de um modelo de domínio.

Não criar já uma tabela `profiles`: o código e a auditoria não demonstraram ainda campos de perfil que justifiquem duplicar dados de Auth. Criá-la apenas quando existir um requisito funcional concreto (por exemplo, nome de apresentação ou preferências pessoais persistentes).

## Compatibilidade e migração

1. Criar as novas tabelas com RLS e constraints, sem alterar as tabelas operacionais.
2. Popular `workspace_modules` a partir do valor actual de `workspaces.modulo`, preservando o módulo existente.
3. Inicializar a preferência do proprietário com o módulo actual; os membros sem preferência usam o módulo activo legado como fallback até escolherem um módulo.
4. Manter `workspaces.modulo` durante a transição para compatibilidade com código antigo. Não o tornar fonte de verdade depois da migração dos consumidores.
5. Só remover a dependência antiga numa migração posterior, depois de pesquisa global no código, validação de dados e testes.
6. Não criar projectos nem branches Supabase. Trabalhar na base de dados existente e entregar migrações versionadas no repositório.

## Fluxo de acesso pretendido

1. O utilizador inicia o registo a partir do FKT ou de uma página de módulo.
2. A aplicação preserva o destino pretendido e o módulo de origem através do fluxo de confirmação de email.
3. Após confirmação, retoma o onboarding em vez de perder o contexto na landing page.
4. O utilizador autentica-se.
5. Sem workspace: cria o workspace principal e é associado como proprietário.
6. Escolhe um módulo que esteja disponível para activação; a activação é registada no workspace.
7. Executa a configuração específica desse módulo, com progresso guardado.
8. Quando os requisitos mínimos estiverem cumpridos, entra no módulo. Pode regressar mais tarde a passos não obrigatórios.
9. Num login posterior, retoma a etapa obrigatória pendente ou segue para o último módulo escolhido, desde que continue activado.

## Requisitos específicos por módulo

Os passos exactos devem ser definidos com base nas tabelas e fluxos reais de cada módulo. Não presumir que todos exigem o mesmo tipo de organização nem criar formulários fictícios.

- Works: identificar os dados mínimos exigidos para criar a primeira obra e associar o workspace.
- Inspect: aproveitar a configuração já existente de organização, perfil (consultant/operator/hybrid), clientes e estabelecimentos; evitar duplicar esses registos no onboarding Core.
- Lex, Vet e Perito: definir o onboarding quando os respectivos fluxos funcionais e modelos de dados estiverem prontos. Não apresentar funcionalidades em preparação como disponíveis.

## Critérios de aceitação

- Registo novo, com e sem confirmação de email.
- Registo iniciado a partir de uma página de módulo preserva o destino.
- Login normal respeita o módulo activo/preferido e retoma onboarding obrigatório.
- Utilizador sem workspace é encaminhado para criação do workspace.
- Membro convidado entra no workspace a que foi associado e não cria outro.
- Um membro pode escolher outro módulo activo sem alterar a preferência dos restantes.
- Um módulo não activado não pode ser aberto por URL directa nem através de chamadas à API.
- Configuração e dados de um módulo permanecem intactos ao mudar para outro.
- Utilizadores e workspaces existentes continuam a funcionar durante a migração.
- RLS, constraints e permissões são testadas para owner, admin, editor, viewer e utilizador sem associação.

## Sequência de implementação

1. Fechar este modelo e confirmar os fluxos/tabelas de onboarding por módulo.
2. Criar migração aditiva com backfill e RLS.
3. Implementar camada de leitura/escrita de módulos activados e preferências.
4. Corrigir registo, callback de confirmação, login e redireccionamentos.
5. Implementar onboarding Core e progresso retomável.
6. Implementar onboarding específico com base nos modelos reais de cada módulo.
7. Testar permissões e regressões; só então planear a remoção da dependência de `workspaces.modulo`.

## Estado de implementação — 29-11-2026

Já foram aplicadas na base Supabase existente as migrações aditivas para:

- Criar `workspace_modules`, `user_workspace_preferences` e `workspace_module_onboarding`.
- Migrar o módulo legado de cada workspace e inicializar preferências dos membros existentes.
- Activar RLS e políticas por papel nas três tabelas.
- Impedir, por trigger, a selecção de módulos inactivos.
- Criar workspace, activar o primeiro módulo e iniciar onboarding numa operação transaccional.
- Activar/seleccionar um módulo e actualizar a preferência individual numa operação transaccional, com RPCs SECURITY INVOKER e controlo de permissões por RLS.
- Concluir automaticamente o onboarding do Works quando é criada a primeira obra; o trigger foi testado numa transacção revertida, sem deixar registos de teste.
- Corrigir as permissões de inserção de identificadores explícitos em organizações e estabelecimentos Inspect, mantendo as políticas RLS de proprietário.

O código da branch já lê módulos activos e preferências individuais, usa as novas operações RPC para criar workspace e seleccionar módulo, e preserva o destino pretendido durante login, registo e confirmação de email. Os tipos TypeScript foram regenerados a partir do projecto Supabase.

**Limites ainda por fechar:** Works é o único módulo actualmente disponível para nova activação; o onboarding operacional ainda não é acompanhado até à criação do primeiro registo; o fluxo de confirmação de email e a allowlist de URLs ainda precisam de teste funcional; a coluna legada `workspaces.modulo` continua em uso por compatibilidade. O workflow CI de aplicação concluiu com sucesso (instalação limpa, build e testes). A bateria pgTAP identificou falta de privilégio de INSERT na coluna `id` de `inspect_establishments`; a migração aditiva `allow_inspect_establishment_id_insert` foi aplicada na base existente. Na execução seguinte, o teste de monitorização falhou porque o controlo referenciava o UUID do estabelecimento em vez do UUID da área. A fixture foi corrigida para criar a área com ID explícito e referenciar esse ID. A repetição da bateria SQL está pendente. O check Vercel falhou por limite de builds da conta, não por um erro de compilação identificado.

Esta implementação está numa pull request Draft e não foi integrada em `main`.


## FKT Perito — estado de preparação

O slug funcional previsto é `perito`. O módulo começa pelas vistorias e inspeções técnicas imobiliárias. O slug `dev` e as tabelas `dev_*` são legados e devem permanecer preservados até existir uma estratégia explícita de arquivo. Não reativar o fluxo antigo de projetos/ADRs como se fosse o FKT Perito. O onboarding específico só deve ser fechado depois de existir o modelo de dados e os fluxos operacionais de processos, imóveis, vistorias, anomalias, evidências e relatórios.

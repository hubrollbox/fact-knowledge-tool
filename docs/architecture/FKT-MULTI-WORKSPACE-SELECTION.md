# Selecção do workspace activo no FKT Core

## Decisão

Uma conta pode ser proprietária de um workspace e, adicionalmente, ter memberships em outros workspaces. A tabela `workspace_members` mantém a cardinalidade actual, com unicidade por `(workspace_id, user_id)`. Não é adicionada uma constraint global sobre `user_id`.

O utilizador trabalha num workspace de cada vez. O workspace activo é um contexto explícito da sessão/conta, não uma autorização: cada consulta continua sujeita às políticas RLS e às permissões do workspace seleccionado.

## Resolução inicial

1. Se existir uma selecção guardada e o utilizador continuar a ter acesso ao workspace, essa selecção prevalece.
2. Caso contrário, se o utilizador for proprietário de um workspace, esse workspace é o padrão inicial.
3. Caso contrário, se existir exactamente um workspace acessível por membership, esse workspace é seleccionado automaticamente.
4. Se existirem várias memberships e nenhum workspace próprio, não é escolhido um resultado arbitrário: é exigida selecção explícita.
5. Se não existir nenhum workspace acessível, mantém-se o fluxo de criação inicial.

Uma selecção guardada só é aceite depois de o workspace voltar a surgir na lista de workspaces acessíveis devolvida pela base de dados. A perda de acesso invalida a escolha.

## Comportamento da interface

- O primeiro acesso com várias memberships apresenta uma página de escolha.
- Não existe selector de workspace no cabeçalho da aplicação para utilizadores de workspace. A escolha explícita surge no primeiro acesso quando existem várias memberships e nenhum workspace pode ser resolvido automaticamente. O Administrador Global dispõe de selector próprio na consola de Administração Global.
- A escolha é persistida localmente por utilizador e sincronizada entre componentes/abas.
- A escolha explícita invalida as queries dependentes de workspace (módulos, preferências, onboarding e papel).
- A cache offline do Works respeita a mesma selecção; não escolhe a primeira membership por ordem de criação nem reutiliza a cache legada criada por essa regra implícita.

## Segurança

- O identificador guardado no browser nunca é prova de autorização.
- O cliente só aceita IDs que constem da lista devolvida pelas consultas autenticadas.
- RLS continua a ser a fronteira de segurança para leitura e escrita.
- Não são criadas memberships artificiais para utilizadores externos Inspect.
- O contexto «Partilhado comigo» continua separado e depende dos grants Inspect, conforme a issue #172.

## Compatibilidade e limites

- Não é aplicada qualquer migração nem alterada a estrutura remota da base de dados.
- Não são removidas memberships existentes.
- O workspace próprio continua a ser o padrão inicial quando existe.
- A selecção de workspace e a selecção de módulo são conceitos distintos.

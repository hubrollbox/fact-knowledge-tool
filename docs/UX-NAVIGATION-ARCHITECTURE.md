# FKT — Arquitectura de navegação mobile first

Estado: arquitectura de navegação implementada na aplicação; a validação visual final em dispositivos reais continua pendente. Este documento descreve a estrutura observada no código, não substitui a validação de cada percurso.
Âmbito: FKT Core, Works, Inspect, Compliance, Perito, Lex e Vet.
Princípio: simplificar a navegação sem remover funcionalidades nem alterar permissões ou regras de negócio.

## 1. Objectivos

- Dar prioridade à utilização em telemóveis.
- Manter uma lógica de navegação comum em todos os módulos.
- Tornar as tarefas frequentes acessíveis com poucos toques.
- Reduzir opções simultâneas, menus aninhados e duplicação de acessos.
- Preservar a navegação por teclado, acessibilidade e utilização em computador.
- Manter as funcionalidades existentes acessíveis através de uma área «Mais».

## 2. Modelo comum

### Mobile

Barra fixa inferior com três destinos:
1. **Hoje** — FKT Core, rota `/dashboard`.
2. **Campo** — entrada operacional comum, rota `/campo`, que encaminha para a experiência de campo disponível.
3. **Mais** — abre o painel com as restantes áreas transversais e aplicações activas.

A barra respeita a safe area do dispositivo e o conteúdo reserva espaço inferior para não ficar tapado. O destino Campo é comum; se o módulo activo não disponibilizar uma experiência de campo, a rota apresenta a orientação existente, sem inventar funcionalidades.

### Painel «Mais»

Concentra as áreas transversais e as aplicações activas, organizadas pelas mesmas categorias do desktop: Trabalho, Informação, Finanças, Workspace, Aplicações e Conta e suporte. O conteúdo é condicionado pelas permissões e módulos activos.

O painel fecha ao seleccionar um destino, tocar fora ou premir Escape. O foco entra no painel, fica contido durante a navegação por teclado e regressa ao botão de abertura quando fecha.

### Desktop

- Barra lateral única, com as categorias Hoje, Trabalho, Informação, Finanças, Workspace, Aplicações e Conta e suporte.
- Trabalho apresenta a família Agenda, com Tarefas como destino subordinado; Informação reúne Entidades e Produtos e serviços; Projectos e Assuntos mantêm a sua área de organização; Cofre e Tesouraria são serviços transversais do Core.
- Workspace apresenta a gestão da organização e equipa apenas a quem tem permissão.
- Aplicações apresenta apenas os módulos activos no workspace.
- A barra pode ser recolhida; os itens mantêm texto acessível.
- O cabeçalho mantém identificação contextual, pesquisa global e alertas.
- A selecção de workspace surge no cabeçalho quando existem várias opções acessíveis.

## 3. Mapeamento de destinos

- **Hoje:** `/dashboard`.
- **Campo:** `/campo`, entrada comum para a experiência operacional disponível.
- **Mais:** restantes áreas transversais e aplicações activas. Os dashboards e páginas principais dos módulos continuam acessíveis nesta área.
- **Criar:** acção global no cabeçalho; apresenta sempre as operações gerais do Core e acrescenta as operações especializadas dos módulos activos. A visibilidade depende da activação do módulo e a execução continua sujeita às permissões do utilizador.

Não são promovidas a destinos inferiores permanentes páginas de detalhe, criação ou relatórios.

## 4. Regras de comportamento

- «Hoje» regressa sempre ao FKT Core.
- Agenda é uma família recolhível; Tarefas é apresentada como destino subordinado e não como família independente.
- A acção global «Criar» não concede permissões: cada operação continua sujeita à autorização existente.
- Desactivar um módulo retira as respectivas opções especializadas da navegação e de «Criar», sem apagar os dados existentes.
- Os dashboards e páginas principais dos módulos são seleccionados no painel «Mais».
- A navegação activa reflecte dashboards e sub-rotas.
- Não se altera o módulo activo por abrir o painel ou consultar uma opção.
- As rotas protegidas e permissões existentes mantêm-se inalteradas.
- Não existe navegação inferior exclusiva de Works: o padrão é comum aos módulos.
- Não são apresentados atalhos para módulos indisponíveis no workspace.

## 4.1 Menus das aplicações

Os menus apresentam apenas destinos de navegação estáveis. A criação de registos, os detalhes e os relatórios contextuais permanecem nos respectivos fluxos, sem atalhos redundantes no menu.

- **Works:** painel de obras, Fila de acções e Modelos de formulários. «Nova obra» mantém-se como acção no painel.
- **Inspect:** carteira organizada em separadores Clientes, Estabelecimentos e Relações cliente/estabelecimento; Auditorias, Não conformidades, Rastreabilidade, Recepção, Transformação e Campo. HACCP, controlos e higienização são acedidos a partir do estabelecimento correspondente.
- **Lex:** painel de processos. Detalhe e relatório FIRAC são acedidos a partir do processo.
- **Perito:** painel de processos. Vistorias e relatórios permanecem dentro do processo.
- **Vet:** painel dedicado à gestão e consulta de animais, Agenda para entradas, saídas, consultas e cuidados clínicos, e Ninhadas. «Novo animal» e «Nova reserva» são acções do painel, não destinos permanentes do menu. Os movimentos e alertas operacionais são apresentados na Agenda, sem repetição no painel de animais.
- **Compliance:** painel único. Não existe um segundo atalho para a mesma página.

A entrada de cada aplicação conduz ao seu painel principal. Os submenus só incluem rotas existentes e não alteram permissões ou disponibilidade dos módulos.

## 5. Contentores e espaçamento

O `AppLayout` autenticado é o contentor comum. As páginas que já são apresentadas dentro deste shell não devem duplicar o padding exterior. Páginas públicas mantêm o seu próprio espaçamento e estrutura. O rodapé institucional permanece no fluxo do conteúdo.

## 6. Critérios de aceitação

1. A mesma arquitectura transversal de navegação em Core, Works, Inspect, Compliance, Perito, Lex e Vet.
2. Em mobile, três destinos inferiores: Hoje, Campo e Mais, sem duplicação de barras.
3. Em desktop, uma única navegação lateral coerente.
4. Todas as funcionalidades e rotas existentes continuam acessíveis.
5. O estado activo é correcto em dashboards, listas e sub-rotas.
6. O painel «Mais» fecha com Escape, clique fora e navegação.
7. Nenhum conteúdo fica tapado pela barra inferior ou safe area.
8. Sem scroll horizontal a 320 px, salvo componentes cujo conteúdo o exija explicitamente.
9. Pesquisa, alertas, perfil, alteração de workspace, tema e logout continuam funcionais.
10. Sem alterações a permissões, RLS, dados, activação de módulos ou lógica de negócio.

## 7. Validação e limitações conhecidas

- CI inicial concluído com sucesso (run `46433744702`) e nova execução após os ajustes Inspect também aprovada (run `46437032896`).
- Supabase Database Tests concluídos com sucesso (runs `46433744735` e `46437032796`), incluindo rebuild local das migrações e pgTAP.
- A falha histórica de permissão em `inspect_organisations` não se reproduziu; não foram alargadas permissões.
- O deployment Vercel foi bloqueado pela quota diária gratuita da conta (`api-deployments-free-per-day`), não por erro de compilação.
- Continua pendente a revisão visual manual em larguras de 320, 375, 390 e 430 px e desktop.
- Nenhuma alteração foi aplicada à base de dados remota.

## 8. Sequência de implementação concluída

1. Configuração única de navegação por módulo baseada nas rotas existentes.
2. Menus dos módulos alinhados com os destinos reais, sem atalhos redundantes ou páginas contextuais.
3. Refactorização de `AppLayout` para usar a mesma hierarquia em desktop e mobile.
4. Remoção da barra inferior exclusiva de Works.
5. Painel «Mais» com comportamento de teclado e foco.
6. Harmonização de contentores e espaçamentos em Core, Inspect e Ajuda/Suporte.
7. Adaptação de pesquisa e alertas a ecrãs estreitos.
8. Execução de CI e testes de base de dados.

A revisão visual em dispositivos reais continua pendente e não deve ser declarada concluída sem essa verificação.

## Módulos retirados da navegação activa

O FKT Dev é legado. As rotas antigas `/dev/*` redireccionam para `/dashboard`; não existe entrada de navegação, selector ou filtro de pesquisa para este módulo. Os registos, identificadores, tabelas e alertas históricos permanecem preservados, mas não são apresentados na experiência activa.

## Organização do Core observada na aplicação

- **Hoje:** painel de acompanhamento diário.
- **Trabalho:** Agenda, com Tarefas subordinada.
- **Informação:** Entidades e Produtos e serviços.
- **Organização:** Projectos e Assuntos.
- **Arquivo:** Cofre.
- **Finanças:** Tesouraria.
- **Workspace:** organização, equipa e permissões, conforme o papel do utilizador.
- **Aplicações:** módulos activos no workspace.
- **Conta e suporte:** Perfil, Ajuda e suporte, preferências e terminar sessão.

A acção global «Criar» é transversal ao menu lateral e reúne operações do Core e dos módulos activos.

O Core é o centro transversal. Os registos especializados permanecem nos módulos de origem; o Core apresenta apenas informação operacional agregada quando existe integração implementada.

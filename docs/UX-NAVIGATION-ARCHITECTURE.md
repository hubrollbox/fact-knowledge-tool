# FKT — Arquitectura de navegação mobile first

Estado: arquitectura implementada em ramo de trabalho; validação funcional e visual pendente  
Âmbito: FKT Core, Works, Lex, Vet, Dev e Inspect  
Princípio: simplificar a navegação sem remover funcionalidades nem alterar permissões ou regras de negócio.

## 1. Objectivos

- Dar prioridade à utilização em telemóveis.
- Manter uma lógica de navegação comum em todos os módulos.
- Tornar as tarefas frequentes acessíveis com poucos toques.
- Reduzir opções simultâneas, menus aninhados e duplicação de acessos.
- Preservar a navegação por teclado, acessibilidade e utilização em computador.
- Não esconder funcionalidades existentes: as opções secundárias ficam disponíveis numa área «Mais».

## 2. Modelo comum

### Mobile

Barra fixa inferior com até quatro destinos:

1. **Início** — FKT Core, rota `/dashboard`.
2. **Área principal do módulo** — rota principal do módulo activo.
3. **Atalho operacional** — apenas quando existe uma segunda área frequente e uma rota própria já implementada.
4. **Mais** — abre o painel de navegação secundária.

A barra deve respeitar a safe area do dispositivo. O conteúdo da página deve reservar espaço inferior suficiente para não ficar tapado pela barra.

Quando um módulo não tem um segundo destino operacional claro, não se inventa um: a barra apresenta apenas os destinos aplicáveis e «Mais».

### Painel «Mais»

Concentra opções transversais e secundárias:

- Dossiers, Conhecimento e Gestão (áreas transversais do Core).
- Formulários, quando o módulo activo é Works.
- Módulos (inclui a alteração do módulo activo).
- Analytics e Ajuda e suporte.
- Perfil, preferência de tema e terminar sessão.

A lista deve mostrar o nome e o ícone de cada opção. Não usar ícones isolados como único identificador.

### Desktop

- Manter uma barra lateral única, com os mesmos destinos e a mesma hierarquia do mobile.
- A barra pode ser recolhida, mas os itens devem continuar identificáveis por texto acessível e tooltip.
- O cabeçalho deve deixar de repetir destinos já presentes na navegação.
- Pesquisa e notificações mantêm-se acessíveis no cabeçalho, se os componentes actuais o suportarem.

## 3. Mapeamento por módulo

O mapeamento abaixo usa apenas rotas actualmente presentes em `src/App.tsx` e funcionalidades confirmadas nos dashboards consultados.

| Área | Destino principal | Atalho operacional mobile | Observações |
|---|---|---|---|
| Core | `/dashboard` | Nenhum definido | Dossiers, Conhecimento, Gestão, Analytics, Módulos e suporte ficam em «Mais». |
| Works | `/obras` | `/obras/acoes` | Formulários ficam em «Mais». |
| Lex | `/juridico` | Nenhum definido | A lista de processos e a criação já estão no dashboard; prazos urgentes são informação contextual, não uma rota. |
| Vet | `/canil` | `/canil/agenda` | Animais e alertas estão no dashboard; não criar atalhos para rotas de detalhe. |
| Dev | `/dev` | Nenhum definido | O dashboard já apresenta projectos activos e ADRs recentes. Criar projecto continua a ser uma acção contextual. |
| Inspect | `/inspect` | Nenhum definido | A carteira é o ponto de entrada; estabelecimento e editor HACCP são contextuais. |

A designação visível do destino principal deve usar o nome funcional da área (por exemplo, «Obras», «Processos», «Animais», «Projectos» ou «Carteira»), não repetir desnecessariamente o prefixo «FKT».

## 4. Regras de comportamento

- A navegação activa deve reflectir a rota actual, incluindo páginas de detalhe.
- «Início» regressa sempre ao FKT Core.
- O destino principal regressa ao dashboard/lista do módulo activo.
- «Mais» abre um painel acessível, fecha ao seleccionar um destino, tocar fora ou premir Escape.
- Depois de navegar, o painel fecha automaticamente.
- Não apresentar no menu destinos de módulos que não estejam activos ou disponíveis para o workspace.
- Não alterar o módulo activo por abrir o painel ou consultar uma opção.
- As rotas protegidas e as permissões existentes mantêm-se inalteradas.
- Não introduzir navegação inferior exclusiva de Works: o padrão é comum a todos os módulos.
- Não colocar páginas de detalhe, formulários de criação ou relatórios como destinos permanentes da barra inferior.

## 5. Cabeçalho

Reduzir o cabeçalho ao essencial:

- Identificação da página ou do módulo, quando necessária.
- Pesquisa global, mantendo o componente existente.
- Notificações/alertas, mantendo o componente existente.

A selecção do módulo, perfil, tema e sessão passam para «Mais». Não duplicar no cabeçalho o destino que já existe na barra inferior ou lateral.

## 6. Pontos de atenção detectados no código

- `AppLayout` já implementa uma barra lateral desktop e um drawer mobile.
- Works acrescenta uma barra inferior própria; deve ser absorvida pelo modelo comum.
- O botão de abertura do menu mobile está actualmente oculto em Works, apesar de existir o drawer.
- O cabeçalho inclui actualmente selecção de módulo em desktop, pesquisa e alertas; o tema só é apresentado em desktop.
- A navegação secundária inclui Dossiers, Conhecimento e Gestão, porque são rotas transversais do Core e não devem ficar acessíveis apenas por ligações contextuais.
- Works mantém Formulários no menu secundário, enquanto Ações permanece como atalho operacional.
- As rotas de configuração do estabelecimento e do editor HACCP do Inspect envolvem o conteúdo com `ProtectedRoute` e `AppLayout` nos próprios componentes; não devem receber um segundo shell em `src/App.tsx`.
- As rotas de relatórios de Works e Lex não envolvem actualmente o conteúdo com `AppLayout`; devem ser verificadas separadamente para decidir se precisam de navegação persistente ou se o fluxo de impressão/exportação justifica um layout próprio.

## 7. Critérios de aceitação

1. A mesma arquitectura e linguagem de navegação em Core, Works, Lex, Vet, Dev e Inspect.
2. Em mobile, no máximo quatro destinos inferiores, sem duplicação de barras.
3. Em desktop, uma única navegação lateral coerente.
4. Todas as funcionalidades e rotas existentes continuam acessíveis.
5. O estado activo é correcto em dashboards, listas, detalhes e editores.
6. O painel «Mais» fecha com Escape, clique fora e navegação.
7. Nenhum conteúdo fica tapado pela barra inferior nem pelo safe area.
8. Sem scroll horizontal a 320 px de largura, salvo componentes cujo conteúdo o exija explicitamente.
9. A pesquisa, alertas, perfil, alteração de módulo e logout continuam funcionais.
10. Sem alterações a permissões, RLS, dados, activação de módulos ou lógica de negócio.
11. Validar build, lint e testes disponíveis; testar visualmente em larguras de 320, 375, 390 e 430 px e em desktop.

## 8. Sequência de implementação

1. Criar uma configuração única de navegação por módulo, baseada nas rotas existentes.
2. Refactorizar `AppLayout` para usar essa configuração em desktop e mobile.
3. Remover a barra inferior exclusiva de Works e eliminar duplicações no cabeçalho.
4. Garantir que todas as rotas autenticadas relevantes usam o mesmo shell, sem aninhar `AppLayout` duas vezes.
5. Rever espaçamentos, safe areas, foco, teclado e estados activos.
6. Executar verificações automatizadas e revisão visual por módulo.

A implementação deve ser incremental. Não se devem alterar simultaneamente os conteúdos funcionais dos dashboards nem redesenhar formulários nesta fase.

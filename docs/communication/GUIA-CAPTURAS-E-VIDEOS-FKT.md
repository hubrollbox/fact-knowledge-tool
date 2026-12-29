# Guia de capturas de ecrã e vídeos — FKT

Estado: inventário inicial baseado nas rotas existentes em `src/App.tsx`. Não representa validação funcional nem confirma que todos os módulos estão prontos para demonstração.

## Objectivo

Criar uma biblioteca de capturas reais da aplicação para apoiar:
- identidade visual e grafismo;
- vídeos explicativos e demonstrações comerciais;
- apresentações, páginas públicas e materiais de apoio;
- documentação de utilização.

As capturas devem ser feitas na aplicação real. Não usar mockups, imagens geradas ou dados inventados apresentados como se fossem ecrãs funcionais.

## Regras de captura

1. Usar workspace de demonstração e dados fictícios, mas coerentes entre páginas.
2. Não mostrar nomes, contactos, documentos, identificadores ou dados reais de clientes/utilizadores.
3. Capturar ecrãs completos sem notificações do sistema, janelas do browser ou elementos de depuração.
4. Desktop: 1920×1080 como formato principal; guardar também uma versão 1440×900 quando a composição mudar.
5. Mobile: 390×844 para interface responsiva; FKT Campo deve ser capturado num dispositivo Android real, além de capturas de emulador.
6. Manter a mesma conta, workspace, módulos activos e conjunto de dados durante cada sequência.
7. Guardar os originais sem recortes. Criar cópias para grafismo e vídeo.
8. Nomear ficheiros: `FKT_[APLICACAO]_[MODULO]_[SEQ]_[DESCRICAO]_[VIEWPORT].png`.
9. Registar data, versão/commit, rota e estado da funcionalidade. Se houver limitações conhecidas, assinalá-las no registo.
10. Nunca ocultar erros ou estados vazios para fazer parecer que uma funcionalidade está concluída.

## Sequência A — FKT Escritório / Core

| Ordem | Rota | Capturas necessárias |
|---|---|---|
| A01 | `/dashboard` | Dashboard completo; cabeçalho e navegação; cartões e indicadores; versão com menu global Criar aberto, se disponível |
| A02 | `/tarefas` | Lista, filtros, detalhe e criação/edição |
| A03 | `/agenda` | Vista principal, detalhe de compromisso e criação |
| A04 | `/entidades` | Listagem, ficha e formulário |
| A05 | `/produtos-servicos` | Catálogo, detalhe e formulário |
| A06 | `/projetos` | Listagem, detalhe e criação |
| A07 | `/assuntos` | Listagem e detalhe |
| A08 | `/cofre` | Vista geral, documento, versões e associações; só capturar operações efectivamente disponíveis |
| A09 | `/finance` | Tesouraria, movimentos, documentos e detalhe |
| A10 | `/definicoes` | Definições, organização/equipa e preferências disponíveis |
| A11 | `/admin` | Administração Global e selecção/gestão de workspaces, apenas com perfil autorizado |

## Sequência B — Dashboards dos módulos

| Ordem | Rota | Capturas necessárias |
|---|---|---|
| B01 | `/obras` | Dashboard, lista de obras, detalhe e resumo operacional |
| B02 | `/inspect` | Dashboard, auditorias, não conformidades e rastreabilidade |
| B03 | `/compliance` | Dashboard e registos de conformidade |
| B04 | `/perito` | Dashboard, processos, imóveis e detalhe de vistoria |
| B05 | `/juridico` | Dashboard, processos e relatório |
| B06 | `/canil` | Dashboard, ficha de animal, agenda, ninhadas, reprodução e ocupação |
| B07 | `/fleet` | Dashboard, viaturas/activos, pessoas, operações, manutenção, contratos e área financeira |

## Sequência C — FKT Campo

| Ordem | Rota | Capturas necessárias |
|---|---|---|
| C01 | `/campo` | Entrada e selecção do contexto de trabalho |
| C02 | `/campo/hoje` | Ecrã principal, tarefas e acções disponíveis |
| C03 | `/obras/campo` | Lista de trabalho no terreno e detalhe de uma acção |
| C04 | `/inspect/campo` | Fluxo de inspecção no terreno |
| C05 | `/campo/perito` | Lista de vistorias e detalhe no dispositivo |

A disponibilidade e o comportamento real de cada rota têm de ser confirmados no dispositivo. Uma rota existente não prova, por si só, que o fluxo esteja completo.

## Sequências de vídeo por funcionalidade

Para cada fluxo escolhido, preparar uma sequência curta e contínua:
1. ponto de entrada no módulo;
2. listagem ou dashboard;
3. abertura de um registo;
4. criação ou alteração;
5. introdução dos dados;
6. gravação e confirmação;
7. resultado visível na listagem, dashboard ou cronologia.

Não gravar um passo se a operação falhar, se os dados não persistirem ou se o resultado não puder ser confirmado. Registar o bloqueio para correcção antes de usar o vídeo.

## Estrutura de arquivo

```text
comunicacao/
  capturas/
    escritorio/
      core/
      obras/
      inspect/
      conformidade/
      vistoria/
      juridico/
      veterinaria/
      frotas/
    campo/
      geral/
      obras/
      inspect/
      vistoria/
  videos/
    brutos/
    edicao/
    finais/
  identidade/
  thumbnails/
  registo-capturas.csv
```

## Registo mínimo por captura

- Nome do ficheiro
- Aplicação e módulo
- Rota
- Viewport/dispositivo
- Data da captura
- Commit/versão da aplicação
- Workspace e módulos activos (sem dados pessoais)
- Funcionalidade demonstrada
- Estado: capturada / por rever / aprovada / rejeitada
- Limitações conhecidas

## Condições para começar a captura autenticada

- Acesso a uma conta/workspace de demonstração.
- Módulos necessários activos nessa conta.
- Dados de demonstração coerentes e sem informação pessoal.
- Navegação sem erros bloqueantes nas páginas a capturar.
- Confirmar que os registos usados nos vídeos persistem e aparecem nos ecrãs seguintes.

## Nota de rigor

Este documento é um plano de produção visual e um inventário de rotas. Não declara que os módulos ou os fluxos descritos estão concluídos. A biblioteca só deve receber capturas reais obtidas após autenticação e navegação na aplicação.

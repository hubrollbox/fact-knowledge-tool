**Nota de contexto (06-12-2026):** Este inventário é um registo histórico de 01-12-2026. A referência a quatro papéis Core (`owner/admin/editor/viewer`) foi substituída pela issue #576: Administrador Global único; no workspace, Owner, Editor e Viewer. Não usar esta secção histórica como matriz actual de permissões.

---

# FKT Demo — revisão funcional das páginas e dependências

**Data:** 01-12-2026  
**Base:** `main` consultada directamente no GitHub  
**Finalidade:** complementar os inventários físicos de dados; não constitui ainda aprovação do seed nem prova de execução em runtime.

## Resultado da enumeração de rotas

Foram identificadas 30 páginas de rota nos cinco módulos:

| Módulo | Páginas |
|---|---:|
| Works | 10 |
| Lex | 3 |
| Vet | 5 |
| Dev | 4 |
| Inspect | 8 |
| **Total** | **30** |

## Works — 10 páginas

| Página | Dependências directas observadas |
|---|---|
| `ObrasDashboard` | `useObras`, `useOcorrenciasAbertas`, `useWorkspaceRole` |
| `NovaObra` | `useCriarObra` |
| `ObraDetail` | `useObra`, `useVisitas`, `useOcorrencias`, `useAcoes`, `useActualizarEstado`; componentes VisitaDialog, OcorrenciaDialog, AcaoDialog, DocumentosObra, PlaneamentoObra, IndicadoresObra, RecepcaoObra e OrcamentosObra |
| `VisitaDetail` | `useObra`, `useOcorrencias`, `useVisita`; FotosGaleria, DocumentosAssociados, FormResponses e AcaoDialog |
| `OcorrenciaDetail` | `useObra`, `useOcorrencia`, `useVisita`, `useAcoes`; AnaliseOcorrencia, FotosGaleria, DocumentosAssociados, FormResponses, HistoricoOcorrencia, AcompanhamentoOcorrencia e OcorrenciasRelacionadas |
| `RelatorioDiario` | `useObra`, `useVisitas`, `useObrasWorkspace`, queries directas via Supabase |
| `RelatorioVisita` | `useObra`, `useVisita`, `useOcorrencias`, `useAcoes`, `useFotos`, `useEmitirRelatorioVisita`, `useRelatoriosEmitidos`, `fetchAnaliseOcorrencia` |
| `RelatorioOrcamento` | `useObra`, `useObrasWorkspace`, query directa via Supabase |
| `FilaAcoes` | `useAtribuirAcao`, `useFilaAcoes`, `useMembrosFilaAcoes`, `useOcorrenciasComLacunas`, `useActualizarEstado`; AcaoComentarios, AcaoAnexos e AcaoVerificacao |
| `FormTemplates` | `useFormTemplates` e componentes de edição/publicação do formulário |

## Lex — 3 páginas

| Página | Dependências directas observadas |
|---|---|
| `JuridicoDashboard` | `useProcessos`, `usePrazosUrgentes`, ProcessoCard, PrazosBadge e ProcessoNovoDialog |
| `ProcessoDetail` | `useProcesso`, `useUpdateProcesso`, secções Partes, Documentos, Factos, Questões, Fontes, Aplicações e Conclusões; CronologiaTab, ActosProcessuaisTab; hooks de prazos |
| `RelatorioFIRAC` | `useProcesso`, hooks `usePartes`, `useFactos`, `useQuestoes`, `useConclusoes`, `useConclusaoSnapshots`, `useConclusaoEventos`, `useDocumentos`, `usePrazos`, `useActosProcessuais` |

## Vet — 5 páginas

| Página | Dependências directas observadas |
|---|---|
| `CanilDashboard` | `useAnimais`, `useAnimaisArquivados`, `useReservasHoje`, `useAlertasVacinas`, AnimalCard |
| `AnimalDetail` | `useAnimal`, `useUpdateAnimal`, `useRegistosClinicos`, `useNinhadasDoAnimal`, RegistoClinicoForm |
| `NovoAnimal` | `useCreateAnimal` |
| `AgendaDiaria` | `useReservasHoje`, `useAlertasVacinas`, query directa via Supabase, `useWorkspaceId` |
| `NovaReserva` | `useAnimais`, `useCreateReserva` |

## Dev — 4 páginas

| Página | Dependências directas observadas |
|---|---|
| `DevDashboard` | `useProjectos`, `useIssuesAbertasCount`, `useAdrsRecentes` |
| `NovoADR` | `useProjectos` (o fluxo de criação é delegado; validar o componente de formulário e a rota de destino) |
| `NovoProjecto` | `useCreateProjecto` |
| `ProjectoDetail` | `useProjecto`, `useIssues`, `useAdrs`, ADRForm |

## Inspect — 8 páginas

As páginas consultadas usam React Query e o adaptador `inspectDb`; os fluxos de escrita recorrem a RPCs documentadas no inventário Inspect.

| Página | Dependências directas observadas |
|---|---|
| `InspectDashboard` | `inspectDb`; gestão de organizações, clientes e estabelecimentos |
| `InspectEstablishmentSetup` | `inspectDb`, `useAuth`; estabelecimento, áreas, equipamentos e memberships |
| `InspectHaccpPlanEditor` | `inspectDb`, `useAuth`; criação, submissão e publicação de versões HACCP |
| `InspectMonitoring` | `inspectDb`, `useAuth`; tarefas, registos e correcções de monitorização |
| `InspectCleaning` | `inspectDb`, `useAuth`; tarefas, registos e correcções de higienização |
| `InspectReceiving` | `inspectDb`, `useAuth`; recepções, itens e registo/finalização de lotes |
| `InspectLotTransformation` | `inspectDb`, `useAuth`; transformação de lotes |
| `InspectTraceability` | `inspectDb`; pesquisa e operações de rastreabilidade |

## Lacunas que impedem declarar o inventário funcional concluído

1. A enumeração de páginas e imports não enumera todos os campos apresentados nos formulários nem todas as validações.
2. Componentes filhos, hooks, serviços e RPCs podem introduzir tabelas e operações não visíveis nos imports da página.
3. É necessário seguir cada fluxo de escrita até à chamada Supabase/RPC e confirmar as constraints, triggers, RLS e relações efectivas.
4. É necessário identificar quais as páginas de relatório que dependem de registos emitidos e quais geram apenas uma vista imprimível.
5. É necessário validar os fluxos com owner/admin/editor/viewer em ambiente Demo isolado; a leitura estática do código não prova comportamento em runtime.
6. O inventário não autoriza a criação das contas Demo, a aplicação de migrações remotas ou qualquer escrita na produção.

## Próxima sequência técnica

1. Fechar, por módulo, a cadeia página → componente filho → hook/serviço → tabela/RPC.
2. Extrair os campos obrigatórios e validações de cada formulário de criação/edição.
3. Cruzar cada campo com NOT NULL, DEFAULT, CHECK, UNIQUE, FK e políticas RLS.
4. Construir a ordem de inserção dos cenários fictícios, incluindo relações e registos append-only através das RPCs próprias.
5. Só depois implementar seeds idempotentes e testes de isolamento/reset.

**Estado:** inventário de páginas e dependências directas registado; inventário funcional completo continua pendente.

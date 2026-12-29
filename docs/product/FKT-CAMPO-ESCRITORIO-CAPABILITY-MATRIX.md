# FKT — Matriz de capacidades Campo / Escritório

**Estado:** inventário técnico histórico, com decisão de produto actualizada em 29-12-2026  
**Base técnica:** `main`, commit `82f7f2e8b0b3b0f4cc3a1577765803636f6af8c9`  
**Issue de acompanhamento:** [#468 — Arquitectura transversal Campo / Escritório](https://github.com/hubrollbox/fact-knowledge-tool/issues/468)

## 1. Decisão de produto actualizada — 29-12-2026

A decisão mais recente define dois destinos de aplicação, sobre a mesma plataforma FKT:

- **FKT Campo:** aplicação móvel dedicada aos fluxos de trabalho no terreno.
- **FKT Escritório:** aplicação para computador e experiência web, com versão móvel gratuita prevista no modelo de produto.

As duas aplicações partilham identidade, workspace, permissões, dados e backend. Não são módulos, contas ou workspaces independentes. A distribuição dos artefactos de avaliação não equivale a validação de instalação, actualização e utilização funcional em equipamentos reais. Consultar o README para o estado actual das releases e respectivas limitações.

O inventário e as matrizes abaixo descrevem capacidades técnicas observadas em datas anteriores. Não devem ser interpretados como prova de que todas as capacidades planeadas estão implementadas. A prioridade actual é concluir a preparação para testes físicos; o funcionamento offline transversal não faz parte dos critérios imediatos.

### Dimensões funcionais

Campo e Escritório continuam a descrever contextos de trabalho transversais: Campo privilegia recolha e execução autorizada; Escritório privilegia análise, gestão e decisão. Esta distinção funcional não implica que exista um único binário nem que o dispositivo determine automaticamente o modo.

## 1. Princípio

Campo e Escritório são experiências da mesma plataforma, não contas ou workspaces diferentes.

- **Campo** (designação comercial possível: Terreno): executar, consultar informação essencial, recolher dados e evidências e completar operações autorizadas.
- **Escritório:** preparar, analisar, rever, configurar, comparar, decidir e produzir entregáveis.
- **Core:** mantém identidade, workspace, permissões, contexto, histórico e continuidade entre os dois modos.

A escolha do modo deve ser explícita e persistente por utilizador/contexto. Não deve ser inferida apenas pelo tamanho do ecrã, pelo papel do utilizador ou pelo módulo activo. Telemóvel e tablet podem utilizar ambos os modos.

## 2. Estado técnico observado

| Capacidade | Estado observado em `main` | Consequência |
|---|---|---|
| PWA / app shell | Existe manifesto e Service Worker; cacheia app shell, assets estáticos e fallback de navegação. | Permite instalar/abrir a aplicação como PWA, mas não prova funcionamento operacional offline. |
| Cache de dados Supabase no Service Worker | O Service Worker exclui tráfego externo, incluindo Supabase/API/Storage. | Não há cache geral de respostas autenticadas. |
| Persistência local Works | Existe IndexedDB para operações pendentes, snapshots e fotografias no domínio Works. | É uma implementação específica do Works, não um serviço transversal do Core. |
| Fila Works | Trata visitas, ocorrências e fotografias, com criação, actualização, tentativas e resolução de conflitos. | Não equivale a sincronização offline de todos os fluxos Works nem dos restantes módulos. |
| Sincronização transversal | Não foi identificada uma fila comum/adaptadores de domínio para todos os módulos. | Não anunciar offline transversal. |
| Modo Campo transversal | Não foram identificadas rotas `/m/*` nem um selector persistente Campo/Escritório. | O conceito está especificado, não implementado como experiência global. |
| Responsividade | Existe `useIsMobile()`, baseado no breakpoint de 768 px. | Responsividade visual não é um modo operacional. |
| Escritório | As páginas actuais constituem a experiência principal da aplicação. | Não existe ainda uma separação explícita e uniforme de modos em todos os módulos. |

## 3. Matriz inicial por módulo

A classificação abaixo é uma proposta de produto. Não transforma capacidades planeadas em funcionalidades disponíveis.

| Área | Campo — operações prioritárias | Escritório — operações prioritárias | Offline |
|---|---|---|---|
| **Core** | Hoje, tarefas atribuídas, consulta essencial, actividade, notificações e actualização de tarefas autorizadas. | Workspace, membros, permissões, planeamento, pesquisa, análise e gestão. | Apenas dados mínimos e operações expressamente classificadas; sem replicação geral. |
| **Works** | Visitas, ocorrências, notas, fotografias, medições e consulta da obra. | Preparação, análise técnica, orçamento, validação, relatórios, histórico e gestão. | Existe suporte específico para fila e snapshots Works; cada operação deve ser validada individualmente. |
| **Inspect** | Checklists, monitorização, temperaturas/parâmetros, higienização, recepção, lotes e registo de desvios. | Configuração do estabelecimento, plano HACCP, revisão, auditorias, não conformidades, acções e relatórios. | Não assumir offline; definir por operação e risco de perda/duplicação de registos. |
| **Perito** | Identificação da vistoria, observações por zona, fotografias, medições e notas factuais. | Preparação do processo, análise técnica, hipóteses, conclusões, recomendações, revisão e relatório. | A decidir após validar o fluxo de vistoria e a necessidade real em imóveis sem rede. |
| **Vet** | Registos operacionais autorizados, observações e cuidados com dados mínimos necessários. | Ficha individual, historial, reprodução, ninhadas, agenda, documentos e gestão. | Não assumir offline; actos e registos clínicos exigem regras de integridade e sincronização próprias. |
| **Lex** | Consulta de informação e registo de diligências expressamente autorizadas. | Processos, documentos, cronologia, prazos, análise FIRAC, revisão e minutas. | Por defeito online até existir avaliação de confidencialidade, dispositivo partilhado e revogação. |
| **Compliance** | Recolha pontual de evidências e execução de acções autorizadas, se o risco o permitir. | Inventário, aplicabilidade, requisitos, controlos, avaliação, lacunas, acções e exportação. | Por defeito online; dados de conformidade e evidências exigem controlo rigoroso da cache local. |

## 4. Regras transversais

1. A mesma identidade, workspace, modelo de permissões e fonte de verdade nos dois modos.
2. O modo Campo não pode alterar configuração, modelos, permissões ou versões submetidas, salvo operações de domínio expressamente autorizadas.
3. Aprovações feitas em Campo devem identificar actor, instante, registo e versão exacta aprovada.
4. Cada operação offline tem de declarar: dados locais necessários, validade, política de retenção, idempotência, retry, conflito e comportamento perante sessão/permissão revogada.
5. A sincronização revalida sempre a autorização no servidor e respeita RLS. Nunca utiliza SERVICE ROLE no cliente.
6. Dados locais pendentes não podem ser apagados silenciosamente após logout, troca de workspace ou revogação; a política deve proteger os dados e impedir exposição a outro utilizador do dispositivo.
7. Fotografias e anexos têm fluxo próprio de upload, confirmação e reconciliação.
8. Um conflito não pode sobrescrever silenciosamente uma decisão, versão ou evidência já existente no servidor.
9. A meta de três interacções é uma meta de UX para registos simples, não uma regra que dispense campos obrigatórios ou controlos.
10. O modo não é sinónimo de telemóvel/desktop. A interface adapta-se ao ecrã sem alterar as regras funcionais do modo escolhido.

## 5. Sequência de implementação recomendada

### Fase 0 — Inventário e contratos
- Inventariar operações por módulo, incluindo criação, edição, anexos, queries, permissões e RLS.
- Classificar cada operação como Campo, Escritório ou ambos; online obrigatório, offline permitido ou rascunho local.
- Definir contrato comum de operação local e adaptadores específicos por domínio.
- Especificar sessão expirada, logout, troca de workspace, revogação, quota, conflito e recuperação.
- Aprovar a matriz com utilizadores-piloto.

### Fase 1 — Core e experiência Campo
- Criar selector explícito e persistente Campo/Escritório.
- Criar shell Campo mobile-first sem duplicar a aplicação.
- Implementar armazenamento local transversal apenas após definir o contrato de segurança e isolamento.
- Manter o Core como fonte de identidade, permissões e histórico.

### Fase 2 — Works piloto
- Reutilizar e refactorizar a fila Works existente, sem reescrita integral prematura.
- Fechar testes de criação, actualização, fotografia, idempotência, conflito e revogação.
- Validar o ciclo real em dispositivos: recolha → sincronização → análise no Escritório.

### Fase 3 — Expansão controlada
Ordem inicial: Inspect, Perito, Vet, Lex e Compliance, sujeita à prontidão e ao risco de cada domínio. Não impor offline a todos os módulos.

## 6. Critérios de aceitação antes de anunciar Campo / Escritório

- O utilizador consegue alternar explicitamente entre modos, independentemente do breakpoint.
- O modo seleccionado mantém-se após nova sessão e navegação, de acordo com a política definida.
- As tarefas e registos apresentados respeitam o workspace, o módulo e as permissões.
- Operações offline suportadas sobrevivem a fecho/reabertura e não duplicam dados.
- Sessão expirada, logout, troca de workspace e revogação são tratados sem exposição de dados locais.
- Conflitos e falhas são apresentados de forma inequívoca; nunca se apresenta como sincronizado o que está pendente.
- A versão aprovada no Campo é identificável e preservada.
- Testes automatizados, RLS/pgTAP, E2E e validação em dispositivos reais passam.
- A documentação pública distingue a experiência disponível das capacidades em desenvolvimento.

## 7. Limites de comunicação

Enquanto os critérios anteriores não estiverem cumpridos, a página pública pode apresentar **«Do escritório ao terreno» como proposta de continuidade do trabalho**, mas não deve afirmar:

- modo Campo já disponível em todos os módulos;
- funcionamento offline transversal;
- sincronização em tempo real ou em background garantida;
- disponibilidade integral em dispositivos móveis;
- aprovação de qualquer operação fora das permissões do módulo.

A expressão comercial «Terreno» pode ser usada em comunicação pública; **Campo** mantém-se como nome interno do modo operacional para evitar confusão com a localização física ou com o breakpoint móvel.

## 8. Próxima validação

A próxima execução deve começar por Works, pois já existe uma implementação offline específica. Antes de alterar o Core, fechar testes de segurança e comportamento da fila existente e identificar quais as operações que podem ser reutilizadas sem mudar o contrato de dados.

Não executar migrações, alterar a Supabase remota, activar módulos ou fazer deploy como parte desta fase documental.

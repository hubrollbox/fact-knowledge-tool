# FKT — Arquitectura transversal Campo / Escritório

**Estado:** especificação inicial para validação antes da implementação  
**Referência:** auditoria read-only de 03/12/2026 · commit 6483b2c7f8d8e3d1d0cb400fe0fa9695f59434e6  
**Issue:** #468

## 1. Decisão de produto

O FKT adopta dois modos de trabalho transversais à plataforma:

- **Campo:** recolher informação, executar operações autorizadas, consultar o essencial e produzir evidências no contexto da actividade.
- **Escritório:** analisar, estruturar, decidir, validar, gerir, configurar e produzir entregáveis.

**O FKT Core é um produto funcional**, não uma camada neutra nem um simples mecanismo de integração. Tem capacidades próprias e participa nos dois modos. O Core assegura identidade, workspaces, membros, permissões, tarefas transversais, actividade, histórico, notificações, pesquisa, continuidade e integridade, dentro do âmbito funcional efectivamente implementado.

> O FKT Core é o núcleo funcional e transversal da plataforma. O Campo e o Escritório são modos de trabalho da mesma aplicação. O Campo recolhe e executa; o Escritório analisa, decide, valida e gere; o Core participa activamente no ciclo e assegura continuidade, integridade, autorização e rastreabilidade.

## 2. Relação com a navegação mobile-first

O documento UX-NAVIGATION-ARCHITECTURE.md define navegação comum mobile-first. Mantém-se válido.

Campo/Escritório não substitui mobile-first. São dimensões diferentes:
- Responsividade adapta disposição e navegação à largura/capacidades do dispositivo.
- Modo de trabalho adapta a superfície funcional à tarefa pretendida.

Um telemóvel pode abrir Escritório; um tablet ou computador pode abrir Campo. O breakpoint e o papel nunca decidem, por si só, o modo. O utilizador alterna explicitamente sem trocar de conta, workspace ou módulo.

## 3. Modelo conceptual

1. **FKT Core — produto funcional:** capacidades transversais, autorização, tarefas Core, actividade e continuidade.
2. **Superfície Campo:** interface operacional, captura e execução simplificadas.
3. **Superfície Escritório:** interface completa para análise, decisão, gestão e configuração.

Uma única aplicação, identidade, workspace, fonte de verdade e modelo de autorização. Os módulos mantêm a propriedade das suas entidades, regras profissionais, validações e históricos.

## 4. Princípios obrigatórios

### Campo
- Priorizar actividade atribuída para o dia e entidade em trabalho.
- Permitir captura rápida de nota, fotografia, leitura, observação e evidência, quando o domínio suporta.
- Permitir concluir tarefas, checklists e operações expressamente autorizadas.
- Permitir corrigir rascunhos próprios enquanto não submetidos/fechados e dentro das regras do domínio.
- Permitir consulta rápida da ficha e contexto mínimo.
- Permitir aprovações/rejeições móveis apenas quando o fluxo do módulo as define.
- Não sacrificar informação obrigatória em nome da velocidade.
- Evitar configuração estrutural, edição de massa e operações complexas no fluxo de captura.

### Escritório
- Disponibilizar análise estruturada e edição completa.
- Organizar filas: registos recebidos, itens por analisar, decisões pendentes, acções em curso e itens bloqueados.
- Disponibilizar comparação, revisão, versões, gestão, configuração e entregáveis.
- Manter a ligação entre recolha, análise, decisão e resultado.

### Core
- As capacidades Core têm de ser acessíveis em ambos os modos, segundo a natureza da operação.
- O Core não deve ser reduzido a painel decorativo nem duplicado em cada módulo.
- Tarefas Core e tarefas de domínio mantêm fontes de verdade distintas. A agregação é uma projecção/visão, não uma cópia editável das tarefas dos módulos.
- A autorização é aplicada no servidor e na origem dos dados; esconder controlos na interface não é segurança.

## 5. Interacções e experiência

A meta de **três interacções** aplica-se ao registo simples e frequente. Não é limite absoluto: checklists, medições ou registos com campos obrigatórios podem exigir mais. Qualidade, segurança e integridade prevalecem.

A interface deve colocar acções frequentes em zona alcançável, usar controlos adequados a uma mão, permitir rascunhos, mostrar claramente estado local/sincronizado/erro/conflito e evitar menus profundos durante a execução.

## 6. Aprovações, decisões e versões

Uma aprovação móvel é uma decisão com valor próprio. Quando o domínio permitir, registar:
- actor autenticado;
- workspace e entidade;
- decisão;
- versão exacta ou hash/identificador imutável do objecto;
- instante confirmado pelo servidor;
- observação/fundamento quando exigido;
- validação de autorização.

Alteração posterior ao objecto aprovado não herda aprovação. Deve criar nova versão ou exigir nova aprovação, segundo o domínio. O cliente não pode forjar actor nem hora oficial.

## 7. Offline transversal com adaptadores de domínio

O Core fornece armazenamento local persistente e versionado, isolamento por utilizador/workspace, fila, estados, idempotência, retry, recuperação, diagnóstico e sincronização quando a aplicação está activa e a rede disponível.

Cada módulo fornece adaptador com tipos de operação, validação, payload, chave idempotente, política de anexos, estratégia de conflito e tratamento de rejeição.

Não criar sincronizador genérico que conheça as tabelas de todos os módulos. Não usar SERVICE ROLE no cliente. Todas as operações remotas continuam sujeitas a autenticação, RLS, constraints, triggers e validação no servidor.

Estados lógicos propostos: draft_local, pending_sync, syncing, synced, blocked_auth, conflict, failed_retryable e failed_terminal. Os nomes físicos ficam por decidir.

Conflitos nunca eliminam silenciosamente a versão local nem sobrescrevem decisão/versão de escritório. O tratamento é específico da entidade. Fotografias e ficheiros têm ciclo próprio; só ficam sincronizados após confirmação de objecto e metadados.

O PWA não pode prometer sincronização em background garantida. Deve sincronizar ao abrir, retomar, recuperar ligação ou por acção explícita. A actualização do Service Worker/schema local tem de preservar operações pendentes.

## 8. Segurança e privacidade

- Dados locais são sensíveis ao contexto, não cache pública.
- Isolar por userId e workspaceId.
- Mudança de conta/workspace não pode mostrar operações de outro contexto.
- Permissão revogada bloqueia envio; dados locais ficam preservados e identificados.
- Definir limpeza, retenção e dispositivo partilhado antes do lançamento.
- Não guardar credenciais ou tokens na fila.
- Pré-carregar apenas dados estritamente necessários.
- O servidor valida sempre; a interface não é fronteira de segurança.

## 9. Rotas

A proposta /m/* é convenção de navegação da superfície Campo, não uma aplicação separada:
- /m: entrada Campo / Hoje;
- /m/core/*: capacidades Core de Campo;
- /m/works/*, /m/inspect/*, etc.: superfícies Campo por módulo.

As rotas exactas devem ser mapeadas contra rotas reais e parâmetros antes de criar componentes. Reutilizar hooks, serviços, tipos, validações e componentes de domínio; criar layouts e fluxos próprios sem duplicar regras. Manter as mesmas protecções de workspace/módulo.

## 10. Core existente

Na auditoria:
- CoreDashboard apresenta CountdownWidgetsBoard e CorePlanner.
- CorePlanner opera sobre core_tasks e permite criar, concluir e eliminar tarefas comuns do workspace.
- Issues #456, #458 e #459 abordam atribuição/histórico, directório de membros e agregação de pendências.
- Na migração observada de core_tasks não existe coluna de responsável atribuído; o CorePlanner lista tarefas do workspace e permite criar, concluir e eliminar. Portanto, «tarefas atribuídas a mim» ainda não pode ser tratado como capacidade existente. O ecrã Hoje só pode mostrar atribuições depois de o modelo e a autorização estarem implementados e testados.
- A migração core_tasks concede INSERT/UPDATE por coluna a authenticated, além de SELECT/DELETE ao nível da tabela, com policies workspace_can_read/workspace_can_write. Não alargar estes grants para resolver atribuição; qualquer extensão deve seguir issue e testes próprios.
- O Core deve evoluir estas capacidades, não criar outro planner.

O ecrã Hoje deve combinar tarefas/actividades de domínio atribuídas via adaptadores autorizados e tarefas Core apenas quando existir atribuição individual. No estado auditado, Core não tem coluna de atribuição; Works já tem responsável_user_id em acções e actividades de planeamento; Inspect tem atribuições por controlo/plano e tarefas de monitorização/higienização com RLS/RPCs próprias. Até a atribuição Core existir, apresentar tarefas Core do workspace numa secção distinta, sem as rotular «minhas». Não apresentar «atribuído a mim» sem atribuição real e validada.

## 11. Implementação faseada

1. Especificação e inventário: matriz de capacidades, rotas, permissões, entidades, RLS, anexos e operações offline.
2. Contrato Core offline: armazenamento, fila, estados, idempotência, retry, revogação e observabilidade.
3. Shell Campo: modo explícito, navegação e Hoje sem inventar tarefas.
4. Works piloto: visita, ocorrência, fotografia, nota e operações offline permitidas.
5. Core funcional: tarefas atribuídas e pendências agregadas com fonte/proveniência.
6. Inspect: checklists, monitorização, higienização, recepção e desvios, após análise de regras/RLS.
7. Perito, Vet, Lex, Compliance e Dev: análise própria; não assumir que todos precisam de captura offline.

## 12. Critérios de aceitação

- [ ] Modo explícito e independente de breakpoint e papel.
- [ ] Alternância sem trocar conta, workspace ou módulo.
- [ ] Core com funções próprias nos dois modos.
- [ ] Navegação mobile-first continua funcional.
- [ ] Módulos mantêm regras e fontes de verdade.
- [ ] Operações offline revalidam autorização no servidor.
- [ ] Retry não cria duplicados.
- [ ] Falhas não perdem dados nem os apresentam como sincronizados.
- [ ] Conflitos e revogações são visíveis e recuperáveis.
- [ ] Aprovações identificam a versão exacta.
- [ ] Ciclo offline → sincronização → Escritório testado em dispositivos reais.

## 13. Fora do âmbito inicial

Aplicações nativas; replicação integral da base de dados; background sync garantido; migração simultânea de todos os módulos; reescrita do offline Works sem caracterização; alterações remotas à Supabase ou activação de módulos sem autorização específica.

## 14. Estado

Especificação inicial criada a partir do commit 6483b2c7f8d8e3d1d0cb400fe0fa9695f59434e6. Requer revisão funcional e técnica antes da primeira alteração de código.
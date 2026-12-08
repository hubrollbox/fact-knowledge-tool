# FKT — Inventário F0 Campo / Escritório

**Data:** 04-12-2026  
**Estado:** inventário documental de ficheiros de `main`; não é implementação nem validação runtime.  
**Issue:** #468

## 1. Critério

Este documento separa capacidades observadas no código de especificações e de validações ainda necessárias. Rotas, formulários e hooks não provam autorização correcta nem prontidão operacional.

## 2. Inventário por módulo

| Módulo | Superfícies/operações observadas no código | Evidência de Campo e limites |
|---|---|---|
| **Works** (`obras`) | Rotas de obras, detalhe, visitas, ocorrências, acções, medições, orçamento e relatórios. `VisitaDialog` cria visitas; `OcorrenciaDialog` cria ocorrências e pode carregar fotografias. | IndexedDB/fila offline próprias para `visita`, `ocorrencia` e `foto`; snapshots de obra, visitas, ocorrências e acções. Sincronização ao recuperar rede/foco/visibilidade. Não é offline transversal. Logout explícito verifica pendências e bloqueia a saída se existirem; ao trocar de conta, limpa snapshots/fotos da identidade anterior e preserva operações pendentes. A política de retenção/quota e os ensaios de troca de workspace/conta continuam a exigir validação. |
| **Inspect** | Rotas de auditorias, NC, rastreabilidade, recepção, transformação, HACCP, controlos e higienização. Páginas consultam e escrevem entidades `inspect_*`; auditorias guardam resultados, medições, evidências e submissões/adendas. | Operações de registo online observadas em auditorias, recepção, monitorização e higienização. Não foi identificada fila offline equivalente à Works. Não assumir captura offline. |
| **Perito** | Rotas de processo e vistoria. Criação de processo, imóvel, intervenientes e vistoria; detalhe de vistoria inclui zonas, observações, evidências, medições, análise e alterações de registo. | Upload de evidências para Storage e registos operacionais observados. Não foi identificada fila offline. Potencial para recolha em Campo, mas requer limites de contexto, autorização e política de evidências. |
| **Vet** (`canil`) | Rotas de animais, agenda, reservas e detalhe. Hooks para listar/criar/actualizar animais, registos clínicos e consultar reservas/agenda. | Operações clínicas e de agenda observadas; não foi identificada fila offline. Dados clínicos e pessoais exigem classificação antes de qualquer cache local. |
| **Lex** (`juridico`) | Rotas de dashboard, processo e relatório FIRAC. Modelo funcional prevê factos, questões, fontes, aplicação, conclusões, documentos, prazos e tarefas; existem fluxos de conclusão versionada. | Não foi identificada superfície/fila offline. Dados processuais e documentos têm sensibilidade elevada. Escritório deve ser referência inicial; qualquer Campo exige análise específica de confidencialidade. |
| **Compliance** | Não foi encontrada rota operacional `/compliance` nem páginas operacionais em `src/App.tsx`. Existem preparação documental e FAQs públicas; módulo não está implementado para utilização. | Sem superfície operacional para classificar. Adiar Campo até existir MVP funcional e contratos de dados/permissões. |
| **Dev** (legado) | Rotas `/dev`, projectos e ADR continuam em `src/App.tsx`. | Não avaliado em profundidade; não incluir na primeira implementação transversal sem decisão sobre permanência. |

## 3. Core transversal

- `/dashboard` apresenta `CountdownWidgetsBoard` e `CorePlanner`.
- Não foi encontrada rota `/m/*` nem shell mobile semântico.
- A PR em preparação para a issue #468 acrescenta um selector explícito Campo/Escritório, persistido em `localStorage` por utilizador e workspace. É uma preferência de interface, não uma permissão nem uma alteração automática de capacidades; a implementação só deve ser considerada integrada após CI/review.
- Responsividade/breakpoint não equivale a modo operacional.
- As dependências #456, #458 e #459 devem ser reconciliadas antes de agregar tarefas/actividade. Não duplicar tarefas dos módulos em `core_tasks`.

## 4. Matriz preliminar de operações

| Operação | Módulo | Modo potencial | Offline observado | Decisão necessária |
|---|---|---|---|---|
| Consultar acções atribuídas | Works | Campo | Fila/snapshots Works; query de atribuições precisa de desenho próprio | Confirmar acesso mínimo e RLS; não reutilizar query de escritório com efeitos laterais |
| Registar visita/diário | Works | Campo | Sim, fila Works | Definir captura permitida e confirmação local vs remota |
| Registar ocorrência | Works | Campo | Sim, fila Works | Confirmar relações, idempotência e upload separado |
| Anexar fotografia | Works | Campo | Fila específica | Validar Storage, MIME/tamanho, metadados e falha entre upload e metadados |
| Analisar/atribuir/encerrar ocorrência | Works | Escritório | Não classificado como seguro offline | Manter no fluxo de escritório na primeira fatia |
| Responder a critério de auditoria | Inspect | Campo potencial | Não identificada | Definir rascunho/submissão, concorrência e evidência |
| Registar recepção/temperatura | Inspect | Campo potencial | Não identificada | Definir campos mínimos, autoria e autorização |
| Registar higienização/controlo | Inspect | Campo potencial | Não identificada | Definir tarefa, plano aplicável e evidência |
| Criar observação/medição por zona | Perito | Campo potencial | Não identificada | Definir captura sem permitir alteração de análise/conclusão |
| Anexar evidência de vistoria | Perito | Campo potencial | Não identificada | Validar Storage, URLs assinados, proveniência e retoma |
| Registo clínico/observação animal | Vet | Campo potencial | Não identificada | Definir acesso por papel, autoria clínica e protecção de dados |
| Diligência/prazo/documento | Lex | A decidir | Não identificada | Classificar confidencialidade e origem do prazo |
| Controlos/evidências | Compliance | A decidir após MVP | Não aplicável | Não antecipar desenho operacional |

## 5. Regras transversais

1. Não existe um único modelo de captura: Works tem fila offline própria; Inspect, Perito e Vet têm operações online observadas; Lex exige análise de confidencialidade; Compliance não tem superfície operacional.
2. Não alargar RLS genérica para simular Campo. O modelo Works documenta riscos de usar `viewer` ou um papel global para utilizadores com acesso limitado a tarefas.
3. Separar captura de decisão e administração. Configuração, análise complexa, atribuição e fecho permanecem no Escritório até definição específica por domínio.
4. Não cachear dados sensíveis por defeito. Revalidar autorização no servidor; revogação bloqueia novas leituras/submissões online, mas não apaga dados já descarregados num dispositivo offline. Os snapshots Works observados não têm TTL visível; esta janela de exposição tem de ser assumida e limitada por política explícita.
5. Distinguir estado técnico (rascunho local, pendente, sincronizado, conflito, erro) do estado de negócio.
6. Aprovações têm de apontar para uma versão exacta.

## 6. Lacunas F0

| ID | Lacuna | Prioridade | Critério de saída |
|---|---|---|---|
| F0-01 | Matriz completa de rotas e operações por página, incluindo uploads e transições | Alta | Rotas activas classificadas e operações ligadas a tabela/RPC/Storage e actor |
| F0-02 | Matriz RLS/grants por entidade e papel para Works, Inspect, Perito e Vet | Crítica | Policies/grants inspeccionados e testes JWT por perfil |
| F0-03 | Modelo de acesso Campo Works | Crítica | Decisão formal e testes negativos; não introduzir papel global `field_worker` |
| F0-04 | Ciclo de vida IndexedDB Works | Alta | Confirmar em testes o bloqueio de logout com pendências, limpeza de cache ao trocar de conta, isolamento por workspace, revogação, quota e retenção |
| F0-05 | Taxonomia de estados e idempotência | Alta | Contrato aprovado sem acoplar Core às tabelas dos módulos |
| F0-06 | Operações Inspect elegíveis para Campo | Alta | Lista explícita de operações, campos, estados e evidências |
| F0-07 | Operações Perito elegíveis para Campo | Média | Captura/evidência definidas sem edição de análise/conclusão |
| F0-08 | Vet e Lex: limites de dados/confidencialidade | Média | Classificação de dados, papéis e operações permitidas |
| F0-09 | Compliance: adiar Campo até MVP | Média | Domínio e permissões implementados e validados |
| F0-10 | Core: tarefas e actividade read-only | Alta | Reconciliar #456, #458, #459 sem duplicar fonte de verdade |
| F0-11 | Exposição de snapshots Works após revogação offline | Crítica | Definir TTL, revalidação online, minimização de dados, comportamento sem ligação e UX de pendências rejeitadas por RLS; testar janela de exposição |

## 7. Política inicial de cache offline Works

**Estado:** proposta documental para o piloto; não implementada nem validada em dispositivos reais. O limite de 24 horas é uma decisão operacional inicial a validar, não um prazo imposto por lei.

### 7.1. Princípio

A recuperação da ligação deve desencadear automaticamente a revalidação e a sincronização, sem exigir que o utilizador reinicie manualmente o trabalho. A ligação não deve ser tratada como autorização: só a confirmação do servidor valida a sessão, a membership, o workspace e as permissões.

### 7.2. Comportamento

1. **Durante a falta de ligação:** permitir consulta dos snapshots Works apenas enquanto estiverem dentro da janela máxima de 24 horas desde a última confirmação online bem-sucedida. A interface deve indicar que os dados são locais e podem estar desactualizados.
2. **Janela ultrapassada:** não apresentar os snapshots expirados; informar que é necessária ligação para revalidar o acesso. Não apagar automaticamente operações ainda pendentes.
3. **Ligação recuperada:** iniciar revalidação automática da sessão, membership, workspace e permissões antes de renovar ou voltar a disponibilizar dados protegidos.
4. **Revalidação autorizada:** actualizar os dados de referência e retomar a sincronização da fila pendente, respeitando idempotência, RLS e regras de conflito do domínio.
5. **Acesso revogado ou workspace inválido:** bloquear novas leituras protegidas e impedir a sincronização não autorizada. Preservar operações locais pendentes, assinalá-las como bloqueadas/rejeitadas e encaminhá-las para resolução explícita; nunca descartá-las silenciosamente.
6. **Falha técnica na revalidação:** não interpretar timeout, erro de rede ou indisponibilidade do servidor como autorização. Manter a distinção entre falta de ligação e rejeição explícita de autorização.
7. **Logout ou mudança de conta:** manter as protecções existentes; limpar cache de leitura da identidade anterior segundo o ciclo de vida autenticado, sem eliminar operações pendentes.

### 7.3. Requisitos de implementação e teste

- Guardar o instante da última confirmação online bem-sucedida por identidade/workspace e validar a idade dos snapshots no momento de leitura, não apenas na gravação.
- Revalidar também quando a aplicação regressa ao primeiro plano ou recupera conectividade; não depender de sincronização em background garantida pelo browser.
- Não expor conteúdo protegido enquanto a revalidação necessária estiver em curso após recuperação da ligação.
- Testar relógio alterado no dispositivo, sessão expirada, membership revogada, mudança de workspace, indisponibilidade do servidor, fila pendente, conflito, duplicação, upload interrompido e reinício da aplicação.
- Não tratar uma operação pendente como sincronizada até existir confirmação verificável do servidor.
- Definir UX clara para operações pendentes que sejam rejeitadas por RLS ou por regras de negócio, preservando o payload para recuperação autorizada.

## 8. Próxima sequência

1. Fechar F0-01 para Works, Inspect, Perito e Vet com inventário de operações e ficheiros.
2. Auditar policies/grants e testes por JWT para operações candidatas.
3. Resolver F0-11: os snapshots Works não têm TTL visível e podem continuar acessíveis sem ligação após revogação da membership; decidir e implementar política de cache antes de expor nova superfície.
4. Completar validação do ciclo de vida offline Works (a protecção de logout/troca de conta já existe no código; faltam ensaios de quota, revogação e workspace).
5. Só então decidir o vertical slice online-first do Works Campo e reutilização da fila.
6. Não iniciar modo Campo Inspect/Perito/Vet, nem migrações ou alterações Supabase remotas nesta fase.

## 9. Limitações

Leitura estática de ficheiros em `main`; não foram executadas consultas remotas, testes JWT, testes em dispositivos reais nem E2E. A matriz é preliminar, não uma auditoria exaustiva de cada controlo da interface. A ausência de fila identificada não prova impossibilidade técnica, apenas que não foi observada.

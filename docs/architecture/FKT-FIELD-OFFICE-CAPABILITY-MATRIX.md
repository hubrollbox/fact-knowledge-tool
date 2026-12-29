# FKT — Matriz de capacidades Campo / Escritório

> **Nota de actualização — 29-12-2026:** esta matriz é um inventário histórico de 03/12/2026 e não representa a decisão actual de distribuição. A decisão de produto define FKT Campo como aplicação móvel Android e FKT Escritório como aplicação desktop e web. Para a matriz de produto actual, consultar `docs/product/FKT-CAMPO-ESCRITORIO-CAPABILITY-MATRIX.md` e `docs/product/FKT-APLICACOES-ANDROID.md`. As linhas abaixo continuam úteis como registo histórico de capacidades candidatas, não como declaração de disponibilidade.

**Estado:** matriz inicial para validação; não declara funcionalidades implementadas  
**Referência:** auditoria de 03/12/2026 · Issue #468

## 1. Legenda

- **C** — operação candidata a Campo; depende de validação funcional, técnica e de permissões.
- **E** — operação candidata a Escritório.
- **C/E** — pode existir nos dois modos com interacção/permissões distintas.
- **Consulta** — leitura resumida no Campo; detalhe completo no Escritório.
- **N/A** — não assumir necessidade de Campo sem caso de uso demonstrado.
- **Por inventariar** — não confirmada no código actual.

A matriz é orientação de produto. Não afirma que as operações estão implementadas, activas ou autorizadas.

## 2. Capacidades transversais do Core

| Capacidade | Campo | Escritório | Responsabilidade |
|---|---|---|---|
| Identidade e sessão | Consulta/estado | Gestão da sessão | Core |
| Workspace e módulo activo | Consulta/alternância controlada | Selecção e gestão autorizada | Core |
| Perfil e preferências | Consulta mínima | Edição | Core |
| Tarefas Core | Consulta das tarefas do workspace; sem atribuição pessoal hoje | Criar, concluir/reabrir e eliminar conforme papel | Core |
| Actividade/histórico | Consulta resumida | Consulta detalhada autorizada | Core + origem |
| Notificações | Alertas accionáveis | Gestão/contexto completo | Core + origem |
| Pesquisa | Contextual limitada | Transversal | Core |
| Membros/permissões | Consulta mínima | Gestão autorizada | Core |
| Configuração workspace | N/A por defeito | Gestão | Core |
| Estado offline | Pendências, erros e retry permitido | Diagnóstico e recuperação | Core |
| Relatórios/exportações | Consulta se publicados | Preparação e exportação | Domínio + Core |
| Auditoria | Consulta limitada | Consulta detalhada autorizada | Core + domínio |

## 3. FKT Core

O Core é um produto funcional, não uma camada neutra.

**Estado observado em main — 13-12-2026:** o FKT Core integra o percurso de criação do workspace, tem dashboard navegável em `/dashboard` e disponibiliza capacidades próprias, incluindo tarefas Core, planeamento e countdowns, além de servir de base aos módulos activos. A sua gestão de validade/prorrogação também está presente na Administração Global.

O Core é um produto funcional gratuito e autónomo, não apenas uma camada técnica. Esta matriz continua a distinguir capacidades existentes de capacidades propostas: a decisão de autonomia do produto não significa que todo o catálogo conceptual esteja implementado. A agregação transversal de pendências e outras capacidades continuam sujeitas ao estado das issues próprias.

| Operação | Campo | Escritório | Notas |
|---|---|---|---|
| Ecrã Hoje | C | E | Junta tarefas/pendências autorizadas sem duplicar fontes |
| Consultar tarefas atribuídas | C | C/E | Só quando a atribuição existe e é validada |
| Concluir tarefa operacional | C | C/E | Actor, instante e estado |
| Criar/editar tarefa Core | Limitado | E | Definir campos e operações rápidas |
| Atribuir tarefas | N/A | E | Depende de papéis e directório |
| Actividade transversal | Consulta resumida | E | Projecção de leitura com proveniência |
| Membros e permissões | Consulta mínima | E | Não expor emails desnecessários |
| Preferências | Consulta | E | Tema, modo preferido |
| Gestão de workspace | N/A | E | Operação estrutural |
| Sincronização | Ver estado/retry | Diagnosticar/resolver | Serviço transversal |

## 4. FKT Works — slug técnico obras

| Operação | Campo | Escritório | Notas |
|---|---|---|---|
| Consultar obra atribuída | C | C/E | Resumo e contexto essencial |
| Visita/diário | C | E | Captura no terreno; revisão no escritório |
| Ocorrência | C | E | Foto + nota + classificação mínima |
| Fotografia/evidência | C | E | Upload independente e idempotente |
| Medição/leitura | C | E | Separar recolha de revisão/validação |
| Acção atribuída | C | C/E | Execução no campo; gestão completa |
| Análise técnica | Consulta | E | Fundamentação posterior |
| Orçamento/importação/versões | N/A | E | Operações estruturais |
| Relatórios PDF | Consulta se publicados | E | Preparação/exportação |
| Aprovação | C se fluxo autorizar | E | Versão exacta e auditoria |

**Código observado:** rotas Works em src/App.tsx; offline específico em src/modules/obras/offline. A fila suporta visita, ocorrência e fotografia, incluindo criação e actualização offline optimista de visitas/ocorrências, snapshots e cache de fotos. Acções e actividades de planeamento têm responsável_user_id, mas não entram na fila offline. Não assumir que medições, orçamentos, documentos, recepções, formulários ou todas as operações estão cobertos. O logout não chama a limpeza existente; snapshots e fotos não têm limpeza por utilizador observada.

## 5. FKT Inspect — slug inspect

| Operação | Campo | Escritório | Notas |
|---|---|---|---|
| Consultar estabelecimento/plano | C | C/E | Parâmetros vigentes e contexto |
| Temperaturas/monitorização | C | E | Hora, equipamento, responsável e limites aplicáveis |
| Higienização | C | E | Executar tarefa definida |
| Recepção de mercadoria | C | E | Lote, fornecedor e verificações |
| Checklist/controlo | C | E | Versão do modelo e responsável |
| Desvio/não conformidade | C | E | Captura no campo; avaliação no escritório |
| Acção correctiva/eficácia | Execução autorizada | E | Verificação pode exigir competência própria |
| Plano HACCP/configuração | Consulta | E | Sem edição estrutural no fluxo de Campo |
| Auditoria/relatórios | Consulta | E | Análise e exportação |

**Código observado no código e esquema remoto:** monitorização e higienização têm tarefas geradas, atribuições por controlo/plano, RLS de leitura e RPCs SECURITY DEFINER para submissão/correcção que revalidam actor, papel, atribuição e estado. Registos originais e eventos são preservados. Evidência usa bucket privado, Edge Function ACTIVE com JWT e RPC de registo; não upload directo genérico. Não foi encontrado adaptador offline. O Campo deve usar as RPCs existentes e respeitar a atribuição activa e regras de registo retroactivo.

## 6. FKT Perito — slug perito

| Operação | Campo | Escritório | Notas |
|---|---|---|---|
| Consultar processo/vistoria | C | C/E | Acesso autorizado |
| Observação por zona | C | E | Zona e contexto |
| Fotografia/evidência | C | E | Origem e ligação à observação |
| Medição | C | E | Unidade, método e contexto |
| Análise pericial | Consulta | E | Fundamentação e interpretação |
| Conclusão/recomendação | N/A | E | Exige contexto e revisão |
| Relatório pericial | Consulta se publicado | E | Preparação e emissão controladas |
| Aprovação/assinatura | Apenas se fluxo definir | E | Não presumir validade jurídica de um toque |

**Código observado:** rotas de processos e vistorias em src/App.tsx. A fundação de dados usa RLS de leitura nas tabelas; as escritas são disponibilizadas por RPCs controladas para criar vistorias, áreas e observações. A captura móvel deve usar essas RPCs, não DML directo. Evidências, medições e operações disponíveis têm de ser cruzadas com as funções e permissões antes de definir offline.

## 7. FKT Lex — slug técnico juridico

| Operação | Campo | Escritório | Notas |
|---|---|---|---|
| Consultar agenda/prazos | C | C/E | Fonte e fuso horário definidos |
| Nota de diligência | C | E | Rascunho com autoria e instante |
| Captura de documento | C se autorizada | E | Confidencialidade e retenção local por avaliar |
| Registo de diligência | C | E | Distinguir nota informal de acto validado |
| Análise FIRAC | Consulta | E | Análise estruturada |
| Minutas/peças | N/A | E | Redacção e revisão |
| Dossier/partes | Consulta mínima | E | Dados pessoais e segredo profissional |
| Prazos críticos | C | E | Alertas não substituem controlo profissional |
| Submissão/assinatura | N/A por defeito | E | Não presumir integração oficial |

**Código observado:** rotas Lex e relatório FIRAC; useProcessos executa consultas, INSERT e UPDATE online sobre juridico_processos. Não foi encontrado adaptador offline. Offline exige avaliação reforçada de confidencialidade, documentos privados, retenção e dispositivo partilhado.

## 8. FKT Vet — slug técnico canil

| Operação | Campo | Escritório | Notas |
|---|---|---|---|
| Consultar ficha do animal | C | C/E | Informação necessária |
| Pesagem | C | E | Data, unidade, autor e contexto |
| Cuidado executado | C | E | Acto, responsável e instante |
| Observação/fotografia | C | E | Política de imagem/consentimento quando aplicável |
| Medicação/tratamento | C apenas se fluxo clínico validado | E | Não simplificar dose/prescrição |
| Historial clínico | Consulta resumida | E | Acesso controlado |
| Genealogia/ninhadas | N/A | E | Gestão estrutural |
| Agenda | C | E | Execução de tarefa atribuída |
| Decisão clínica | N/A por defeito | E | Profissional e fluxo adequados |

**Código observado:** módulo técnico canil, rotas de animais e agenda; AgendaDiaria consulta reservas, alertas de cuidados e registos clínicos do dia. Existem hooks de leitura/escrita clínica. O nome de produto é FKT Vet; slug e directório continuam canil. Não foi encontrado adaptador offline; dados clínicos exigem política local própria.

## 9. FKT Compliance — slug compliance

| Operação | Campo | Escritório | Notas |
|---|---|---|---|
| Consultar controlo atribuído | C | C/E | Requisito, âmbito e versão |
| Executar controlo | C | E | Resultado e responsável |
| Anexar evidência | C | E | Proveniência, acesso e retenção |
| Registar observação/lacuna | C | E | Sem declarar conformidade automática |
| Inventário de tratamentos | Consulta | E | Estrutura e revisão |
| Avaliação de aplicabilidade | N/A por defeito | E | Decisão humana fundamentada |
| Avaliação de conformidade | N/A por defeito | E | Não automatizar conclusão |
| Plano de acção | Execução atribuída | E | Gestão e verificação |
| Dossier/relatório | Consulta se publicado | E | Exportação e revisão |

**Código observado:** slug no catálogo/tipos. No inventário de directórios src/modules de 03/12/2026 não foi encontrado src/modules/compliance. A descrição pública não prova implementação funcional.

## 10. FKT Dev — legado retirado da experiência activa

| Operação | Campo | Escritório | Notas |
|---|---|---|---|
| Consultar projecto/tarefa | Consulta | C/E | Caso de uso de Campo por demonstrar |
| Nota de execução | C apenas se justificada | E | Não criar por simetria |
| Evidência de teste/instalação | C se houver contexto real | E | Definir entidade e fluxo |
| Código, ADR e arquitectura | N/A | E | Actividade predominantemente de escritório |
| Gestão de projectos | N/A | E | Planeamento e revisão |

**Decisão provisória:** avaliar necessidade real antes de construir superfície Campo. Arquitectura transversal não obriga todos os módulos a terem as mesmas funções.

## 11. Regras para incluir uma operação no Campo

Só incluir quando:
1. existe caso de uso real no contexto de execução;
2. a informação pode ser recolhida com qualidade suficiente;
3. responsável e autorização estão definidos;
4. não exige análise/contexto indisponível;
5. existe estratégia online/offline;
6. o resultado tem significado inequívoco no domínio;
7. a experiência reduz esforço sem esconder riscos ou campos obrigatórios.

Se algum ponto falhar, manter no Escritório ou apenas permitir consulta no Campo.

## 12. Estados de negócio e sincronização

Estados de sincronização (local, pendente, a sincronizar, sincronizado, bloqueado, conflito e erro) não substituem estados de negócio.

Exemplo: uma ocorrência pode estar «aberta» no Works e «sincronizada» tecnicamente. São dimensões distintas.

## 13. Pendências de inventário

- [ ] Mapear cada rota para operação e componente de domínio.
- [x] Inventário read-only dos oito buckets Storage, configurações, policies `storage.objects` e Edge Functions de ficheiros; ver `docs/privacy/FKT-WORKS-DATA-MAP-AND-DPA-DRAFT.md`, secção 10.11 (13/12/2026).
- [ ] Completar o mapa das tabelas de metadados, RPCs, relações e fluxos de cada bucket; validar autorização e comportamento em sessões reais.
- [ ] Confirmar tarefas atribuídas existentes por módulo.
- [ ] Confirmar modelos de checklist e versionamento no Inspect.
- [ ] Mapear evidências, medições e estados do Perito.
- [ ] Avaliar risco de dados locais no Lex.
- [ ] Confirmar implementação funcional do Compliance fora do catálogo público.
- [ ] Decidir se Dev precisa realmente de modo Campo.
- [ ] Definir retenção e limpeza local por classe de dados.

## 14. Estado

Matriz inicial criada a partir do catálogo, rotas e código consultados. Não equivale a auditoria completa de todas as tabelas, policies RLS ou operações. Deve ser preenchida e validada antes da implementação de cada adaptador.

## 15. Verificação operacional Core / Works / Inspect — 03/12/2026

A consulta ao esquema remoto e ao código confirma:
- **Core:** `core_tasks` não tem atribuição individual. O Hoje não pode rotular estas tarefas como pessoais.
- **Works:** `obras_acoes` e `obras_actividades` têm `responsavel_user_id`; a fila offline cobre visitas, ocorrências e fotografias, não acções nem actividades. A fila também permite updates optimistas de visitas/ocorrências existentes.
- **Inspect:** `inspect_monitoring_tasks` e `inspect_cleaning_tasks` são geradas por RPC; atribuições ligam-se ao controlo/plano, e não directamente à tarefa. As policies e RPCs validam membership e atribuição activa. Registos são append-only e correcções geram eventos.
- **Evidências Inspect:** bucket privado `inspect-evidencias`, Edge Function `upload-inspect-record-evidence` ACTIVE com JWT e RPC de registo que valida path e objecto Storage. Não há upload directo genérico a partir do cliente.

Esta verificação é mais recente e prevalece sobre notas anteriores da matriz que indiquem que a fundação Inspect ainda não está aplicada na BD remota. Ver também `FKT-FIELD-OFFICE-OPERATIONAL-AUDIT-2026-12-03.md`.


---


## 15. Acesso, convite e encaminhamento das experiências — decisão de 08-12-2026

| Tipo de utilizador | Experiência autorizada | Entrada | Limites |
|---|---|---|---|
| Owner/utilizador com ambas | Campo + Escritório | Escolhe no onboarding o destino inicial | A escolha não altera permissões; pode usar a outra experiência depois |
| Utilizador apenas Campo | Campo | Convite específico + instalação/abertura móvel | Sem acesso ao Escritório; limitado a workspace, módulo, recursos e operações atribuídos |
| Utilizador apenas Escritório | Escritório | Onboarding/convite para a web | Sem acesso ao Campo, salvo concessão explícita posterior |

Regras transversais:
- Não existe selector permanente Campo/Escritório no dashboard ou painel.
- O onboarding apresenta apenas experiências para as quais já existe autorização efectiva.
- A escolha Campo encaminha para a PWA instalada ou para instruções/link de instalação; a escolha Escritório mantém o destino web actual.
- Instalar a PWA não aceita convites nem concede permissões. A aceitação requer autenticação e validação server-side.
- O convite tem âmbito explícito: workspace, módulo, recursos, permissões, experiência permitida, emissor, validade e estado/revogação.
- A autorização é aplicada no servidor/RLS e em todas as operações; a matriz funcional de cada módulo continua a determinar o que pode ser executado em Campo.
- A preferência de entrada é distinta da autorização e não pode ser usada para a conceder.

**Estado:** decisão de produto aprovada; implementação por auditar. Esta tabela não afirma que convites Campo-only ou a PWA dedicada já estejam funcionais.


---


## 16. Regra obrigatória — Campo-only limitado a entidades atribuídas (08-12-2026)

| Contexto | Âmbito de dados |
|---|---|
| Utilizador Campo-only | Apenas obras, processos, tarefas ou outras entidades explicitamente atribuídas à sua identidade autenticada |
| Utilizador com Campo + Escritório | Mantém as permissões do seu papel no Escritório; no Campo aplica-se a matriz funcional e o âmbito que lhe foi atribuído para a experiência de terreno |
| Membership de workspace sem atribuição | Não concede, por si só, acesso Campo-only a todas as entidades |

Requisitos de segurança:
- A atribuição é validada no servidor e aplicada em RLS, RPCs, Edge Functions, Storage, exportações e operações em lote.
- Conhecer o UUID, URL ou caminho de um ficheiro não pode contornar a atribuição.
- Revogar/expirar atribuição retira o acesso às entidades e respectivos anexos.
- O convite não pode converter-se implicitamente numa membership com leitura workspace-wide.
- Os modelos e operações de cada módulo mantêm as suas regras de domínio; a implementação deve reutilizar atribuições existentes quando forem semanticamente adequadas e criar adaptadores específicos quando necessário.

**Estado:** requisito funcional confirmado; mapeamento técnico por módulo e implementação ainda pendentes.


---


## 17. Situação técnica inicial das atribuições por módulo — 08-12-2026

| Módulo | Estado observado na BD oficial | Trabalho necessário |
|---|---|---|
| Works | Policies de obras/acções/actividades por workspace; sem atribuição autenticada por obra identificada nesta auditoria | Criar e impor atribuição por obra e propagar para registos dependentes/anexos |
| Inspect | Atribuições por auditoria, estabelecimento, limpeza e monitorização; grants/permissões próprios | Auditar cobertura de todas as tabelas filhas e garantir que a leitura individual fica limitada à atribuição activa |
| Perito | Participantes de processo são contactos sem user_id; processos com leitura workspace-level | Ligar utilizador autenticado ao processo e aplicar isolamento por processo |
| Lex | Processos com leitura workspace-level | Criar atribuição autenticada por processo e impor em todas as operações |
| Vet | Animais com leitura workspace-level | Criar atribuição autenticada à entidade/tarefa adequada e impor em todas as operações |
| Compliance | Não concluído o inventário de atribuições | Auditar antes de definir desenho |

Este quadro resulta de consultas ao esquema, policies e Edge Functions, não é uma certificação completa de segurança. O inventário read-only dos oito buckets e das policies Storage foi concluído em 13/12/2026; continuam pendentes o mapeamento completo das tabelas filhas/metadados, RPCs e restantes Edge Functions, bem como testes autenticados de isolamento e revogação. Não avançar para uma migração transversal antes de fechar esses pontos.

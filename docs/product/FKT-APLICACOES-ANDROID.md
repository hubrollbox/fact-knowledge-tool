# FKT — Aplicações Android: Escritório e Campo

**Estado:** visão de produto aprovada; âmbito funcional do Escritório e da primeira versão do Campo confirmado; critérios de aceitação, arquitectura e implementação por definir.  
**Repositório:** `hubrollbox/fact-knowledge-tool`  
**Decisão:** duas aplicações Android distintas, integradas no mesmo ecossistema FKT.

## 1. Objectivo

Disponibilizar duas aplicações Android complementares:

- **FKT Escritório** — aplicação gratuita que disponibiliza, em Android, todas as capacidades do FKT Core que já estejam operacionais na aplicação web, adaptadas à utilização móvel.
- **FKT Campo** — aplicação destinada à execução de trabalho técnico no terreno. Deve apresentar uma interface comum, adaptada aos módulos activos e às permissões do utilizador. Não será criada uma APK por módulo.

As duas aplicações são distintas na instalação e na experiência, mas não constituem plataformas independentes. O Zoho Books mantém-se apenas como referência de usabilidade para o Escritório, não como especificação a copiar.

## 2. Âmbito funcional confirmado — FKT Escritório

A primeira versão do FKT Escritório deve incluir todas as capacidades do FKT Core que estejam efectivamente operacionais na aplicação web, adaptadas a Android. O inventário documental actual identifica:

- gestão de workspaces;
- gestão de membros e permissões;
- entidades;
- projectos;
- assuntos;
- tarefas;
- agenda;
- acompanhamento da actividade;
- Tesouraria (Finance), que integra o Core.

O Arquivo documental não está incluído nesta lista enquanto não estiver operacional na aplicação web. Não deve ser anunciado nem tratado como funcionalidade disponível por estar previsto no âmbito transversal do Core.

A lista deve ser confirmada contra a aplicação web durante a preparação técnica, para distinguir capacidades realmente operacionais de funcionalidades apenas documentadas ou parcialmente implementadas. Esta confirmação não reduz o âmbito aprovado: o objectivo continua a ser cobrir todas as capacidades Core operacionais.

## 3. Continuidade entre aplicações

As duas aplicações pertencem ao mesmo ecossistema e devem utilizar:

- a mesma conta e autenticação FKT;
- o mesmo workspace e contexto de organização;
- os mesmos dados e registos autorizados;
- as mesmas permissões, módulos activos e regras de acesso;
- uma fonte de verdade comum no backend.

O trabalho efectuado numa aplicação deve ficar disponível na outra, respeitando permissões e o estado de sincronização. Não se criam contas, workspaces ou cópias funcionais independentes para cada aplicação.

## 4. Âmbito funcional confirmado — FKT Campo (primeira versão)

A primeira versão do FKT Campo deve permitir, sempre dentro das permissões do utilizador e das capacidades disponibilizadas por cada módulo:

- consultar trabalho e tarefas atribuídos;
- executar tarefas e checklists;
- criar e actualizar registos autorizados;
- recolher fotografias e outras evidências;
- registar observações e notas;
- executar aprovações quando o módulo o permitir.

A primeira versão funciona online. Não inclui funcionamento offline nem sincronização diferida. A disponibilidade de cada operação depende do módulo activo e das respectivas capacidades e autorizações; esta definição não significa que todos os módulos já suportem todos os fluxos.

## 5. Modelo comercial

- O **FKT Core é gratuito** e funciona como porta de entrada para o ecossistema FKT.
- A gratuitidade não é um período experimental nem termina automaticamente ao fim de 12 meses.
- A conta mantém-se elegível enquanto existir actividade. Uma conta sem actividade durante 12 meses consecutivos será bloqueada.
- A definição técnica exacta do que conta como actividade tem de ser documentada antes da implementação.
- O FKT Escritório, enquanto aplicação de acesso ao Core, não deve introduzir um período experimental ou uma conversão automática para pagamento.
- Não ficam definidos neste documento preços ou condições comerciais do FKT Campo nem dos módulos.

## 6. Âmbito da primeira versão

- Duas aplicações Android distintas: FKT Escritório e FKT Campo.
- FKT Escritório com todas as capacidades Core operacionais na aplicação web, adaptadas a Android.
- FKT Campo com interface transversal, adaptável aos módulos activos e às permissões.
- Integração com a conta, workspace, permissões e dados existentes do FKT.
- Continuidade dos dados entre as duas aplicações, com comportamento online.

**Fora da primeira versão:** funcionamento offline e sincronização diferida. Estes temas ficam no roadmap de evolução e não devem atrasar a primeira entrega.

## 7. Princípios de produto

1. Uma plataforma FKT, duas aplicações Android especializadas.
2. Uma só identidade, conta, workspace, modelo de permissões e fonte de verdade.
3. O FKT Escritório disponibiliza o Core operacional, privilegiando gestão, consulta, análise e configuração.
4. O FKT Campo privilegia execução técnica e recolha de informação no terreno.
5. A interface do Campo adapta-se aos módulos activos e às permissões; não se fragmenta em aplicações por módulo.
6. Nenhuma aplicação pode contornar as autorizações do servidor ou expor dados de outro workspace.
7. Não anunciar como disponível qualquer funcionalidade que ainda não esteja implementada e validada.

## 8. Critérios de aceitação — produto

Estes critérios definem o resultado funcional esperado. Não escolhem tecnologia nem substituem os testes técnicos de implementação.

### FKT Escritório
- Disponibiliza todas as capacidades do Core que estejam operacionais na aplicação web na data de fecho do âmbito, sem omissões silenciosas.
- Cada capacidade incluída permite executar, em Android, as operações que o utilizador autorizado consegue executar na web, respeitando as limitações justificadas da experiência móvel.
- A lista de capacidades e operações é inventariada e validada antes de declarar a aplicação pronta.
- O utilizador consegue autenticar-se, seleccionar o workspace a que tem acesso e consultar/gerir os dados permitidos.

### FKT Campo
- Apresenta o trabalho e as tarefas atribuídos ao utilizador no contexto e workspace correctos.
- Permite executar tarefas e checklists disponibilizadas pelo módulo activo.
- Permite criar e actualizar apenas os registos autorizados.
- Permite anexar fotografias e outras evidências aos registos/fluxos que as suportem.
- Permite registar observações e notas nos fluxos autorizados.
- Só apresenta/permite aprovações quando o módulo e as permissões do utilizador as suportem.
- Não apresenta como disponível um fluxo que o módulo ainda não implemente.

### Integração, segurança e funcionamento
- Ambas as aplicações usam a mesma conta FKT e os workspaces existentes; não criam um universo paralelo de dados.
- Uma alteração efectuada numa aplicação fica disponível na outra através do backend, após conclusão bem-sucedida da operação online.
- As permissões e o isolamento entre workspaces são aplicados pelo backend; a interface não é mecanismo de autorização.
- Um utilizador sem acesso não consegue consultar nem alterar dados, mesmo que tente aceder directamente à operação.
- A primeira versão exige ligação à Internet para operações com dados; não promete consulta ou edição offline.
- Erros de rede ou de operação são apresentados sem comunicar falsamente que os dados foram gravados.

### Condição de lançamento
Nenhuma aplicação é declarada pronta ou publicada antes de os critérios aplicáveis estarem demonstrados em testes funcionais e de segurança, com evidência registada. Funcionalidades indisponíveis ou não validadas ficam identificadas como tal.

## 9. Orientação para as páginas públicas

As páginas públicas futuras devem apresentar as aplicações como duas experiências Android complementares:

- **FKT Escritório:** acesso móvel às capacidades do FKT Core efectivamente operacionais.
- **FKT Campo:** execução de trabalho técnico no terreno, de acordo com os módulos activos e as permissões.

A comunicação pode descrever o âmbito de produto aprovado, mas deve distinguir claramente o que está planeado, em desenvolvimento e disponível. Não deve anunciar funcionalidades, compatibilidade por módulo, publicação nas lojas ou disponibilidade geral sem validação correspondente. A gratuitidade do Core pode ser comunicada sem prazo experimental; a regra de bloqueio por inactividade só deve ser explicada com condições exactas aprovadas e documentadas.

Estas orientações não autorizam alterações às páginas públicas nesta fase.

## 10. Roadmap

### Fase 1 — Definição do produto
- [x] Confirmar duas aplicações Android distintas.
- [x] Confirmar integração no mesmo ecossistema FKT.
- [x] Confirmar gratuitidade do FKT Core e regra de bloqueio por inactividade.
- [x] Adiar offline para uma versão posterior.
- [x] Confirmar que o FKT Escritório inclui todas as capacidades Core operacionais na aplicação web, adaptadas a Android.
- [x] Confirmar a proposta funcional da primeira versão do FKT Campo (consulta de trabalho atribuído, execução de tarefas/checklists, registos autorizados, evidências, observações/notas e aprovações suportadas pelo módulo; online).
- [x] Definir critérios de aceitação funcionais e de segurança para as duas aplicações.\n- [x] Definir orientações e limites factuais para o conteúdo futuro das duas páginas públicas (sem alterar páginas nesta fase).

### Fase 2 — Arquitectura e integração
- [ ] Avaliar a arquitectura Android e a estratégia de partilha de código.
- [ ] Definir autenticação, sessões, selecção/troca de workspace e permissões.
- [ ] Definir contratos de API e acesso aos dados existentes.
- [ ] Definir notificações, anexos, actualizações e distribuição das aplicações.
- [ ] Definir telemetria e tratamento de erros sem recolha excessiva de dados.

### Fase 3 — FKT Escritório
- [ ] Implementar a aplicação Android.
- [ ] Integrar as capacidades Core incluídas no âmbito aprovado.
- [ ] Validar acessos, navegação, desempenho e continuidade com a aplicação web.
- [ ] Publicar apenas após validação funcional e de segurança.

### Fase 4 — FKT Campo
- [ ] Implementar a aplicação Android com interface transversal.
- [ ] Definir a adaptação da interface aos módulos activos e permissões.
- [ ] Implementar os fluxos de trabalho de terreno aprovados por módulo.
- [ ] Validar que os registos ficam disponíveis no Escritório e vice-versa.
- [ ] Publicar apenas após validação funcional e de segurança.

### Fase 5 — Integração e lançamento
- [ ] Testar utilização alternada das duas aplicações com a mesma conta/workspace.
- [ ] Testar permissões, isolamento entre workspaces, falhas de rede e recuperação de sessão.
- [ ] Confirmar sincronização online e consistência dos dados.
- [ ] Preparar distribuição, suporte e documentação pública.

### Fase 6 — Evolução posterior
- [ ] Avaliar modo offline e sincronização diferida.
- [ ] Definir armazenamento local, fila, idempotência e resolução de conflitos.
- [ ] Testar revogação de permissões e protecção dos dados locais.
- [ ] Alargar capacidades de Campo aos módulos conforme a sua prontidão.

## 11. Questões em aberto — não assumir decisões

- Tecnologias/frameworks para as aplicações Android.
- Se haverá componentes partilhados ou bases de código independentes.
- Matriz de operações por módulo na aplicação Campo.
- Definição técnica de actividade para a regra de inactividade de 12 meses.
- Modelo de distribuição e publicação nas lojas.
- Âmbito comercial de Campo e dos módulos.

Estas decisões devem ser tratadas nas fases correspondentes, sem as antecipar por suposição.

## 12. Relação com trabalho anterior

A issue #468 documenta uma arquitectura anterior de Campo/Escritório como modos de uma única aplicação/PWA. Essa documentação contém trabalho técnico que pode continuar útil — sobretudo permissões, isolamento, segurança, sincronização e fluxos Works — mas a decisão de produto sobre a entrega Android fica substituída por este documento: **duas aplicações Android distintas**.

Não apagar nem descartar automaticamente a implementação PWA/Campo existente. Avaliar o que pode ser reutilizado na arquitectura das duas aplicações e identificar explicitamente o que fica legado, é dependência ou exige adaptação.

## 13. Critério de conclusão deste documento

A visão e o âmbito funcional do FKT Escritório estão registados. Isto não significa que a arquitectura esteja escolhida, que as aplicações estejam implementadas ou que as páginas públicas tenham sido alteradas.

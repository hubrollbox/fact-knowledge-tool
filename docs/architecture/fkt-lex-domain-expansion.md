# FKT Lex — expansão do domínio jurídico

**Decisão de produto:** 28/12/2026  
**Estado:** proposta de domínio para orientar implementação; não altera o esquema nem prova capacidades funcionais.

## 1. Objectivo

Evoluir o FKT Lex de uma experiência centrada em processos judiciais para uma plataforma de gestão de conhecimento e evidência jurídica que sirva empresas/departamentos jurídicos, consultores e profissionais de advocacia.

O princípio central é a rastreabilidade:

`Entidade → Dossier → Factos/Obrigações → Evidências → Análise → Fundamentação → Decisão/Acção`

O FKT Lex não pretende ser um ERP jurídico completo. Deve organizar informação, relações e prova de trabalho, reutilizando serviços transversais do FKT Core.

## 2. Unidade central: dossier jurídico

O conceito de produto é **dossier jurídico**, não apenas processo judicial.

Tipos de dossier a suportar progressivamente:
- Processo judicial ou administrativo.
- Contrato e ciclo de vida contratual.
- Parecer ou consulta jurídica.
- Investigação interna ou averiguação.
- Due diligence.
- Matéria de conformidade/regulatória.
- Outro assunto jurídico configurável.

A tabela existente `juridico_processos` é a âncora actual e deve manter compatibilidade. Não renomear a tabela nem fazer migração estrutural apenas para alterar nomenclatura. A generalização do campo `tipo`, dos metadados e dos fluxos deve ser desenhada com constraints, validação e migração explícitas.

Os campos específicos de processo judicial (por exemplo, tribunal e número de processo) devem continuar opcionais e só ser apresentados quando aplicáveis ao tipo de dossier.

## 3. Entidades e relações

### 3.1 Identidade transversal

- `core_entities` é o cadastro transversal existente para pessoas e organizações no workspace, com tipo, nome, email, telefone, NIF, morada e notas. Tem interface própria e já é consumido por Core, Tesouraria, Frotas, projectos e assuntos.
- `juridico_clientes` é actualmente uma tabela independente por workspace com nome, NIF, contacto, email e notas. Não tem ligação a `core_entities`; existe duplicação de identidade e atributos.
- **Decisão de desenho proposta:** `core_entities` passa a ser a identidade canónica. Acrescentar a `juridico_clientes` uma referência opcional `core_entity_id` com FK composta (`core_entity_id`, `workspace_id`) para `core_entities(id, workspace_id)` e unicidade por workspace, mantendo em `juridico_clientes` apenas atributos específicos do relacionamento jurídico. Não copiar automaticamente nem fundir fichas.
- `juridico_partes` representa o papel concreto num dossier e tem hoje `cliente_id` opcional para ligar a uma ficha de cliente. Como uma parte pode ser contraparte, testemunha, perito ou outro interveniente que não é cliente, a evolução deve permitir ligar directamente qualquer parte a `core_entities`, mantendo compatibilidade com `cliente_id` durante a transição.
- Uma pessoa/organização pode participar em vários dossiers e assumir papéis diferentes em cada um. As ligações têm de respeitar o workspace através de FKs compostas.
- A Supabase oficial foi consultada em modo de leitura: `core_entities`, `juridico_clientes`, `juridico_partes`, `core_subjects` e `juridico_processos` estavam sem registos na consulta de 28/12/2026. A migração pode ser planeada sem backfill de dados actuais, mas deve continuar a prever dados futuros e compatibilidade.

A pesquisa de potenciais conflitos continua limitada ao workspace e é um sinal para revisão humana. Não há pesquisa entre workspaces nem decisão automática de conflito.

### 3.1.1 Contrato técnico proposto para a integração

A revisão do esquema e dos formulários confirma que a integração não deve ser feita apenas acrescentando uma FK e alterando os nomes apresentados. A criação do cliente e a criação da entidade têm de ser uma única operação transaccional.

**Modelo de dados**
1. Acrescentar `juridico_clientes.core_entity_id uuid`, inicialmente anulável para compatibilidade, com FK composta para `core_entities(id, workspace_id)` e índice único parcial `(workspace_id, core_entity_id)` quando não nulo. Um registo jurídico de cliente corresponde a uma entidade Core no máximo uma vez por workspace.
2. Acrescentar `juridico_partes.core_entity_id uuid`, anulável, com FK composta para `core_entities(id, workspace_id)`. A parte mantém o seu nome/papel no dossier como fotografia contextual e pode referenciar uma pessoa/organização que nunca foi cliente.
3. Manter `juridico_partes.cliente_id` durante a transição. Quando ambos os identificadores existirem, um trigger deve confirmar que o cliente pertence à mesma entidade Core e ao mesmo workspace; rejeitar combinações divergentes. Quando a ficha de cliente já estiver ligada, a criação de uma parte por `cliente_id` deve preencher também `core_entity_id`.
4. Usar `ON DELETE RESTRICT` nas referências à entidade: apagar uma entidade com histórico jurídico ligado não pode apagar ou desligar silenciosamente clientes e intervenientes.
5. Não fundir automaticamente entidades com NIF/nome semelhantes. A correspondência é uma sugestão para revisão humana; a associação exige confirmação explícita.

**Operações e interface**
- Criar uma função RPC transaccional, executada como invocador (`SECURITY INVOKER`), para criar a entidade Core e a extensão `juridico_clientes` na mesma transacção. Validar utilizador autenticado, `workspace_can_write`, workspace recebido e tipo de entidade. Se qualquer inserção falhar, nenhuma das duas fichas fica criada.
- A interface «Novo cliente» passa a recolher o tipo de entidade (pessoa/organização) e chama apenas essa operação. A edição separa os campos de identidade Core dos dados próprios da relação jurídica.
- A interface de partes permite seleccionar uma entidade existente do workspace ou criar uma nova; a pesquisa/selector só devolve entidades do workspace activo. A associação de uma parte a um cliente existente reutiliza a entidade ligada, sem criar outra.
- A pesquisa de conflitos passa a consultar as entidades Core e as partes/dossiers jurídicos, eliminando a dependência de duas listas independentes de nomes/NIF. O resultado continua a ser apenas um alerta, nunca uma decisão automática.
- Os campos actuais `contacto` e `notas` de `juridico_clientes` não têm semântica suficientemente clara para serem copiados para `phone` ou `notes` de `core_entities`. Mantê-los como dados jurídicos próprios até a interface e o significado serem explicitamente definidos. NIF e email podem ser apresentados a partir da entidade canónica; os campos legados não devem continuar a divergir após a migração da interface.

**Compatibilidade e rollout**
- A primeira migração adiciona referências e constraints sem apagar colunas, sem backfill por correspondência automática e sem tornar imediatamente `core_entity_id` obrigatório.
- Como as cinco tabelas estavam vazias na consulta de 28/12/2026, não foi identificado backfill actual. Ainda assim, a migração deve suportar fichas criadas entre a consulta e a sua aplicação.
- O código de criação/edição e os tipos Supabase gerados têm de ser actualizados no mesmo conjunto de alterações da migração. Depois de todos os registos antigos estarem associados e a compatibilidade verificada, uma migração posterior pode avaliar tornar a referência obrigatória e retirar os campos redundantes.
- As policies RLS de ambas as tabelas mantêm `workspace_can_read/write`; a FK composta garante que não se associa uma entidade de outro workspace. Testes devem cobrir acesso cruzado, criação parcial/rollback, associação duplicada, eliminação de entidade ligada e inconsistência entre `cliente_id` e `core_entity_id`.

**Implementação inicial registada em 28/12/2026**
- Migration versionada: `20261228190000_fkt_lex_core_entity_identity.sql`. Acrescenta as referências Core em clientes e partes, FKs compostas por workspace, unicidade de associação, sincronização de partes e RPC invoker transaccional para criar/actualizar clientes.
- Hook `useClientesLex` passou a usar a RPC; a pesquisa de conflitos inclui também `core_entities`.
- Formulário de cliente exige escolha explícita entre pessoa e organização; clientes legados sem identidade ligada não recebem um tipo presumido.
- Tipos Supabase actualizados.
- Teste pgTAP criado em `supabase/tests/fkt_lex_core_entity_identity.test.sql`, cobrindo constraints, RPC, sincronização, rollback sem activação Lex e acesso anónimo.
- **Validação pendente:** os workflows CI e Supabase Database Tests terminaram em falha, mas os logs continuam indisponíveis (resposta `BlobNotFound` 404). Não foi possível confirmar execução dos testes nem aplicar a migration. A Supabase remota não foi alterada.

**Fora da primeira entrega**
- Não criar automaticamente `core_subjects` por dossier.
- Não migrar notas/contactos ambíguos.
- Não introduzir deduplicação automática, fusão de entidades ou pesquisa inter-workspace.
- Não alterar nem aplicar migrações à Supabase remota nesta fase.

### 3.2 Dossier e coordenação Core

- O dossier jurídico mantém as suas próprias relações de domínio e evidência.
- `core_subjects` representa coordenação transversal e liga-se actualmente a entidades, projectos e tarefas; não tem relação directa com dossiers jurídicos.
- **Decisão de desenho proposta:** se existir benefício funcional demonstrável, acrescentar uma referência opcional e única de `juridico_processos` para `core_subjects`, com FK composta de workspace. O assunto Core agrega coordenação/tarefas; o dossier Lex mantém factos, evidências, questões, fontes e conclusões. Não criar automaticamente um assunto Core para cada dossier no MVP.
- `core_projects` só deve ser usado quando existir um projecto de trabalho real; não transformar todos os dossiers em projectos.

### 3.3 Conhecimento e evidência

Manter como entidades jurídicas próprias:
- Factos, com estado de validação e proveniência.
- Questões jurídicas.
- Fontes/regras, com jurisdição, versão, data e origem.
- Aplicações/raciocínios por questão.
- Conclusões versionadas e sujeitas a revisão humana.
- Documentos e evidências, ligados a factos, questões e actos.
- Actos, diligências e prazos, com origem e confirmação humana.

Não misturar factos, alegações, inferências, argumentos, fontes e conclusões.

### 3.4 Contratos e obrigações

Capacidade futura a modelar:
- Contrato e contraparte(s).
- Tipo, referência, estado e datas relevantes.
- Versões e documentos contratuais.
- Cláusulas/obrigações relevantes, responsável e evidência de cumprimento.
- Renovações, avisos prévios, alterações e eventos.
- Relações com dossiers, entidades, tarefas e movimentos financeiros.

O contrato não é apenas um ficheiro no Cofre. O ficheiro é evidência; o contrato estruturado é o registo de obrigações, partes, vigência e alterações.

### 3.5 Honorários, tempo e despesas

- Reutilizar `finance_items`, `finance_transactions`, contas e alocações para os movimentos financeiros autorizados.
- Implementação inicial em `20270102143000_fkt_lex_commitments_to_finance.sql`: `juridico_finance_commitments` regista honorários, prestações individuais de avença e despesas por dossier. Cada registo gera um único `finance_items` com origem `juridico`; honorários/avenças são valores a receber e despesas valores a pagar. Não cria movimentos ou liquidações.
- A escrita exige simultaneamente `workspace_can_write`, módulo Jurídico efectivamente activo e capacidade Finance `manage_items`; a leitura exige acesso ao workspace/módulo e `view_finance`. A entidade opcional tem de ser uma parte Core associada ao dossier.
- A Tesouraria Core não equivale, por si só, a gestão de honorários, avenças, tempos de trabalho ou emissão de facturas.
- Tarifários, registo de tempo, cálculo de honorários, recorrência automática de avenças e despesas detalhadas continuam a ser dados/fluxos por modelar; não foram inventadas regras de cálculo.
- Não criar um ledger paralelo nem anunciar facturação certificada/contabilidade oficial. A migration ainda não foi aplicada à Supabase oficial e a validação automatizada está pendente.

## 4. Serviços Core a reutilizar

| Serviço | Regra de integração |
|---|---|
| Identidade e workspaces | Reutilizar; nunca criar identidade paralela |
| `core_entities` | Cadastro mestre de pessoas/organizações |
| Cofre | O upload Lex já cria identidade/versão no modelo privado do Cofre e mantém metadados compatíveis em `juridico_documentos`; listagem/leitura continuam no fluxo Lex e a leitura comum do Cofre não cobre ainda o módulo. Integração transversal, associações tipadas e percurso antimalware E2E continuam incompletos. |
| Tarefas e alertas | Reutilizar; relacionar com o dossier sem duplicar tarefas |
| Auditoria | Reutilizar o mecanismo Core quando cobre a necessidade; complementar apenas com eventos jurídicos de domínio |
| Tesouraria | Reutilizar para movimentos e liquidações; não confundir com gestão de honorários |
| `core_subjects` | Coordenação transversal opcional, sem substituir dossier |

## 4.1 Estado do modelo confirmado — 28/12/2026

Consulta read-only à Supabase oficial:
- As tabelas `core_entities`, `core_subjects`, `juridico_clientes`, `juridico_partes` e `juridico_processos` existem e estavam sem registos na consulta.
- `juridico_clientes` não tem coluna de ligação a `core_entities`; `juridico_partes` tem `cliente_id` com integridade de workspace.
- A migration de revisão obrigatória de conflitos está registada no ledger remoto como `20261228175935` (`fkt_lex_require_conflict_review`). A estrutura activa contém `decisao`, `nota_revisao` e `verificacao_conflito_id`.
- A criação de processo exige uma revisão humana válida, do mesmo utilizador e workspace, através de trigger na base de dados. O formulário `ProcessoNovoDialog` cria a revisão e passa a referência ao hook `useCreateProcesso`.
- A issue #231 continua aberta: a associação e edição têm implementação na interface, mas falta validação autenticada/CI; o aviso de duplicados é apenas preventivo no cliente e não impede duplicados de forma transaccional.

A consulta de contagens devolveu zero registos nas cinco tabelas acima. Esta evidência não substitui testes com sessões reais nem autoriza considerar os fluxos funcionais validados.

## 4.2 Reconciliação das issues técnicas anteriores — 28/12/2026

A revisão das issues, dos ficheiros actuais e dos testes existentes permite distinguir fundação implementada de validação funcional ainda pendente:

| Issue | Estado reconciliado | Limite que permanece |
|---|---|---|
| #53 — FIRAC rastreável | Issue fechada. O modelo relacional e operações de edição de factos, questões, fontes e aplicações estão presentes. Existem testes pgTAP de permissões de edição e auditoria de conclusões. | Não existe histórico transversal append-only equivalente para alterações de factos, questões, fontes e aplicações. A validação autenticada pós-merge não está demonstrada. |
| #66 — entidades relacionais | Issue fechada; o modelo relacional FIRAC está materializado nas tabelas e relações do módulo. | A existência do esquema não substitui ensaio funcional completo de navegação e permissões. |
| #67 — dossier unificado | Issue fechada; `ProcessoDetail.tsx` compõe separadores de partes, documentos, factos, questões, fontes, aplicações e conclusões, além de cronologia e actos processuais. | Não foi executado nesta reconciliação um percurso autenticado de ponta a ponta. |
| #69 — cronologia e lacunas | Issue fechada; `CronologiaTab.tsx` contém filtros, ligações e verificações estruturais. Existe teste pgTAP para a relação facto/interveniente. | A própria issue mantém validação autenticada de filtros, navegação e tarefas como não demonstrada. A ausência de ligações não pode ser interpretada como insuficiência jurídica. |
| #70 — actos e prazos | Issue fechada; hooks e interface para actos/prazos existem, com origem de data, proposta e confirmação humana, e alertas Core. | Não existe motor de cálculo legal de prazos. Calendários especiais, push/email, validação multiutilizador e cobertura integral de relações das tarefas continuam pendentes ou fora da implementação actual. |
| #231 — clientes e conflitos | Issue aberta; existem CRUD de clientes, pesquisa por nome/NIF e revisão humana obrigatória antes de criar novo processo, protegida por trigger na BD. | A detecção de duplicados de clientes é apenas aviso no cliente; não há prevenção transaccional. Não foi encontrado teste pgTAP dedicado à revisão de conflitos nem validação autenticada end-to-end. |

### Cobertura de testes observada

- `fkt_lex_conclusion_audit.test.sql`: invariantes de RLS e histórico de conclusões.
- `fkt_lex_firac_edit_permissions.test.sql`: RLS/privilégios das entidades FIRAC editáveis.
- `fkt_lex_fact_person_links.test.sql`: integridade da ligação facto/interveniente e isolamento por workspace.
- Não foi encontrado ficheiro de teste dedicado a `juridico_clientes`, `juridico_conflito_pesquisas` ou ao trigger `fkt_lex_require_conflict_review`.

### Estado de validação nesta passagem

A revisão foi feita contra a `main`, as issues e os ficheiros/testes identificados. Não foi possível confirmar os fluxos no browser com uma sessão autenticada. Os workflows CI e Supabase Database Tests do commit `a68162a` terminaram com falha; os endpoints de logs devolveram 404 (`BlobNotFound`), pelo que a causa não está confirmada. O Vercel reportou `build-rate-limit`.

Por isso, as issues fechadas não são reabertas por rotina, mas as lacunas concretas ficam transferidas para os critérios F0/F4/#231 desta issue principal. Não se considera a validação funcional concluída.

## 5. Auditoria e proveniência

O histórico de actividade funcional do Core, usado para inactividade da conta, não é um trilho de auditoria de alterações de negócio.

Já existem trilhos específicos para actos processuais e conclusões. Para factos, questões, fontes e aplicações, o estado actual não demonstra um histórico de alterações equivalente.

Antes de implementar auditoria adicional, definir um contrato único:
- Evento append-only.
- Workspace, tipo de entidade e identificador do registo.
- Actor e timestamp do servidor.
- Operação e motivo quando aplicável.
- Valores anteriores/novos ou snapshot com minimização de dados.
- Retenção e controlo de acesso.
- Testes de imutabilidade, isolamento e permissões.

Evitar criar tabelas de eventos independentes por entidade se um mecanismo comum, seguro e tipado puder cobrir os casos sem perder semântica.

## 6. Segurança, privacidade e validação

- Isolamento por workspace com RLS e constraints compostas.
- Autorização no servidor/BD; ocultar elementos na interface não é controlo de acesso.
- Storage privado e acesso autenticado; sem URLs públicas permanentes.
- Minimização de dados pessoais e segregação de informação sensível.
- Acesso externo/portal só com modelo explícito de concessão, expiração e revogação.
- IA pode apoiar extracção, classificação e síntese, mas não validar factos, fontes, prazos ou conclusões.
- Cálculo de prazos legais só após regras versionadas, fontes oficiais, calendários, testes de casos-limite e validação jurídica especializada.

## 7. Sequência de implementação

1. Reconciliar a experiência funcional actual e os gates de acesso.
2. Definir o contrato de dossier generalizado e a taxonomia de tipos.
3. Definir a ligação entre `core_entities`, `juridico_clientes` e `juridico_partes`.
4. Definir a relação opcional com `core_subjects`.
5. Consolidar a auditoria de domínio.
6. Só depois abrir implementação de contratos/obrigações e de gestão de honorários/tempo.
7. Avaliar IA, fontes jurídicas, Word/Outlook, portal e CITIUS por casos de uso, viabilidade e custo.

## 8. Fora do âmbito desta decisão

- Não alterar agora o esquema Supabase nem aplicar migrações remotas.
- Não renomear tabelas existentes apenas por terminologia.
- Não substituir o dossier jurídico por `core_subjects`.
- Não duplicar cadastro de entidades, Cofre, tarefas, auditoria ou Tesouraria.
- Não implementar um ERP jurídico, facturação certificada ou aconselhamento jurídico automático.
- Não contratar serviços pagos nem activar integrações externas sem análise e autorização.

## 9. Estado

Esta nota formaliza a direcção de domínio para a issue #1123. As propostas de relação e expansão são decisões de desenho a validar antes de qualquer migração. Não representam funcionalidades já implementadas.


### Associação directa dos intervenientes ao cadastro Core — 28/12/2026
- Evolução posterior: foi acrescentado `useUpdateParte` e a edição de intervenientes no separador «Partes e intervenientes», permitindo ligar ou alterar a ligação Core de registos já existentes, sem criar duplicados. Commit `c29eb69` (hook) e `e10e1d5` (interface). Validação estática dos campos e dos fluxos de criação/edição confirmada; build e testes continuam sem resultado executável disponível.
- Teste adicional em `supabase/tests/fkt_lex_core_entity_identity.test.sql` cobre agora a criação de um processo através da revisão humana obrigatória e a associação directa de uma testemunha a uma entidade Core, incluindo a transição para ficha de cliente Lex e o regresso a associação directa sem ficha. Commit `8f16ccf`. O teste foi acrescentado, mas ainda não foi executado com sucesso; a validação permanece pendente.

- `useCoreEntitiesLex` disponibiliza as entidades do workspace activo para associação no separador «Partes e intervenientes».
- `PartesTab` permite associar um interveniente directamente a `core_entities`, mesmo quando não existe ficha de cliente Lex; quando é seleccionada uma ficha de cliente já ligada, a identidade Core é propagada pela trigger da base de dados.
- Fichas Lex legadas sem identidade Core continuam seleccionáveis como cliente, sem ser inventada uma associação. A interface indica que a ficha tem de ser actualizada para criar a identidade canónica.
- A listagem apresenta a entidade Core associada quando esta está disponível no resultado do workspace.
- Implementação nos commits `a908866`, `99c96d9` e `9a1a9d1` da `main`.
- A validação estática confirma os campos e a consulta usados pela interface. Não há ainda build/teste autenticado confirmado; o estado combinado do commit mais recente mostra falha Vercel com destino `build-rate-limit`. Não foi possível confirmar execução dos workflows GitHub para estes commits.


### Dossier tipificado — primeiro incremento de F1 — 01/01/2027

- Migration `20270101010000_fkt_lex_typed_dossiers.sql` acrescenta `tipo_dossier` com default `processo_judicial_administrativo` e constraint explícita para os sete tipos definidos na secção 2. A coluna `tipo` mantém a natureza processual anterior (`civel`, `penal`, `administrativo`, `laboral`, `outro`); não foi alargada nem reutilizada como categoria de dossier.
- `ProcessoNovoDialog` permite escolher o tipo de dossier. Natureza e tribunal só são recolhidos para processo judicial/administrativo; ao mudar para outro tipo, os campos processuais são limpos.
- Dashboard, cartões e detalhe passaram a usar a terminologia «dossier». O detalhe oculta actos e prazos processuais nos tipos não processuais, mantendo a estrutura comum de factos, questões, fontes, análise, conclusões, partes e documentos.
- Compatibilidade pretendida: tabela `juridico_processos` preservada; default aplicado aos registos existentes; campos processuais antigos mantidos e não reinterpretados.
- Commits de implementação: `6a54747`, `303a8ec`, `0958dc4`, `168f98b`, `437d4e0`, `a8626f2`, `a5bbd0d`, `1d51cda`, `549109f`, `e583916`, `4eb5161`.
- Limites: migration ainda não aplicada à Supabase remota; sem build, CI ou teste autenticado confirmado. Os novos tipos estão disponíveis no código, mas não podem ser considerados operacionais até a migration ser aplicada e o fluxo ser validado.


### Natureza dos factos e inferências — 01/01/2027

- A tabela `juridico_factos` passa a distinguir `natureza` (`facto` ou `inferencia`) de `estado` (`por_confirmar`, `confirmado`, `contestado`, `nao_provado`). A migration usa default `facto` e constraint explícita, preservando registos existentes.
- O formulário de factos permite definir a natureza e o estado de validação separadamente; a lista apresenta etiquetas distintas. A edição conserva ambos os campos.
- O hook de edição e os tipos Supabase incluem a nova coluna. O teste pgTAP de permissões FIRAC foi ampliado para verificar coluna NOT NULL, default e constraint.
- Commits: `85faea5`, `7eec7f4`, `aeec979`, `a670eb0`, `24a923f`, `2991186`, `6f98d91`.
- Pendente: migration remota, build e execução do pgTAP/CI não confirmados. O teste foi escrito, não executado nesta passagem.


### Proveniência e datas visíveis — F1 — 01/01/2027

- A ficha de facto apresenta separadamente a data do acontecimento (`data_facto`), a origem declarada e a data de registo (`created_at`), mantendo a autoria disponível através de `created_by`.
- A ficha de documento já apresenta a data do documento (`data_documento`), versão e data de registo (`created_at`). A tabela `juridico_documentos` não tem actualmente um campo `created_by`; não se declara autoria documental que o esquema não regista.
- Terminologia de documentos actualizada para dossier em vez de processo.
- Commit: `8eb7177`. Alteração estática; sem build ou validação autenticada.


### Navegação bidireccional da cadeia de conhecimento — F1 — 01/01/2027

- A ficha de facto passou a ligar às questões e aplicações que o referenciam; a navegação abre o separador e o registo correspondente.
- A ficha documental apresenta os factos associados e permite regressar à ficha de cada facto. A partir do facto, a referência documental permite abrir o documento no separador do dossier, além da abertura do ficheiro privado.
- A ficha de fonte apresenta as questões e aplicações que a utilizam e liga ao documento de suporte quando existe.
- As aplicações ligam à questão jurídica correspondente; as conclusões ligam à questão e à aplicação que as fundamenta.
- A navegação usa os separadores existentes e os identificadores dos registos; não cria relações de dados novas nem duplica ficheiros.
- Commits: `bd42868`, `39f14ed`, `b662391`, `5072c64`, `e653b11`, `a61aa1b`.
- Verificação estática dos pontos de integração concluída por leitura do código. Não há build, CI nem validação funcional autenticada confirmados.


### Prevenção transaccional de NIF duplicado no cadastro Lex/Core — 01/01/2027

- A RPC `save_fkt_lex_client_entity` normaliza o identificador fiscal (maiúsculas e remoção de separadores) e serializa operações concorrentes para o mesmo workspace/identificador através de advisory transaction lock.
- Antes de criar ou actualizar a identidade canónica, rejeita um identificador fiscal já usado por outra entidade `core_entities` no mesmo workspace, com erro `23505`. Na edição, a própria entidade é excluída da comparação.
- O teste `fkt_lex_core_entity_identity.test.sql` cobre a rejeição de um NIF formatado de modo diferente e confirma que não fica uma entidade parcial duplicada.
- A correspondência aproximada por nome continua a ser aviso para revisão humana; não é bloqueada automaticamente para evitar falsos positivos. A verificação cobre operações através desta RPC, não todos os fluxos genéricos de criação de entidades do Core.
- Commits: `34a02e0`, `158d18b`.
- A migration não foi aplicada remotamente e o pgTAP não foi executado. Não declarar a prevenção operacionalmente validada até à execução dos testes e validação autenticada.

### Proveniência do autor dos documentos Lex — 01/01/2027

- A tabela `juridico_documentos` passa a expor `created_by` como referência ao utilizador que submeteu o ficheiro.
- O autor é recuperado de `private.fkt_lex_document_uploads.actor_id`, registo criado antes da análise antimalware. Não se usa `auth.uid()` no contexto `service_role`.
- A migration preenche os registos históricos que ainda tenham correspondência no contexto privado e instala um trigger que exige essa correspondência para novos documentos.
- A autoria é preservada independentemente do utilizador que executa o processo técnico de finalização; documentos legados sem registo privado mantêm `created_by` nulo.
- Migration: `20270101030000_fkt_lex_document_author_provenance.sql`; teste estrutural acrescentado a `fkt_vault_lex_document_quarantine.test.sql`.
- A migration não foi aplicada remotamente e o teste ainda não foi executado. A autoria não deve ser considerada operacionalmente validada até à execução do pgTAP e validação funcional.

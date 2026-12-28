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
- A Tesouraria Core não equivale, por si só, a gestão de honorários, avenças, tempos de trabalho ou emissão de facturas.
- Eventual gestão de honorários deve manter tarifários, registo de tempo, regras de avença e despesas como dados operacionais do domínio, ligados à Tesouraria por referências tipadas.
- Não criar um ledger paralelo nem anunciar facturação certificada/contabilidade oficial.
- Não iniciar esta implementação antes de validar o modelo de dados, as permissões e o enquadramento fiscal aplicável.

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

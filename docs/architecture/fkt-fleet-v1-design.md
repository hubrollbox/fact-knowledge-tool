# FKT Frota — desenho técnico da primeira versão

Estado: desenho de implementação para fechar a Fase 0 da issue #1060. Este documento não declara funcionalidades implementadas nem autoriza alterações à Supabase remota.

## 1. Navegação e contextos

A aplicação mantém uma única entrada «FKT Frota» em Aplicações. Dentro do módulo, a navegação organiza o trabalho nestes contextos:

1. **Visão geral** — indicadores operacionais, alertas e actividade recente; sem apresentar rentabilidade quando o utilizador não tem capacidade económica.
2. **Activos** — lista, detalhe e histórico de cada veículo/equipamento.
3. **Pessoas e afectações** — entidades pessoais Core, afectações actuais e histórico temporal.
4. **Contratos** — contrapartes Core, contratos e versões, com condições económicas protegidas.
5. **Operação** — eventos, ocorrências e manutenção; o detalhe do activo agrega a cronologia.
6. **Importações** — fontes, ficheiros, pré-visualização, validação, lotes, erros e reconciliação.
7. **Economia** — compromissos, movimentos, liquidações e análise, apenas com capacidades Fleet e Finance adequadas.

Em ecrãs estreitos, a navegação passa para selector compacto; as acções de registo no terreno mantêm formulários curtos. Os estados comuns são: carregamento, vazio com acção contextual, erro recuperável, sem permissão e dados incompletos. Não criar rotas de navegação que exponham operações ainda não implementadas: cada contexto só é publicado quando o seu fluxo existe.

## 2. Reutilização Core e fronteiras

- Workspace, membership, papéis, entidades e projectos: Core.
- Tarefas: core_tasks, mantendo related_module='fleet' e related_record_id; não criar motor de tarefas Fleet.
- Documentos: FKT Cofre, com associação tipada a activo, pessoa, contrato ou evento. Não criar buckets, tabelas documentais nem uploads paralelos. A integração fica bloqueada até os controlos de leitura/download, scanner e quarentena dos gates #568–#573 estarem comprovados.
- Tesouraria: finance_items, finance_transactions, finance_allocations e finance_documents. Fleet guarda a classificação e a origem operacional; Finance continua a ser a fonte de verdade de compromissos, movimentos e liquidações.
- Agenda e notificações: reutilizar apenas contratos Core concretos quando disponíveis. Não declarar integração transversal enquanto não existir entrega/consulta comum comprovada.
- Histórico: manter eventos e auditoria no domínio proprietário; não criar um segundo ledger global.

## 3. Modelo e relações Fleet–Finance

Manter as tabelas Fleet existentes: fleet_assets, fleet_assignments, fleet_contracts, fleet_contract_versions, fleet_sources, fleet_import_batches, fleet_import_rows, fleet_events, fleet_maintenance_plans e fleet_member_capability_grants.

A relação Fleet–Finance será tipada e terá workspace_id e FKs compostas:
- origem Fleet (activo, evento ou contrato/versão) para compromisso finance_items;
- origem Fleet para movimento efectivo finance_transactions, quando a operação não for liquidada através de um compromisso;
- quando um compromisso é liquidado, a relação ao movimento é obtida através de finance_allocations.

Não copiar para Fleet o montante pago/recebido, estado de liquidação, movimentos ou anexos financeiros. Um custo declarado num evento Fleet não é, por si só, um pagamento. Correcções devem conservar a origem e o histórico.

## 4. Permissões

- Owner: gestão total do workspace e das capacidades Fleet; pode aprovar uma liquidação que ele próprio criou. A aprovação regista criador, aprovador, data/hora e histórico; esta excepção é exclusiva do Owner.
- Editor: apenas operações concedidas explicitamente pelo Owner. Não pode auto-aprovar liquidações que criou.
- Viewer: acesso pessoal restrito aos seus próprios documentos, à viatura que lhe esteja atribuída e aos valores/indicadores referentes ao próprio utilizador, nos limites definidos pelo Owner. Não recebe acesso geral à frota, a documentos de terceiros, contratos ou valores de outros utilizadores.
- A associação entre membro (auth.users.id) e entidade pessoal (core_entities.id) tem de ser explícita, única por workspace e gerida pelo Owner. Não associar por nome, email ou created_by.
- Todas as restrições têm de ser aplicadas no servidor/RLS/RPC; esconder elementos na interface não é controlo de acesso.
- Dados financeiros pessoais só podem ser apresentados quando existir relação Fleet–Finance tipada e autorização Finance correspondente. Não inferir titularidade a partir da viatura ou de texto livre.

## 5. Importações

Pipeline alvo: ficheiro original privado → lote → linhas de origem → validação/mapeamento versionado → registos normalizados → reconciliação. O original, fingerprint, fonte, período, autor, resultado e erros devem manter proveniência. Importações repetidas têm de ser idempotentes; conflitos com dados manuais exigem decisão explícita.

Os contratos de adaptador inicialmente previstos são bolt_fleet_csv e uber_driver_statement_csv. Não afirmar suporte a exportações de operador Uber nem equivalência entre ficheiros de motorista e de frota sem amostra legítima e autorização. Até existir ingestão server-side validada, as tabelas fleet_import_batches e fleet_import_rows permanecem sem escrita directa por clientes.

## 6. Economia e glossário

- **Valor bruto:** montante antes de comissões, taxas, retenções e ajustamentos, apenas quando a fonte o identifica.
- **Comissão/taxa:** dedução identificada pela fonte ou contrato; não inferir.
- **Valor líquido da plataforma:** valor resultante das deduções explicitamente identificadas; não equivale automaticamente a dinheiro recebido.
- **Despesa:** custo registado e classificado; distinguir previsto, documentado e pago.
- **Valor devido ao condutor:** resultado da regra contratual versionada e da base de cálculo aprovada; não inferir a partir de um total bruto.
- **Pagamento/recebimento:** movimento efectivo registado na Tesouraria.
- **Margem/resultado operacional:** cálculo com inclusões, exclusões, período e pressupostos visíveis; não chamar lucro contabilístico ou fiscal.

Cada cálculo deve guardar/reproduzir a memória de cálculo e ligar aos registos de origem. Campos ausentes ou desconhecidos não são convertidos em zero. Não se executam transferências nem pagamentos automáticos.

## 7. Obrigações legais e limites

Não existe um conjunto único de prazos legais aplicável a todas as frotas. Requisitos documentais, habilitações, inspecções, seguros, tempos de condução, protecção de dados e monitorização dependem da categoria do activo, actividade, jurisdição e papel da organização. Cada regra a implementar terá de registar fonte oficial, âmbito, vigência e data de revisão. Não codificar prazos universais nem apresentar indicadores como certificação de conformidade.

## 8. Sequência de implementação

1. Fechar Fase 0 e preservar a Release 1.0 (#511).
2. Completar base operacional e histórico, incluindo permissões pessoais Viewer.
3. Implementar pipeline de importação persistente após amostras e autorização válidas.
4. Integrar documentos pelo Cofre quando os gates de segurança estiverem comprovados.
5. Implementar relação Fleet–Finance, liquidações e análise económica com memória de cálculo.
6. Consolidar dashboard, relatórios, responsividade e testes autenticados.

Nenhuma migration remota, activação de workspace, alteração de dados de produção ou integração real é autorizada por este desenho.
## 9. Diagrama de relações do domínio

```mermaid
flowchart TD
  W[Workspace] --> A[Activos]
  W --> P[Entidades Core]
  W --> C[Contratos]
  P --> AS[Afectações]
  A --> AS
  A --> E[Eventos operacionais]
  A --> M[Planos de manutenção]
  C --> CV[Versões contratuais]
  E --> FI[Compromisso Finance opcional]
  C --> FI
  FI --> FA[Alocações Finance]
  FA --> FT[Movimento de Tesouraria]
  E -. associação documental tipada .-> V[FKT Cofre]
  C -. associação documental tipada .-> V
  A -. associação documental tipada .-> V
  M -. associação documental tipada .-> V
  S[Fontes externas] --> IB[Lote de importação]
  IB --> IR[Linhas de origem]
  IR --> N[Registos normalizados]
  N --> A
  N --> E
```

Este diagrama é conceptual. As ligações a Finance e Cofre são contratos a implementar, não relações físicas actualmente existentes. A ligação de liquidação usa `finance_allocations`; não se cria uma segunda relação Fleet para duplicar o movimento.

## 10. Matriz de contratos Core consumíveis

| Capacidade Core | Contrato confirmado | Consumo Fleet permitido | Limite conhecido |
|---|---|---|---|
| Workspace e membership | `workspaces`, `workspace_members`, papéis e entitlement do módulo | Todas as leituras/escritas Fleet ficam no workspace e exigem módulo activo/capacidade Fleet | Não substitui autorização por registo nem identidade pessoal Viewer. |
| Entidades | `core_entities` com `id`, `workspace_id`, `name`, `entity_type` | Pessoas, fornecedores e contrapartes | Não há relação explícita membro↔entidade pessoal. |
| Tarefas | `core_tasks` | Criar tarefas relacionadas com registos Fleet através de referência de módulo/registo, se os campos e RPCs existentes forem suficientes | Atribuição validada apenas para Owner/Editor; não há prova de histórico append-only transversal. |
| Tesouraria | `finance_items`, `finance_transactions`, `finance_allocations`, `finance_documents` | Criar compromissos/movimentos por operações autorizadas e ligar por relação Fleet tipada | RLS Finance continua independente; Fleet não pode duplicar liquidação nem anexos. |
| Cofre | `private.fkt_documents`, `private.fkt_document_versions`, `private.fkt_document_events` | Adaptadores tipados para activo, afectação/pessoa, contrato, evento e manutenção | Scanner/E2E e gates #568–#573 pendentes; não activar leitura/upload Fleet até validação. |
| Agenda | Projecção de tarefas, projectos e assuntos | Apenas mostrar prazos quando exista fonte Core compatível | Não é calendário genérico; prazos Fleet não entram automaticamente. |
| Alertas/notificações | `alertas` e mecanismos específicos por módulo | Adaptador futuro, sem promessa de entrega transversal | Não existe serviço completo transversal de entrega/preferências/histórico comprovado. |

Esta matriz fecha o inventário de contratos identificados para o desenho, não certifica deployment na Supabase oficial nem autoriza a sua utilização sem as verificações de entitlement, RLS e estado dos gates respectivos.

## 11. Fronteira com a Release 1.0

A issue #511 define os produtos e gates de piloto/release da plataforma FKT 1.0. FKT Fleet não consta da lista de MVP/pilotos aí identificada (Works, Inspect, Perito e Compliance), nem dos marcos específicos de produto dessa release. A issue #1060 mantém expressamente a proibição de interferir com o fecho da Release 1.0.

Consequentemente, este trabalho Fleet é mantido como linha de evolução separada: não altera critérios, navegação global, entitlements, migrations, deployment ou comportamento dos módulos abrangidos pela #511. Qualquer alteração partilhada ao Core terá de demonstrar ausência de regressão na Release 1.0 e ser tratada na issue proprietária do Core antes de ser integrada.

## 12. Contrato de adaptador de importação

Cada adaptador deve implementar, no servidor, um contrato equivalente a:

```ts
type FleetImportAdapter = {
  adapterId: string;
  formatVersion: string;
  detect(file: PrivateUploadMetadata): Promise<DetectionResult>;
  preview(file: PrivateUploadMetadata): Promise<SourceRow[]>;
  validate(rows: SourceRow[], mapping: FieldMapping): Promise<ValidationReport>;
  normalize(rows: SourceRow[], mapping: FieldMapping): Promise<NormalizedFleetRecord[]>;
  fingerprint(row: SourceRow): string;
  reconcile(batchId: string, decisions: ReconciliationDecision[]): Promise<ReconciliationResult>;
};
```

O contrato é uma especificação, não uma implementação nem prova de suporte a um fornecedor. `PrivateUploadMetadata` pressupõe um upload privado já validado pelo serviço de ficheiros; o browser não escreve directamente em `fleet_import_batches`/`fleet_import_rows`. A execução deve guardar versão do adaptador, hash do ficheiro, autor, origem/período, mapeamento, resultado e erros. Nenhum adaptador Uber/Bolt será anunciado sem amostra legítima, autorização de uso e testes de idempotência/reconciliação.

## 13. Obrigações legais — âmbito não universal

Não é tecnicamente correcto fechar uma matriz de obrigações legais sem fixar a categoria do veículo, actividade, jurisdição e papel do operador. A primeira entrega mantém um registo configurável de requisitos com `source_url`, `jurisdiction`, `asset_category`, `activity_scope`, `valid_from`, `valid_until`, `reviewed_at` e `reviewed_by`. Cada requisito será revisto contra a fonte oficial antes de activar alertas. Até existir esse catálogo validado, a interface não deve apresentar prazos como obrigação legal nem usar o estado verde como prova de conformidade.

A decisão sobre quais as categorias/actividades a suportar primeiro permanece um input de produto; não será presumida a partir de integrações Uber/Bolt ou do nome Fleet.
## 14. Estado da implementação de navegação

A primeira melhoria de navegação foi integrada em `FleetDashboard.tsx`: barra contextual sticky com âncoras para Visão geral, Activos, Operação, Manutenção, Pessoas e afectações, Contratos e Importações. Mantém-se uma única rota `/fleet`, sem duplicar menus globais ou criar subrotas. A barra apenas navega para secções que já existem; não apresenta Economia, porque a integração Fleet–Finance ainda não está implementada.

Esta alteração é isolada ao módulo Fleet e não altera navegação Core, entitlement, RLS, esquema ou dados. A conclusão da experiência por contextos ainda depende de detalhe de activo, vistas pessoais Viewer e integração económica/documental; estes fluxos não são anunciados como disponíveis.

## 15. Integração documental Fleet–Cofre — contrato fechado para implementação

### Fonte canónica e objectivos

O FKT Cofre é a única fonte canónica para identidade documental, versões, bytes, classificação de segurança e eventos documentais. Fleet conserva os registos operacionais e as ligações tipadas; não cria tabelas paralelas de ficheiros, buckets, paths próprios nem ciclos de vida documentais. O mesmo documento pode ser associado a vários registos Fleet sem duplicar bytes ou versões.

### Tipos de associação previstos

- Activo: certificados, seguro, inspecção, ficha técnica e outros documentos do veículo/equipamento.
- Afectação: documentos aplicáveis à afectação e ao respectivo período.
- Pessoa Core: documentos pessoais estritamente necessários, apenas depois de existir associação explícita entre membro e entidade pessoal.
- Contrato e versão contratual: documento assinado e anexos associados à versão exacta; os termos JSON e datas Fleet não substituem o documento assinado.
- Evento operacional: fotografias, facturas, relatórios e evidências da ocorrência.
- Plano de manutenção: orçamento, ordem de trabalho, relatório e comprovativo.
- Lote de importação: ficheiro original, apenas depois de existir pipeline persistente de ingestão.

### Relação física proposta

Criar, após os gates, uma tabela privada específica private.fkt_fleet_document_links. Cada linha contém workspace, documento Cofre, actor e timestamps, mais colunas FK explícitas para os alvos Fleet. Uma constraint garante exactamente um alvo por linha. Todas as relações usam FKs compostas com workspace_id; não usar associação polimórfica target_type/target_id. O documento pode ter várias linhas de associação e mantém uma única identidade/versões no Cofre.

O campo source_module_slug/source_entity_type/source_entity_id do documento regista proveniência de criação, não substitui as associações nem limita o número de contextos. Desassociar não elimina o documento, as versões ou outras associações. A tabela não existe ainda e não deve ser criada antes da validação das chaves compostas dos alvos e dos gates Cofre.

### Matriz de autorização

- **Owner:** gere todas as associações documentais do workspace.
- **Editor:** só executa operações que o Owner lhe concedeu, com capacidade Fleet e autorização documental Core.
- **Viewer:** sem acesso geral à documentação Fleet. Pode consultar documentos ligados à sua própria pessoa/afectação e documentos da viatura actualmente atribuída apenas quando o Owner o autorizar expressamente. Nunca acede a documentos de outros condutores, contratos ou arquivo geral.
- **Todos:** a autorização é validada no servidor em cada operação, combinando entitlement Fleet, capacidade sobre o alvo, autorização Cofre e estado clean. A associação a um workspace ou a presença de um UUID não basta.

### Fluxos e regras

1. Upload é iniciado a partir do contexto Fleet, mas executado pelo serviço Core de quarentena/scanner; a associação só é finalizada depois de análise clean.
2. Listagem devolve metadados mínimos e apenas associações autorizadas; nunca paths ou URLs assinados.
3. Preview/download revalidam autorização, entitlement, workspace e estado de segurança em cada pedido.
4. Nova versão cria versão no Cofre e exige nova análise; não altera silenciosamente a versão anterior.
5. Remoção da associação mantém documento e histórico; arquivo/eliminação documental seguem as regras próprias do Cofre.
6. Eventos Fleet podem referenciar documentos, mas os seus valores amount/currency não são convertidos em movimentos de Tesouraria.
7. O CSV original só pode ser ligado quando existir ingestão persistente; os ficheiros temporários actualmente gerados no browser não são arquivo.

### Gate e ordem de implementação

- Primeiro: concluir scanner, upload fail-closed, leitura, preview, download e autorização do Cofre (#568–#573).
- Depois: migration local com FKs compostas, constraint de alvo único, RLS/privileges privados, operações server-side e auditoria.
- Depois: painéis documentais nos detalhes Fleet e integração com os alvos suportados.
- Por fim: testes de isolamento, Owner/Editor/Viewer, revogação, cross-workspace, múltiplas associações, novas versões, desassociação e falha do scanner.

**Estado actual:** desenho documental fechado nesta etapa; não existe ainda relação física Fleet–Cofre nem interface Fleet para documentos. Não foram criadas migrations, não foi alterada a Supabase remota e não foram publicados serviços.


## 16. Pré-validação de integridade referencial Fleet–Cofre (24/12/2026)

A leitura das migrations da branch confirmou os seguintes alvos aptos a uma FK composta (id, workspace_id): fleet_assets, fleet_assignments, fleet_contracts, fleet_events e core_entities. O Cofre já tem UNIQUE(id, workspace_id) em fkt_documents e fkt_document_versions.

Foram também identificadas duas lacunas que impedem, por agora, a ligação documental composta directa:
- fleet_contract_versions tem PK(id) e UNIQUE(contract_id, version_number), mas não UNIQUE(id, workspace_id).
- fleet_maintenance_plans tem PK(id), mas não UNIQUE(id, workspace_id).

A futura migration terá de acrescentar estas chaves compostas antes de aceitar documentos ligados a versões contratuais ou planos de manutenção. fleet_import_batches fica fora da primeira versão enquanto a ingestão persistente não estiver implementada. A associação pessoal Viewer continua bloqueada até existir relação explícita membro↔core_entity.

**Sequência técnica ajustada:** começar por activos, afectações, contratos, eventos e entidades Core; acrescentar depois versões contratuais e planos de manutenção com as constraints necessárias; importar originais de lotes apenas quando existir ingestão persistente. Cada alvo terá FK composta com workspace_id e autorização server-side. O mesmo documento poderá ter várias ligações sem duplicar ficheiros.

Esta pré-validação foi feita por leitura das migrations na main, não por consulta ao schema remoto. Não prova que o schema Supabase remoto coincide com a branch. Não foram criadas migrations nem alterados dados.

## 16. Âmbito multissectorial e modelos contratuais — decisão de produto (27/12/2026)

O FKT Frotas é uma solução transversal para gestão de frotas, não limitada a TVDE. Deve suportar, através do mesmo domínio e sem módulos sectoriais duplicados:
- TVDE e táxis;
- aluguer de veículos;
- frotas próprias de empresas;
- operadores que gerem activos de terceiros;
- outras frotas de veículos e equipamentos.

A categoria do activo, a actividade e a jurisdição determinam os campos, documentos, requisitos e alertas aplicáveis. Não assumir que regras TVDE se aplicam a táxis, frotas empresariais ou equipamentos.

### Modelos económicos por contrato

Cada contrato deve poder configurar um ou mais componentes económicos, combináveis:
- renda ou valor fixo por período;
- comissão percentual sobre uma base identificada;
- partilha percentual de receitas;
- remuneração fixa;
- modelo misto (componentes fixos e variáveis);
- condição personalizada, registada sem cálculo automático quando não exista regra estruturada.

Cada componente deve identificar, quando aplicável: base de cálculo, percentagem/valor, moeda, periodicidade, período de vigência, despesas dedutíveis, ajustamentos, regras de arredondamento e condição de vencimento. Os campos não aplicáveis ficam ausentes, nunca assumidos como zero.

As condições são versionadas por contrato. Os cálculos só podem ser executados quando a base e as regras estiverem explicitamente definidas; devem apresentar memória de cálculo, origem dos dados e revisão/aprovação humana. Não inferir impostos, retenções, enquadramento laboral ou fiscal. Não efectuar pagamentos/transferências automáticos.

A actual estrutura de compromissos contratuais permite vários recebíveis por versão, mas não representa ainda todos estes modelos de remuneração nem calcula liquidações variáveis. A criação de compromissos fixos já implementada não deve ser apresentada como suporte completo a comissões, partilha de receitas ou remuneração de condutores.

### Critério de aceitação

Um contrato deve conseguir representar pelo menos um modelo fixo, um variável e um misto, com versões e períodos distintos, sem alterar a fonte de verdade da Tesouraria Core. O cálculo variável só fica concluído depois de existir importação/actividade de origem, memória reproduzível, aprovação e reconciliação com a Tesouraria.
 
## 17. Componentes económicos estruturados por versão contratual (27/12/2026)

A migration `20261227200000_fkt_fleet_contract_economic_components.sql` introduz `fleet_contract_economic_components`, associada simultaneamente ao workspace, contrato e versão.

Cada componente regista:
- natureza: valor fixo, percentagem, partilha de receita, remuneração fixa ou condição personalizada;
- direcção: valor a receber pelo operador ou a pagar pelo operador;
- base: montante fixo, receita bruta/líquida, unidades, horas, distância ou base personalizada;
- montante ou taxa, nunca ambos;
- código monetário, periodicidade e vigência;
- notas de cálculo e proveniência contratual.

As linhas são append-only para clientes autenticados: podem consultar e acrescentar, não alterar nem apagar condições já registadas. A leitura exige `view_fleet` e `view_economics`; a criação exige `manage_fleet` e `view_economics`. A versão e o contrato são validados em conjunto, incluindo workspace e período de vigência.

Limite explícito desta etapa: os componentes representam condições acordadas; não executam cálculos, não criam compromissos/recebimentos/pagamentos e não inferem impostos. O motor de liquidação depende de actividade de origem, regras de cálculo reproduzíveis, revisão e aprovação.


## 18. Propostas de cálculo variável a partir de importações (27/12/2026)

A migration `20261227300000_fkt_fleet_import_calculation_proposals.sql` acrescenta `fleet_import_calculations` e o RPC `fkt_fleet_calculate_import_row`.

A primeira etapa cobre apenas:
- linhas financeiras previamente aceites na revisão do lote;
- componentes contratuais activos do tipo comissão ou partilha de receitas;
- bases de receita bruta (campo `gross_amount`) ou receita líquida (campo `net_payout`);
- taxa percentual contratual e moeda de origem igual à moeda do componente;
- vigência do componente compatível com o período declarado no lote.

Cada execução guarda montante de origem, taxa, resultado, direcção, moeda e memória de cálculo com referências ao lote, linha, contrato, versão e componente. A combinação linha/componente é única e a criação é idempotente.

O resultado fica em `pending_review`. A tabela não permite inserção, alteração ou eliminação directa por clientes autenticados; a criação é feita pelo RPC com `manage_fleet` e `view_economics`. Não existe nesta etapa aprovação final, compromisso de Tesouraria, recebimento ou pagamento. Também não há conversão cambial, dedução de despesas, cálculo fiscal ou cálculo por unidades/horas/distância.


## 19. Revisão humana e criação de compromisso na Tesouraria (27/12/2026)

A migration `20261227310000_fkt_fleet_import_calculation_approval.sql` acrescenta revisão explícita das propostas variáveis.

- A rejeição regista autor e data e não cria qualquer registo financeiro.
- A aprovação exige permissões Fleet/económicas e `manage_items` na Tesouraria.
- A aprovação cria um único `finance_items` do tipo a receber ou a pagar, conforme a direcção do componente contratual, associado à contraparte e à proposta original.
- A chave de origem `fleet` + ID do cálculo e a restrição de unicidade impedem duplicação em tentativas repetidas.
- O compromisso fica aberto na Tesouraria. Não é criado qualquer recebimento, pagamento ou movimento de caixa.
- A interface apresenta os comandos «Aprovar e enviar à Tesouraria» e «Rejeitar» apenas para propostas pendentes; aprovar fica indisponível sem permissão de gestão de compromissos financeiros.

A periodicidade contratual continua a ser informação de contexto nesta etapa: o motor calcula uma proposta por linha importada e componente. Consolidação por período, reconciliação de lotes, edição/correcção após aprovação e reversões permanecem fora deste incremento.


## 20. Identificação técnica de activos (27/12/2026)

O registo de activos passa a admitir, além da matrícula/referência já existente:
- VIN, quando aplicável a veículos;
- número de série, quando aplicável a equipamentos ou outros activos;
- combustível ou fonte de energia em texto configurável, sem enumeração sectorial fechada.

Os três campos são opcionais para preservar o suporte a activos em que não se aplicam. VIN e número de série são únicos por workspace quando preenchidos, sem impedir que workspaces diferentes reutilizem a mesma referência. O formulário permite criar e actualizar estes dados; não infere valores a partir da matrícula ou do modelo.

Migration: `20261227320000_fkt_fleet_asset_technical_identifiers.sql`. A migration está versionada na `main`; a aplicação em produção depende de autorização específica.


## 21. Sugestões preliminares de cabeçalhos Uber/Bolt (27/12/2026)

O analisador financeiro sugere agora mapeamentos adicionais para cabeçalhos encontrados em exemplos públicos ilustrativos: identificador do motorista/parceiro, ganhos brutos, comissão/taxa da plataforma, gorjetas, incentivos e valor líquido a pagar. Estas sugestões complementam os aliases genéricos e deixam cabeçalhos desconhecidos disponíveis para mapeamento manual.

**Limite importante:** os exemplos usados nos testes são sintéticos e não são exportações oficiais. Os aliases são apenas sugestões de interface; não identificam com segurança o fornecedor, não certificam o significado contabilístico dos campos e não autorizam a conversão automática em compromissos ou movimentos. O utilizador continua a confirmar o mapeamento e a revisão humana económica mantém-se obrigatória. A validação com CSV originais autorizados de Uber e Bolt em Portugal continua pendente.

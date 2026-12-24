# FKT — Armazenamento e capacidade adicional

**Estado:** decisão de produto aprovada; parâmetros comerciais e fornecedor de produção por validar.  
**Âmbito:** FKT Core, FKT Cofre, planos Solo/Pro/Enterprise e addon de armazenamento.  
**Última actualização:** 24/12/2026.  
**Nota comercial:** as quotas sugeridas abaixo são uma proposta interna para decisão; não são limites aprovados nem devem ser publicados como oferta.

## 1. Decisão de produto

O armazenamento é uma capacidade transversal da plataforma, disponibilizada através do FKT Cofre. Não é uma aplicação autónoma nem um armazenamento independente por módulo.

O modelo comercial aprovado é **capacidade base por plano + capacidade adicional contratável**:

- Solo, Pro e Enterprise terão limites base distintos.
- O FKT Core gratuito terá uma quota base suficiente para utilização normal; o valor fica por definir.
- O cliente poderá contratar armazenamento adicional, independentemente do plano.
- A capacidade adicional é atribuída ao workspace contratante, não à conta pessoal de um membro.
- Todos os módulos e aplicações autorizados nesse workspace consomem a mesma quota do FKT Cofre.
- A mudança de plano altera a capacidade base; os addons contratados mantêm-se segundo as condições comerciais e de facturação que vierem a ser aprovadas.
- Não será prometido armazenamento ilimitado.

## 2. Modelo de capacidade

A quota efectiva de um workspace resulta de:

`quota_total = quota_base_do_plano + addons_activos`

`utilizacao = bytes_dos_objectos_contabilizados`

`disponivel = max(0, quota_total - utilizacao)`

A unidade comercial, a regra de arredondamento e o tratamento de versões, quarentena, ficheiros temporários e objectos eliminados têm de ser definidos antes da implementação. A contabilização deve ser feita no servidor e não confiar em valores enviados pelo cliente.

### Matriz comercial — valores por aprovar

| Oferta | Capacidade base | Estado |
|---|---:|---|
| Core gratuito | Por definir | Pendente |
| Solo | Por definir | Pendente |
| Pro | Por definir | Pendente |
| Enterprise | Por definir / contratual | Pendente |

### Proposta interna de capacidades base — por aprovar

A proposta abaixo serve para dimensionamento e discussão comercial. Não altera ainda o modelo comercial normativo nem autoriza publicação, cobrança ou implementação.

| Oferta | Capacidade base proposta | Fundamentação |
|---|---:|---|
| FKT Core gratuito | 5 GB | Espaço inicial útil para documentos correntes, sem transformar o Core num arquivo ilimitado. |
| Solo | 25 GB | Margem para utilização documental individual e trabalho de campo. |
| Pro | 100 GB | Capacidade partilhada para pequenas equipas e PME. |
| Enterprise | Contratual | Dimensionada após levantamento de utilização, retenção e necessidades de recuperação. |

**Recomendação:** manter esta matriz como hipótese de trabalho até existir medição de utilização real por workspace e análise de custos completos. A capacidade base não é espaço reservado fisicamente; é um limite lógico de utilização. As capacidades não se acumulam entre níveis: o nível activo determina uma única quota base (por exemplo, Pro = 100 GB, não Core 5 GB + Pro 100 GB). Os addons activos somam-se à quota base.

### Addons — catálogo inicial proposto

| Addon | Capacidade adicional | Preço |
|---|---:|---:|
| Cofre + 10 GB | 10 GB | Por definir |
| Cofre + 50 GB | 50 GB | Por definir |
| Cofre + 100 GB | 100 GB | Por definir |
| Cofre + 500 GB | 500 GB | Por definir |
| Cofre + 1 TB | 1 TB | Por definir |

Estes escalões são uma proposta de catálogo, não preços nem ofertas já disponíveis. A lista final deve ser validada com custos medidos, margem, IVA, facturação, suporte e política de cancelamento.

### Referência de custo do fornecedor — Cloudflare R2

Consulta da tabela oficial em 24/12/2026. Para novos contratos pay-as-you-go iniciados a partir de 01/01/2027, a Cloudflare anuncia **USD 0,0185 por GB-mês** em Standard Storage. O preço anterior de USD 0,015/GB-mês mantém-se apenas para subscrições existentes até 15/03/2027. Operações Class A: USD 4,50 por milhão; Class B: USD 0,36 por milhão. A transferência de dados para a Internet (egress) é gratuita. A franquia gratuita é de 10 GB-mês, 1 milhão de operações A e 10 milhões de operações B por conta R2/mês; é uma franquia global da conta, não uma quota gratuita por cliente FKT.

| Capacidade armazenada continuamente | Custo indicativo a USD 0,0185/GB-mês |
|---|---:|
| 5 GB | USD 0,09/mês |
| 10 GB | USD 0,19/mês |
| 25 GB | USD 0,46/mês |
| 50 GB | USD 0,93/mês |
| 100 GB | USD 1,85/mês |
| 500 GB | USD 9,25/mês |
| 1.000 GB | USD 18,50/mês |

Valores arredondados, apenas para o custo do objecto em Standard Storage. Não incluem operações acima das franquias, cópias de segurança, armazenamento redundante, metadados, tráfego interno, monitorização, suporte, impostos, câmbio ou custos de outros serviços. Não são preços de venda nem uma previsão de custo total.

**Jurisdição:** a documentação R2 permite criar buckets com restrição de jurisdição EU, que garante armazenamento e processamento dentro da União Europeia. A localização sugerida (por exemplo, Western Europe) é apenas uma indicação de colocação e não uma garantia de residência. A jurisdição é escolhida na criação do bucket e não pode ser alterada depois. Esta garantia abrange o bucket R2, não automaticamente a base de dados Supabase, logs, backups ou outros serviços do FKT; cada componente tem de ser avaliado separadamente.

Fontes oficiais consultadas:
- https://developers.cloudflare.com/r2/pricing/
- https://developers.cloudflare.com/changelog/post/2026-12-08-r2-pricing-update/
- https://developers.cloudflare.com/r2/reference/data-location/

## 3. Regras funcionais

- A quota é partilhada por todos os módulos e aplicações do mesmo workspace.
- Um utilizador que pertença a vários workspaces consome a quota do workspace em que o documento é guardado.
- A compra, renovação, alteração ou cancelamento de addons exige autorização adequada e registo auditável.
- A activação de capacidade só ocorre após confirmação do estado contratual/pagamento aplicável.
- Ao atingir limiares configuráveis, o FKT deve avisar os responsáveis do workspace.
- Ao esgotar a quota, novos uploads e operações que aumentem o consumo são recusados de forma clara; leitura, download e eliminação de documentos existentes mantêm-se disponíveis segundo as permissões.
- Não eliminar, ocultar ou tornar inacessíveis ficheiros existentes por redução de plano, cancelamento ou falta de pagamento. Definir período de regularização e tratamento de excesso antes de lançar facturação.
- As operações concorrentes de upload têm de reservar/validar capacidade de forma atómica para impedir ultrapassagem por corrida.
- A quota não é uma cópia de segurança. Backups e recuperação são capacidades separadas.

## 4. Arquitectura e fornecedor

O FKT Cofre permanece a única camada documental transversal. Os módulos não devem aceder directamente ao fornecedor de object storage nem criar quotas próprias.

A arquitectura deve separar:
1. **Plano e entitlement:** capacidade base e addons activos por workspace.
2. **Contabilização:** consumo, reservas, libertações e reconciliação.
3. **Metadados e autorização:** registos, versões, relações, permissões e auditoria no backend FKT.
4. **Object storage:** conteúdo binário privado, acedido apenas através de operações autorizadas no servidor.

### Fornecedor

Cloudflare R2 é o candidato preferencial para avaliação, não uma decisão de produção nem uma autorização para migração. Para novos contratos pay-as-you-go iniciados em 2027, usar USD 0,0185/GB-mês como referência de planeamento, sem esquecer operações e custos externos. A implementação deve manter uma interface de armazenamento independente do fornecedor e permitir migração futura.

A infraestrutura actual, os buckets existentes, os fluxos de upload e a quarentena não podem ser substituídos ou duplicados sem inventário e plano de migração. A issue #568 coordena a protecção transversal de ficheiros, antimalware e backups; este documento não declara esses controlos concluídos.

Antes de contratar ou migrar, confirmar preços e franquias oficiais vigentes, jurisdição EU (não apenas location hint), operações, tráfego, retenção, suporte, condições contratuais e custos de recuperação. A escolha de jurisdição EU deve ocorrer na criação do bucket, pois não pode ser alterada posteriormente.

## 5. Segurança e privacidade

- Buckets privados; nunca expor objectos publicamente.
- Credenciais e operações privilegiadas apenas no servidor.
- Autorizar cada operação por workspace, membership, papel/capacidade e entitlement aplicável.
- Usar identificadores de objecto opacos, sem dados pessoais no caminho.
- URLs assinadas de curta duração, emitidas após autorização e nunca persistidas como permissões.
- Validar tamanho, tipo real, checksum e estado de segurança antes de disponibilizar o ficheiro.
- Manter comportamento fail-closed quando a análise de segurança exigida estiver indisponível.
- Registar alterações de quota, addons, uploads, downloads, eliminações e reconciliações sem expor conteúdo ou segredos nos logs.
- Definir retenção, eliminação, exportação, portabilidade, subcontratação e localização dos dados antes da disponibilização comercial.
- Separar produção e cópias de segurança; testar recuperação e integridade.

## 6. Facturação e ciclo de vida do addon

A contratação deve ser associada ao workspace e ter histórico de estados, datas, capacidade, preço, moeda, periodicidade e referência de facturação.

Estados mínimos a especificar: pendente, activo, em renovação, pagamento em falta, cancelamento agendado, cancelado e expirado.

Não assumir Stripe nem outro processador de pagamentos activo. O mecanismo de cobrança, impostos, documentos fiscais, reembolsos, prorrata e falhas de pagamento permanece por decidir.

## 7. Decisões ainda necessárias antes de implementar

- Aprovar ou rejeitar a proposta interna de quotas base: Core 5 GB, Solo 25 GB, Pro 100 GB e Enterprise contratual.
- Aprovar os escalões finais de addons e preços.
- Definir unidade exacta (GB decimal ou GiB), arredondamento e elementos contabilizados.
- Definir avisos, período de regularização e comportamento após downgrade/cancelamento.
- Definir facturação, renovação, impostos, reembolsos e falhas de pagamento.
- Medir custo total por GB e por workspace, incluindo operações, tráfego, backups e suporte.
- Confirmar fornecedor, região, contrato, custos e arquitectura de migração.
- Rever o modelo actual de Cofre/Storage e integrar a quota sem contornar as protecções da issue #568.
- Definir e testar concorrência, reconciliação, isolamento multi-workspace, uploads em falha e recuperação.

## 8. Critérios de aceitação para lançamento

- Capacidades base e addons são calculados correctamente por workspace e plano.
- Todos os módulos consomem a mesma quota do Cofre, sem quotas paralelas.
- O backend impede uploads acima da quota, incluindo pedidos concorrentes e chamadas directas.
- Alterações contratuais actualizam a quota apenas após validação do estado comercial.
- Downgrade/cancelamento não elimina nem bloqueia documentos existentes.
- Avisos e estados de quota são claros para Owner e utilizadores autorizados.
- Isolamento entre workspaces é comprovado por testes negativos.
- Reconciliação entre metadados e objectos detecta divergências sem apagar dados automaticamente.
- Segurança dos ficheiros, backups e restauro têm evidência operacional; não basta documentação.
- Custos e margem são calculados com preços oficiais vigentes antes de publicar valores.

## 9. Relação com trabalho existente

- **#568** — protecção transversal de ficheiros, antimalware e estratégia de backups.
- **#573** — backups da base de dados e cópias independentes do Storage.
- **FKT Cofre** — serviço documental transversal do Core; não confundir com o legado `/gestao/arquivo`.

Este documento regista decisões de produto e requisitos. Não prova implementação, contratação de fornecedor, migração de dados, configuração de pagamentos ou activação em produção.

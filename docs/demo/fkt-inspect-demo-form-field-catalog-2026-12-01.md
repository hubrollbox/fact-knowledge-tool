# FKT Inspect Demo — catálogo de campos e fluxos operacionais

**Data:** 01-12-2026  
**Base:** páginas Inspect consultadas directamente em `main`.  
**Tipo de auditoria:** estática do frontend. Obrigatoriedade UI não prova constraint NOT NULL na BD.

## 1. Organização, clientes e estabelecimentos — `InspectDashboard`

- Organização: tipo (`consultant`, `operator`, `hybrid`; predefinição consultant) e nome (obrigatório, 2–160 caracteres).
- Cliente: nome (obrigatório, 2–180) e referência externa (opcional, até 120).
- Estabelecimento: nome (obrigatório, 2–180), actividade, morada e localidade (opcionais).
- Associação cliente/estabelecimento: ambos são seleccionados entre registos activos; o fim da associação é registado por `valid_until`.
- Escritas directas observadas: `inspect_organisations`, `inspect_clients`, `inspect_establishments`, `inspect_client_establishments`.

## 2. Configuração do estabelecimento — `InspectEstablishmentSetup`

- Fuso horário: opcional, até 100 caracteres; exemplo de interface `Europe/Lisbon`.
- Membership: utilizador do workspace e papel (`manager`, `haccp_responsible`, `staff`); o utilizador tem de pertencer ao workspace.
- Área: código obrigatório (até 40), nome obrigatório (2–120), descrição opcional (até 500).
- Equipamento: tipo obrigatório (até 80), código obrigatório (até 40), designação obrigatória (2–120); área, fabricante, modelo, número de série e data de instalação opcionais.
- Escritas directas observadas: `inspect_establishment_memberships`, `inspect_areas`, `inspect_equipment`; actualização de `inspect_establishments.time_zone`.

## 3. Plano HACCP — `InspectHaccpPlanEditor`

### Plano e versão
- Código do plano: obrigatório, até 40.
- Designação: obrigatória, 2–180.
- Âmbito/actividade: opcional, até 3.000.
- Nota de nova versão: opcional, até 500.
- Criação de plano e versão por RPCs `inspect_create_haccp_plan` e `inspect_create_haccp_version`.

### Conteúdo da versão
- Processo: código e nome obrigatórios; descrição opcional.
- Etapa: processo associado, código e nome obrigatórios; descrição opcional.
- Perigo: etapa associada; categoria (biológico, químico, físico, alergénios, outro); descrição obrigatória (3–2.000); causa opcional; decisão inicial `pending`.
- Medida de controlo: perigo associado; tipo (pré-requisito, pré-requisito operacional, PCC, outra); descrição obrigatória (3–2.000); função responsável opcional.
- Parâmetro: medida associada; código e nome obrigatórios; operador (lt, lte, eq, gte, gt, between, text_equals, presence); valores inferior/superior ou texto, unidade, classe do limite, referência, versão da fonte e aplicabilidade.
- Publicação exige confirmação textual exacta `PUBLICAR`. Submissão e aprovação/publicação são RPCs separadas: `inspect_submit_haccp_version` e `inspect_approve_publish_haccp_version`.
- O frontend permite edição de registos de conteúdo; não criar eventos de versão directamente para simular submissão/aprovação.

## 4. Monitorização — `InspectMonitoring`

### Configurar controlo
- Versão HACCP publicada, medida de controlo e parâmetro: selecções obrigatórias para associar o controlo ao plano publicado.
- Código e título do controlo: obrigatórios (até 40 e 160).
- Método de verificação: obrigatório (até 1.000).
- Área ou equipamento: selecção de contexto físico; a interface limpa a outra selecção quando uma é escolhida.
- Frequência: inteiro mínimo 1; unidade minuto/hora/dia/semana.
- Primeira execução prevista: data/hora obrigatória.
- Janela de execução em minutos: opcional, mínimo 1.
- Inserção em `inspect_monitoring_controls`.

### Atribuição e tarefas
- Atribuição associa controlo e membro de equipa em `inspect_monitoring_assignments`.
- Geração de tarefas usa `inspect_generate_monitoring_tasks`; tarefas ficam em `inspect_monitoring_tasks`.

### Registo e correcção
- Valor observado numérico ou resultado textual conforme o parâmetro: obrigatório.
- Data/hora da observação: obrigatória; observações livres opcionais.
- Registo retroactivo exige motivo (mínimo 3 caracteres).
- Submissão por `inspect_submit_monitoring_record`.
- Correcção cria evento separado, preservando o registo original; motivo obrigatório (mínimo 3). RPC `inspect_correct_monitoring_record`.
- Tabelas de leitura/eventos: `inspect_monitoring_records`, `inspect_monitoring_record_events`.

## 5. Higienização — `InspectCleaning`

- Plano: versão HACCP publicada, código obrigatório (até 40), designação obrigatória (2–160), método obrigatório (2–2.000), frequência inteira mínima 1, unidade minuto/hora/dia/semana e primeira execução prevista obrigatória.
- Área ou equipamento: associação opcional, mutuamente exclusiva na interface.
- Produtos previstos: descrição livre opcional até 1.000.
- Janela de execução em minutos: opcional, mínimo 1.
- Plano é inserido em `inspect_cleaning_plans`; atribuições em `inspect_cleaning_assignments`.
- Geração de tarefas: `inspect_generate_cleaning_tasks`.
- Registo: resultado `completed`, `incomplete` ou `failed`; produto utilizado e método/diluição opcionais; data/hora obrigatória; observação obrigatória se incompleto/falhado.
- Registo retroactivo exige motivo (mínimo 3).
- Submissão/correcção por `inspect_submit_cleaning_record` e `inspect_correct_cleaning_record`; a correcção preserva o original e exige motivo.

## 6. Recepção de mercadorias — `InspectReceiving`

- Fornecedor: nome obrigatório (2–180); referência opcional. Criado em `inspect_suppliers`.
- Produto alimentar: nome obrigatório (2–180), código opcional; criado em `inspect_food_products`.
- Recepção: estabelecimento, fornecedor e data/hora são seleccionados/preenchidos; referência de entrega e notas opcionais. Inserção em `inspect_receipts`.
- Linha da recepção: produto seleccionado; quantidade opcional (mínimo 0,001, passo 0,001); unidade predefinida kg; temperatura opcional (-100 a 200, passo 0,1); unidade de temperatura predefinida °C; condição aceite/rejeitada.
- Rejeição exige motivo (2–1.000).
- Registo de lote: código interno obrigatório (1–100), validade opcional, quantidade obrigatória (mínimo 0,001 e máximo limitado à quantidade remanescente), código de lote do fornecedor e notas opcionais.
- Registo de lote por `inspect_register_supplier_lot`; finalização da recepção por `inspect_finalize_receipt`.

## 7. Transformação de lotes — `InspectLotTransformation`

- Estabelecimento: selecção obrigatória.
- Novo lote: código interno obrigatório (1–100), produto resultante seleccionado, data/hora de preparação obrigatória.
- Validade e quantidade de saída opcionais; unidade predefinida kg.
- Descrição do processo obrigatória (3–2.000); referência e versão do procedimento opcionais.
- Um ou mais lotes de origem; quantidade usada opcional por lote.
- Escrita exclusivamente através da RPC `inspect_record_lot_transformation`, que cria o lote resultante e as relações de origem.

## 8. Rastreabilidade — `InspectTraceability`

- Pesquisa por código interno do lote: obrigatório, até 100.
- Operação: tipo predefinido `used`; motivo/descrição obrigatório (3–2.000).
- Quantidade opcional (mínimo 0,001); unidade até 20 caracteres; referência documental opcional até 200.
- Consulta por `inspect_get_lot_traceability`; registo de operação por `inspect_record_lot_operation`.

## Regras para dados Demo Inspect

1. Não fabricar limites legais, temperaturas, prazos, frequências ou resultados HACCP. Os valores de demonstração devem estar explicitamente identificados como exemplos não validados e não podem ser apresentados como plano legalmente conforme.
2. Não registar medições, limpezas ou recepções fictícias como se fossem evidência operacional real. Usar ambiente Demo isolado e identificação visual persistente de dados simulados.
3. Criar primeiro organização, estabelecimento, áreas/equipamentos e membros; depois plano e versão; só depois controlos, atribuições, tarefas, registos e lotes.
4. Submissões, correcções, publicação HACCP, registo de lotes e transformações devem usar as RPCs próprias. Não inserir directamente eventos append-only.
5. Confirmar no SQL as assinaturas completas das RPCs, constraints, FKs, triggers e políticas RLS antes de produzir seeds.
6. Os papéis de Inspect (manager, haccp_responsible, staff) não são automaticamente equivalentes aos quatro papéis globais/workspace; mapear permissões explicitamente.

**Estado:** campos principais das oito páginas Inspect documentados a partir do frontend. Constraints, RLS, contratos SQL completos, restantes validações e testes runtime continuam pendentes. Não foram executadas escritas nem seeds.

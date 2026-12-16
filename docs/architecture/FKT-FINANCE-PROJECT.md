# FKT Finance — projecto funcional e arquitectura proposta

**Estado:** implementação inicial integrada em `main`. A migration de fundação e a migration de consulta de capacidades estão aplicadas na Supabase oficial e as tabelas/RPCs principais foram confirmadas por consulta read-only em 15-12-2026. A migration de FAQ Finance continua por aplicar. A interface está no código, mas falta validação funcional autenticada em browser. Finance é uma capacidade do Core, não um módulo comercial nem um add-on.  
**Produto:** FKT Core — capacidade transversal sob responsabilidade do Owner do workspace.  
**Decisões de produto:** confirmadas em 15-12-2026.

## 1. Objetivo

Dar ao Owner uma visão única dos fluxos financeiros da atividade associada ao workspace, independentemente dos módulos FKT utilizados: dinheiro disponível, valores a receber e pagar, movimentos bancários, compromissos, previsões e desempenho operacional.

O FKT Finance é uma ferramenta de gestão operacional. Não é um ERP contabilístico, não substitui o contabilista certificado e não apresenta estimativas como contabilidade oficial ou apuramento fiscal.

## 2. Decisões aprovadas

**Estrutura legal:** cada workspace Finance representa exatamente uma entidade legal. Não haverá suporte a várias empresas/entidades legais dentro do mesmo workspace. Uma entidade poderá, contudo, ter várias contas bancárias e contas de caixa. A eventual gestão de várias entidades exige workspaces separados.

1. **Responsável:** Owner do workspace. Pode delegar permissões financeiras específicas. O Administrador Global da plataforma é uma identidade distinta e não recebe acesso financeiro automático.
2. **Localização:** capacidade base incluída no FKT Core, sem exigir a compra de um módulo vertical.
3. **Âmbito:** tesouraria, contas correntes, despesas, receitas, compromissos, documentos, previsões e análise operacional.
4. **Faturação:** o FKT não emite documentos fiscais certificados nesta fase. A emissão é feita por software/fornecedor externo adequado ou pelo utilizador nos canais oficiais aplicáveis.
5. **Integrações:** arquitetura independente de fornecedor; nenhum fornecedor fica escolhido nesta fase.
6. **Banca:** incluída no projeto. Começar por importação manual de extratos e reconciliação assistida; avaliar Open Banking através de prestador devidamente autorizado para os serviços aplicáveis.
7. **Custos:** privilegiar uma primeira versão sem custos recorrentes. Não contratar serviços, subscrições ou APIs pagas sem decisão explícita.

## 3. Limites funcionais e legais

### O FKT Finance pode
- Registar e acompanhar receitas, despesas, recebimentos e pagamentos.
- Manter contas correntes operacionais de clientes e fornecedores.
- Registar documentos recebidos e referências a documentos emitidos externamente.
- Guardar anexos e metadados documentais com controlo de acesso.
- Criar previsões com base em movimentos confirmados e previstos.
- Importar movimentos bancários por ficheiros fornecidos pelo utilizador.
- Sugerir correspondências entre movimentos bancários e recebimentos/pagamentos, exigindo confirmação humana quando exista ambiguidade.
- Produzir relatórios internos de gestão, identificados como operacionais/estimados.
- Associar receitas e custos a módulos, projetos, clientes ou atividades, sem alterar a fonte de verdade dos módulos.

### Não faz nesta fase
- Emitir faturas, faturas-recibo, notas de crédito ou outros documentos fiscais em nome do cliente.
- Alegar que é software de faturação certificado pela AT.
- Substituir contabilidade organizada, software contabilístico, declarações fiscais ou aconselhamento profissional.
- Calcular ou declarar IVA/impostos como obrigação fiscal definitiva. Pode apresentar valores/taxas extraídos de documentos como informação, sujeitos a validação.
- Iniciar pagamentos, transferências ou débitos bancários.
- Recolher credenciais bancárias ou armazenar passwords/PINs do homebanking.
- Fazer scraping de homebanking ou contornar autenticação e consentimento.
- Tratar uma importação de extrato como prova automática de que uma fatura está paga.

A classificação legal de cada funcionalidade, documento, integração e fornecedor terá de ser validada antes da implementação e disponibilização comercial. Certificação de software de faturação e acesso a informação bancária são matérias distintas.

## 4. Estrutura funcional

### Painel Financeiro
- Saldo conhecido por conta e saldo total.
- Valores a receber e pagar, vencidos e a vencer.
- Movimentos recentes e por reconciliar.
- Previsão de tesouraria a 30, 60 e 90 dias.
- Alertas de vencimento e de saldo projetado negativo.
- Data/hora da última atualização e origem dos dados.

### Receitas e contas a receber
- Cliente/entidade, descrição, referência externa e documento associado.
- Valor, moeda, datas relevantes, vencimento e estado.
- Estados operacionais: previsto, emitido externamente, parcialmente recebido, recebido, vencido, anulado/retificado.
- Recebimentos parciais e totais.
- Referência ao documento fiscal externo, sem o recriar.

### Despesas e contas a pagar
- Fornecedor, categoria, descrição e documento anexado.
- Valor, moeda, datas, vencimento, recorrência e estado.
- Pagamentos parciais, reembolsos e notas internas.
- Separação entre data do documento, vencimento e movimento financeiro.

### Contas bancárias e caixa
- Registo de contas bancárias e caixa por workspace, com identificação minimizada.
- Moeda/ativo, instituição, titularidade declarada e saldo de referência.
- Cada conta mantém saldos e movimentos no ativo nativo; a moeda de relato do workspace é configurável (EUR por omissão).
- Movimentos importados e movimentos manuais.
- Distinção entre saldo calculado a partir dos movimentos registados e saldo comunicado pelo banco.
- Importação inicial por CSV/formatos bancários selecionados, com pré-visualização, validação, deteção de duplicados e confirmação antes de gravar.
- Não guardar credenciais bancárias.

### Transferências entre contas próprias
- Uma transferência simples liga duas contas do mesmo workspace e gera duas pernas emparelhadas: saída na origem e entrada no destino.
- As duas pernas têm o mesmo ativo e valor nominal. A confirmação e anulação são atómicas e idempotentes.
- Não contar qualquer das pernas como receita/despesa, recebimento ou pagamento. Comissões são despesas separadas.
- Uma transferência entre ativos diferentes é uma conversão explícita, com taxa, fonte, instante e custos registados; não é uma transferência simples.

### Moedas, criptoativos e valorização
- O valor original de cada compromisso/movimento é armazenado no ativo original, sem ser substituído por equivalente convertido.
- Catálogo explícito de ativos: moedas fiduciárias identificadas por código ISO 4217 e criptoativos por identificador próprio. V1: EUR e outras moedas fiduciárias, mais BTC; não aceitar tickers arbitrários.
- Precisão configurada por ativo; BTC até 8 casas decimais. Não aplicar `numeric(14,2)` indiscriminadamente. Definir limites, arredondamento e precisão de cálculo na implementação.
- Cotações guardam ativo base, ativo de cotação, taxa, instante de referência, origem, método (manual/importado) e autor quando aplicável.
- Na V1, taxas podem ser introduzidas manualmente ou importadas sem serviço pago. Sem cotação válida, apresentar apenas valor nativo e indicar indisponibilidade do equivalente.
- Alterações futuras de cotação nunca reescrevem o valor original nem a cotação histórica usada num relatório já emitido.

### Reconciliação bancária
- V1: importação manual de CSV genérico, com mapeamento explícito de colunas pelo utilizador; não assume formatos proprietários de bancos sem amostras anonimizadas.
- Suporta CSV UTF-8 ou Windows-1252, uma coluna de valor com sinal ou colunas separadas de débito/crédito, separador detectado, decimal configurável e datas DMY/YMD.
- Limite V1: 10 MB e 1000 linhas por lote; pré-visualização e validação antes de criar movimentos.
- O ficheiro original não é guardado; persistem apenas nome do ficheiro, metadados do lote e linhas normalizadas necessárias à auditoria/deduplicação.
- Fingerprint por conta, data, tipo, valor, descrição e referência; a deduplicação automática só ocorre quando existe referência bancária explícita. Sem referência, linhas idênticas não são descartadas automaticamente para evitar perder movimentos legítimos.
- A confirmação do lote é uma operação explícita; linhas inválidas são contabilizadas e não são importadas.
- Correspondência sugerida por activo, sentido, proximidade do valor/data e semelhança da descrição; a sugestão nunca é aplicada automaticamente.
- A reconciliação exige confirmação humana e permite alocar parcialmente um movimento a um compromisso, sem exceder o saldo do compromisso ou o valor do movimento.
- V1: cada movimento pode ser associado a um único compromisso; divisão de um movimento por vários compromissos fica fora desta entrega.
- Registo do utilizador, instante e decisão através do histórico financeiro.
- Nunca marcar automaticamente uma fatura como paga apenas por semelhança de valor ou descrição.
- Preservar o movimento importado; corrigir através de nova decisão auditável.

### Planeamento e previsões
- Movimentos previstos, vencimentos, compromissos recorrentes e recebimentos esperados.
- Cenários claramente identificados como previsões.
- Horizonte inicial de 30, 60 e 90 dias.
- Separar saldo real registado, saldo bancário importado e saldo projetado.
- Não inferir obrigações fiscais nem datas legais sem fonte validada.

### Documentos e relatórios

- Os anexos de compromissos e movimentos são guardados num bucket privado, sem URLs públicas.
- Cada anexo pertence exactamente a um compromisso ou movimento do mesmo workspace; a relação é validada por FK composta.
- Tipos permitidos na V1: PDF, JPEG, PNG e WEBP; limite de 10 MB por ficheiro.
- O caminho Storage é composto por workspace, tipo de registo, ID do registo e UUID do ficheiro; o nome original fica apenas nos metadados.
- O registo dos metadados só é aceite depois do upload e da validação do objecto, do workspace, do registo pai, do tipo e do tamanho.
- `view_documents` permite consultar e descarregar anexos; `manage_documents` permite carregar anexos e também consultá-los. Nenhuma das permissões é inferida de `view_finance`.
- Acesso e upload são controlados por RLS no Storage e nos metadados. O cliente recebe apenas URLs assinadas de curta duração.

- Anexos de despesas e comprovativos de pagamento.
- Referências a documentos emitidos por software externo.
- Metadados de origem, autor, data de importação e hash quando implementado.
- Relatórios por período, categoria, cliente, fornecedor, projeto e módulo.
- Exportações com período, filtros, data de geração e indicação de que são relatórios de gestão.

## 5. Integração com módulos FKT

- **Works:** orçamentos, autos, trabalhos adicionais, custos e recebimentos associados a obras.
- **Inspect:** serviços, contratos e despesas operacionais.
- **Lex:** honorários e pagamentos associados a processos, respeitando confidencialidade e permissões.
- **Perito:** honorários e custos por avaliação.
- **Vet:** serviços e despesas da atividade.
- **Compliance:** contratos, custos de fornecedores e compromissos de conformidade.

O módulo de origem mantém a fonte de verdade dos seus registos. O Finance recebe referências/projeções autorizadas. Não duplicar valores nem criar lançamentos por mera existência de um orçamento. A conversão em valor previsto/a receber exige evento e regra de negócio definidos pelo módulo.

## 6. Integrações externas

### Faturação
Arquitetura por adaptadores, sem dependência estrutural de um fornecedor.

Fluxo pretendido:
1. O utilizador prepara/confirma dados comerciais no FKT.
2. O adaptador transmite os dados ao fornecedor, se API e contrato o permitirem.
3. O fornecedor emite o documento fiscal sob a sua responsabilidade.
4. O FKT recebe ou importa identificador, tipo, série, data, estado e totais.
5. O Finance atualiza a conta corrente sem se tornar emissor fiscal.

Moloni e alternativas com operação em Portugal são candidatos a avaliar, não fornecedores selecionados. Avaliar certificação aplicável, API, custos totais, contrato, RGPD, subcontratantes, suporte, exportação e cancelamento. A AT/ATGO deve ser avaliada como canal oficial disponível ao utilizador; não presumir a existência de API aberta para integração FKT.

### Banca / Open Banking
- **Fase inicial:** importação manual de extratos fornecidos pelo utilizador.
- **Fase posterior:** avaliar prestador autorizado para serviços de informação sobre contas (AISP) ou outro enquadramento aplicável, com consentimento explícito, âmbito mínimo, duração limitada, revogação e auditoria.
- Não estabelecer ligação direta a bancos nem armazenar credenciais de homebanking.
- Não iniciar pagamentos (PIS) neste projeto inicial.
- Antes de selecionar prestador, confirmar autorização/registo, cobertura bancária, custos, limites, tratamento de dados, subcontratantes, localização, retenção, incidentes, SLA e portabilidade.

Cada fornecedor deve ser substituível sem alterar o modelo central. Segredos e tokens ficam no servidor, cifrados e com acesso limitado; nunca no browser ou em logs.

## 7. Papéis e permissões

A pertença ao workspace continua a ser gerida exclusivamente por `public.workspace_members`. Não criar um segundo sistema de membros nem alterar os papéis gerais existentes.

- **Owner:** reconhecido por `private.workspace_is_owner(workspace_id)`; acesso integral ao Finance, incluindo configuração e delegações.
- **Membro delegado:** precisa de associação válida em `workspace_members` e concessão Finance ativa para a capacidade específica.
- **Editor/Viewer geral sem concessão Finance:** sem acesso aos dados financeiros.
- **Administrador Global:** não recebe acesso Finance automático. Pode aceder apenas se também tiver uma associação explícita e válida em `workspace_members` nesse workspace e uma concessão Finance ativa, atribuída pelo Owner para a capacidade exata. A autorização não pode usar `private.workspace_has_owner_access`, `workspace_can_read` ou `workspace_can_write` como substituto, porque esses helpers incluem privilégios globais ou papéis gerais.

Capacidades propostas:
- `view_finance`: consultar painel, compromissos, movimentos, relatórios e documentos autorizados.
- `manage_items`: criar/editar compromissos e associações de contrapartes.
- `manage_transactions`: registar movimentos manuais.
- `manage_accounts`: gerir contas bancárias/caixa.
- `manage_imports`: importar, rever e confirmar extratos; exige também `view_finance` para consultar a conta e os lotes.
- `reconcile_transactions`: confirmar reconciliações e alocações; exige também `view_finance` para consultar movimentos e compromissos.
- `manage_settings`: moeda de relato e configuração financeira; reservada ao Owner na V1.

O Owner concede e revoga capacidades individualmente. A revogação tem efeito imediato em RLS/RPC e não depende de claims JWT desatualizadas. Delegados não podem gerir membros, conceder permissões a terceiros, transferir propriedade ou aceder a outro workspace. Exportação e acesso a anexos exigem autorização explícita. A matriz final deve ser validada com testes negativos antes das migrations.

## 8. Segurança, privacidade e integridade

- Isolamento por workspace com RLS e validação server-side em tabelas, RPCs, Edge Functions, Storage e integrações.
- Testes negativos entre workspaces, papéis, capacidades financeiras e revogação.
- Auditoria de criação, alteração, importação, reconciliação, anulação e exportação.
- Sem alteração silenciosa de movimentos importados ou decisões.
- Idempotência e deteção de duplicados em importações e webhooks.
- Minimização, finalidade, retenção, exportação e eliminação segundo a base legal aplicável.
- Segredos apenas no servidor; cifragem, rotação e revogação de tokens.
- Não colocar IBAN completo, tokens ou dados bancários sensíveis em logs.
- Backups, recuperação e retenção definidos antes de dados financeiros reais.
- Revisão de privacidade e contratos de subcontratação.
- Exportação de dados do cliente e procedimento de saída do fornecedor.

## 9. Modelo de dados — candidatos, não esquema aprovado

Entidades candidatas, sujeitas a desenho relacional detalhado e validação de dependências:
- `finance_assets` — catálogo de moedas fiduciárias e criptoativos, código, classe e precisão.
- `finance_exchange_rates` — cotações com origem, instante, método e autor.
- `finance_accounts` — contas de caixa/banco e ativo nativo.
- `finance_categories` — categorias de receitas/despesas.
- `finance_counterparties` — papel financeiro ligado a `core_entities`, sem duplicar o diretório.
- `finance_items` — compromissos/documentos a receber ou pagar, separados de movimentos efetivos.
- `finance_transactions` — movimentos efetivos em contas, com valor e ativo originais.
- `finance_transfers` — transferência interna/conversão e ligação atómica das pernas.
- `finance_allocations` — liquidações/reconciliações parciais entre movimentos e compromissos.
- `finance_import_batches` e `finance_import_rows` — lotes, linhas temporárias, proveniência e deduplicação.
- `finance_member_capabilities` — concessões Finance por `(workspace_id,user_id)` ligadas a uma associação existente em `workspace_members`.
- `finance_audit_events` — histórico append-only de operações sensíveis.

Todas as tabelas Finance terão `workspace_id NOT NULL`, relações entre tabelas protegidas por FKs compostas que incluam `workspace_id`, e políticas RLS específicas. Valores devem usar precisão suficiente para BTC e moedas fiduciárias; não aplicar `numeric(14,2)` indiscriminadamente. O esquema não será criado até fechar as regras de arredondamento, conversões, permissões e transferências.

Não criar tabelas sem inventariar o modelo atual, Owner/workspace, entidades, documentos, Storage, RLS, grants, RPCs, consumidores e testes. Definir migração compatível e obter aprovação explícita antes de aplicar migrations na Supabase oficial.

Não assumir que finance_entries deve ser um ledger contabilístico de dupla entrada. Distinguir compromissos, documentos e movimentos efetivos de caixa/banco para não confundir faturação, competência e tesouraria.

## 10. Fases propostas

### Fase 0 — especificação e validação
- Inventariar a Tesouraria legada e o catálogo Core.
- Rever Owner, workspace, diretório de entidades, documentos, Storage, auditoria e permissões.
- Definir glossário, estados, datas, moedas, arredondamentos, importação e reconciliação.
- Validar limites legais/fiscais com fontes oficiais e aconselhamento qualificado quando necessário.
- Avaliar fornecedores de faturação e Open Banking; não contratar nesta fase.

### Fase 1 — fundação Finance Core
- Navegação e painel financeiro do Owner.
- Registo manual de receitas, despesas, recebimentos e pagamentos.
- Contas correntes de clientes e fornecedores, reutilizando entidades Core quando viável.
- Anexos e referências a documentos externos.
- Saldos, vencimentos, alertas e previsões simples.
- RLS, auditoria, testes e exportação.
- Substituir a Tesouraria demonstrativa baseada em localStorage apenas após plano de compatibilidade e testes; não tratar dados locais como registos centrais fiáveis.

### Fase 2 — banca e reconciliação
- Importação CSV/formatos bancários selecionados.
- Pré-visualização, validação, duplicados e confirmação.
- Reconciliação assistida e histórico de decisões.
- Distinção entre saldo bancário importado e saldo calculado.
- Testes com ficheiros anonimizados e importações repetidas/erradas.

### Fase 3 — integrações de faturação
- Selecionar fornecedor após avaliação técnica, legal, contratual e económica.
- Implementar um adaptador isolado.
- Sincronizar documentos e estados com idempotência.
- Manter importação manual como alternativa e estratégia de saída.

### Fase 4 — Open Banking e análise avançada
- Só avançar com prestador autorizado, custos aprovados e consentimento explícito.
- Atualização automática de movimentos, revogação e reconciliação.
- Rentabilidade por módulo/projeto e previsões avançadas, com definições transparentes.

## 11. Critérios de aceitação da primeira versão

- O Owner consulta a situação financeira do seu workspace.
- Receitas, despesas, recebimentos e pagamentos persistem no servidor.
- Saldos distinguem movimentos efetivos de compromissos previstos.
- Vencimentos e estados são consistentes e auditáveis.
- Anexos têm autorização e proveniência verificáveis.
- Acesso isolado por workspace e capacidade financeira, com testes negativos.
- É possível exportar os dados financeiros do workspace.
- Valores estimados estão identificados; o produto não se apresenta como contabilidade oficial.
- Não existe emissão de documentos fiscais pelo FKT.
- A primeira entrega não depende de API paga nem de credenciais bancárias.

## 12. Questões em aberto antes das migrations

1. Que formatos de extrato serão suportados primeiro? A escolha depende de amostras reais anonimizadas.
2. Quais os limites de precisão, escala e arredondamento para cada classe de ativo e para conversões?
3. Confirmar a lista de ativos V1: EUR e outras moedas fiduciárias por código ISO 4217, e BTC como único criptoativo inicial.
4. Definir o comportamento de conversões entre ativos, comissões, spreads e cotação de referência.
5. Confirmar a matriz de capacidades delegadas, incluindo exportação e anexos.
6. Que categorias e relatórios são predefinidos e quais configuráveis?
7. Que fornecedor de faturação oferece melhor API, certificação aplicável, custo total e portabilidade?
8. Que prestador Open Banking está autorizado, cobre os bancos relevantes e é compatível com a meta de custo zero?

## 13. Relação com a documentação existente

O catálogo docs/product/FKT-CORE-FUNCTIONAL-CATALOG.md já classifica a Tesouraria atual como legado demonstrativo em localStorage, sem ledger partilhado por workspace nem reconciliação bancária comprovada. Também identifica a faturação certificada como integração planeada, não emissão própria. Este documento especializa essa capacidade; não substitui o catálogo Core.

A documentação de utilizador e suporte só deve ser atualizada quando existir comportamento real disponível.

## 14. Governação

Esta especificação regista objetivo e decisões de produto. Não autoriza alterações de código/navegação em produção, migrations na Supabase oficial, contratação de fornecedores, ativação de serviços pagos, ligação a contas bancárias reais, emissão fiscal ou declarações de conformidade.

Cada fase exige inventário, critérios de aceitação, revisão de segurança/privacidade e autorização própria.


## 15. Validação da estrutura atual e desenho da autorização (15-12-2026)

### Factos verificados na Supabase ativa — consulta read-only

- `public.workspace_members` tem colunas `id uuid`, `workspace_id uuid NOT NULL`, `user_id uuid NOT NULL`, `role text NOT NULL`, `created_at` e `updated_at`.
- Existe a restrição única `UNIQUE (workspace_id, user_id)`, materializada pelo índice `workspace_members_workspace_id_user_id_key`. É possível referenciá-la por uma FK composta a partir da tabela de concessões Finance.
- Existe também a PK em `id` e FK de `workspace_id` para `workspaces(id)` com `ON DELETE CASCADE`.
- Não foram encontrados pares duplicados `(workspace_id,user_id)`.
- A consulta observou 7 associações: 4 com role `owner`, 1 `editor` e 2 `viewer`. Estes números são apenas o retrato da consulta, não uma regra de produto.
- A constraint `workspace_members_role_check` está marcada `NOT VALID`; não alterar nem depender da validação dessa constraint para autorizar Finance.
- `private.workspace_is_owner(uuid)` verifica diretamente `workspaces.user_id = auth.uid()`, é `SECURITY DEFINER` e tem `search_path` configurado. É o helper adequado para identificar o Owner sem incluir Administrador Global.
- `private.workspace_has_owner_access(uuid)` inclui também `private.is_fkt_global_admin()`; não pode ser usado para conceder acesso Finance.
- Os helpers genéricos de leitura/escrita de workspace não substituem a verificação de capacidade Finance.

### Desenho de autorização proposto — ainda não aplicado

1. Criar uma tabela privada de concessões com `workspace_id`, `user_id`, capacidade, autor, instante de concessão e eventual revogação.
2. Criar FK composta `(workspace_id,user_id) REFERENCES public.workspace_members(workspace_id,user_id) ON DELETE CASCADE`, além de FK para o workspace se necessária. Assim, uma concessão não pode sobreviver a uma associação inexistente.
3. Impor unicidade para uma concessão ativa por workspace, utilizador e capacidade; preservar histórico de revogação sem permitir duplicados ativos.
4. Criar helper `private.finance_has_capability(workspace_id, capability)` como função SQL `STABLE SECURITY DEFINER`, com `search_path` fechado e nomes de objetos totalmente qualificados. A função exige utilizador autenticado e confirma em `fkt_account_approvals` que a conta está `pending` ou `approved`, replicando o gate global usado pelo `ProtectedRoute` para impedir acesso directo à base de dados por contas `rejected`. Depois, devolve verdadeiro ao Owner identificado por `private.workspace_is_owner`, ou a membro com associação existente e concessão ativa exacta. Esta verificação não constitui aprovação, subscrição ou activação Finance adicional: é a aplicação, ao nível da base de dados, da elegibilidade global da conta/Core. Não consultar nem aceitar claims/user metadata para determinar permissões.
5. Revogar execução a `PUBLIC` e conceder apenas os privilégios estritamente necessários a `authenticated`; não expor a tabela privada diretamente ao cliente. Gestão de concessões deverá ocorrer por RPC dedicada, autorizada apenas ao Owner, com auditoria.
6. Todas as tabelas Finance públicas terão RLS e políticas específicas que chamam o helper para a capacidade adequada. Storage, RPCs e Edge Functions terão verificações equivalentes; não basta proteger apenas as tabelas.
7. O Administrador Global não recebe acesso automático. Na política actual, não pode ser membro de workspaces de clientes; por isso, não pode receber uma concessão Finance e fica sem acesso na V1. Não alterar esta fronteira global nesta entrega.

### Testes negativos obrigatórios antes de qualquer aplicação

- Owner do workspace: acesso integral, sem concessão explícita.
- Editor e Viewer sem concessão: sem acesso Finance.
- Membro com `view_finance`: leitura permitida, escrita negada.
- Membro com capacidade de escrita específica: só operação autorizada.
- Utilizador de outro workspace: negado, mesmo que conheça UUIDs.
- Concessão revogada ou associação eliminada: acesso negado imediatamente.
- Administrador Global não membro: negado.
- Administrador Global membro sem concessão: negado.
- Administrador Global: a política de workspace atual impede membership em workspaces de clientes; a V1 deve rejeitar a concessão e manter o acesso Finance negado. Não alterar essa fronteira global nesta fase.
- Administrador Global com concessão, mas sem associação válida ao workspace: negado.
- Utilizador não autenticado: negado.
- Conta `pending` ou `approved`: pode usar Finance segundo a propriedade do workspace ou as capacidades delegadas, em coerência com o gate global do Core.
- Conta `rejected`: negada também ao nível da base de dados, mesmo que seja Owner ou tenha uma concessão Finance.
- Tentativa de criar concessão para utilizador que não pertence ao workspace: rejeitada pela FK.
- Tentativa de delegar/revogar permissões por utilizador não Owner: rejeitada.

**Estado à data desta validação:** o desenho de autorização foi convertido numa migration de implementação isolada. A migration de fundação foi aplicada à Supabase oficial e confirmada na tabela de migrations remotas.


## 16. Preparação substituída pela implementação

Os artefactos preliminares em `supabase/drafts/` foram substituídos pela migration e pelo teste ativos descritos na secção seguinte. Não manter cópias paralelas do SQL de permissões.


## 17. Implementação inicial integrada em main (15-12-2026)

A implementação integrada em `main` contém a migration de fundação:

- `supabase/migrations/20261215170000_fkt_finance_core_foundation.sql`
- `supabase/tests/fkt_finance_permissions.test.sql`

A migration cria a fundação de permissões Finance, sem exigir activação, subscrição ou aprovação própria do Finance. O helper replica o gate global da conta/Core ao nível da base de dados: `pending` e `approved` são elegíveis, `rejected` fica bloqueada. Dentro desse gate, o Owner recebe acesso por ser Owner do workspace e o acesso delegado exige membership válida e concessão específica do Owner. A migration cria o catálogo inicial de ativos (EUR, USD, GBP, CHF, CAD, AUD, JPY e BTC), contas, compromissos a receber/pagar, movimentos de tesouraria, transferências internas atómicas com duas pernas, e eventos de auditoria. As relações financeiras incluem `workspace_id` e FKs compostas para impedir ligações entre workspaces. As políticas RLS usam capacidades Finance específicas. A comissão de uma conversão na V1 é expressa no ativo de destino.

A Tesouraria antiga baseada em `localStorage` ainda não foi substituída. Não migrar automaticamente dados locais para registos centrais: primeiro será necessário decidir se os utilizadores têm dados a preservar e criar um processo de importação explícito.



**Limite de acesso do Administrador Global:** a política de membership existente rejeita que um Administrador Global seja membro de um workspace de cliente. A fundação Finance mantém a regra de não conceder acesso sem membership e concessão explícita; por consequência, o Administrador Global não tem acesso Finance na V1. Esta entrega não altera a política global de memberships. Uma eventual exceção exigirá decisão autónoma e revisão de segurança transversal.

**Validação técnica e estado remoto:** a CI do PR executou rebuild da base de dados, testes pgTAP e repetibilidade das migrations no commit indicado no PR. A consulta read-only à Supabase oficial confirma as migrations da fundação e da RPC de capacidades, bem como as tabelas e o helper Finance. O helper consulta `fkt_account_approvals` apenas para reproduzir o gate global da conta/Core; não cria um processo de aprovação Finance. A interface inicial está ligada às tabelas Finance e o código permite criar contas, compromissos, movimentos e transferências. A migration de FAQ não está aplicada. A validação funcional em browser autenticado continua pendente. A gestão completa de compromissos, reconciliação assistida e importação de extratos permanecem por implementar.


## 12. Estado de implementação — primeira entrega Finance Core (15-12-2026)

A implementação inicial foi integrada em `main` pela PR #899. A Vercel confirma uma implantação de produção `READY` na branch `main`, commit `e3610687e9135552e261e4758751592a0194e49b`, criada em 15-12-2026 às 19:03 UTC; a comparação Git confirma que esse commit inclui o merge da PR #899. As migrations `20261215170000_fkt_finance_core_foundation.sql` e `20261215200000_fkt_finance_list_capabilities.sql` estão registadas na Supabase oficial (versões remotas `20261215185639` e `20261215191128`, respectivamente). As tabelas `finance_accounts`, `finance_items`, `finance_transactions`, `finance_transfers`, a tabela privada de capacidades e o helper `private.finance_has_capability(uuid,text)` foram confirmados por consulta read-only. A migration `20261215183000_seed_fkt_finance_core_faq.sql` não consta da lista de migrations remotas e a categoria `core / Finanças` tem zero registos. A validação autenticada em browser continua pendente. Esta secção prevalece sobre os fluxos mais amplos descritos como objectivos/fases futuras nas secções anteriores.

### Disponível no código desta entrega
- Entrada Finance na navegação Core e rota `/finance`; a rota legada `/gestao/tesouraria` redirecciona para a nova área.
- Contas de Banco/Caixa/Outra, com activo e saldo inicial.
- Registo manual de receitas e despesas.
- Registo de compromissos a pagar e a receber, com valor, activo e vencimento opcional.
- Transferências internas entre contas do mesmo workspace, através de RPC, com montantes, data, taxa de câmbio opcional e custos.
- Catálogo de moedas fiduciárias e BTC; BTC com precisão de oito casas decimais.
- Isolamento por workspace, RLS e capacidades Finance específicas.
- Owner com acesso automático; membros apenas mediante membership válida e concessão explícita. O gate global da conta bloqueia contas rejeitadas; o Administrador Global não recebe acesso automático.

### Ainda não disponível nesta entrega
- Importação de extractos bancários, pré-visualização/deduplicação e reconciliação assistida.
- Open Banking, ligação automática a bancos ou iniciação de pagamentos.
- Emissão de facturas/documentos fiscais certificados, contabilidade oficial e cálculo fiscal definitivo.
- Migração dos movimentos da antiga Tesouraria guardados em `localStorage`.
- Previsões avançadas, relatórios completos, anexos financeiros e integração automática com os módulos.

### Critério de estado
A presença do código e dos testes no repositório não prova, por si só, aceitação funcional em browser. A implantação de produção está publicada, mas a primeira entrega só pode ser considerada funcionalmente validada depois de CI integral verde, revisão dos testes de permissões e validação autenticada dos percursos. A fundação e a RPC de capacidades estão aplicadas e foram confirmadas na Supabase oficial. A migration de FAQ Finance continua por aplicar; não executar essa ou outras alterações remotas sem autorização explícita.

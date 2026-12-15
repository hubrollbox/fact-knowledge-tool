# FKT Finance — projecto funcional e arquitectura proposta

**Estado:** especificação aprovada para planeamento; não implementado nem autorizado para produção.  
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
- Moeda, instituição, titularidade declarada e saldo de referência.
- Movimentos importados e movimentos manuais.
- Distinção entre saldo calculado a partir dos movimentos registados e saldo comunicado pelo banco.
- Importação inicial por CSV/formatos bancários selecionados, com pré-visualização, validação, deteção de duplicados e confirmação antes de gravar.
- Não guardar credenciais bancárias.

### Reconciliação bancária
- Correspondência sugerida entre movimento bancário e recebimento/pagamento.
- Correspondência manual e parcial quando suportada.
- Estados: por reconciliar, correspondência sugerida, reconciliado, ignorado/justificado.
- Registo do utilizador, instante e decisão.
- Nunca marcar automaticamente uma fatura como paga apenas por semelhança de valor ou descrição.
- Preservar o movimento importado; corrigir através de nova decisão auditável.

### Planeamento e previsões
- Movimentos previstos, vencimentos, compromissos recorrentes e recebimentos esperados.
- Cenários claramente identificados como previsões.
- Horizonte inicial de 30, 60 e 90 dias.
- Separar saldo real registado, saldo bancário importado e saldo projetado.
- Não inferir obrigações fiscais nem datas legais sem fonte validada.

### Documentos e relatórios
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

- **Owner:** acesso integral ao Finance do seu workspace, gestão de contas, categorias, integrações e delegações.
- **Editor financeiro:** operações expressamente concedidas, como registar despesas, importar extratos ou reconciliar.
- **Viewer financeiro:** consulta dos dados autorizados.
- **Membro sem capacidade financeira:** sem acesso a valores, contas, documentos ou relatórios financeiros.
- **Administrador Global:** sem acesso por defeito aos dados financeiros dos clientes; operações excecionais de suporte devem ser limitadas, justificadas e auditadas.

Permissões financeiras são capacidades explícitas, não consequência automática de ser Editor/Viewer geral. Acesso a um assunto ou módulo não expõe a visão financeira global.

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

Entidades a avaliar após inventário:
- finance_accounts — contas de caixa/banco e metadados mínimos.
- finance_categories — categorias de receitas/despesas.
- finance_parties — referências a entidades Core, sem duplicar o diretório.
- finance_entries — compromissos e movimentos operacionais.
- finance_documents — referências e metadados documentais.
- finance_bank_imports — lotes de importação e proveniência.
- finance_bank_transactions — movimentos importados e deduplicação.
- finance_reconciliations — decisões e ligações de reconciliação.
- finance_integrations — fornecedor, estado e configuração não secreta.
- finance_audit_events — histórico append-only ou integração com auditoria comum.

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

## 12. Questões em aberto

1. A primeira entrega limita-se a EUR, embora o modelo possa prever várias moedas?
2. Que formatos de extrato serão suportados primeiro? A escolha depende de amostras reais anonimizadas.
3. Que categorias e relatórios são predefinidos e quais configuráveis?
4. Que permissões delegadas são necessárias no primeiro piloto?
5. Que fornecedor de faturação oferece melhor API, certificação aplicável, custo total e portabilidade?
6. Que prestador Open Banking está autorizado, cobre os bancos relevantes e é compatível com a meta de custo zero?

## 13. Relação com a documentação existente

O catálogo docs/product/FKT-CORE-FUNCTIONAL-CATALOG.md já classifica a Tesouraria atual como legado demonstrativo em localStorage, sem ledger partilhado por workspace nem reconciliação bancária comprovada. Também identifica a faturação certificada como integração planeada, não emissão própria. Este documento especializa essa capacidade; não substitui o catálogo Core.

A documentação de utilizador e suporte só deve ser atualizada quando existir comportamento real disponível.

## 14. Governação

Esta especificação regista objetivo e decisões de produto. Não autoriza alterações de código/navegação em produção, migrations na Supabase oficial, contratação de fornecedores, ativação de serviços pagos, ligação a contas bancárias reais, emissão fiscal ou declarações de conformidade.

Cada fase exige inventário, critérios de aceitação, revisão de segurança/privacidade e autorização própria.

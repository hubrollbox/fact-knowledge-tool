# FKT Demo — inventário de dados Works, Lex, Vet e Dev

**Data:** 01-12-2026  
**Base verificada:** Supabase FKT `gllrqrqonwuacjxbtgnp` (consulta read-only)  
**Código de referência:** `main` após PR #307

Este documento complementa `fkt-demo-data-inventory-inspect.md`. É um inventário físico de campos por módulo para preparar o seed fictício. A lista de páginas corresponde aos componentes de rota encontrados em `src/modules/*/pages`; muitas páginas delegam leitura/escrita a hooks e componentes partilhados, pelo que a associação exaustiva página→hook→RPC continua por completar.

## 1. Inventário por módulo

| Módulo | Tabelas | Páginas de rota |
|---|---:|---:|
| Works | 46 | 10 |
| Lex | 19 | 3 |
| Vet | 5 | 5 |
| Dev | 3 | 4 |
| Inspect | 39 | 8 |

Páginas identificadas:
- **Works:** FilaAcoes.tsx, FormTemplates.tsx, NovaObra.tsx, ObraDetail.tsx, ObrasDashboard.tsx, OcorrenciaDetail.tsx, RelatorioDiario.tsx, RelatorioOrcamento.tsx, RelatorioVisita.tsx, VisitaDetail.tsx
- **Lex:** JuridicoDashboard.tsx, ProcessoDetail.tsx, RelatorioFIRAC.tsx
- **Vet:** AgendaDiaria.tsx, AnimalDetail.tsx, CanilDashboard.tsx, NovaReserva.tsx, NovoAnimal.tsx
- **Dev:** DevDashboard.tsx, NovoADR.tsx, NovoProjecto.tsx, ProjectoDetail.tsx
- **Inspect:** ver `fkt-demo-data-inventory-inspect.md`.

O catálogo de produção contém ainda 34 tabelas Core/Other partilhadas, não incluídas nas contagens por módulo acima. A tabela base `obras` é contada em Works, embora não tenha o prefixo `obras_`. No total, os cinco módulos têm 112 tabelas e 1.355 colunas físicas; as 34 tabelas Core/Other são partilhadas.

## 1.1 Mapeamento inicial página → hook → tabelas

Mapeamento confirmado pela leitura dos imports das páginas e das queries nos hooks. Não inclui ainda todos os componentes filhos, serviços e RPCs chamados indirectamente; por isso, é um mapa inicial e não a matriz funcional final.

### Works
- `FilaAcoes` → `useFilaAcoes`: `obras_acoes`, `obras_ocorrencias`, `obras_visitas`, `obras`, `obras_acoes_comentarios`, `obras_acoes_anexos`, `obras_acoes_verificacoes`, `obras_documentos_ligacoes`.
- `FormTemplates` → `useFormTemplates`: `obras_formularios`, `obras_formularios_versoes`.
- `ObraDetail` → `useObrasWorkspace`, `useObras`: `workspace_members`, `workspace_modules`, `workspace_invites`, `obras_perfis_profissionais`, `obras`, `obras_visitas`, `obras_ocorrencias`, `obras_formularios`, `obras_documentos`, `obras_recepcoes`, `obras_relatorios_emitidos`, `obras_historico_eventos`.
- `ObrasDashboard` → `useObras`: resumo de obras, visitas, ocorrências, documentos, recepções e relatórios.
- `OcorrenciaDetail` → `useAnaliseOcorrencia`, `useFotosObra`: `obras_ocorrencia_analises`, `obras_ocorrencia_factos`, `obras_ocorrencia_causas`, `obras_ocorrencia_referencias`, `obras_ocorrencias_relacoes`, `obras_fotos`.
- `RelatorioVisita` / `VisitaDetail` → `useRelatoriosEmitidos`, `useFotosObra`, `useObras`: `obras_relatorios_emitidos`, `obras_fotos`, `obras_visitas`.
- `NovaObra` → `useObras`: criação da obra (o hook concentra a escrita em `obras`).
- `RelatorioDiario` → `useObras`, `useObrasWorkspace` e queries directas: `obras_documentos`, `obras_documento_versoes`, `obras_documentos_ligacoes`, `obras_fotos`, `obras_ocorrencias`.
- `RelatorioOrcamento` → `useObras`, `useObrasWorkspace` e queries directas: `obras_orcamentos`, `obras_orcamento_versoes`, `obras_orcamento_linhas`, `obras_orcamento_aprovacoes`.

### Lex
- `JuridicoDashboard` → `usePrazos`, `useProcessos`: `juridico_prazos`, `juridico_processos`.
- `ProcessoDetail` → `usePrazos`, `useProcessos`, componentes de actos e cronologia.
- `RelatorioFIRAC` → `useActosProcessuais`, `useDocumentos`, `useFIRAC`: `juridico_actos_processuais`, `juridico_actos_processuais_eventos`, `documentos`, `juridico_documentos`, `juridico_aplicacoes`, `juridico_aplicacoes_factos`, `juridico_aplicacoes_fontes`, `juridico_conclusoes`, `juridico_conclusoes_eventos`, `juridico_conclusoes_snapshots`, `juridico_factos`, `juridico_factos_documentos`, `juridico_factos_partes`, `juridico_fontes`, `juridico_partes`, `juridico_questoes`, `juridico_questoes_factos`, `juridico_questoes_fontes`. RPCs: `create_juridico_conclusao_version`, `transition_juridico_conclusao`.

### Vet
- `AnimalDetail` / `NovoAnimal` → `useAnimais`: `canil_animais`.
- `AgendaDiaria` / `AnimalDetail` → `useClinico`: `canil_registos_clinicos`.
- `CanilDashboard` → `useAnimais`, `useNinhadas`, `useReservas`: `canil_animais`, `canil_ninhadas`, `canil_reservas`.
- `NovaReserva` → `useReservaCreate`: `canil_reservas`.

### Dev
- `DevDashboard` / `ProjectoDetail` → `useAdrs`, `useIssues`, `useProjectos`: `dev_adrs`, `dev_issues`, `dev_projectos`.
- `NovoADR` → `useAdrs`: `dev_adrs`.
- `NovoProjecto` → `useProjectos`: `dev_projectos`.

### Inspect
Ver o mapeamento página→tabela/RPC em `fkt-demo-data-inventory-inspect.md`.

## 2. Regras comuns do seed

- Um workspace Demo único; os cinco módulos usam o mesmo workspace.
- Dados sempre ligados ao `workspace_id` correcto e aos utilizadores Demo existentes.
- Usar UUIDs determinísticos e operações idempotentes.
- Não enviar emails, notificações externas, pagamentos ou convites.
- Não criar NIFs, contactos ou URLs reais; identificadores e contactos devem ser claramente fictícios.
- Não marcar como validado qualquer documento jurídico, decisão clínica veterinária ou parâmetro técnico de obra.
- Em Lex, datas/prazos e fundamentos legais devem ser exemplos não vinculativos; não inventar legislação aplicável.
- Em Vet, registos clínicos são demonstrativos, não prescrições nem diagnóstico.
- Em Works, preços, IVA, custos e medições devem ser explicitamente valores Demo; não inserir taxas IVA sem fonte oficial e vigência confirmada.
- Em Dev, ADRs/issues/projectos devem ser marcados como demonstração e não representar repositórios ou deployments reais.
- Respeitar RLS, FKs compostas e RPCs de eventos/aprovação; não inserir eventos append-only directamente.

## 3. Campos Works

### `obras`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `codigo` text
- `nome` text NOT NULL
- `morada` text
- `dono_obra` text
- `data_inicio` date
- `data_prevista_fim` date
- `estado` text NOT NULL DEFAULT `'ativa'::text`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

## Works — tabelas e colunas

### `obras_acoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `obra_id` uuid NOT NULL
- `ocorrencia_id` uuid
- `workspace_id` uuid NOT NULL
- `descricao` text NOT NULL
- `responsavel` text
- `prazo` date
- `estado` text NOT NULL DEFAULT `'pendente'::text`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `responsavel_user_id` uuid
- `prioridade` text NOT NULL DEFAULT `'normal'::text`
- `visita_id` uuid
- `concluida_em` timestamp with time zone

### `obras_acoes_anexos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `acao_id` uuid NOT NULL
- `documento_versao_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `criado_por` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_acoes_comentarios`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `acao_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `autor_id` uuid NOT NULL DEFAULT `auth.uid()`
- `mensagem` text NOT NULL
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_acoes_verificacoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `acao_id` uuid NOT NULL
- `ocorrencia_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `resultado` text NOT NULL
- `descricao` text NOT NULL
- `evidencia` text
- `evidencia_foto_id` uuid
- `verificado_por` uuid NOT NULL DEFAULT `auth.uid()`
- `verificado_em` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_actividades`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `titulo` text NOT NULL
- `descricao` text
- `data_inicio_prevista` date
- `data_fim_prevista` date
- `duracao_dias` integer
- `responsavel` text
- `responsavel_user_id` uuid
- `estado` text NOT NULL DEFAULT `'planeada'::text`
- `data_inicio_real` date
- `data_fim_real` date
- `motivo_desvio` text
- `acao_id` uuid
- `ocorrencia_id` uuid
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_actividades_dependencias`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `actividade_id` uuid NOT NULL
- `depende_de_id` uuid NOT NULL
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_documento_versoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `documento_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `numero_versao` integer NOT NULL
- `storage_path` text NOT NULL
- `nome_ficheiro` text NOT NULL
- `mime_type` text NOT NULL
- `tamanho_bytes` bigint NOT NULL
- `notas` text
- `uploaded_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_documentos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `titulo` text NOT NULL
- `categoria` text NOT NULL DEFAULT `'outro'::text`
- `entidade_origem` text
- `identificador` text
- `data_documento` date
- `notas` text
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_documentos_ligacoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `documento_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `visita_id` uuid
- `ocorrencia_id` uuid
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_execucao_eventos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `execucao_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `tipo_evento` text NOT NULL
- `actor_id` uuid NOT NULL DEFAULT `auth.uid()`
- `ocorrido_em` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `dados_anteriores` jsonb
- `dados_novos` jsonb
- `resumo` text

### `obras_execucoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `orcamento_id` uuid NOT NULL
- `versao_contratual_id` uuid NOT NULL
- `periodo_inicio` date NOT NULL
- `periodo_fim` date NOT NULL
- `data_execucao` date NOT NULL
- `estado` text NOT NULL DEFAULT `'rascunho'::text`
- `observacao` text
- `reportada_por` uuid
- `reportada_em` timestamp with time zone
- `confirmada_por` uuid
- `confirmada_em` timestamp with time zone
- `observacao_confirmacao` text
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`

### `obras_execucoes_linhas`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `execucao_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `linha_orcamento_id` uuid NOT NULL
- `quantidade_reportada` numeric NOT NULL
- `unidade_snapshot` text NOT NULL
- `descricao_snapshot` text NOT NULL
- `observacao` text
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`

### `obras_formularios`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `nome` text NOT NULL
- `descricao` text
- `tipo` text NOT NULL DEFAULT `'visita'::text`
- `estado` text NOT NULL DEFAULT `'rascunho'::text`
- `draft_definicao` jsonb
- `current_version_id` uuid
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`

### `obras_formularios_respostas`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `visita_id` uuid NOT NULL
- `ocorrencia_id` uuid
- `formulario_id` uuid NOT NULL
- `versao_id` uuid NOT NULL
- `definicao_snapshot` jsonb NOT NULL
- `respostas` jsonb NOT NULL DEFAULT `'{}'::jsonb`
- `estado` text NOT NULL DEFAULT `'rascunho'::text`
- `created_by` uuid NOT NULL
- `updated_by` uuid NOT NULL
- `completed_by` uuid
- `completed_at` timestamp with time zone
- `created_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`

### `obras_formularios_versoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `formulario_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `numero_versao` integer NOT NULL
- `definicao` jsonb NOT NULL
- `criado_por` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`

### `obras_fotos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `visita_id` uuid
- `ocorrencia_id` uuid
- `storage_path` text NOT NULL
- `legenda` text
- `capturada_em` timestamp with time zone
- `latitude` double precision
- `longitude` double precision
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_historico_eventos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `entidade` text NOT NULL
- `entidade_id` uuid NOT NULL
- `entidade_pai` text
- `entidade_pai_id` uuid
- `operacao` text NOT NULL
- `actor_id` uuid
- `ocorrido_em` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `dados_anteriores` jsonb
- `dados_novos` jsonb

### `obras_medicao_eventos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `medicao_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `tipo_evento` text NOT NULL
- `actor_id` uuid NOT NULL DEFAULT `auth.uid()`
- `ocorrido_em` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `dados_anteriores` jsonb
- `dados_novos` jsonb
- `resumo` text

### `obras_medicao_referencias`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `medicao_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `visita_id` uuid
- `ocorrencia_id` uuid
- `acao_id` uuid
- `documento_versao_id` uuid
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`

### `obras_medicoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `orcamento_id` uuid NOT NULL
- `versao_contratual_id` uuid NOT NULL
- `periodo_inicio` date NOT NULL
- `periodo_fim` date NOT NULL
- `data_medicao` date NOT NULL
- `estado` text NOT NULL DEFAULT `'rascunho'::text`
- `observacao` text
- `submetida_por` uuid
- `submetida_em` timestamp with time zone
- `decidida_por` uuid
- `decidida_em` timestamp with time zone
- `observacao_decisao` text
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`

### `obras_medicoes_linhas`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `medicao_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `linha_orcamento_id` uuid NOT NULL
- `quantidade_periodo` numeric NOT NULL
- `unidade_snapshot` text NOT NULL
- `descricao_snapshot` text NOT NULL
- `observacao` text
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`

### `obras_ocorrencia_analises`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `ocorrencia_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `interpretacao` text
- `conclusao` text
- `recomendacao` text
- `informacao_em_falta` text
- `created_by` uuid
- `updated_by` uuid
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_ocorrencia_causas`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `ocorrencia_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `descricao` text NOT NULL
- `estado` text NOT NULL DEFAULT `'hipotese'::text`
- `fundamentacao` text NOT NULL
- `criado_por` uuid DEFAULT `auth.uid()`
- `confirmado_por` uuid
- `confirmado_em` timestamp with time zone
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_ocorrencia_factos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `analise_id` uuid NOT NULL
- `ocorrencia_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `descricao` text NOT NULL
- `estado` text NOT NULL DEFAULT `'por_confirmar'::text`
- `evidencia_foto_id` uuid
- `referencia_id` uuid
- `created_by` uuid
- `updated_by` uuid
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_ocorrencia_reaberturas`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `ocorrencia_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `motivo` text NOT NULL
- `reaberta_por` uuid NOT NULL DEFAULT `auth.uid()`
- `reaberta_em` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_ocorrencia_referencias`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `analise_id` uuid NOT NULL
- `ocorrencia_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `tipo` text NOT NULL
- `titulo` text NOT NULL
- `entidade_origem` text
- `identificador` text
- `versao` text
- `data_documento` date
- `url` text
- `notas` text
- `created_by` uuid
- `updated_by` uuid
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `documento_versao_id` uuid

### `obras_ocorrencias`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `obra_id` uuid NOT NULL
- `visita_id` uuid
- `workspace_id` uuid NOT NULL
- `titulo` text NOT NULL
- `descricao` text
- `localizacao` text
- `gravidade` text NOT NULL DEFAULT `'media'::text`
- `estado` text NOT NULL DEFAULT `'aberta'::text`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `tipo` text
- `especialidade` text

### `obras_ocorrencias_relacoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `ocorrencia_id` uuid NOT NULL
- `ocorrencia_relacionada_id` uuid NOT NULL
- `criado_por` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_orcamento_aprovacoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `orcamento_id` uuid NOT NULL
- `versao_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `estado` text NOT NULL
- `decidido_por` uuid
- `entidade_decisora` text
- `decidido_em` timestamp with time zone
- `observacao` text
- `documento_comprovativo_id` uuid
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_orcamento_aprovadores`
- `obra_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `user_id` uuid NOT NULL
- `assigned_by` uuid NOT NULL DEFAULT `auth.uid()`
- `assigned_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_orcamento_custos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `linha_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `categoria` text NOT NULL
- `descricao` text NOT NULL
- `quantidade` numeric
- `unidade` text
- `custo_unitario` numeric NOT NULL
- `custo_total` numeric NOT NULL
- `ordem` integer NOT NULL DEFAULT `0`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_orcamento_eventos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `orcamento_id` uuid NOT NULL
- `versao_id` uuid
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `tipo_evento` text NOT NULL
- `actor_id` uuid NOT NULL DEFAULT `auth.uid()`
- `ocorrido_em` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `dados_anteriores` jsonb
- `dados_novos` jsonb
- `resumo` text

### `obras_orcamento_importacoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `documento_versao_id` uuid NOT NULL
- `formato_origem` text NOT NULL
- `estado` text NOT NULL DEFAULT `'recebido'::text`
- `orcamento_id` uuid
- `orcamento_versao_id` uuid
- `dados_extraidos` jsonb NOT NULL DEFAULT `'{}'::jsonb`
- `relatorio_validacao` jsonb NOT NULL DEFAULT `'{}'::jsonb`
- `imported_by` uuid NOT NULL DEFAULT `auth.uid()`
- `imported_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `confirmed_at` timestamp with time zone

### `obras_orcamento_linhas`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `orcamento_versao_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `ordem` integer NOT NULL
- `referencia` text
- `descricao` text NOT NULL
- `rubrica` text
- `tipo_linha` text NOT NULL DEFAULT `'quantidade'::text`
- `quantidade` numeric
- `unidade` text
- `preco_unitario` numeric
- `valor_global` numeric
- `desconto_tipo` text
- `desconto_valor` numeric
- `modo_preco` text
- `taxa_iva_id` uuid
- `valor_antes_desconto` numeric NOT NULL DEFAULT `0`
- `valor_desconto` numeric NOT NULL DEFAULT `0`
- `base_tributavel` numeric NOT NULL DEFAULT `0`
- `taxa_iva` numeric NOT NULL DEFAULT `0`
- `valor_iva` numeric NOT NULL DEFAULT `0`
- `total_com_iva` numeric NOT NULL DEFAULT `0`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_orcamento_notificacoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `orcamento_id` uuid NOT NULL
- `versao_id` uuid NOT NULL
- `destinatario_id` uuid NOT NULL
- `tipo` text NOT NULL
- `titulo` text NOT NULL
- `mensagem` text NOT NULL
- `created_by` uuid NOT NULL
- `created_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `lida_em` timestamp with time zone

### `obras_orcamento_variacao_documentos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `variacao_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `documento_versao_id` uuid NOT NULL
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`

### `obras_orcamento_variacoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `tipo_variacao` text NOT NULL
- `versao_contratual_base_id` uuid NOT NULL
- `orcamento_id` uuid NOT NULL
- `versao_orcamento_id` uuid NOT NULL
- `justificacao` text NOT NULL
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`

### `obras_orcamento_versoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `orcamento_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `numero_versao` integer NOT NULL
- `versao_anterior_id` uuid
- `estado` text NOT NULL DEFAULT `'rascunho'::text`
- `modo_preco` text NOT NULL DEFAULT `'sem_iva'::text`
- `taxa_iva_predefinida_id` uuid
- `moeda` character NOT NULL DEFAULT `'EUR'::bpchar`
- `validade` date
- `prazo` text
- `condicoes_comerciais` text
- `base_tributavel` numeric NOT NULL DEFAULT `0`
- `total_iva` numeric NOT NULL DEFAULT `0`
- `total_com_iva` numeric NOT NULL DEFAULT `0`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `submitted_at` timestamp with time zone
- `titulo` text NOT NULL
- `entidade_proponente` text
- `aprovacao_herdada_de_versao_id` uuid

### `obras_orcamentos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `codigo` text
- `titulo` text NOT NULL
- `tipo` text NOT NULL DEFAULT `'inicial'::text`
- `origem` text NOT NULL DEFAULT `'manual'::text`
- `entidade_proponente` text
- `current_version_id` uuid
- `approved_version_id` uuid
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_perfis_profissionais`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `user_id` uuid NOT NULL
- `perfil` text NOT NULL
- `assigned_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_recepcoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `estado` text NOT NULL DEFAULT `'em_preparacao'::text`
- `pendencias` jsonb NOT NULL DEFAULT `'[]'::jsonb`
- `reservas` text
- `notas` text
- `recebido_em` timestamp with time zone
- `recebido_por` uuid
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `documentos_ids` ARRAY NOT NULL DEFAULT `'{}'::uuid[]`

### `obras_relatorios_emitidos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `obra_id` uuid NOT NULL
- `visita_id` uuid NOT NULL
- `numero_versao` integer NOT NULL
- `relatorio_anterior_id` uuid
- `estado` text NOT NULL DEFAULT `'emitido'::text`
- `emitido_em` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `emitido_por` uuid NOT NULL
- `snapshot` jsonb NOT NULL
- `created_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`

### `obras_taxas_iva`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `pais` character NOT NULL
- `regiao` text NOT NULL DEFAULT `''::text`
- `codigo` text NOT NULL
- `designacao` text NOT NULL
- `taxa` numeric NOT NULL
- `vigente_desde` date NOT NULL
- `vigente_ate` date
- `activa` boolean NOT NULL DEFAULT `true`
- `created_by` uuid
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_taxas_iva_audit`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `taxa_id` uuid NOT NULL
- `actor_user_id` uuid
- `actor_email` text NOT NULL
- `action` text NOT NULL
- `previous_data` jsonb
- `new_data` jsonb
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `obras_visitas`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `obra_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `data_visita` date NOT NULL DEFAULT `CURRENT_DATE`
- `hora_inicio` time without time zone
- `hora_fim` time without time zone
- `condicoes_meteo` text
- `tecnico` text
- `notas` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `tipo_registo` text NOT NULL DEFAULT `'visita'::text`
- `trabalhos_executados` text
- `equipa_intervenientes` text
- `equipamentos` text
- `materiais` text
- `condicionantes` text
- `atrasos` text
- `created_by` uuid DEFAULT `auth.uid()`
- `created_by_name` text

## 4. Campos Lex

## Lex — tabelas e colunas

### `juridico_actos_processuais`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `processo_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `tipo` text NOT NULL
- `titulo` text NOT NULL
- `descricao` text
- `data_acto` date
- `data_notificacao` date
- `referencia` text
- `parte_id` uuid
- `documento_id` uuid
- `prazo_id` uuid
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `juridico_actos_processuais_eventos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `acto_id` uuid
- `processo_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `operacao` text NOT NULL
- `actor_id` uuid
- `dados_anteriores` jsonb NOT NULL
- `dados_novos` jsonb
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `juridico_aplicacoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `processo_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `questao_id` uuid NOT NULL
- `raciocinio` text NOT NULL
- `argumentos_favoraveis` text
- `argumentos_contrarios` text
- `lacunas` text
- `estado` text NOT NULL DEFAULT `'rascunho'::text`
- `autor_id` uuid DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `pressupostos` text

### `juridico_aplicacoes_factos`
- `workspace_id` uuid NOT NULL
- `processo_id` uuid NOT NULL
- `questao_id` uuid NOT NULL
- `aplicacao_id` uuid NOT NULL
- `facto_id` uuid NOT NULL
- `notas` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `juridico_aplicacoes_fontes`
- `workspace_id` uuid NOT NULL
- `processo_id` uuid NOT NULL
- `questao_id` uuid NOT NULL
- `aplicacao_id` uuid NOT NULL
- `fonte_id` uuid NOT NULL
- `segmento_aplicavel` text
- `notas` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `juridico_conclusoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `processo_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `questao_id` uuid
- `aplicacao_id` uuid
- `versao` integer NOT NULL DEFAULT `1`
- `texto` text NOT NULL
- `estado` text NOT NULL DEFAULT `'rascunho'::text`
- `autor_id` uuid DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `juridico_conclusoes_eventos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `conclusao_id` uuid NOT NULL
- `processo_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `evento` text NOT NULL
- `estado_anterior` text
- `estado_novo` text NOT NULL
- `actor_id` uuid NOT NULL
- `notas` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `juridico_conclusoes_snapshots`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `conclusao_id` uuid NOT NULL
- `processo_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `questao_id` uuid
- `aplicacao_id` uuid
- `factos_questao` jsonb NOT NULL DEFAULT `'[]'::jsonb`
- `fontes_questao` jsonb NOT NULL DEFAULT `'[]'::jsonb`
- `factos_aplicacao` jsonb NOT NULL DEFAULT `'[]'::jsonb`
- `fontes_aplicacao` jsonb NOT NULL DEFAULT `'[]'::jsonb`
- `aplicacao` jsonb
- `captured_by` uuid
- `captured_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `juridico_documentos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `processo_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `nome` text NOT NULL
- `categoria` text DEFAULT `'outro'::text`
- `ficheiro_url` text
- `versao` integer NOT NULL DEFAULT `1`
- `data_documento` date
- `notas` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `juridico_factos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `processo_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `descricao` text NOT NULL
- `estado` text NOT NULL DEFAULT `'por_confirmar'::text`
- `data_facto` date
- `origem` text
- `notas` text
- `created_by` uuid DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `juridico_factos_documentos`
- `workspace_id` uuid NOT NULL
- `processo_id` uuid NOT NULL
- `facto_id` uuid NOT NULL
- `documento_id` uuid NOT NULL
- `notas` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `juridico_factos_partes`
- `workspace_id` uuid NOT NULL
- `processo_id` uuid NOT NULL
- `facto_id` uuid NOT NULL
- `parte_id` uuid NOT NULL
- `papel` text
- `notas` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `juridico_fontes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `processo_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `tipo` text NOT NULL
- `titulo` text NOT NULL
- `entidade` text
- `referencia` text
- `jurisdicao` text DEFAULT `'Portugal'::text`
- `url_origem` text
- `data_fonte` date
- `versao` text
- `notas` text
- `documento_id` uuid
- `created_by` uuid DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `juridico_partes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `processo_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `tipo` text NOT NULL DEFAULT `'outro'::text`
- `nome` text NOT NULL
- `nif` text
- `contacto` text
- `mandatario` text
- `notas` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `juridico_prazos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `processo_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `descricao` text NOT NULL
- `data_limite` date NOT NULL
- `antecedencia_alerta` integer NOT NULL DEFAULT `5`
- `estado` text NOT NULL DEFAULT `'pendente'::text`
- `notas` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `origem_tipo` text NOT NULL DEFAULT `'manual'::text`
- `data_inicio_contagem` date
- `regra_contagem` text
- `fundamento_legal` text
- `data_limite_proposta` date
- `estado_validacao` text NOT NULL DEFAULT `'nao_aplicavel'::text`
- `validado_por` uuid
- `validado_em` timestamp with time zone
- `notas_calculo` text
- `responsavel_id` uuid

### `juridico_processos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `referencia` text
- `numero_processo` text
- `titulo` text NOT NULL
- `tipo` text
- `tribunal` text
- `estado` text NOT NULL DEFAULT `'activo'::text`
- `contexto` text
- `questao` text
- `referencias` text
- `analise` text
- `conclusao` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `juridico_questoes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `processo_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `titulo` text NOT NULL
- `pergunta` text NOT NULL
- `estado` text NOT NULL DEFAULT `'aberta'::text`
- `ordem` integer NOT NULL DEFAULT `0`
- `notas` text
- `created_by` uuid DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `juridico_questoes_factos`
- `workspace_id` uuid NOT NULL
- `processo_id` uuid NOT NULL
- `questao_id` uuid NOT NULL
- `facto_id` uuid NOT NULL
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `juridico_questoes_fontes`
- `workspace_id` uuid NOT NULL
- `processo_id` uuid NOT NULL
- `questao_id` uuid NOT NULL
- `fonte_id` uuid NOT NULL
- `segmento_aplicavel` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

## 5. Campos Vet

## Vet — tabelas e colunas

### `canil_animais`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `nome` text NOT NULL
- `raca` text
- `data_nascimento` date
- `sexo` text
- `proprietario_nome` text
- `proprietario_contacto` text
- `numero_chip` text
- `numero_lop` text
- `foto_url` text
- `observacoes` text
- `activo` boolean NOT NULL DEFAULT `true`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `canil_cachorros`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `ninhada_id` uuid NOT NULL
- `animal_id` uuid
- `sexo` text
- `cor` text
- `estado` text NOT NULL DEFAULT `'disponivel'::text`
- `comprador_nome` text
- `comprador_contacto` text
- `preco_venda` numeric
- `data_saida` date
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `workspace_id` uuid NOT NULL

### `canil_ninhadas`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `mae_id` uuid
- `pai_id` uuid
- `data_cobertura` date
- `data_parto` date
- `numero_cachorros` integer
- `numero_sobreviventes` integer
- `observacoes` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `canil_registos_clinicos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `animal_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `tipo` text NOT NULL
- `descricao` text
- `data_registo` date NOT NULL
- `data_proxima` date
- `produto` text
- `veterinario` text
- `custo` numeric
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `canil_reservas`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `animal_id` uuid NOT NULL
- `data_entrada` date NOT NULL
- `data_saida` date NOT NULL
- `box` text
- `estado` text NOT NULL DEFAULT `'confirmada'::text`
- `instrucoes` text
- `preco_dia` numeric
- `total` numeric
- `pago` boolean NOT NULL DEFAULT `false`
- `observacoes_estadia` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

## 6. Campos Dev

## Dev — tabelas e colunas

### `dev_adrs`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `projecto_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `titulo` text NOT NULL
- `numero` integer NOT NULL DEFAULT `1`
- `contexto` text
- `problema` text
- `alternativas` text
- `analise` text
- `decisao` text
- `estado` text NOT NULL DEFAULT `'proposto'::text`
- `substitui_id` uuid
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `dev_issues`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `projecto_id` uuid NOT NULL
- `workspace_id` uuid NOT NULL
- `titulo` text NOT NULL
- `descricao` text
- `tipo` text NOT NULL DEFAULT `'outro'::text`
- `prioridade` text NOT NULL DEFAULT `'media'::text`
- `estado` text NOT NULL DEFAULT `'aberto'::text`
- `milestone` text
- `assignee` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `dev_projectos`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `nome` text NOT NULL
- `descricao` text
- `repo_url` text
- `docs_url` text
- `deploy_url` text
- `stack` ARRAY NOT NULL DEFAULT `'{}'::text[]`
- `estado` text NOT NULL DEFAULT `'activo'::text`
- `versao_actual` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

## 7. Limites e próximos passos

1. Este inventário contém as colunas físicas, tipos, nulabilidade e defaults; não prova que todos os campos estejam expostos na UI.
2. Completar o mapeamento de cada página para hooks, componentes, RPCs e campos editáveis.
3. Identificar campos calculados, snapshots e eventos que só podem ser criados por RPC.
4. Definir cenários de dados coerentes por módulo, com todos os valores assinalados como Demo.
5. Criar seed/reset idempotente e testar numa reconstrução local.
6. Só executar no workspace Demo após autorização e verificação de isolamento.

A activação dos cinco módulos está implementada no provisionador e no selector Demo (PR #307), mas o provisionador não foi executado. A migração `20261201103000_restrict_prepared_module_activation.sql` continua pendente em produção. Nenhum dado foi criado nesta auditoria.

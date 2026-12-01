# FKT Works Demo — catálogo de campos dos formulários (auditoria estática)

**Data:** 01-12-2026  
**Base:** ficheiros consultados em `main`; esta documentação é uma leitura estática do frontend.  
**Objectivo:** identificar os dados que os cenários Demo têm de preencher sem confundir campos obrigatórios na interface com constraints da base de dados.

## Regra de interpretação

- **Obrigatório na interface** significa que o formulário usa `required` ou bloqueia explicitamente o envio sem valor.
- **Opcional na interface** significa que o frontend permite enviar vazio/null; não prova que a coluna aceite NULL.
- **Constraint BD** permanece por confirmar através de migrations/catálogo Supabase. Não inferir NOT NULL a partir do JSX.
- Datas e entidades de exemplo têm de ser coerentes entre si; IDs e relações devem ser gerados no seed, nunca inventados como UUID fixos sem validação.

## 1. Criar obra — `pages/NovaObra.tsx`

| Campo | Obrigatório UI | Mapeamento enviado |
|---|---|---|
| Nome | Sim; máximo 200 caracteres | trim; texto |
| Código | Não | vazio convertido em null |
| Dono de obra | Não | vazio convertido em null |
| Morada | Não | vazio convertido em null |
| Início | Não | vazio convertido em null |
| Conclusão prevista | Não | vazio convertido em null |

A criação chama `useCriarObra`, que insere em `obras` e associa o workspace activo.

## 2. Diário / visita — `components/VisitaDialog.tsx`

| Campo | Obrigatório UI | Mapeamento enviado |
|---|---|---|
| Tipo de registo | Sim, valor inicial `diario` | `diario`, `visita`, `reuniao`, `fiscalizacao` |
| Data | Sim, predefinida para hoje | `data_visita` |
| Hora | Não, predefinida para hora actual | vazio convertido em null |
| Trabalhos executados | Sim | texto |
| Técnico / responsável | Não | vazio convertido em null |
| Condições meteorológicas | Não | vazio convertido em null |
| Equipas e intervenientes | Não | vazio convertido em null |
| Equipamentos | Não | vazio convertido em null |
| Materiais | Não | vazio convertido em null |
| Condicionantes | Não | vazio convertido em null |
| Atrasos e motivos | Não | vazio convertido em null |
| Notas complementares | Não | vazio convertido em null |

A inserção é em `obras_visitas`, com `obra_id`. O fluxo de edição também expõe estes campos.

## 3. Ocorrência — `components/OcorrenciaDialog.tsx`

| Campo | Obrigatório UI | Mapeamento enviado |
|---|---|---|
| Título / O que encontrou? | Sim; máximo 200 caracteres | trim |
| Descrição / observações | Não | trim; vazio convertido em null |
| Localização | Não | trim; vazio convertido em null |
| Tipo | Não; máximo 100 caracteres | trim; vazio convertido em null |
| Especialidade | Não; máximo 100 caracteres | trim; vazio convertido em null |
| Gravidade | Não, valor inicial `media` | `baixa`, `media`, `alta`, `critica` |
| Fotografia | Não | upload separado após criar a ocorrência |
| Legenda da fotografia | Não | trim; omitida se vazia |

A ocorrência é criada em `obras_ocorrencias`. A fotografia segue um fluxo separado para `obras_fotos`/Storage: ficheiro deve ser imagem, máximo 20 MB no cliente, comprimido antes do upload. O frontend preserva a ocorrência criada se o upload da fotografia falhar; o seed não deve tratar o upload como parte atómica da inserção da ocorrência.

## 4. Acção — `components/AcaoDialog.tsx`

| Campo | Obrigatório UI | Mapeamento enviado |
|---|---|---|
| Descrição da acção | Sim; não pode ficar em branco | trim |
| Responsável | Não | vazio convertido em null |
| Prazo | Não | vazio convertido em null |
| Prioridade | Não, valor inicial `normal` | `baixa`, `normal`, `alta`, `urgente` |
| Visita de origem | Não | sem selecção convertido em null |
| Ocorrência ligada | Não | sem selecção convertido em null |

A inserção é em `obras_acoes`. As referências a visita/ocorrência devem pertencer à mesma obra.

## 5. Documentos — `components/DocumentosObra.tsx`

Campos observados: título (obrigatório), categoria (predefinição `outro`), entidade emissora/origem, número/código, data, ficheiro (obrigatório), visita associada, ocorrência associada e notas.

- Bucket usado: `obras-documentos`.
- Limite de ficheiro no código: 25 MB.
- Tipos MIME aceites: PDF, Word, Excel, PowerPoint, texto simples, JPEG e PNG.
- A criação insere metadados em `obras_documentos`, cria versão através de `create_obras_documento_versao` e pode inserir ligação em `obras_documentos_ligacoes`.
- Não criar apenas linhas de metadados no seed se o fluxo exigir objecto Storage/versão. A fixture deve usar ficheiros de demonstração válidos ou assinalar claramente que não inclui anexos binários.

## 6. Respostas a formulários dinâmicos — `components/FormResponses.tsx`

- Templates e versões são consultados em `obras_formularios` e `obras_formularios_versoes`.
- Respostas são criadas através de `criar_obras_formulario_resposta` e concluídas através de `concluir_obras_formulario_resposta`.
- Os tipos de campo observados no renderer incluem número, data e escolha; o renderer também suporta campos definidos pelo template.
- A obrigatoriedade decorre da propriedade `required` de cada campo do template.
- Seed deve criar/publicar o template através do fluxo suportado e criar respostas com a versão certa. Não assumir estrutura JSON sem confirmar o tipo `FormDefinition` e o contrato RPC.

## 7. Planeamento, orçamento e recepção

### Planeamento — `components/PlaneamentoObra.tsx`

Tabelas consultadas/escritas: `obras_actividades`, `obras_actividades_dependencias`, `obras_acoes`, `obras_ocorrencias`. Dependências entre actividades são definidas pela RPC `definir_dependencias_obras_actividade`. Falta extrair o formulário completo e confirmar as regras de datas/ordem.

### Orçamentos — `components/OrcamentosObra.tsx`

O formulário contém título (obrigatório, máximo 180), entidade proponente (opcional, máximo 180), modo de preço, taxa de IVA, uma ou mais linhas com descrição (obrigatória, máximo 500), tipo de linha (quantidade ou verba global), quantidade, unidade (obrigatória, máximo 24), preço unitário/valor global, desconto e IVA. Existem custos internos por linha e atribuição de aprovador/perfil.

Tabelas observadas: `obras_taxas_iva`, `obras_orcamentos`, `obras_orcamento_versoes`, `obras_orcamento_linhas`, `obras_orcamento_aprovacoes`, `obras_orcamento_aprovadores`, `workspace_members`, `obras_perfis_profissionais`, `obras_orcamento_notificacoes`, `obras_orcamento_custos`.

RPCs observadas: `works_create_budget`, `works_save_budget_version`, `works_submit_budget`, `works_decide_budget`, `works_mark_budget_notification_read`.

Não criar aprovações fictícias directamente nas tabelas para simular decisões: usar o fluxo RPC e perfis com permissões apropriadas. O seed deve separar orçamento rascunho de orçamento submetido/aprovado.

### Recepção — `components/RecepcaoObra.tsx`

Tabelas: `obras_recepcoes`, `obras_ocorrencias`, `obras_acoes`, `obras_documentos`. Campos persistidos incluem estado, pendências, documentos associados, reservas gerais e notas. Estados vistos no frontend: `em_preparacao`, `recebida_com_reservas`, `concluida`. Pendências derivam de ocorrências/acções ainda activas; uma pendência aceite como reserva exige justificação. O botão de confirmação fica bloqueado enquanto existirem pendências por decidir.

## Lacunas e bloqueios antes do seed

1. **Constraints da BD por confirmar:** NOT NULL, defaults, checks, unique, FK, triggers e RLS para cada tabela acima.
2. **Formulários ainda por detalhar:** planeamento, criação de documentos e versões, campos de análise/acompanhamento de ocorrências, custos e aprovadores de orçamento, e tipos dinâmicos de formulário.
3. **Storage:** definir ficheiros de demonstração pequenos, válidos e sem dados pessoais reais; verificar políticas e caminho por workspace.
4. **RPCs:** confirmar assinaturas e pré-condições no SQL/migrations antes de gerar respostas, publicar templates, emitir relatórios, aprovar orçamentos ou concluir recepções.
5. **Papéis:** verificar separadamente o que owner/admin/editor/viewer podem ler e escrever; a visibilidade dos botões não substitui RLS.
6. **Sem escrita na produção:** esta auditoria não cria utilizadores, workspaces, registos nem ficheiros na Supabase.

**Estado:** campos visíveis dos fluxos principais de criação Works documentados; auditoria das constraints e cobertura integral dos formulários continua pendente. Seed não autorizado por este documento.

**Nota de contexto (06-12-2026):** Este catálogo é um registo histórico de 01-12-2026. A referência a quatro papéis Core (`owner/admin/editor/viewer`) foi substituída pela issue #576: Administrador Global único; no workspace, Owner, Editor e Viewer. Não usar esta secção histórica como matriz actual de permissões.

---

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


## 8. Actividades de planeamento — detalhe do formulário

Ficheiro: `components/PlaneamentoObra.tsx`.

| Campo | Obrigatório UI | Regra observada |
|---|---|---|
| Actividade / título | Sim; máximo 240 caracteres | trim; impede guardar vazio |
| Descrição | Não | trim; vazio convertido em null |
| Início previsto | Não | data |
| Fim previsto | Não | data; o input impede data anterior ao início previsto |
| Duração | Não | inteiro mínimo 1 dia |
| Responsável / equipa | Não | texto |
| Utilizador responsável | Não | referência opcional a utilizador |
| Tarefa associada | Não | referência opcional a acção da mesma obra |
| Ocorrência associada | Não | referência opcional a ocorrência da mesma obra |
| Dependências | Não | conjunto de outras actividades da obra |
| Início real | Não | data |
| Fim real | Não | data; o input impede data anterior ao início real |
| Motivo do desvio | Não | texto |

A gravação cria/actualiza `obras_actividades` e depois chama `definir_dependencias_obras_actividade`. Os estados são alterados por acção separada; ao passar para em curso/concluída o frontend preenche datas reais se estiverem vazias. O seed deve evitar ciclos nas dependências e não pode presumir que duas operações separadas sejam atómicas.

## 9. Análise técnica da ocorrência — detalhe do formulário

Ficheiro: `components/AnaliseOcorrencia.tsx`.

Campos principais da análise: interpretação técnica, conclusão, recomendação e informação em falta/pontos por confirmar. A interface também permite registar factos com descrição obrigatória e associar fotografia e referência documental. As referências têm:
- tipo;
- título/designação obrigatório;
- entidade/origem;
- número/identificador;
- versão/edição;
- data do documento;
- versão exacta de ficheiro arquivado (opcional);
- URL da fonte (opcional);
- notas/localização no documento.

Tabelas observadas nos hooks/componentes: `obras_ocorrencia_analises`, `obras_ocorrencia_factos`, `obras_ocorrencia_referencias`, `obras_documentos`, `obras_documento_versoes`. O seed deve distinguir observação factual de interpretação/conclusão técnica; não gerar conclusões peremptórias para ocorrências que estejam deliberadamente por confirmar.

## 10. Causas, verificações e reabertura

Ficheiros: `components/AcompanhamentoOcorrencia.tsx` e `components/AcaoVerificacao.tsx`.

- Causa: descrição obrigatória e fundamentação obrigatória; registo em `obras_ocorrencia_causas`.
- Verificação de acção: resultado e descrição do que foi verificado (obrigatória no fluxo de acompanhamento); evidência escrita opcional; pode associar fotografia da ocorrência. Registo em `obras_acoes_verificacoes`.
- Resultados apresentados: `eficaz`, `parcial`, `ineficaz`.
- Reabertura: motivo obrigatório; operação pela RPC `reabrir_obras_ocorrencia`.
- A verificação de acção permite associar fotografia e evidência textual; a evidência não deve ser confundida com uma fotografia carregada.

Estes registos fazem parte do histórico do ciclo de resolução. Não inserir directamente eventos de reabertura ou simular verificação eficaz sem passar pelo fluxo próprio.

## 11. Comentários e anexos de acção

- Comentário: mensagem de texto até 10.000 caracteres, em `AcaoComentarios.tsx`.
- Anexos: `AcaoAnexos.tsx` disponibiliza carregamento de ficheiros; o contrato de Storage e a tabela exacta devem ser confirmados no componente/hook e nas políticas antes do seed.
- Galeria de fotografias: legenda é opcional; a fotografia está ligada a visita ou ocorrência e o componente `FotosGaleria` apresenta os anexos correspondentes.

## Cobertura Works — estado actualizado

Foram revistos os formulários principais e componentes de planeamento, análise técnica e acompanhamento. Ainda não é exaustivo: permanecem por inspeccionar integralmente os formulários de importação de orçamento, criação/versões de documentos, templates e respostas dinâmicas, perfis/aprovadores, notificações, anexos de acção e todos os campos do relatório de recepção. A verificação de constraints/RLS e de contratos RPC continua pendente.

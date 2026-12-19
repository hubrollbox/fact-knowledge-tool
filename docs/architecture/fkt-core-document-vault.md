# FKT Core — Cofre documental transversal (Release 1.0)

**Estado:** desenho técnico inicial; não implementado.  
**Issue de execução:** [#511](https://github.com/hubrollbox/fact-knowledge-tool/issues/511)  
**Branch de trabalho:** `feat/fkt-core-document-vault-v1`

## 1. Decisão

O Core passa a ser o único proprietário do modelo e serviço documental. Um documento tem uma identidade canónica por workspace, uma ou mais versões e zero ou mais associações a contextos. Associar o mesmo documento a vários contextos não cria outro documento nem copia o objecto Storage.

Os módulos mantêm os seus registos de domínio (obra, processo, observação, auditoria, ticket, etc.) e as respectivas regras de autorização. Referenciam o documento Core através de associações tipadas; não mantêm um segundo ciclo de vida documental.

## 2. Estado actual verificado no código

| Área | Modelo/fluxo actual identificado | Contexto e observações |
|---|---|---|
| Works | `obras_documentos`, `obras_documento_versoes`, `obras_documentos_ligacoes`; bucket `obras-documentos` | Documento associado a obra; ligações a visita/ocorrência. Versões têm path, nome, MIME, tamanho, uploader e número. |
| Works — anexos de acções | `obras_acoes_anexos` e referência a `obras_documento_versoes`; bucket `obras-acoes-anexos` | Anexo específico de acção; tem de ser representado como associação/contexto ou tipo documental sem perder a semântica da acção. |
| Lex | `juridico_documentos`; upload para bucket `documentos` | Metadados ligados a processo e workspace; o hook faz upload directo e insere metadados. |
| Dossiers legado | `documentos`; bucket `documentos` | Percurso legado distinto, com path de duas pastas; não deve ser confundido com o percurso Lex de três pastas. |
| Perito | `perito_evidence`; bucket `fkt-perito-evidence` | Evidência ligada a observação e workspace; registo via RPC. |
| Inspect — registos | `inspect_record_evidence`; bucket `inspect-evidencias` | Evidência ligada a registo operacional e a organização/estabelecimento Inspect. |
| Inspect — auditorias | `inspect_audit_evidence`; bucket `inspect-evidencias` | Evidência ligada a auditoria, organização e estabelecimento; partilha bucket com evidência operacional. |
| Inspect — relatórios | `inspect_reports`; bucket `inspect-relatorios` | PDF gerado pelo servidor, com hash e dimensão; manter distinção entre documento carregado e artefacto gerado. |
| Finanças (Core) | `finance_documents`; bucket `fkt-finance-documents` | Documentos ligados exactamente a um compromisso (`finance_items`) ou movimento (`finance_transactions`); permissões documentais separadas (`view_documents` / `manage_documents`). A migração é posterior ao inventário inicial #569 e tem de ser integrada no mapeamento. |
| Suporte | `fkt_support_attachments`; bucket `fkt-support-attachments` | Anexo ligado a ticket; retenção e ciclo de vida próprios de suporte. |
| Fleet, Vet, Compliance e outros fluxos | Não mapeados integralmente neste desenho inicial | Confirmar consumidores e referências antes de definir a migração. Não assumir ausência de ficheiros. |
| Works — fotografias | `obras_fotos`; bucket `obras-fotos` | Fotografias de visitas/ocorrências, incluindo fila offline IndexedDB; fluxo de imagem distinto do arquivo documental, mas deve consumir o mesmo serviço de ficheiros e segurança. |
| Works — anexos de acções | `obras_acoes_anexos`; bucket `obras-acoes-anexos` | Upload server-side pela Edge Function; associação a acção e a versão documental Works. |
| Inspect — relatórios | `inspect_reports`; bucket `inspect-relatorios` | PDF gerado pelo servidor; manter semântica de artefacto gerado e versão do relatório, não tratar como upload comum. |

Este quadro é um mapa inicial baseado nos modelos e fluxos encontrados; não substitui o inventário integral de consumidores de Storage e RPCs. O inventário antimalware existente em #569 deve ser reutilizado e actualizado apenas para diferenças relevantes. A migração Finance de 15/12/2026 introduziu o bucket `fkt-finance-documents` e a tabela `finance_documents`, pelo que a matriz #569 tem de receber esta adenda, sem repetir o inventário anterior.


## 2.1 Reconciliação com os contratos de evidência existentes

Uma pesquisa dirigida ao repositório, após o primeiro desenho, confirmou restrições adicionais que têm de ser preservadas:

- **Compliance:** the existing F1b specification defines a domain-owned `compliance_evidence` entity and typed link tables (`compliance_control_evidence`, `compliance_assessment_evidence`, `compliance_action_evidence`). It explicitly rejects a generic polymorphic `entity_type/entity_id` relation for this domain. The Core service must therefore support typed adapters/links and must not force Compliance into an unvalidated polymorphic association.
- **Finance:** preserve the existing one-parent rule (exactly one `finance_item` or `finance_transaction`) and the independent `view_documents` / `manage_documents` permissions. Do not infer document access from general finance access.
- **Direct Storage consumers:** repository search confirms direct client operations in Lex (`useDocumentos.ts`), legacy dossiers (`DocumentosTab.tsx`), Works offline photos (`useWorksOfflineQueue.ts`), Works photos (`useFotosObra.ts`), Perito (`PeritoCampo.tsx`), Finance (`FinanceDocumentsPanel.tsx`) and Support (`AjudaSuporte.tsx`). These are migration consumers, not safe to replace by a metadata-only table while direct read/download paths remain.
- **Generated evidence:** Inspect report generation and download use dedicated Edge Functions and a private report bucket. Keep the generated-artifact lifecycle and its server-side authorization/integrity checks; do not convert it to a generic browser upload.
- **Inspect:** `inspect_organisations.workspace_id` is the established workspace relation for the organisation gate. This does not by itself prove that every evidence/audit association can be converted without checking its exact FK and authorization path.

These findings refine the migration contract; they do not prove that all consumers, buckets, policies or module entities have been exhaustively mapped. Reuse #569 and add only newly confirmed differences.

## 2.2 Antimalware dependency — implementation gate

The Core document model must not be presented as a secure operational vault until the transversal file-security path is implemented. Issues #568–#573 remain open. In particular:

- #570 has no deployed scanner and its private Cloud Run authentication path remains unresolved. Supabase Edge Functions do not yet have a proven short-lived workload identity for invoking private Cloud Run.
- #571 contains a proposed fail-closed state machine, not an implemented quarantine/promotion pipeline.
- #572 has no completed scan of historical objects.
- #573 has no proven database-and-Storage recovery procedure or restore test.

Consequently, do not implement a production-facing migration that marks existing files as clean, expose signed URLs from the new model, or route existing downloads through a partially implemented scanner. A future additive schema may store scan state, but all non-clean/unknown states must remain inaccessible and the scanner identity/promotion contract must be settled before enabling uploads or reads through the Core service.


## 2.3 Autenticação do scanner — alternativa documentada (19/12/2026)

A documentação oficial actual da Cloudflare descreve uma integração nativa que não existia no desenho inicial: **Cloudflare Workers Federated Credentials para Google Cloud**, incluindo invocação de um serviço Cloud Run privado.

Fluxo candidato:
1. A Edge Function Supabase valida o utilizador, workspace, entitlement, limites e estado do documento.
2. A Edge Function envia o conteúdo em stream para um Worker dedicado, protegido por Cloudflare Access com política **Service Auth** restrita a um token de serviço específico.
3. O Worker chama exclusivamente o URL fixo do scanner através de um binding `federated_credentials` Google Cloud configurado com `service_account` e `target_url`.
4. A Cloudflare obtém e envia o ID token de curta duração para o serviço Cloud Run privado. O Cloud Run continua sem invocação anónima e concede `roles/run.invoker` apenas à service account dedicada.
5. O Worker devolve apenas a resposta do scanner, sem guardar bytes nem emitir URLs de Storage.

A documentação Cloudflare confirma que `target_url` é específico para a origem de um Cloud Run privado, que o binding envia o ID token em `X-Serverless-Authorization`, e que o token/audience ficam limitados a esse serviço. A identidade federada é vinculada ao Worker implantado e não requer chave JSON de service account.

**Limitação importante:** a chamada Supabase → Worker ainda exige autenticação de entrada. Cloudflare Access suporta Service Auth com Client ID/Secret próprios, revogáveis e com duração configurável. Isto é uma credencial de serviço persistente entre Supabase e Access, mas não é uma chave Google nem concede permissões IAM directas. Deve ficar guardada apenas como secret da Edge Function, ser rotacionável e enviada apenas ao hostname protegido. Se esta credencial de entrada não for aceitável, esta arquitectura ainda não está aprovada.

**Estado:** alternativa tecnicamente suportada pela documentação oficial; ainda não testada no ambiente FKT. Não foram criados Workers, Access applications, service tokens, pools/providers WIF, service accounts ou serviços Cloud Run. É necessário um spike isolado com Worker de teste, Access Service Auth, pool/provider WIF e Cloud Run não produtivo, sem dados reais. Confirmar também compatibilidade de streaming e limites de tamanho/timeout de ponta a ponta.

Referências oficiais:
- Cloudflare — [Google Cloud federated credentials](https://developers.cloudflare.com/workers/configuration/federated-credentials/google-cloud/), incluindo a secção “Call a private Cloud Run service”.
- Cloudflare — [Federated credentials (OIDC)](https://developers.cloudflare.com/workers/configuration/federated-credentials/).
- Cloudflare — [Service tokens](https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/).
- Cloudflare — [Access for Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/).

## 3. Modelo lógico proposto

### 3.1 `fkt_documents` — identidade canónica

- `id`, `workspace_id`.
- `title`, `category`, `description`/notes e metadados comuns.
- `origin_module` e `origin_entity_type` como proveniência inicial, não como autorização.
- `created_by`, `created_at`, `updated_at`, estado de arquivo.
- Metadados opcionais: entidade emissora, referência/número, data de emissão, data de validade, data de renovação.

### 3.2 `fkt_document_versions` — bytes e revisões

- `id`, `document_id`, `workspace_id`, `version_number`.
- Bucket/path privado, nome original sanitizado, MIME detectado, tamanho e SHA-256.
- Estado de segurança/análise, motor/assinaturas e timestamps relevantes.
- `uploaded_by`, `created_at`, notas da versão.
- Versões anteriores preservadas; substituir conteúdo cria versão nova e nova análise.

### 3.3 `fkt_document_links` — relações contextuais

- `id`, `document_id`, `workspace_id`.
- `module_key`, `entity_type`, `entity_id`, `relation_type`, actor e timestamp.
- Unicidade adequada para impedir ligações duplicadas.
- A validação da entidade de destino deve confirmar, no servidor/BD, que existe e pertence ao mesmo workspace. Uma FK polimórfica sem validação não é suficiente.
- Um documento pode ter várias ligações; a remoção de uma ligação não elimina o documento nem as outras ligações.

### 3.4 `fkt_document_events` — histórico append-only

Eventos de criação, upload, análise, promoção, nova versão, associação, desassociação, consulta/download, alteração de metadados, arquivo e eliminação. Registar actor, workspace, documento/versão, timestamp e tipo de operação; não registar conteúdo do ficheiro nem dados pessoais desnecessários.

## 4. Fronteira de segurança

- Workspace é a fronteira primária do documento Core.
- O serviço valida identidade, workspace, papel/permissão e estado do documento em cada operação.
- A associação a entidade de módulo exige entitlement activo e autorização de domínio do módulo; a membership no workspace, por si só, não basta para aceder a contexto de módulo bloqueado.
- Inspect usa organização/estabelecimento e atribuições próprias. Antes da migração, é obrigatório confirmar a relação efectiva destes identificadores com workspace e o modelo de autorização; não converter IDs por inferência.
- Os bytes ficam em Storage privado. Não persistir URLs assinadas. Preview, download, exportação e processamento revalidam autorização e estado antimalware.
- Uploads pendentes, infectados, não suportados ou em erro não podem ser lidos.
- Serviço e modelo comuns não eliminam regras de retenção específicas (por exemplo, suporte, auditoria imutável ou evidência pericial).

## 5. Estratégia de migração

1. Fechar matriz origem → documento Core → versão → associação, incluindo FKs, RPCs, funções Edge, jobs, URLs e consumidores.
2. Identificar a relação real de Inspect a workspace e mapear Vet, Fleet, Compliance e ficheiros gerados.
3. Criar tabelas e funções Core com RLS, constraints compostas de workspace, privilégios mínimos e testes negativos.
4. Introduzir migração aditiva e idempotente: criar identidades/versões/associações correspondentes aos registos existentes, preservando IDs de origem, paths, hashes, autoria e timestamps. Não copiar bytes quando um objecto existente puder ser referenciado e validado.
5. Manter temporariamente compatibilidade de leitura/escrita através de adaptadores controlados; impedir novos fluxos paralelos quando o consumidor Core estiver activo.
6. Migrar os consumidores de forma coordenada; só depois retirar tabelas/paths legados, numa migração posterior e após prova de que não existem referências.
7. Testar isolamento, cross-workspace, entitlements, revogação, ligações múltiplas, versionamento, falhas de análise, URLs antigas e recuperação.

**Não executar DDL, mover/apagar objectos, alterar buckets/policies remotos nem publicar Edge Functions sem autorização expressa.**

## 6. Pontos que não ficam decididos por antecipação

- Se todos os bytes serão consolidados num único bucket físico ou se o serviço Core suportará inicialmente múltiplos buckets privados por origem. O contrato lógico é único; a consolidação física depende de migração segura e integração antimalware.
- Política de retenção/eliminação por classe documental.
- Taxonomia global de categorias e limites finais de tamanho/MIME.
- Relação de Inspect entre `inspect_organisation_id`, `establishment_id` e `workspace_id`.
- Modelos documentais completos de Fleet, Vet e Compliance.
- Se documentos Finance devem suportar associação a mais do que um registo (o modelo actual exige exactamente um pai: item ou transacção); a migração deve preservar este vínculo e só alargar cardinalidade mediante decisão explícita.

## 7. Critério de passagem para implementação SQL

A migração inicial só deve ser escrita depois de os pontos de segurança e integridade acima estarem resolvidos com evidência no código/migrações. Não criar uma migração genérica baseada em suposições sobre IDs, workspaces ou permissões. A próxima entrega técnica é fechar os adaptadores tipados por domínio e as funções Core de autorização/associação. A migração aditiva e os testes SQL vêm depois; o acesso a ficheiros permanece bloqueado até o pipeline antimalware fail-closed estar operacional.

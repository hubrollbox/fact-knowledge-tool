# FKT Core — Cofre documental transversal (Release 1.0)

**Estado:** desenho técnico; ainda não implementado.  
**Issue de execução:** [#511](https://github.com/hubrollbox/fact-knowledge-tool/issues/511)  
**Branch de trabalho:** `feat/fkt-core-document-vault-v1`

## 1. Decisão

O Core passa a ser o único proprietário do modelo e serviço documental. Um documento tem uma identidade canónica por workspace, uma ou mais versões e zero ou mais associações a contextos. Associar o mesmo documento a vários contextos não cria outro documento nem copia o objecto Storage.

Os módulos mantêm os seus registos de domínio (obra, processo, observação, auditoria, ticket, etc.) e as respectivas regras de autorização. Referenciam o documento Core através de associações tipadas; não mantêm um segundo ciclo de vida documental.

## 2. Estado actual verificado no código

| Área | Modelo/fluxo actual identificado | Contexto e observações |
|---|---|---|
| Works | `obras_documentos`, `obras_documento_versoes`, `obras_documentos_ligacoes`; bucket `obras-documentos` | Documento associado a obra; ligações a visita/ocorrência. Versões têm path, nome, MIME, tamanho, uploader e número. |
| Works — anexos de acções | `obras_acoes_anexos` e referência a `obras_documento_versoes`; bucket `obras-acoes-anexos` | Anexo específico de acção; preservar a semântica da acção. |
| Lex | `juridico_documentos`; bucket `documentos` | Metadados ligados a processo e workspace; o hook faz upload directo e insere metadados. |
| Dossiers legado | `documentos`; bucket `documentos` | Percurso legado distinto, com path de duas pastas; não confundir com o percurso Lex de três pastas. |
| Perito | `perito_evidence`; bucket `fkt-perito-evidence` | Evidência ligada a observação e workspace; registo via RPC. |
| Inspect — registos | `inspect_record_evidence`; bucket `inspect-evidencias` | Evidência ligada a registo operacional e a organização/estabelecimento Inspect. |
| Inspect — auditorias | `inspect_audit_evidence`; bucket `inspect-evidencias` | Evidência ligada a auditoria, organização e estabelecimento; partilha bucket com evidência operacional. |
| Inspect — relatórios | `inspect_reports`; bucket `inspect-relatorios` | PDF gerado pelo servidor, com hash e dimensão; manter distinção entre documento carregado e artefacto gerado. |
| Finanças (Core) | `finance_documents`; bucket `fkt-finance-documents` | Documentos ligados exactamente a um compromisso (`finance_items`) ou movimento (`finance_transactions`); permissões documentais separadas (`view_documents` / `manage_documents`). |
| Suporte | `fkt_support_attachments`; bucket `fkt-support-attachments` | Anexo ligado a ticket; retenção e ciclo de vida próprios de suporte. |
| Fleet | fleet_assets, fleet_contracts, fleet_contract_versions, fleet_events, fleet_maintenance_plans; sem modelo documental/Storage identificado | Anexos futuros devem integrar o Cofre por adaptadores tipados; preservar capacidades Fleet e workspace. |\n| Vet | canil_animais, canil_registos_clinicos, canil_ninhadas, canil_cachorros, canil_reservas; foto_url textual | Sem fluxo Storage/documentos identificado; proveniência de foto_url por confirmar antes de qualquer migração. |\n| Compliance | F1b especificado, sem tabelas/fluxos operacionais implementados | Integrar desde a implementação através das três relações tipadas; não criar tabela Core paralela. |
| Works — fotografias | `obras_fotos`; bucket `obras-fotos` | Fotografias de visitas/ocorrências, incluindo fila offline IndexedDB; fluxo de imagem distinto do arquivo documental, mas deve consumir o mesmo serviço de ficheiros e segurança. |

O quadro é um mapa inicial. Não prova que todos os consumidores, buckets, policies ou RPCs estejam integralmente mapeados. A matriz #569 deve ser reutilizada e actualizada apenas com diferenças confirmadas.

## 2.1 Restrições dos contratos existentes

- **Compliance:** o contrato F1b define a entidade de domínio `compliance_evidence` e ligações tipadas (`compliance_control_evidence`, `compliance_assessment_evidence`, `compliance_action_evidence`). Rejeita uma relação polimórfica genérica `entity_type/entity_id`. O Core tem de suportar adaptadores tipados sem substituir estas relações por uma associação genérica não validada.
- **Finance:** preservar a regra de exactamente um pai (`finance_item` ou `finance_transaction`) e as permissões independentes `view_documents` / `manage_documents`. Não inferir acesso documental a partir do acesso geral às finanças.
- **Consumidores directos de Storage:** foram identificadas operações directas em Lex (`useDocumentos.ts`), dossiers legados (`DocumentosTab.tsx`), fotografias Works offline (`useWorksOfflineQueue.ts`), fotografias Works (`useFotosObra.ts`), Perito (`PeritoCampo.tsx`), Finance (`FinanceDocumentsPanel.tsx`) e Suporte (`AjudaSuporte.tsx`). São consumidores a migrar; não podem ser substituídos por uma tabela de metadados enquanto os caminhos de leitura/download directos permanecerem.
- **Evidência gerada:** geração e download dos relatórios Inspect usam Edge Functions dedicadas e bucket privado. Preservar o ciclo de vida do artefacto gerado e as verificações server-side de autorização/integridade.
- **Inspect:** `inspect_organisations.workspace_id` é a relação conhecida com workspace para o gate da organização. Não prova, por si só, a validade de converter todas as ligações de evidência/auditoria.

## 2.2 Gate antimalware

O modelo Core não pode ser apresentado como Cofre operacional seguro até existir um caminho transversal de segurança de ficheiros. As issues #568–#573 continuam abertas. A identidade de serviço do scanner está por resolver; a quarentena fail-closed, a análise de objectos históricos e a recuperação testada também não estão concluídas.

Não criar migração de produção que marque ficheiros existentes como limpos, não expor URLs assinados pelo novo modelo e não encaminhar leituras/uploads existentes através de um scanner incompleto. Estados desconhecidos, pendentes, infectados, não suportados ou em erro permanecem inacessíveis.

## 2.3 Autenticação do scanner — suspensa para avaliação (19/12/2026)

A alternativa Cloudflare Workers Federated Credentials + Access Service Auth + Cloud Run privado foi documentada e não testada no ambiente FKT. Por decisão do responsável do projecto, fica **suspensa para avaliação**.

Não criar Workers, Access applications/tokens, pools/providers WIF, service accounts ou serviços Cloud Run; não guardar/configurar credenciais na Supabase. A decisão não aprova a arquitectura nem desbloqueia a issue #571.

## 3. Modelo lógico proposto

### 3.1 `fkt_documents` — identidade canónica

- `id`, `workspace_id`, título, categoria e descrição.
- Proveniência de origem (módulo e tipo de entidade), sem a usar como autorização.
- Autor e timestamps; estado de arquivo.
- Metadados opcionais de emissão, referência, validade e renovação.

### 3.2 `fkt_document_versions` — bytes e revisões

- `id`, `document_id`, `workspace_id`, número de versão.
- Bucket/path privado, nome sanitizado, MIME detectado, tamanho e SHA-256.
- Estado de segurança/análise, motor/assinaturas e timestamps.
- Actor de upload, data e notas.
- Versões anteriores preservadas; novo conteúdo cria versão nova e exige nova análise.

### 3.3 `fkt_document_links` — associações

- Identidade do documento, workspace, módulo, tipo/ID de destino, tipo de relação, actor e timestamp.
- A validação do destino deve confirmar no servidor/BD a existência, o workspace e a autorização efectiva.
- Uma associação não pode ser criada apenas porque o utilizador pertence ao workspace; exige entitlement activo e autorização do domínio.
- Remover uma associação não elimina o documento nem as restantes associações.

**Limite:** esta estrutura é um modelo lógico, não autorização para criar uma tabela polimórfica sem integridade referencial. Os adaptadores abaixo podem persistir ligações nas tabelas tipadas já existentes.

### 3.4 `fkt_document_events` — histórico append-only

Eventos de criação, upload, análise, promoção, nova versão, associação, desassociação, consulta/download, alteração de metadados, arquivo e eliminação. Registar actor, workspace, documento/versão, timestamp e operação; não registar conteúdo do ficheiro nem dados pessoais desnecessários.

### 3.5 Contrato de adaptadores tipados por domínio

O Core expõe operações documentais comuns, mas cada domínio conserva a validação do seu alvo e a forma física da associação. O adaptador não recebe autorização implícita do Core: devolve resultado apenas depois de confirmar a autorização de domínio e entitlement.

Contrato lógico mínimo (não é ainda código executável nem API aprovada):

- `resolveTarget(context, actor)`: resolve o destino a partir de identificadores tipados; confirma workspace e existência; rejeita IDs ambíguos ou incompatíveis.
- `authorize(context, actor, operation)`: valida entitlement, papel/capacidade e regras próprias do domínio para `read`, `attach`, `detach` ou `manage`.
- `listDocumentRefs(context, actor)`: devolve apenas referências documentais autorizadas, nunca paths nem URLs assinados.
- `attach(documentRef, context, actor)`: cria a ligação no mecanismo tipado existente ou no mecanismo Core aprovado; impede duplicados e cross-workspace.
- `detach(linkRef, context, actor)`: remove apenas a ligação autorizada; não apaga bytes nem a identidade documental.
- `resolveStorage(documentRef, actor)`: operação interna do serviço; revalida autorização e estado de segurança antes de emitir acesso temporário. Fica desactivada até o pipeline antimalware estar aprovado e operacional.

Matriz de adaptadores:

| Domínio | Destino/ligação a preservar | Regra que o adaptador não pode enfraquecer |
|---|---|---|
| Works | Obra, visita/ocorrência e acção; reutilizar relações e versões Works existentes durante a transição | Preservar a ligação da acção à versão documental; fotografias offline têm fluxo próprio e não podem perder metadados de captura/remoção lógica. |
| Lex | Processo jurídico e workspace | Preservar autorização de processo, workspace e módulo; migrar em conjunto upload, leitura, preview e download do hook. |
| Dossiers legado | Dossier e percurso pessoal legado | Não misturar o path legado de duas pastas com o path Lex de três; validar titular e regras de legado separadamente. |
| Perito | Observação/evidência e workspace | Preservar RPC, imutabilidade da evidência formal e gate do módulo. |
| Inspect | Registo operacional ou auditoria, organização e estabelecimento | Preservar tabelas/FKs tipadas e autorização Inspect; não inferir workspace apenas a partir de um ID de organização sem confirmar a relação. |
| Inspect — relatório | Submissão de auditoria e artefacto gerado | Manter Edge Functions dedicadas, hash/dimensão e verificação de autorização no download. |
| Finance | Exactamente um pai: item ou transacção | Manter `view_documents` e `manage_documents` independentes e validação server-side do pai/path/metadados. |
| Compliance | Evidência ligada a controlos, avaliações e acções | Preservar `compliance_evidence` e as três tabelas de ligação tipadas; não criar ligação polimórfica genérica. |
| Suporte | Ticket | Preservar o ciclo de vida e retenção específicos de suporte; não tratar anexos como documentos comuns sem regra de retenção aprovada. |
| Fleet | Activos, contratos/versões, eventos e planos de manutenção | Preservar workspace, entitlement e capacidades Fleet; sem anexos implementados identificados. |\n| Vet | Animal, registo clínico, ninhada, cachorro e reserva | Preservar integridade workspace e papel; não migrar foto_url sem provar a origem. |

**Regra de implementação:** nenhum adaptador pode fazer upload directo para Storage, criar URL assinada ou escrever metadados fora do serviço Core depois da migração desse fluxo. Durante a transição, compatibilidade temporária tem de ser explícita e observável; não podem coexistir duas fontes canónicas de versões para o mesmo documento.

## 4. Fronteira de segurança

- Workspace é a fronteira primária do documento Core.
- O serviço valida identidade, workspace, papel/permissão e estado do documento em cada operação.
- A associação a entidade de módulo exige entitlement activo e autorização de domínio do módulo; membership no workspace, por si só, não basta.
- Inspect usa organização/estabelecimento e atribuições próprias. Confirmar a relação efectiva destes identificadores com workspace e o modelo de autorização; não converter IDs por inferência.
- Os bytes ficam em Storage privado. Não persistir URLs assinadas. Preview, download, exportação e processamento revalidam autorização e estado antimalware.
- Uploads não limpos ou com estado desconhecido não podem ser lidos.
- Serviço e modelo comuns não eliminam regras de retenção específicas.

## 5. Sequência de migração

1. **Contrato e adaptadores:** aprovar a interface tipada e identificar, para cada domínio, o destino, autorização, ligação física e consumidor de Storage.
2. **Fundação Core:** só depois dos gates de segurança e integridade, criar tabelas/funções Core com RLS, constraints compostas de workspace e privilégios mínimos.
3. **Migração aditiva:** criar identidades/versões/associações correspondentes aos registos existentes, preservando IDs de origem, paths, hashes, autoria e timestamps. Não copiar bytes quando um objecto existente puder ser referenciado e validado.
4. **Compatibilidade controlada:** manter adaptadores temporários de leitura/escrita, com fonte canónica única e sem duplicar versões.
5. **Migração de consumidores:** mover em conjunto upload, listagem, preview, download, geração e filas offline relevantes; não basta alterar a tabela de metadados.
6. **Descontinuação:** só retirar tabelas/paths legados após prova de ausência de referências e decisão de retenção.
7. **Validação:** testar isolamento, cross-workspace, entitlements, revogação, ligações múltiplas, versionamento, falhas de análise e recuperação. Não repetir testes sem alteração relevante.

**Não executar DDL, mover/apagar objectos, alterar buckets/policies remotos nem publicar Edge Functions sem autorização expressa.**

## 6. Decisões em aberto

- Consolidação física num bucket ou suporte inicial de múltiplos buckets privados por origem.
- Política de retenção/eliminação por classe documental.
- Taxonomia global de categorias e limites finais de tamanho/MIME.
- Relação de Inspect entre `inspect_organisation_id`, `establishment_id` e `workspace_id`.
- Modelos documentais completos de Fleet e Vet.
- Se Finance deve permitir associação a mais do que um registo; o modelo actual exige exactamente um pai e deve manter essa regra até decisão explícita.

## 7. Critério de passagem para implementação SQL

A migração inicial só deve ser escrita depois de os pontos de segurança e integridade acima estarem resolvidos com evidência no código/migrações. Não criar uma migração genérica baseada em suposições sobre IDs, workspaces ou permissões. O próximo passo de implementação é concretizar um adaptador piloto num domínio com relações e permissões já comprovadas, sem activar uploads/downloads Core nem alterar a Supabase remota enquanto o gate antimalware estiver pendente.


## 2.4 Inspect — reconciliação dos fluxos (19/12/2026)

A inspecção do código e das migrations confirmou os seguintes percursos:

- **Evidência operacional:** `inspect_record_evidence` agrega evidências de registos operacionais (monitorização, higienização e, após migrations posteriores, recepção/itens recebidos). As FKs compostas preservam organização e estabelecimento; o caminho Storage inclui actor, organização, estabelecimento, tipo e ID do registo. O upload é feito por `upload-inspect-record-evidence`, com JWT, verificação de conta aprovada, preflight RPC de autorização, leitura limitada a 10 MiB, detecção da assinatura do ficheiro e registo final por RPC. Em falha de registo, a função tenta remover o objecto recém-carregado.
- **Evidência de auditoria:** `inspect_audit_evidence` é uma entidade separada, com FK composta para auditoria/organização/estabelecimento. Reutiliza o mesmo bucket e a mesma Edge Function de upload, com autorização própria: atribuição activa de auditor para anexar; leitura de bytes condicionada a atribuição activa, embora gestores possam consultar metadados. Não colapsar esta autorização com a evidência operacional.
- **Leitura de evidência operacional:** o componente `InspectRecordEvidenceList` consulta metadados tipados e descarrega os bytes por `storage.download`; a policy Storage revalida a autorização no pedido. O percurso de auditoria também consulta metadados em `InspectAudits.tsx` e descarrega através do Storage privado, sujeito à policy de atribuição.
- **Relatórios de auditoria:** `inspect_reports` regista artefactos PDF gerados no servidor. `generate-inspect-audit-report` cria/reutiliza o PDF e guarda hash SHA-256 e dimensão; a descarga passa por `download-inspect-audit-report`, que revalida a autorização actual da submissão, descarrega com service role, confirma dimensão e SHA-256 e transmite os bytes sem URL Storage reutilizável. Não tratar estes relatórios como uploads normais nem contornar as Edge Functions.
- **Separação de ciclos de vida:** evidências anexadas e relatórios PDF imutáveis são classes distintas. O relatório representa um snapshot/submissão; evidência pode ser adicionada no período permitido e tem atribuições próprias. Retenção, arquivo e purga dos dois percursos não estão comprovados como política implementada.

**Implicação para o adaptador Core:** manter adaptadores Inspect tipados distintos para evidência operacional, evidência de auditoria e artefacto de relatório. Preservar FKs compostas, organização/estabelecimento, atribuições, imutabilidade do snapshot, geração e verificação de integridade. Não converter estes três percursos numa associação polimórfica sem validação do destino e não migrar apenas os metadados enquanto os consumidores e Edge Functions existentes não forem adaptados em conjunto.

**Bloqueios confirmados:** o upload de evidência Inspect ainda não integra o scanner antimalware; a detecção de assinatura/MIME não substitui análise antimalware. A migração para o Cofre Core depende do pipeline de análise aprovado e de uma estratégia de compatibilidade que preserve as autorizações actuais. Não foram alterados código, migrations, buckets, policies ou dados remotos nesta reconciliação.


## 2.5 Compliance — reconciliação do estado e contrato (19/12/2026)

A revisão do código/documentação confirmou que Compliance ainda não tem rota operacional `/compliance`, páginas operacionais, tabelas físicas `compliance_*` ou bucket próprio implementado. O modelo F0/F1b existe como arquitectura e especificação; não constitui implementação funcional nem prova de que existam uploads/leituras de evidência em produção.

O contrato F1b documenta uma proposta de bucket privado dedicado `fkt-compliance-evidence`, mas a sua criação ficou deliberadamente fora das migrações anteriores. Também mantém por fechar o pipeline de upload/leitura, a inspecção antimalware, quota, allowlist final de formatos/limites, retenção versionada, legal hold, arquivo/eliminação e ciclo de vida de backups. A proposta inicial PDF/JPEG/PNG até 10 MiB continua proposta, não capacidade aprovada/implementada.

O modelo de domínio define três relações tipadas: `compliance_control_evidence`, `compliance_assessment_evidence` e `compliance_action_evidence`. Uma evidência pode ter várias ligações no mesmo workspace. O contrato rejeita expressamente uma relação polimórfica `entity_type/entity_id`; o Cofre Core deve, portanto, suportar o adaptador Compliance sem substituir essas relações tipadas. Intervenientes/tratamentos (`compliance_parties`, `compliance_treatment_parties`, `compliance_treatment_designations`) são outro domínio e não devem ser confundidos com alvos documentais.

**Decisão de integração:** quando Compliance for implementado, a entidade de evidência e as relações tipadas devem integrar o serviço documental Core desde o início, evitando criar um segundo repositório. O bucket dedicado proposto pode ser preservado como backend físico inicial se a arquitectura Core suportar múltiplos buckets privados; a identidade lógica, versionamento, autorização, eventos e resolução de acesso devem pertencer ao contrato Core. Não forçar consolidação física para um bucket único nem criar uma tabela Core paralela que duplique `compliance_evidence`.

**Limite de execução:** não criar agora tabelas, bucket, policies, RPCs, UI ou migrations para Compliance, porque o módulo ainda não está implementado e os gates F1b não estão fechados. A decisão Cofre V1 significa que o contrato de integração fica estabelecido antes da implementação de Compliance, não que se deva antecipar um domínio incompleto. Não foram alterados código funcional, migrations, Storage, policies ou dados remotos nesta reconciliação.

## 2.6 Fleet — reconciliação do modelo documental (19/12/2026)

A revisão das migrations Fleet e dos consumidores localizados confirmou que o módulo já tem um modelo operacional por workspace, mas **não foi identificado um modelo de documentos, evidências, anexos ou bucket Storage próprio**. As pesquisas no repositório por `fleet_documents`, `fleet_evidence`, `fleet_attachments` e referências a bucket/Storage Fleet não devolveram implementações.

O modelo existente inclui:

- `fleet_assets`: activos, com identidade e `workspace_id`.
- `fleet_assignments`: afectações temporais de pessoas Core a activos; FKs compostas preservam workspace.
- `fleet_contracts` e `fleet_contract_versions`: contratos e versões/condições, com FKs compostas por workspace. As versões guardam datas, termos JSON e notas, mas **não** um ficheiro ou path documental.
- `fleet_events`: eventos operacionais ligados a activos, com histórico e dados de odómetro/custo.
- `fleet_maintenance_plans`: manutenção planeada associada a activos.
- `fleet_sources` e registos de importação: origens de dados e lotes CSV.

Os consumidores Fleet identificados consultam e alteram estas tabelas; a importação/exportação CSV gera ficheiros temporários no browser. Isso não constitui arquivo documental persistente. Em particular, o painel de eventos permite escrever notas e referências documentais em texto, mas não carrega nem associa ficheiros.

O acesso Fleet é controlado por entitlement activo, membership real e capacidades explícitas (por exemplo, `view_fleet`, `manage_fleet`, `view_economics` e `export_fleet_data`). O adaptador documental futuro tem de preservar estas verificações e a autorização do registo de destino; não pode inferir acesso só pela pertença ao workspace.

**Decisão para o Cofre:** não criar agora tabelas Fleet de documentos, evidências ou versões paralelas. Quando o módulo passar a suportar anexos reais, os documentos devem ser criados/geridos pelo Cofre Core e ligados, através de adaptadores tipados, a activos, contratos/versões, eventos e planos de manutenção conforme os casos de uso aprovados. As FKs compostas existentes confirmam a fronteira workspace dos principais destinos; as regras de acesso devem continuar a chamar a capacidade Fleet correspondente.

**Limite da verificação:** esta reconciliação cobre os modelos/migrations e consumidores Fleet encontrados na branch da PR #1068. Não prova que o módulo tenha sido aplicado na Supabase remota nem que existam dados reais; não foram alterados código funcional, migrations, Storage, policies ou dados remotos, e não foram executados testes/deploys.

## 2.7 Vet — reconciliação do modelo documental (19/12/2026)

A revisão das migrations e dos consumidores do módulo (slug/directório legado `canil`, nome de produto FKT Vet) confirmou cinco tabelas de domínio:

- `canil_animais`: ficha do animal, identificação, microchip/LOP, proprietário/contacto, observações e campo textual `foto_url`.
- `canil_registos_clinicos`: registos clínicos ligados a animal e workspace, com tipo, descrição, datas, produto, veterinário, custo e estado de acompanhamento.
- `canil_ninhadas`: progenitores, datas, contagens e observações.
- `canil_cachorros`: registos de cachorros ligados à ninhada e, quando aplicável, a um animal.
- `canil_reservas`: estadias/reservas ligadas a animal e workspace, com datas, box, instruções, preço e estado.

Os hooks e páginas localizados consultam e alteram estas tabelas directamente. Não foi encontrado, nos consumidores Vet pesquisados, fluxo de upload/download Storage, tabela de metadados documentais, entidade de evidência ou bucket próprio. O campo `canil_animais.foto_url` é apenas texto no esquema; o código apresenta-o como `img src`, mas não demonstra a origem, o controlo de acesso, a persistência nem a existência de um objecto Storage. Não o migrar nem o classificar como ficheiro do Cofre sem identificar a proveniência dos valores existentes.

A integridade de workspace foi reforçada por FKs compostas e triggers: registos clínicos e reservas apontam para animais do mesmo workspace; ninhadas apontam para progenitores do mesmo workspace; cachorros herdam workspace da ninhada e mantêm relações coerentes. A migration também impede a eliminação de ninhadas com progenitores ou cachorros registados. Estas relações devem ser preservadas pelos adaptadores.

As policies Vet consultadas usam proprietário do workspace ou membro; a escrita é limitada a proprietário e membros com papel `editor`/`admin`. As policies não demonstram atribuição individual por animal, consulta clínica, ninhada ou reserva. O adaptador documental não deve inventar uma granularidade de autorização que o domínio não tem: deve preservar o gate de workspace/role existente e exigir entitlement activo do módulo, sem enfraquecer os controlos Core.

**Decisão para o Cofre:** não criar tabelas documentais Vet paralelas nem migrar `foto_url` por suposição. Quando forem aprovados anexos clínicos, certificados, documentos de identificação ou fotografias geridas pela plataforma, estes devem ser registados no Cofre Core e ligados por adaptadores tipados ao animal, registo clínico, ninhada, cachorro ou reserva. Cada associação tem de validar o workspace e a autorização Vet do destino. Se `foto_url` vier a ser confirmado como referência a ficheiro gerido, a migração deverá preservar a origem, URL/path, autoria e disponibilidade, com inventário dos valores antes de qualquer conversão.

**Limite da verificação:** a conclusão cobre as cinco tabelas e os hooks/páginas Vet encontrados na branch da PR #1068. Não prova que todas as imagens existentes sejam externas, nem que as migrations estejam aplicadas na Supabase remota ou que existam registos reais. Não foram alterados código funcional, migrations, Storage, policies ou dados remotos; não foram executados testes/deploys.\n## 2.8 Consolidação do inventário e decisão de implementação (19/12/2026)\n\nA reconciliação de Fleet e Vet completa o mapeamento de domínio que estava assinalado como pendente na matriz inicial. O inventário #569 continua a ser a fonte de referência para os fluxos de upload e buckets existentes; esta arquitectura não o substitui nem repete a sua auditoria.\n\n### Decisões consolidadas\n\n- **Uma camada lógica, não necessariamente um bucket físico:** manter os buckets privados existentes durante a migração. A consolidação física só pode ser decidida após plano de compatibilidade e migração; não é pré-requisito para a identidade documental canónica.\n- **Um documento, várias associações:** identidade e versões são únicas por workspace. As associações podem permanecer em tabelas tipadas de domínio quando estas preservam integridade e autorização (Compliance, Inspect, Finance e Works); não forçar uma tabela polimórfica universal.\n- **Preservação dos ciclos especializados:** relatórios Inspect gerados, anexos de suporte, evidência formal Perito, versões Works, fotografias offline e documentos Finance mantêm semântica e regras específicas, consumindo o serviço comum sem perder proveniência.\n- **Fleet:** não tem anexos persistentes identificados no modelo revisto; não criar tabelas documentais antes de existir caso de uso aprovado.\n- **Vet:** foto_url não é prova de Storage. Não converter nem descarregar valores sem inventariar a proveniência e validar a origem.\n- **Compliance:** o módulo ainda não está implementado; a integração documental deve nascer com o módulo e respeitar as ligações tipadas F1b.\n- **Consumidores existentes:** os uploads directos de Lex, Dossiers, Suporte e alguns fluxos Works continuam por migrar. Alterar apenas listagens/URLs não conclui a migração de upload, preview, download, geração ou sincronização offline.\n\n### Sequência prática de implementação\n\n1. Fechar a decisão de identidade de serviço do scanner e a integração de quarentena nas issues #570–#571. A alternativa Cloudflare continua suspensa para avaliação; não é uma decisão aprovada.\n2. Implementar a fundação Core em branch/CI local: modelo canónico, constraints de workspace, eventos e contratos de adaptadores, sem aplicar migrations remotas nem disponibilizar acesso a ficheiros.\n3. Construir primeiro um adaptador piloto sobre um domínio com relações e permissões já comprovadas, mantendo Storage privado e sem abrir novos caminhos de upload/download antes do gate antimalware.\n4. Migrar os consumidores existentes por fluxo completo, incluindo operações offline e artefactos gerados; manter compatibilidade explícita e uma fonte canónica única.\n5. Tratar os ficheiros históricos através de #572 e os backups/restauro através de #573 antes de declarar cobertura transversal.\n\n### Estado de passagem\n\n- Inventário de domínio Fleet e Vet: reconciliado na arquitectura.\n- Inventário de uploads/buckets: permanece em #569; não repetir a auditoria.\n- Modelo lógico e adaptadores: documentados, ainda não implementados como serviço funcional.\n- Scanner/quarentena e análise de ficheiros históricos: bloqueios por resolver.\n- Nenhuma migration, bucket, policy, objecto, segredo, serviço cloud ou deployment foi alterado nesta consolidação.
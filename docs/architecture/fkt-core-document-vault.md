# FKT Core — Cofre documental transversal (Release 1.0)

**Estado:** implementação parcial na `main`; a listagem de documentos está funcional e foi confirmada na aplicação em 26/12/2026. Uploads, análise antimalware, leitura/descarga de bytes e integração transversal continuam sujeitos aos gates descritos abaixo.  
**Issues de execução:** [#568](https://github.com/hubrollbox/fact-knowledge-tool/issues/568) e [#571](https://github.com/hubrollbox/fact-knowledge-tool/issues/571).  
**Branch de referência:** `main`.

## 1. Decisão

O Core passa a ser o único proprietário do modelo e serviço documental. Um documento tem uma identidade canónica por workspace, uma ou mais versões e zero ou mais associações a contextos. Associar o mesmo documento a vários contextos não cria outro documento nem copia o objecto Storage.

Os módulos mantêm os seus registos de domínio (obra, processo, observação, auditoria, ticket, etc.) e as respectivas regras de autorização. Referenciam o documento Core através de associações tipadas; não mantêm um segundo ciclo de vida documental.

## 2. Estado actual verificado no código

| Área | Modelo/fluxo actual identificado | Contexto e observações |
|---|---|---|
| Works | `obras_documentos`, `obras_documento_versoes`, `obras_documentos_ligacoes`; bucket `obras-documentos` | Documento associado a obra; ligações a visita/ocorrência. Versões têm path, nome, MIME, tamanho, uploader e número. |
| Works — anexos de acções | `obras_acoes_anexos` e referência a `obras_documento_versoes`; bucket `obras-acoes-anexos` | Anexo específico de acção; preservar a semântica da acção. |
| Jurídico (Lex) | `juridico_documentos`; bucket `documentos` | Carregamento através de `upload-lex-document`, com quarentena e análise antimalware; leitura com sessão autenticada e RLS. A análise remota ainda não está validada ponta a ponta. |
| Dossiers antigos | `documentos`; bucket `documentos` | Carregamento por `upload-dossier-document`, leitura com sessão autenticada e RLS, remoção através de `delete-dossier-document`. A função de remoção ainda carece de publicação e teste autenticado na Supabase oficial. |
| Perito | `perito_evidence`; bucket `fkt-perito-evidence` | Evidência ligada a observação e workspace; registo via RPC. |
| Inspect — registos | `inspect_record_evidence`; bucket `inspect-evidencias` | Evidência ligada a registo operacional e a organização/estabelecimento Inspect. |
| Inspect — auditorias | `inspect_audit_evidence`; bucket `inspect-evidencias` | Evidência ligada a auditoria, organização e estabelecimento; partilha bucket com evidência operacional. |
| Inspect — relatórios | `inspect_reports`; bucket `inspect-relatorios` | PDF gerado pelo servidor, com hash e dimensão; manter distinção entre documento carregado e artefacto gerado. |
| Finanças (Core) | `finance_documents`; bucket `fkt-finance-documents` | Documentos ligados exactamente a um compromisso (`finance_items`) ou movimento (`finance_transactions`); permissões documentais separadas (`view_documents` / `manage_documents`). |
| Suporte | `fkt_support_attachments`; bucket `fkt-support-attachments` | Upload pela Edge Function `upload-support-attachment`, quarentena e scanner antimalware antes da promoção; leitura privada limitada ao uploader ou Administrador Global. Retenção e purga continuam por definir. |
| Fleet, Vet, Compliance e outros fluxos | Não mapeados integralmente neste desenho inicial | Confirmar consumidores e referências antes de definir a migração. Não assumir ausência de ficheiros. |
| Works — fotografias | `obras_fotos`; bucket `obras-fotos` | Fotografias de visitas/ocorrências, incluindo fila offline IndexedDB; fluxo de imagem distinto do arquivo documental, mas deve consumir o mesmo serviço de ficheiros e segurança. |

O quadro é um mapa inicial. Não prova que todos os consumidores, buckets, policies ou RPCs estejam integralmente mapeados. A matriz #569 deve ser reutilizada e actualizada apenas com diferenças confirmadas.

## 2.1 Restrições dos contratos existentes

- **Compliance:** o contrato F1b define a entidade de domínio `compliance_evidence` e ligações tipadas (`compliance_control_evidence`, `compliance_assessment_evidence`, `compliance_action_evidence`). Rejeita uma relação polimórfica genérica `entity_type/entity_id`. O Core tem de suportar adaptadores tipados sem substituir estas relações por uma associação genérica não validada.
- **Finance:** preservar a regra de exactamente um pai (`finance_item` ou `finance_transaction`) e as permissões independentes `view_documents` / `manage_documents`. Não inferir acesso documental a partir do acesso geral às finanças.
- **Finanças — carregamento:** `upload-finance-document` autentica a sessão, confirma o acesso à conta e chama `fkt_vault_can_upload_finance_document` para validar espaço de trabalho, tipo de registo (compromisso ou movimento) e autorização documental. Aceita PDF/JPEG/PNG/WebP até 10 MiB, calcula SHA-256, regista a versão em quarentena, inicia a análise e só promove o ficheiro após resultado `clean`. A função depende de `FKT_SCANNER_GATEWAY_URL` e credenciais Cloudflare Access; sem configuração responde 503. O contrato de carregamento existe no código, mas não prova que o percurso remoto esteja operacional.
- **Suporte — carregamento:** `upload-support-attachment` autentica a sessão, confirma a conta, verifica que o ticket pertence ao utilizador que o criou e aceita PDF/JPEG/PNG/WebP/TXT até 10 MiB. Carrega primeiro para quarentena, executa a análise e só depois promove o objecto e cria os metadados com SHA-256 e dados do motor/assinaturas. Sem configuração do scanner responde 503. A leitura permanece limitada ao uploader ou Administrador Global; a política de retenção/purga não está definida.
- **Cofre — consulta e descarga comuns:** `CoreVaultPage.tsx` invoca `fkt-vault-read` para listar e descarregar documentos do espaço de trabalho. A listagem está limitada ao Owner e ao Administrador Global (acesso Core equivalente) no cliente e usa `fkt_vault_list_owner_documents`; a descarga volta a resolver a autorização no servidor, confirma dimensão e SHA-256 contra o registo e a análise, regista o evento de descarga e transmite os bytes sem URL reutilizável. Isto não prova ainda integração transversal dos módulos nem acesso de Editor/Viewer; a interface mantém esses perfis bloqueados enquanto os controlos não estiverem concluídos.
- **Consumidores de Storage ainda não consolidados:** Lex (`FIRACSections.tsx`) e dossiers legados (`DocumentosTab.tsx`) fazem leitura com `openPrivateStorageFile`, usando sessão autenticada e RLS, sem URL assinada reutilizável; a leitura não passa ainda por um contrato comum de Edge Function. Fotografias Works submetidas usam `download-works-photo`; a fila offline apenas sincroniza capturas por `upload-works-photo`. Finance (`FinanceDocumentsPanel.tsx`) e Suporte (`AjudaSuporte.tsx`) usam os seus contratos próprios de Edge Function. Confirmar cada fluxo antes de o migrar para o Cofre comum.
- **Evidência gerada:** geração e download dos relatórios Inspect usam Edge Functions dedicadas e bucket privado. Preservar o ciclo de vida do artefacto gerado e as verificações server-side de autorização/integridade.
- **Vistoria (Perito):** o carregamento de evidência usa `upload-perito-evidence`, valida sessão, acesso à conta e autorização da observação, verifica conteúdo/MIME, regista a versão em quarentena e só promove após análise `clean`. A leitura nos ecrãs Campo e Escritório usa `openPrivateStorageFile` com sessão autenticada e RLS. Existe uma política Storage de eliminação apenas para objectos ainda não registados em `perito_evidence`; a evidência registada permanece imutável por esta via.
- **Inspect:** `inspect_organisations.workspace_id` é a relação conhecida com workspace para o gate da organização. Não prova, por si só, a validade de converter todas as ligações de evidência/auditoria.

## 2.2 Gate antimalware — estado actual

A fundação privada do Cofre, a máquina de estados, o bucket privado de quarentena e as migrations dos fluxos seleccionados estão no repositório e foram aplicados na Supabase oficial. A listagem de metadados está funcional e foi confirmada pelo utilizador em 26/12/2026, após correcção da autorização das RPCs chamadas com service_role. Os contratos de carregamento de Finance e Suporte existem no código, mas dependem de configuração privada do scanner; sem URL e credenciais válidas respondem 503. Não foi comprovada nesta reconciliação a disponibilidade ponta a ponta do scanner nem a publicação/configuração efectiva de todos os consumidores. Os testes E2E de ficheiros limpos, infectados e falhas continuam pendentes.

O serviço ClamAV em Go e código de gateway existem no repositório e têm testes locais. Não foi comprovado um scanner bridge implantado e ligado às funções de carregamento FKT, nem a invocação real do scanner na infraestrutura oficial. A análise de ficheiros históricos, a cobertura transversal de leitura/preview/download/exportação e a recuperação também não estão concluídas.

Não marcar ficheiros existentes como limpos, não expor URLs assinados pelo novo modelo e não permitir leituras/uploads com base num scanner incompleto. Estados desconhecidos, pendentes, infectados, não suportados ou em erro permanecem inacessíveis.

## 2.3 Infraestrutura externa — execução após conclusão do código

A configuração de recursos Cloudflare e Google Cloud fica para uma fase posterior. Primeiro devem ficar concluídos e revistos o código do serviço ClamAV, do gateway, dos contratos das Edge Functions, da promoção fail-closed e dos testes automatizados. Só depois será solicitada autorização para criar/configurar recursos externos, credenciais e deployments, incluindo eventuais custos.

Até essa autorização, não criar Workers, Access applications/tokens, pools/providers WIF, service accounts ou serviços Cloud Run, nem guardar/configurar credenciais na Supabase. A existência de código e testes locais não desbloqueia a issue #571 nem permite apresentar o Cofre como operacional.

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
| Fleet/Vet | Por mapear | Não criar adaptador nem tabela até identificar entidades, FKs, workspace, consumidores e permissões reais. |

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
- **Leitura de evidência operacional:** `InspectRecordEvidenceList.tsx` consulta metadados tipados e obtém os bytes através da função de servidor `download-inspect-record-evidence`. Esta valida a sessão, consulta o registo com o JWT do utilizador para aplicar RLS e só depois descarrega o objecto; não emite URL reutilizável. A função está ACTIVE na Supabase oficial, mas a utilização autenticada e a revogação ainda não foram testadas nesta passagem.
- **Leitura de evidência de auditoria:** `InspectAudits.tsx` consulta os metadados de `inspect_audit_evidence`. Os anexos continuam a ser lidos a partir do Storage privado, sujeitos à política que exige atribuição activa; não foi identificado nesta passagem um endpoint de servidor dedicado para estes anexos. Este percurso é distinto da descarga do relatório PDF.
- **Relatórios de auditoria:** `inspect_reports` regista artefactos PDF gerados no servidor. `generate-inspect-audit-report` cria/reutiliza o PDF e guarda hash SHA-256 e dimensão. `InspectAudits.tsx` pede a descarga a `download-inspect-audit-report`; a função volta a validar a sessão e a autorização actual da submissão em cada pedido, descarrega internamente com credenciais administrativas, confirma dimensão e SHA-256 e transmite os bytes sem URL Storage reutilizável. As funções estão registadas como ACTIVE na Supabase oficial (geração v20 e descarga v11 na última confirmação documentada), mas a validação autenticada ponta a ponta continua pendente. Não tratar estes relatórios como carregamentos normais nem contornar as funções de servidor.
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

**Limite da verificação:** a conclusão cobre as cinco tabelas e os hooks/páginas Vet encontrados na branch da PR #1068. Não prova que todas as imagens existentes sejam externas, nem que as migrations estejam aplicadas na Supabase remota ou que existam registos reais. Não foram alterados código funcional, migrations, Storage, policies ou dados remotos; não foram executados testes/deploys.


## 2.5 Inspect — integração local da quarentena antimalware (20/12/2026)

- O upload de evidência operacional e de auditoria passou a usar a Edge Function `upload-inspect-record-evidence` com o helper antimalware partilhado, que comunica com o gateway privado `/v1/scan` protegido por Cloudflare Access.
- Os bytes são recebidos em `fkt-vault-quarantine`; a promoção para `inspect-evidencias` e a criação dos metadados Inspect ocorrem apenas após resultado `clean`.
- A migration `20261220210000_fkt_vault_inspect_evidence_quarantine.sql` regista o contexto privado da evidência e finaliza a versão e a associação ao registo/auditoria na mesma transacção.
- Os consumidores de leitura mantêm o contrato existente: só encontram metadados após finalização limpa e o download continua sujeito às policies Storage específicas de Inspect.
- Esta alteração está apenas no repositório. A migration não foi aplicada e a Edge Function não foi publicada na Supabase oficial. A validação CI/pgTAP desta alteração está pendente.


## 2.8 Lex — integração local da quarentena antimalware (20/12/2026)

- O upload de documentos dos processos Lex passou a usar a Edge Function `upload-lex-document` e o helper antimalware partilhado, que comunica com o gateway privado `/v1/scan` protegido por Cloudflare Access.
- Os bytes são recebidos em `fkt-vault-quarantine`; a promoção para o bucket privado `documentos` e a criação do registo `juridico_documentos` só ocorrem após resultado `clean`.
- A migration `20261220230000_fkt_vault_lex_document_quarantine.sql` cria o contexto privado de upload, valida workspace/processo e módulo `juridico`, e bloqueia inserção directa autenticada dos metadados e dos objectos Lex.
- O hook `useUploadDocumento` passou a invocar a Edge Function. Os restantes fluxos de leitura mantêm os paths existentes.
- A implementação está apenas no repositório. A migration não foi aplicada e a Edge Function não foi publicada na Supabase oficial. A validação CI/pgTAP está em curso.


## 2.9 Fleet — contrato documental tipado (23/12/2026)

A integração documental da Frota usa exclusivamente o FKT Cofre como proprietário da identidade, versões, bytes, análise de segurança e histórico documental. O Fleet mantém apenas as relações entre documentos e registos operacionais. Não existe actualmente uma ligação física Fleet–Cofre nem um fluxo documental Fleet operacional.

### Alvos documentais Fleet

| Alvo | Utilização documental | Limite |
|---|---|---|
| fleet_assets | Documentos do activo: certificado, seguro, inspecção, ficha técnica e evidência associada | Categoria e validade são metadados/requisitos; não presumir prazos legais universais. |
| fleet_assignments | Documentos relativos à afectação concreta e ao respectivo período | Não expor documentos de outras afectações. |
| core_entities (pessoa ligada à afectação) | Documentos pessoais estritamente necessários e autorizados | A relação membro↔entidade pessoal exige associação explícita; não inferir por nome/email. |
| fleet_contracts / fleet_contract_versions | Contrato assinado e anexos da versão contratual correspondente | A versão Fleet conserva termos e vigência; os bytes e versões pertencem ao Cofre. |
| fleet_events | Fotografias, facturas, relatórios e evidência de avaria, sinistro, abastecimento ou outro evento | O valor do evento não é um movimento financeiro. |
| fleet_maintenance_plans | Orçamentos, ordens, relatórios e comprovativos de manutenção | A tarefa Core associada não substitui a evidência documental. |
| fleet_import_batches (quando existir ingestão persistente) | Ficheiro original que deu origem ao lote, com proveniência e fingerprint | Não anexar CSVs temporários do browser como se fossem originais arquivados. |

### Persistência da associação

A primeira implementação deverá usar uma relação Fleet tipada, por exemplo private.fkt_fleet_document_links, com workspace_id, document_id, actor e timestamps, e exactamente um alvo por linha. Os alvos previstos são colunas FK explícitas para activo, afectação, contrato, versão contratual, evento ou plano de manutenção; pessoa e lote só entram quando os respectivos contratos de autorização/ingestão estiverem implementados. Cada FK inclui workspace_id e aponta para uma chave única composta do destino. Uma constraint impõe exactamente um alvo não nulo. Não usar target_type/target_id polimórfico sem FK nem permitir referências órfãs.

A relação documental é independente da origem indicada em private.fkt_documents.source_*. A proveniência descreve a origem de criação; a relação tipada descreve todos os contextos a que o mesmo documento foi associado. Um documento pode estar ligado a vários contextos sem duplicar identidade, versões ou objectos Storage. Desassociar remove apenas a relação, nunca os bytes ou as restantes ligações.

A tabela proposta não existe ainda. Este desenho não autoriza DDL: antes da migration é necessário confirmar as chaves compostas de todos os alvos, fechar a matriz de autorização por operação e concluir os gates de upload, leitura, preview, download e scanner do Cofre (#568–#573).

### Autorização obrigatória

Cada operação documental valida cumulativamente:
1. Sessão autenticada e workspace correcto.
2. Entitlement activo de Fleet.
3. Capacidade Fleet adequada e autorização específica sobre o registo alvo.
4. Autorização documental Core e estado terminal clean da versão.
5. Relação tipada no mesmo workspace; IDs fornecidos pelo browser nunca constituem prova de autorização.

Owner pode gerir as associações documentais Fleet do workspace. Editor só pode anexar, consultar ou remover quando a capacidade/operação lhe tiver sido concedida pelo Owner. Viewer não recebe acesso documental geral: apenas documentos explicitamente ligados à sua pessoa/afectação e, quando autorizado pelo Owner, à viatura que lhe está actualmente atribuída. Não recebe documentos de outros condutores, contratos, fontes, importações ou documentos gerais da frota. A autorização Viewer é resolvida no servidor com a associação explícita membro↔entidade pessoal e a afectação activa; a interface não é um controlo de segurança.

A leitura/download revalida sempre a autorização actual e o estado antimalware. pending, scanning, infected, unsupported ou error nunca são acessíveis. Não expor paths Storage nem URLs assinados persistentes. Upload, preview, download e exportação passam pelos serviços Core aprovados; Fleet não cria buckets, Edge Functions ou políticas Storage paralelas.

### Sequência de entrega

1. Fechar scanner e gates de leitura/download do Cofre.
2. Implementar e testar a relação tipada e operações server-side, com RLS/constraints de workspace e auditoria append-only.
3. Integrar painéis de documentos nos detalhes de activo, afectação, contrato/versão, evento e manutenção.
4. Integrar o ficheiro original do pipeline de importação quando este existir.
5. Validar Owner/Editor/Viewer, revogação, cross-workspace, documento associado a vários alvos, desassociação sem eliminação e bloqueio de versões não limpas.

**Estado:** contrato documental Fleet especificado; nenhuma tabela de associação, UI de documentos Fleet, upload ou download Fleet foi implementado ou activado nesta etapa.


## 2.10 Fleet — pré-validação das chaves de integridade (24/12/2026)

Leitura directa das migrations existentes confirmou que nem todos os alvos propostos têm hoje uma chave única composta (id, workspace_id), necessária para uma FK documental que prove o isolamento entre workspaces:

| Alvo | Estado confirmado nas migrations | Consequência |
|---|---|---|
| fleet_assets | UNIQUE(id, workspace_id) | Pode suportar FK composta. |
| fleet_assignments | UNIQUE(id, workspace_id) | Pode suportar FK composta. |
| fleet_contracts | UNIQUE(id, workspace_id) | Pode suportar FK composta. |
| fleet_events | UNIQUE(id, workspace_id) | Pode suportar FK composta. |
| core_entities | UNIQUE(id, workspace_id) | Pode suportar FK composta, mas a associação pessoal Viewer continua por implementar. |
| fleet_contract_versions | Não tem UNIQUE(id, workspace_id); tem PK(id) e UNIQUE(contract_id, version_number) | Antes de ser alvo documental, adicionar chave composta numa migration futura, depois do gate. |
| fleet_maintenance_plans | Não declara UNIQUE(id, workspace_id); tem PK(id) e FK composta do activo | Antes de ser alvo documental, adicionar chave composta numa migration futura, depois do gate. |
| fleet_import_batches | Pipeline persistente e contrato de ingestão ainda não concluídos | Excluir da primeira versão da relação documental. |

O Cofre já declara UNIQUE(id, workspace_id) em fkt_documents e fkt_document_versions. Assim, a futura tabela de ligações pode referenciar documento e versão com integridade composta; a ligação deve apontar para documento, não para uma versão isolada, salvo necessidade funcional posterior.

**Ajuste obrigatório ao plano:** a primeira migration Fleet–Cofre não pode declarar FKs para versões contratuais nem planos de manutenção até acrescentar as respectivas chaves compostas. A tabela de ligações deve começar apenas com alvos cuja chave composta esteja comprovada, ou incluir as constraints adicionais na mesma migration após confirmar a ausência de duplicados e a compatibilidade. Não criar ainda a migration: os gates antimalware/leitura/download continuam pendentes.

Esta validação foi feita por leitura das migrations na main; não é uma consulta à Supabase remota e não prova que o schema remoto coincide com a branch. Não houve DDL, alteração de dados ou teste remoto.


## 2.11 Cofre — primeira operação de leitura autenticada (24/12/2026)

Foi acrescentada uma primeira fronteira de leitura server-side, limitada ao Owner do workspace:

- `fkt_vault_list_owner_documents` devolve metadados e versões `clean` ao Owner ou Administrador Global; não devolve bucket nem path.
- `fkt_vault_resolve_owner_download` confirma novamente acesso Owner/Administrador Global, workspace, documento não arquivado e versão `clean`; rejeita explicitamente o bucket de quarentena e exige que o bucket de destino esteja marcado como privado. O path só é devolvido à função server-side.
- `fkt_vault_record_owner_download` regista o evento apenas depois de a Edge Function obter o objecto com sucesso, para o actor Owner ou Administrador Global autorizado.
- A Edge Function `fkt-vault-read` autentica a sessão, verifica o estado da conta e usa service role apenas no servidor. A descarga é transmitida como anexo, sem URL assinada ou path exposto ao browser, com `no-store` e `nosniff`.
- Os três RPCs só podem ser invocados por `service_role`; a autorização do Owner ou do Administrador Global é repetida dentro das funções SQL. Editors e Viewers continuam sem acesso através desta primeira operação.

A migration e a Edge Function estão apenas no repositório. Não foram aplicadas migrations, publicadas Edge Functions, alterados secrets ou configurados recursos externos. Esta entrega ainda não prova execução dos testes pgTAP/CI, integração em runtime, cobertura de preview/exportação/processamento interno, nem validação E2E. Não activar o Cofre enquanto os gates do scanner e da leitura completa não estiverem comprovados.


## 2.12 Cofre — primeira superfície de utilização no Core (24/12/2026)

- A rota autenticada `/cofre` e a entrada **Cofre** na secção Informação do Core passam a expor a operação de leitura Owner-only.
- A página invoca `fkt-vault-read` para listar metadados. A descarga usa `fetch` autenticado com o Bearer da sessão e recebe o corpo como Blob; não depende de opções não suportadas pelo `FunctionsClient` nem expõe bucket/path ao browser.
- A listagem considera exclusivamente a versão mais recente de cada documento. Se a versão mais recente estiver pendente, em análise, infectada, não suportada ou em erro, o documento não aparece; não há fallback silencioso para uma versão antiga limpa.
- Editors e Viewers recebem uma indicação de indisponibilidade, não uma listagem parcial nem acesso directo ao Storage.

Esta superfície está no código da `main`, mas a Edge Function e a migration ainda não foram publicadas/aplicadas. A validação CI e pgTAP foi accionada e estava em fila no último ponto de consulta. O estado Vercel `build-rate-limit` é independente e não confirma o build da aplicação. O Cofre continua bloqueado até à validação automatizada, configuração scanner, cobertura de leitura/preview/exportação e E2E.


## 2.13 Revalidação da fronteira de leitura — 24/12/2026

A revisão da primeira leitura Owner-only identificou que a listagem já escolhia a versão mais recente, mas o RPC de descarga aceitava uma versão antiga se o respectivo ID fosse chamado directamente. A migration foi endurecida:

- A listagem só devolve a versão mais recente quando está `clean`, fora do bucket de quarentena e num bucket Storage privado.
- O resolver de download exige que o `version_id` pedido seja exactamente a versão de maior `version_number` do documento, além de repetir o estado `clean`, workspace, Owner, não arquivado e bucket privado.
- A RPC de auditoria repete a mesma condição, impedindo registar como download válido uma versão antiga ou entretanto substituída.
- Foram acrescentados três testes pgTAP estruturais para estes limites.

Commits: `1908ca5e` e `33f0e2ba`. A CI e a reconstrução de base de dados foram accionadas para estes commits; os resultados ainda estavam em execução na última consulta. Nenhuma migration remota foi aplicada e nenhuma Edge Function foi publicada.

## 2.14 Decisões funcionais aprovadas — 24/12/2026

As decisões seguintes foram confirmadas pelo responsável do produto e complementam os contratos técnicos anteriores. São requisitos funcionais; a sua aprovação não prova implementação.

1. **Repositório central:** o FKT Cofre é o repositório documental transversal do FKT Core. Cada documento tem uma única identidade e armazenamento; pode ser consultado no Cofre e nos contextos das aplicações a que está associado, sem duplicação.
2. **Documentos gerados:** todos os documentos gerados pelos módulos FKT são armazenados automaticamente no Cofre, identificando o módulo de origem.
3. **Documentos importados:** ficheiros carregados pelo utilizador também ficam no Cofre e podem ser associados a módulos, entidades, projectos ou assuntos, sem duplicar o documento.
4. **Proveniência:** conservar a origem do documento e, quando aplicável, o módulo, entidade, projecto ou assunto associado, autor e data de criação.
5. **Desactivação de módulos:** desactivar um módulo não elimina documentos. O proprietário mantém o acesso autorizado pelo Cofre; a reactivação recupera o acesso contextual no módulo.
6. **Eliminação:** eliminar ou desassociar um documento num módulo não o elimina do Cofre. A eliminação definitiva é centralizada no Cofre, por utilizador autorizado, com auditoria e respeito pelas obrigações legais de conservação.
7. **Versionamento:** nunca sobrescrever versões anteriores. Cada actualização cria uma nova versão; autor, data e origem ficam registados. As versões anteriores podem ser consultadas e descarregadas; os contextos apresentam a versão actual.
8. **Formatos:** aceitar PDF, documentos Office, imagens/fotografias, folhas de cálculo, texto e documentos gerados pelas aplicações FKT. Outros formatos ficam sujeitos a validação. Ficheiros executáveis ou potencialmente perigosos não são executados nem disponibilizados para abertura directa.
9. **Partilha:** suportar acesso privado, interno ao workspace e externo através de ligação temporária, protegida e revogável, quando permitido. A partilha externa não torna o documento permanentemente público.
10. **Auditoria:** registar carregamentos, consultas, descarregamentos, partilhas e destinatários, alterações e novas versões, eliminações e tentativas de eliminação, com actor, data e hora. Utilizadores comuns não podem alterar os registos.
11. **Recuperação:** documentos eliminados passam por uma área temporária de recuperação. Só utilizadores autorizados podem restaurar. A eliminação definitiva respeita obrigações legais; a restauração preserva versões e auditoria.
12. **Pesquisa:** permitir pesquisa por nome/título, tipo, data de criação, autor, aplicação de origem, entidade, projecto, assunto e palavras-chave, com filtros combináveis e resultados limitados às permissões do utilizador.
13. **Capacidade:** armazenamento centralizado por workspace, sem duplicação. Limites por ficheiro configuráveis pelo Administrador Global, monitorização da capacidade e avisos de aproximação ao limite. Não eliminar documentos automaticamente por falta de espaço.
14. **Integridade:** cada ficheiro tem uma impressão digital SHA-256; recalcular para cada nova versão. Usar o hash para verificar integridade e identificar ficheiros idênticos.
15. **Backups:** cópias automáticas diárias, independentes do armazenamento principal, encriptadas e com retenção configurável; realizar testes periódicos de recuperação e registar operações de backup/restauro. Backups não substituem versionamento nem auditoria.
16. **Integração Core:** os módulos utilizam o serviço documental central do Core; não mantêm um arquivo documental independente nem um segundo ciclo de vida documental. As relações e autorizações específicas de cada domínio são preservadas.

**Estado:** decisões funcionais aprovadas. A implementação, cobertura de todos os módulos e validação operacional continuam sujeitas a verificação no código, testes e ambiente remoto. Não marcar requisitos como concluídos apenas por constarem desta especificação.


## Implementação — histórico de versões no Cofre (24/12/2026)

- [x] A listagem do Cofre passa a apresentar todas as versões com estado `clean`, desde que a versão actual do documento também esteja `clean`.
- [x] O Owner pode descarregar qualquer versão histórica limpa; a resolução continua a validar workspace, titularidade, documento não arquivado, bucket privado e exclusão da quarentena.
- [x] Cada download histórico gera o evento `document_downloaded` associado à versão efectivamente descarregada.
- [x] A interface agrupa as versões por documento e disponibiliza a descarga individual.
- [x] Testes pgTAP actualizados para verificar que a resolução e a auditoria já não impõem a restrição à versão mais recente.
- [ ] CI e Supabase Database Tests desta alteração ainda em execução no momento do registo.
- [ ] Esta alteração é código/migration versionada; não foi aplicada à Supabase remota nem publicada a Edge Function.
- [ ] O acesso continua limitado ao Owner. Partilha, pesquisa transversal, recuperação/eliminações, integração integral de todos os consumidores, scanner real e backups/restauro continuam sujeitos aos respectivos critérios e validações.

Commits na `main`: `e0fbf9f` (migration), `9328d7d` (testes), `848633c` (interface).


## 2.5 Lex — contrato observado no código (28/12/2026)

- O cliente `useUploadDocumento` invoca `upload-lex-document`; não faz upload directo para Storage nem insere metadados directamente.
- A Edge Function valida JWT e estado de acesso à conta, exige multipart, limita o ficheiro a 20 MiB, valida categoria/data/metadados e confirma autorização através de `fkt_vault_can_upload_lex_document`.
- O conteúdo é validado por assinatura PDF/JPEG/PNG e MIME declarado, recebe SHA-256, entra no bucket privado `fkt-vault-quarantine` e é registado por RPC. A promoção para `documentos` só ocorre quando o scanner devolve `clean`; configuração ausente do gateway/Access devolve HTTP 503 antes de aceitar o ficheiro.
- O cliente só considera o upload concluído quando recebe ID e `security_status === 'clean'`.
- A leitura em `FIRACSections.tsx` usa `openPrivateStorageFile('documentos', ficheiro_url)`, com sessão actual e políticas Storage; não cria URL assinada reutilizável. Não foi confirmado nesta passagem um download por Edge Function comum para Lex.
- Não foram executados uploads/downloads autenticados nesta reconciliação. O código descreve o contrato implementado, não prova que o pipeline remoto esteja operacional.


## 2.6 Dossiers antigos — carregamento, leitura e remoção (28/12/2026)

- O carregamento com ficheiro é feito por `upload-dossier-document`; a criação de registos sem ficheiro continua a inserir apenas metadados através do cliente.
- A leitura de ficheiros usa `openPrivateStorageFile`, que descarrega com a sessão autenticada actual. A autorização é reavaliada pelas políticas RLS; não é criada nem guardada uma ligação assinada reutilizável.
- A remoção no cliente invoca `delete-dossier-document`; deixou de executar remoção do objecto ou eliminação do registo directamente. A função valida a sessão, o acesso à conta e a titularidade do dossier através do cliente autenticado/RLS, e só depois utiliza o cliente administrativo para remover o objecto e o registo.
- A função de remoção está no repositório, mas não foi confirmada como publicada na Supabase oficial nem testada com sessão real. O código do cliente já depende dela; a remoção não deve ser considerada operacional até essa publicação e validação.
- Não existe política global de retenção/purga física aprovada para este percurso. A remoção explícita do documento não permite inferir uma regra geral de retenção.


## 2.7 Inspect — distinção entre anexos de auditoria e relatório PDF (28/12/2026)

- Os anexos de evidência de auditoria e o relatório PDF da submissão são dois percursos diferentes.
- Os anexos continuam sujeitos à política Storage da atribuição activa; não foi confirmado um endpoint de servidor dedicado para descarregar estes anexos.
- O relatório PDF é descarregado através de `download-inspect-audit-report`, invocado por pedido HTTP autenticado em `InspectAudits.tsx`. A função volta a validar a sessão e a autorização da submissão, verifica dimensão e SHA-256 e transmite o ficheiro sem URL reutilizável.
- A existência da função ACTIVE não demonstra, por si só, a validação do percurso no navegador com utilizadores reais nem a revogação efectiva após alteração de atribuição. Esses testes continuam pendentes.


## 2.8 Cofre — consulta e descarga comuns (28/12/2026)

- A página `CoreVaultPage.tsx` só apresenta a consulta a utilizadores com papel Owner; Editors e Viewers recebem uma mensagem de acesso ainda não disponibilizado.
- A listagem invoca `fkt-vault-read` com a acção `list`; a função autentica a sessão, confirma o estado de acesso à conta e chama `fkt_vault_list_owner_documents`.
- A descarga invoca a mesma função com a acção `download`. O servidor volta a resolver a autorização para actor, espaço de trabalho, documento e versão; descarrega o objecto, confirma dimensão e SHA-256 contra o registo e o hash da análise, regista a descarga e só então transmite os bytes.
- O cliente não recebe URL Storage assinada reutilizável. O código aplica `private, no-store` na resposta.
- Este contrato está implementado para a consulta do Cofre por Owner. Não demonstra ainda integração de leitura de todos os documentos dos módulos nem acesso de Editor/Viewer. Não foram executados nesta passagem testes autenticados ou de revogação.


## 2.9 Finanças e Suporte — contratos de carregamento (28/12/2026)

- **Finanças:** `upload-finance-document` preserva o vínculo obrigatório a exactamente um registo financeiro, compromisso ou movimento. O preflight de autorização é feito por `fkt_vault_can_upload_finance_document`; o ficheiro passa por quarentena, cálculo SHA-256, registo de versão e análise antimalware. Só o resultado `clean` permite promoção para `fkt-finance-documents`. A configuração ausente do scanner bloqueia o pedido com HTTP 503.
- **Suporte:** `upload-support-attachment` limita o anexo ao ticket criado pelo utilizador autenticado, valida o conteúdo real e o tipo declarado, e usa quarentena e análise antes de promover para `fkt-support-attachments` e criar metadados com informação de integridade. A configuração ausente do scanner bloqueia o pedido com HTTP 503.
- Estes contratos de carregamento não demonstram por si só a leitura, pré-visualização, remoção, retenção ou purga. A leitura de Suporte está documentada como limitada ao uploader ou Administrador Global; a retenção e purga continuam por definir. Não foi executado teste autenticado nesta reconciliação.


## 2.10 Obras e Vistoria — carregamento e leitura (28/12/2026)

- **Documentos de Obras:** o carregamento é encaminhado por `upload-works-document`. A função confirma a sessão, o acesso à conta, a obra e a autorização para criar ou acrescentar uma versão; coloca o ficheiro em quarentena, valida o formato e limites e só conclui a promoção após análise limpa. O documento mantém a identidade e as versões nas tabelas Works existentes.
- **Fotografias de Obras:** `upload-works-photo` usa o serviço documental para estados de segurança e integridade, mas preserva o contexto específico de visita, ocorrência ou acção, bem como captura, localização e idempotência quando fornecidas. A leitura usa `download-works-photo`, com nova validação de sessão e autorização antes de transmitir os bytes.
- **Evidência de Vistoria:** `upload-perito-evidence` valida a autorização da observação, aceita JPEG/PNG/WebP/PDF até 10 MiB, calcula SHA-256, regista a versão em quarentena e só promove após resultado `clean`. A consulta dos metadados é filtrada por workspace/observações; a abertura dos ficheiros nos ecrãs Campo e Escritório usa `openPrivateStorageFile`, com sessão actual e RLS.
- O helper `openPrivateStorageFile` usa `storage.download` com a sessão autenticada, não emite URL assinada reutilizável e revoga o URL de objecto local ao sair da página. A política Storage é avaliada no pedido; isto não substitui testes de revogação com sessões reais.
- Não foi identificado nos componentes consultados um percurso dedicado de remoção para evidência Perito. Não assumir que apagar metadados ou desligar a relação elimina com segurança os bytes.
- **Remoção Obras:** `works_remove_photo` marca a fotografia como removida, regista autor, data e motivo, mas não elimina o objecto Storage. A policy de leitura exclui `removed_at IS NOT NULL`. Para `obras-documentos`, a policy `DELETE` identificada limita-se a objectos órfãos sem versão referenciada; não define purga automática nem retenção. Anexos de acção não têm eliminação directa autenticada identificada.
- Não foram executados nesta passagem testes autenticados de carregamento, leitura, isolamento entre workspaces, revogação ou eliminação, nem confirmada a aplicação remota das migrations de limpeza Perito.


## 2.11 Finanças, Suporte e Jurídico — remoção e retenção (28/12/2026)

- **Finanças — `fkt-finance-documents`:** a policy `fkt_finance_documents_cleanup` permite a um membro com capacidade `manage_documents` eliminar objectos que já não tenham linha correspondente em `public.finance_documents`. Não elimina documentos referenciados nem define uma rotina automática de purga. As chaves estrangeiras de `finance_documents` para movimentos/itens usam `ON DELETE CASCADE`: a remoção do registo pai pode eliminar metadados, mas não apaga por si só o objecto Storage. O objecto passa então a poder ser elegível para a policy de limpeza, não sendo essa elegibilidade uma purga automática.
- **Suporte — `fkt-support-attachments`:** a tabela `fkt_support_attachments` tem chave estrangeira para o ticket com `ON DELETE CASCADE`, mas a migration consultada não define policy Storage `DELETE` nem função dedicada de remoção. A cascata pode apagar os metadados sem apagar os bytes. Não foi identificada rotina automática de purga ou prazo de retenção.
- **Jurídico (Lex) — bucket `documentos`:** a policy `fkt_lex_documents_workspace_delete` permite a eliminação física do objecto por membro com escrita no workspace, enquanto o módulo Jurídico está activo e o processo continua existente. A tabela `juridico_documentos` tem policy de eliminação correspondente. Isto não prova que o cliente execute uma sequência coordenada de remoção de metadados, versão no Cofre e objecto Storage, nem define retenção ou purga automática. Os documentos pessoais legados usam um percurso distinto e não devem ser confundidos com Lex.
- **Quarentena:** os fluxos Finanças, Suporte e Lex tentam remover o objecto temporário após promoção ou bloqueio; são limpezas do percurso de carregamento, não uma rotina de reconciliação de objectos abandonados. Falhas nessa limpeza podem deixar objectos órfãos.
- Não foram executados nesta passagem testes autenticados de remoção, cascata, isolamento entre workspaces ou purga. A presença das migrations no repositório não comprova a sua aplicação na base remota.

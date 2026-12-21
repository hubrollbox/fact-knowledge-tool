# FKT Perito — modelo de dados lógico e contrato de segurança

**Estado actualizado em 18/12/2026:** Fases 1–3 integradas na `main`; as migrações Perito de fundação, RLS, RPCs, Storage, participantes, relatórios e rectificações/adendas foram confirmadas no histórico da única BD Supabase FKT na reconciliação read-only de 03/12/2026. CI e Supabase Database Tests pós-merge passaram nas integrações relevantes. Isto não substitui validação funcional autenticada em browser. Não executar novamente nem reaplicar estas migrações.  
**Âmbito:** vistoria e inspecção técnica imobiliária.

## 1. Unidade central e relações

A unidade central é o **processo pericial**. Um processo identifica o encargo, o cliente, o imóvel e o objecto do trabalho. Um imóvel pode surgir em vários processos; um processo pode conter várias vistorias; cada vistoria organiza observações por zonas e elementos.

```text
Workspace
  └── Processo
       ├── Cliente / intervenientes
       ├── Imóvel
       ├── Vistorias
       │    └── Zonas / elementos
       │         └── Observações
       │              ├── Evidências
       │              ├── Medições
       │              └── Entradas de análise
       └── Relatórios
            └── Versões emitidas
```

## 2. Entidades propostas

| Entidade | Responsabilidade | Campos essenciais (proposta) |
|---|---|---|
| perito_cases | Processo/encargo | id, workspace_id, reference, title, status, scope, received_at, due_at, created_by |
| perito_parties | Clientes e intervenientes | id, workspace_id, party_type, display_name, legal_name, email, phone |
| perito_case_parties | Relação e papel no processo | workspace_id, case_id, party_id, role |
| perito_properties | Imóvel inspeccionado | id, workspace_id, address, postal_code, locality, property_type, description |
| perito_case_properties | Relação processo/imóvel | workspace_id, case_id, property_id, is_primary |
| perito_inspections | Sessão de vistoria | id, workspace_id, case_id, scheduled_at, performed_at, lead_technician_id, status, methodology, limitations |
| perito_inspection_areas | Divisão, zona ou elemento | id, workspace_id, inspection_id, parent_area_id, name, area_type, description |
| perito_observations | Observação factual | id, workspace_id, inspection_id, area_id, title, description, anomaly_type, severity, observed_at, created_by |
| perito_evidence | Fotografia/documento | id, workspace_id, observation_id, storage_bucket, storage_path, media_type, caption, captured_at, uploaded_by, checksum |
| perito_measurements | Medição contextualizada | id, workspace_id, observation_id, metric, value, unit, method, instrument, measured_at, recorded_by |
| perito_analysis_entries | Hipóteses, análise, conclusões e recomendações | id, workspace_id, observation_id, entry_type, content, rationale, limitations, author_id, created_at |
| perito_reports | Documento lógico do relatório | id, workspace_id, case_id, title, status, current_version_id |
| perito_report_versions | Snapshot imutável | id, workspace_id, report_id, version_number, content_snapshot, storage_path, issued_at, issued_by, checksum |

Os nomes e campos são uma proposta. Antes do DDL, comparar com os tipos comuns já existentes no FKT para evitar duplicação de utilizadores, membros, ficheiros e auditoria.

## 3. Regras de integridade

1. Todas as tabelas operacionais incluem workspace_id NOT NULL.
2. Relações usam chaves estrangeiras compostas que incluem workspace_id, impedindo referências cruzadas entre workspaces.
3. reference é única dentro do workspace.
4. Um processo pode ter vários imóveis; a interface identifica o imóvel principal.
5. Observações pertencem a uma vistoria e, opcionalmente, a uma zona/elemento dessa vistoria.
6. Evidências e medições pertencem à observação; não são anexos sem contexto.
7. entry_type fica limitado a hypothesis, analysis, conclusion e recommendation. A observação factual reside em perito_observations.
8. Versões emitidas não são actualizadas nem eliminadas; nova emissão cria nova versão.
9. Eliminações de processos com relatórios emitidos ou evidências são restringidas; preferir arquivo/estado.
10. Estados e tipos são controlados por constraints e transições validadas no servidor.

## 4. Evidência e armazenamento

- Definir bucket privado próprio ou política equivalente; não assumir que um bucket genérico permite acesso.
- A autorização de Storage valida pertença ao workspace e ligação do objecto à entidade autorizada.
- Guardar metadados mínimos e checksum; o nome original não é identificador.
- Bloquear a remoção de evidência referenciada por relatório emitido ou registar evento auditável.
- Fotografias podem conter dados pessoais, moradas e bens; acesso limitado a intervenientes autorizados.

## 5. RLS e autorização

| Operação | Owner do workspace | Editor | Viewer |
|---|---:|---:|---:|
| Consultar processos e relatórios | Sim | Sim | Sim |
| Criar/editar processos e vistorias | Sim | Sim | Não |
| Adicionar observações, evidências e medições | Sim | Sim | Não |
| Rever e preparar relatório | Sim | Sim, se autorizado | Não |
| Emitir/fechar relatório | Sim | Por permissão explícita | Não |
| Gerir membros e permissões | Regras Core existentes | Não | Não |

A matriz é inicial e deve ser confrontada com os papéis reais do FKT. Reutilizar helpers privados de autorização existentes quando adequados.

- RLS activa em todas as tabelas expostas.
- Políticas para authenticated com predicado de workspace e papel; autenticação não é autorização.
- INSERT valida workspace_id; UPDATE inclui USING e WITH CHECK.
- Não usar user_metadata para autorizar.
- Não criar funções SECURITY DEFINER públicas para contornar RLS.
- Testar acesso entre dois workspaces e utilizadores owner/editor/viewer.

## 6. Auditoria e integridade documental

Antes de escolher entre log próprio e auditoria comum do Core, verificar a cobertura e imutabilidade do mecanismo existente. O relatório emitido guarda um snapshot exacto dos dados apresentados e a versão do template utilizada. Alterações posteriores nos dados de origem não modificam retroactivamente o documento emitido.

## 7. MVP recomendado

**Fase 1:** processos, imóveis, vistorias, zonas, observações, evidências e relatório versionado simples.

**Fase 2:** medições estruturadas, entradas de análise, revisão por segundo utilizador e recomendações.

**Fase 3:** modelos configuráveis, assinatura/integração externa e trabalho offline, após validação do piloto.

Não começar por IA, videoperitagem, despacho automático ou avaliação de valor de mercado. Primeiro provar que o fluxo básico produz relatórios melhores e rastreáveis.

## 8. Critérios técnicos antes de piloto

- Migrações aditivas; não alterar tabelas Dev legadas para lhes dar significado pericial.
- Testes pgTAP para constraints, chaves compostas, RLS, Storage e transições.
- Testes de UI para criar processo, imóvel, vistoria, observação, evidência e versão de relatório.
- Teste negativo: utilizador do workspace A não lê nem altera registos ou ficheiros do workspace B.
- Teste de imutabilidade: nova versão preserva a versão anteriormente emitida.
- Seed de demonstração separado por workspace, sem dados pessoais reais.


## 9. Implementação — Fase 1 (02/12/2026)

Ficheiros criados na PR #388:
- `supabase/migrations/20261202130000_fkt_perito_foundation_phase1.sql`
- `supabase/tests/fkt_perito_foundation_phase1.test.sql`

A primeira migração cria apenas:
- processos (`perito_cases`);
- imóveis (`perito_properties`);
- relação processo/imóvel (`perito_case_properties`);
- vistorias (`perito_inspections`).

Inclui unicidade da referência por workspace, chaves estrangeiras compostas com `workspace_id`, estados controlados, índices e limite a um imóvel principal por processo.

**Segurança nesta fase:** RLS activa e privilégios revogados para `PUBLIC`, `anon` e `authenticated`. Não existem policies nem acesso pela API. `service_role` mantém privilégios para operações administrativas controladas. Não foi criado bucket Storage, não foi aberta a activação do módulo e não foram alteradas RPCs Core.

**Limitações conhecidas:** ainda não há tabelas de zonas, observações, evidências, medições ou relatórios. A autoria e os campos de actualização ainda carecem de triggers server-side. O tipo TypeScript gerado do Supabase só deve ser actualizado depois da migração ser validada contra a base de dados local.

**Validação pendente:** executar `supabase db reset` e `supabase test db` num checkout local com Supabase CLI; confirmar constraints, RLS e ausência de privilégios; rever o comportamento de eliminação do workspace e a política de retenção antes de abrir permissões. Nenhuma migração foi aplicada remotamente.


## 10. Implementação — Fase 2 (02/12/2026)

Ficheiros adicionais na PR #388:
- `supabase/migrations/20261202140000_fkt_perito_foundation_phase2.sql`
- `supabase/tests/fkt_perito_foundation_phase2.test.sql`

A segunda migração acrescenta:
- zonas/elementos da vistoria (`perito_inspection_areas`);
- observações factuais (`perito_observations`);
- metadados de evidência (`perito_evidence`);
- medições (`perito_measurements`);
- hipóteses/análise/conclusões/recomendações (`perito_analysis_entries`);
- relatórios e versões (`perito_reports`, `perito_report_versions`).

As FKs compostas mantêm zonas e observações na mesma vistoria e impedem cruzamentos entre workspaces. Os registos de evidência guardam apenas bucket/caminho e metadados; não foi criado bucket nem política Storage. O estado de emissão exige data e autor. A Fase 3 acrescenta um trigger que bloqueia UPDATE e DELETE de versões já emitidas; a validação efectiva continua pendente.

Tal como na Fase 1, todas as tabelas novas têm RLS activa e privilégios revogados para `PUBLIC`, `anon` e `authenticated`. Não há policies nem acesso pela API.

**Validação pendente:** migrações e pgTAP ainda não executados. Antes de abrir acesso, implementar triggers server-side de autoria/actualização, imutabilidade de versões emitidas, políticas RLS e GRANT mínimos, Storage privado e testes de dois workspaces. A migração não foi aplicada remotamente.


## 11. Implementação — Fase 3 (02/12/2026)

Ficheiros adicionais na PR #388:
- `supabase/migrations/20261202150000_fkt_perito_report_immutability.sql`
- `supabase/tests/fkt_perito_report_immutability.test.sql`

A Fase 3 instala um trigger `BEFORE UPDATE OR DELETE` em `perito_report_versions`. Uma versão cujo estado anterior seja `issued` não pode ser alterada nem eliminada. A função não usa privilégios de definidor.

**Consequência intencional:** a eliminação em cascata de um workspace que contenha versões emitidas também será bloqueada. A retenção deve ser tratada por arquivo/desactivação e por um procedimento administrativo controlado, não por eliminação física automática.

**Limites:** o trigger protege versões já emitidas; não substitui uma política completa de auditoria, assinatura digital, retenção legal ou controlo da emissão. A emissão continua sem RPC transaccional própria. O teste pgTAP verifica a existência da função, o evento `BEFORE ROW` para `UPDATE` e `DELETE`, a ausência de `SECURITY DEFINER`, a revogação de execução para `anon`/`authenticated` e o `search_path` fixo. Ainda não prova o bloqueio com uma versão emitida real. Migrações e testes não executados.


## 12. Implementação — Fase 4: leitura por workspace (02/12/2026)

Ficheiros na branch `feat/fkt-perito-workspace-rls`:
- `supabase/migrations/20261202160000_fkt_perito_workspace_rls.sql`
- `supabase/tests/fkt_perito_workspace_rls.test.sql`

A primeira proposta desta fase concedia INSERT e UPDATE directamente às tabelas a owner/admin/editor. A revisão identificou que os predicados de workspace, por si só, não impediam a alteração de campos de autoria nem garantiam transições de estado seguras. Essa concessão foi retirada.

**Contrato actual da fase:**
- SELECT: qualquer membro autenticado do workspace, incluindo viewer, através de `private.workspace_can_read(workspace_id)`.
- INSERT/UPDATE/DELETE: sem privilégios para `authenticated` e sem policies correspondentes.
- anon: sem privilégios.
- RLS: activa nas onze tabelas.
- service_role: os privilégios existentes das migrações de fundação não são alterados.

A escrita só será aberta através de operações server-side específicas, depois de definidas as regras de autoria, validação de campos, transições de estado e emissão transaccional de relatórios. Esta fase é deliberadamente de leitura.

O teste pgTAP foi refeito para verificar os grants mínimos, as onze policies SELECT, ausência de policies de escrita, isolamento entre dois workspaces e bloqueio de INSERT/UPDATE para owner, editor e viewer.

**Validação pendente:** executar a suite completa numa base local limpa com Supabase CLI. Esta PR não foi aplicada à base remota e não activa o módulo Perito.


## 13. Implementação — Fase 5: RPCs de criação controlada (02/12/2026)

Ficheiros adicionais na PR #389:
- `supabase/migrations/20261202170000_fkt_perito_creation_rpcs.sql`
- `supabase/tests/fkt_perito_creation_rpcs.test.sql`

Foram preparadas três operações:
- `public.perito_create_case`: cria um processo em estado `draft`;
- `public.perito_create_property`: cria um imóvel;
- `public.perito_link_case_property`: associa um imóvel a um processo no mesmo workspace.

As funções públicas são wrappers `SECURITY INVOKER`. A lógica interna fica no schema `private`, com `SECURITY DEFINER`, `search_path` vazio e validação explícita de `auth.uid()`, `private.workspace_can_write(workspace_id)` e módulo `perito` activo. Os campos de autoria e timestamps são sempre definidos no servidor. Os utilizadores autenticados continuam sem privilégios directos de INSERT nas tabelas.

**Bloqueio intencional:** a migração actual do Core ainda não aceita o slug `perito` em `workspace_modules`, e a política de activação não o disponibiliza. Por isso, as RPCs existem mas recusam todas as operações até o módulo ser activado por um mecanismo autorizado. Esta fase não altera a constraint nem abre a activação.

O teste pgTAP verifica a existência das RPCs, o modelo de privilégios, o `search_path`, a recusa de utilizadores fora do workspace e a recusa de criação/associação enquanto o módulo está inactivo.

**Validação pendente:** executar as migrações e a suite completa em Supabase local. Não foram executadas nem aplicadas remotamente.


## 14. Implementação — Fase 6: activação exclusiva pelo Administrador Global (02/12/2026)

Ficheiros adicionais:
- `supabase/migrations/20261202180000_fkt_perito_global_admin_activation.sql`
- `supabase/tests/fkt_perito_global_admin_activation.test.sql`
- actualização de `src/pages/admin/GlobalAdminConsole.tsx`

A constraint de `workspace_modules.module_slug` passa a aceitar `perito`. Isto **não** dá capacidade de activação aos proprietários, administradores ou editores dos workspaces: as políticas existentes de activação comum continuam restritas aos módulos já autorizados.

A activação é feita apenas por `public.fkt_global_admin_activate_perito(workspace_id, note)`. O wrapper é `SECURITY INVOKER`; a operação privada verifica `auth.uid()` e `private.is_fkt_global_admin()`, regista o utilizador que activou, cria o registo de onboarding e escreve um evento numa tabela de auditoria própria. Uma segunda activação é recusada.

A Consola de Administração Global passa a apresentar os workspaces, o estado de activação e o botão de activação, com confirmação explícita. A lista e a operação são servidas por RPCs exclusivas do Administrador Global; não dependem de o administrador ser membro dos workspaces.

O teste pgTAP cobre a constraint, os privilégios, a recusa de utilizador normal, a activação por Administrador Global, o registo de auditoria e a rejeição de activação duplicada.

**Limite importante:** activar o módulo no workspace não significa que o FKT Perito esteja funcional ou pronto para clientes. A experiência continua em preparação, sem rotas operacionais nem emissão de relatórios. Migrações e testes ainda não foram executados; não foi alterada a base remota.


## 15. Implementação — Fase 7: fluxo de vistoria, zonas e observações (02/12/2026)

Ficheiros adicionais:
- `supabase/migrations/20261202190000_fkt_perito_inspection_workflow_rpcs.sql`
- `supabase/tests/fkt_perito_inspection_workflow_rpcs.test.sql`

Foram preparadas três operações de escrita controlada:
- `public.perito_create_inspection`: abre uma vistoria num processo do mesmo workspace;
- `public.perito_create_inspection_area`: regista uma zona, divisão ou elemento dentro da vistoria, admitindo hierarquia de áreas;
- `public.perito_create_observation`: regista uma observação factual, com título, descrição, tipo de anomalia, gravidade e data de observação.

Todas as operações verificam a sessão, a permissão de escrita no workspace e a activação do FKT Perito. Validam também que processo, vistoria e zona pertencem ao mesmo workspace e, quando aplicável, à mesma vistoria. A autoria e as datas de criação são definidas no servidor.

A fase não permite ainda carregar fotografias/documentos, registar medições, editar ou apagar observações, concluir vistorias ou emitir relatórios. Essas operações exigem regras próprias de Storage, integridade e histórico.

Foram acrescentados testes pgTAP para a existência das RPCs, SECURITY INVOKER/DEFINER, privilégios, search_path, ausência de escrita directa e bloqueio enquanto o módulo está inactivo.

**Validação pendente:** os testes ainda não foram executados numa base local limpa. Nenhuma migração foi aplicada à base remota.


## 16. Interface inicial — Fase 8 (02/12/2026)

Foram acrescentadas as primeiras páginas operacionais, ainda dependentes da aplicação prévia das migrações e da activação autorizada do módulo no workspace:
- `/perito`: lista de processos, pesquisa por referência/título/âmbito e criação através de `perito_create_case`;
- `/perito/processo/:id`: detalhe do processo e listagem de vistorias, com criação através de `perito_create_inspection`;
- navegação principal do FKT Perito no `AppLayout`;
- identidade cromática inicial do módulo.

As páginas estão protegidas por `ProtectedRoute module="perito"`, consultam apenas o workspace seleccionado e usam as RPCs de escrita controlada. A interface não permite escrita directa nas tabelas.

**Limitações desta fase:** ainda não há edição do processo, associação de imóvel, gestão de intervenientes, detalhe de vistoria, zonas, observações, fotografias, medições ou relatórios. As vistorias aparecem como registos sem navegação para detalhe. O módulo mantém-se em preparação.

**Validação pendente:** não foi possível executar build, lint ou testes de browser neste ambiente. A existência dos ficheiros e das rotas foi confirmada na branch; não equivale a validação de compilação. Nenhuma migração remota ou activação foi efectuada.


## 17. Interface de vistoria — Fase 9 (02/12/2026)

Foi acrescentada a página `/perito/processo/:id/vistoria/:inspectionId`, protegida pelo módulo Perito e limitada ao workspace activo. A partir do detalhe do processo, cada vistoria abre esta página.

Capacidades incluídas:
- consulta dos dados da vistoria;
- listagem e registo de zonas/divisões/elementos;
- listagem e registo de observações factuais;
- associação opcional da observação a uma zona da mesma vistoria;
- classificação da gravidade e registo opcional do tipo de anomalia;
- separação explícita entre observação factual e análise/conclusão.

As escritas usam exclusivamente as RPCs `perito_create_inspection_area` e `perito_create_observation`; a leitura usa as policies SELECT por workspace. Não foram criadas permissões directas de escrita nas tabelas.

**Limitações:** não há ainda edição/remoção, hierarquia de zonas na interface, anexos/fotografias, medições, análise técnica, transições de estado da vistoria ou relatório. Os registos são apresentados como factos introduzidos pelo utilizador, não como conclusões periciais.

**Validação pendente:** build, lint, testes pgTAP e testes de browser não executados. Não houve migração remota nem activação do módulo.


## 18. Evidências privadas — Fase 10 (02/12/2026)

A Fase 10 prepara armazenamento privado de fotografias e documentos associados a observações.

- Bucket `fkt-perito-evidence`, privado, limite de 10 MiB e MIME declarados permitidos: JPEG, PNG, WebP e PDF.
- Caminho obrigatório: `workspace_id/observation_id/nome-unico.ext`.
- Upload permitido apenas a membros com escrita no workspace, com módulo Perito activo e observação pertencente ao mesmo workspace.
- Leitura Storage limitada a membros do workspace e a objectos já registados em `perito_evidence`.
- Sem políticas de UPDATE ou DELETE dos objectos; não há substituição nem eliminação de evidência nesta fase.
- Registo de metadados exclusivamente por `perito_register_evidence`, que confirma a existência do objecto, a observação, o workspace, o bucket e o tipo declarado. A autoria é obtida no servidor.
- A interface permite carregar JPEG/PNG/WebP/PDF até 10 MiB, calcula SHA-256 no cliente, regista metadados e disponibiliza ligações assinadas de curta duração.

**Limites e riscos residuais:** o MIME é validado pelo valor declarado no upload e pelas regras do bucket; não existe ainda análise do conteúdo binário/antimalware. Se o upload terminar mas o registo RPC falhar, pode ficar um objecto órfão privado, sem ligação visível na aplicação; é necessária rotina administrativa de reconciliação/limpeza antes de produção. Não existe eliminação, substituição ou rotação de evidências.

**Validação pendente:** teste pgTAP criado para bucket, MIME, limite, grants, RPC, políticas Storage e estrutura do caminho. Ainda não foi executado; build/lint/browser tests também pendentes. A migração não foi aplicada à base remota e o módulo não foi activado.


## 19. Medições e análise técnica — Fase 11 (02/12/2026)

A Fase 11 acrescenta registos técnicos ligados a uma observação concreta.

**Medições**
- Parâmetro medido, valor numérico e unidade.
- Método e instrumento opcionais.
- Data/hora da medição.
- Autoria definida no servidor.

**Análise técnica**
- Tipos separados: hipótese, análise, conclusão e recomendação.
- Conteúdo obrigatório, fundamento e limitações opcionais.
- Autoria definida no servidor.
- Cada registo fica ligado à observação no mesmo workspace.

As operações são realizadas por RPCs públicas `SECURITY INVOKER` e funções privadas `SECURITY DEFINER`, com `search_path` vazio, validação de escrita no workspace, módulo activo e pertença da observação. Não há INSERT directo para authenticated.

A interface da vistoria permite consultar e criar medições e registos de análise por observação.

**Limitações:** não há catálogo normalizado de parâmetros/unidades, calibração de instrumentos, validação de intervalos de referência, edição/remoção ou assinatura técnica. A aplicação não valida se o método ou instrumento é adequado ao ensaio. Hipóteses e conclusões continuam a ser declarações do técnico, não inferências automáticas do sistema.

**Validação pendente:** teste pgTAP criado para existência das RPCs, privilégios, SECURITY DEFINER/INVOKER, search_path e restrições de escrita directa. Testes não executados; build/lint/browser tests também pendentes. Sem migração remota, deploy ou activação.


## 20. Imóveis e intervenientes do processo — Fase 12 (02/12/2026)

A página de detalhe do processo passa a apresentar os imóveis associados e os intervenientes identificados.

**Imóveis**
- Reutiliza `perito_properties` e `perito_case_properties` da fundação.
- Permite associar um imóvel já registado no workspace.
- Permite criar um imóvel e associá-lo ao processo numa única RPC/transacção.
- O primeiro imóvel associado é marcado como principal quando ainda não existe outro principal.
- As relações mantêm chaves compostas com `workspace_id`.

**Intervenientes**
- Nova tabela `perito_case_participants`, ligada ao processo e ao workspace.
- Guarda nome/denominação, qualidade no processo, organização, email, telefone e notas opcionais.
- Os intervenientes são registos de contexto do processo; não são utilizadores, membros nem permissões de acesso à plataforma.
- SELECT limitado a membros do workspace; sem INSERT/UPDATE/DELETE directos.
- Criação por RPC controlada, com verificação de sessão, escrita no workspace, módulo activo e processo no mesmo workspace. A autoria é definida no servidor.

**Minimização de dados:** email e telefone são opcionais. Não devem ser recolhidos dados pessoais que não sejam necessários ao processo. A fase ainda não define prazos de conservação, direitos de acesso/correcção ou eliminação; esses aspectos exigem política de retenção e auditoria antes de produção.

**Validação pendente:** teste pgTAP cobre RLS, privilégios, policy workspace, RPC de intervenientes e RPC atómica de imóvel. Não executado. Build, lint e testes de browser também pendentes. Sem migração remota, deploy ou activação.


## 21. Ciclo de vida dos relatórios — Fase 13

Migração: `supabase/migrations/20261202230000_fkt_perito_report_lifecycle_rpcs.sql`.

Operações públicas controladas:
- `perito_create_report`: cria o registo lógico de relatório associado a um processo;
- `perito_create_report_draft_version`: gera no servidor um snapshot JSON dos dados do processo, imóveis, intervenientes, vistorias, zonas, observações, evidências, medições e análise;
- `perito_submit_report_for_review`: coloca o relatório em revisão, apenas para a versão de rascunho mais recente;
- `perito_issue_report_version`: emite a versão mais recente que esteja em revisão, atribuindo data e autor no servidor.

Os wrappers públicos usam `SECURITY INVOKER`; as operações privadas usam `SECURITY DEFINER`, `search_path=''` e `private.perito_assert_workspace_write`. Não são concedidos privilégios directos de escrita nas tabelas a `authenticated`.

A emissão actualiza a versão de rascunho para `issued` e o relatório para o estado `issued` na mesma transacção. O trigger existente impede alterações ou eliminação da versão emitida. Uma versão posterior é criada como novo registo, preservando o snapshot anterior.

**Limites deliberados:** o snapshot é uma representação estruturada dos dados existentes; ainda não é um PDF paginado, não tem assinatura electrónica, selo temporal qualificado, validação por segundo perito nem certificação legal. O conteúdo é capturado no momento da geração do rascunho e não se actualiza automaticamente. A revisão é um estado do fluxo, não uma aprovação por utilizador distinto. A página de detalhe do processo inclui agora criação de relatórios, geração de versões, submissão a revisão, emissão e consulta do histórico.

**Validação pendente:** teste pgTAP criado em `supabase/tests/fkt_perito_report_lifecycle.test.sql`, ainda não executado. Build, lint e testes de browser continuam pendentes. Não houve migração remota, deploy nem activação de módulo.


## 14. Rectificações e adendas — registos técnicos append-only

A decisão de produto é suportar rectificações e adendas em três tipos de registo: observações, medições e entradas de análise. Não se actualiza nem elimina o registo de origem.

A tabela `perito_record_amendments` mantém:
- referência tipada a exactamente um registo de origem (observação, medição ou entrada de análise);
- tipo `correction` ou `addendum`;
- motivo obrigatório;
- conteúdo da rectificação/adenda;
- autor e instante registados no servidor.

### Semântica

- **Rectificação:** acrescenta uma declaração explícita da informação corrigida, ligada ao registo original. O original continua consultável; a rectificação não altera silenciosamente os campos da origem.
- **Adenda:** acrescenta informação posterior ou complementar sem invalidar o registo anterior.
- Ambas são imutáveis após criação e aparecem no histórico da vistoria.
- O relatório gerado depois da alteração inclui os registos de rectificação/adenda no snapshot. Relatórios anteriormente emitidos permanecem inalterados.

A operação é feita por RPC controlada, com verificação de módulo activo, workspace e permissão de escrita. A tabela não concede escrita directa a `authenticated`; a leitura é limitada ao workspace e as alterações são append-only.

**Limite desta primeira implementação:** o conteúdo da rectificação é uma declaração textual associada ao registo, não uma actualização dos campos estruturados originais. A interface deve deixar isso explícito. Se o piloto exigir que uma medição corrigida passe a alimentar cálculos ou filtros como valor corrente, será necessária uma evolução tipada adicional, sem sobrescrever o valor original.

### Validação obrigatória

- Testar os dois tipos de alteração para observações, medições e análise.
- Testar referências cruzadas entre workspaces e alvos inexistentes.
- Confirmar que utilizadores sem escrita não conseguem criar alterações.
- Confirmar que UPDATE/DELETE são recusados.
- Confirmar que um snapshot novo inclui as alterações e que um snapshot já emitido não muda.


## Quarentena antimalware — integração em curso (20/12/2026)

O código em `main` encaminha o upload de evidência da vistoria pela Edge Function `upload-perito-evidence`. O ficheiro é colocado em `fkt-vault-quarantine`, validado por assinatura/conteúdo e analisado pelo gateway privado `/v1/scan`, autenticado com Cloudflare Access. Só um resultado limpo permite a promoção para `fkt-perito-evidence` e a criação de `perito_evidence` pela RPC de finalização. O contexto privado mantém a ligação à observação, workspace e actor.

A policy de INSERT directo autenticado no bucket Perito foi substituída por bloqueio; a leitura continua condicionada à evidência formalmente registada. A migration `20261220220000_fkt_vault_perito_evidence_quarantine.sql` e a Edge Function ainda aguardam validação CI/pgTAP e deployment na Supabase oficial. Não declarar o fluxo operacional antes da validação E2E.

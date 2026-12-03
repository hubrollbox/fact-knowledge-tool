# FKT — Plano de implementação e prontidão para lançamento

**Versão:** 0.1 — 3 de dezembro de 2026  
**Base de análise:** repositório `hubrollbox/fact-knowledge-tool`, documentação de arquitectura, issues abertas, migrações e resultados CI visíveis nesta data.  
**Estado:** plano de execução; não é certificação de prontidão nem autorização para alterações na Supabase remota.

## 1. Conclusão executiva

O código e as migrações mostram avanço real, mas **não há evidência suficiente para declarar três módulos prontos para lançamento**. A maior parte das pendências actuais é de validação autenticada em runtime, cobertura funcional, configuração de dados legais e validação profissional — não apenas de escrita de código.

Para preparar o primeiro lançamento com pelo menos três módulos, a proposta de trabalho é:

1. **FKT Works** — primeiro módulo de piloto; é o mais avançado no fluxo de obra/orçamentação, mas ainda tem portas de IVA, runtime, mobile e concorrência.
2. **FKT Inspect** — segundo módulo candidato; tem uma base operacional HACCP extensa, mas depende de validação profissional, conclusão do fluxo de auditoria/evidências/relatórios e piloto real.
3. **FKT Compliance** — módulo obrigatório do lançamento; F0 está aprovado, mas ainda não existe implementação funcional de domínio.

Esta escolha é uma proposta de execução, não uma afirmação de que os três já estão prontos. Se Inspect não passar as portas profissionais e de runtime, não deve ser lançado por calendário. Lex, Vet e Perito continuam candidatos alternativos, mas também têm pendências relevantes.

## 2. Segurança e Core — portas comuns

### 2.1 Privilégios da base de dados

- PR [#462](https://github.com/hubrollbox/fact-knowledge-tool/pull/462) integrada em `main` no commit `3aa95c7`.
- A migração remove grants excessivos de `anon`, remove privilégios estruturais desnecessários e preserva os grants DML e por coluna legítimos.
- Os workflows `validate` e `FKT Vet database tests (local)` passaram no commit integrado.
- A auditoria inicial não demonstrou fuga de dados privados via RLS/PostgREST.
- A Supabase de produção não foi alterada por esta integração. A issue [#461](https://github.com/hubrollbox/fact-knowledge-tool/issues/461) mantém-se aberta até existir autorização específica para aplicar a migração remota e confirmar os grants efectivos depois da aplicação.

**Porta de lançamento:** executar migrações e auditoria read-only de produção apenas após autorização expressa. Não declarar a segurança de produção corrigida apenas porque a migração passou em CI.

### 2.2 Autenticação

A issue [#134](https://github.com/hubrollbox/fact-knowledge-tool/issues/134) mantém pendente a activação de protecção contra palavras-passe comprometidas no Supabase Auth. A decisão depende de plano/condições comerciais e autorização para alterar a configuração do projecto. Não fazer upgrade nem alterar a subscrição como parte automática deste plano.

### 2.3 Tarefas e dashboard Core

- [#456 — tarefas transversais](https://github.com/hubrollbox/fact-knowledge-tool/issues/456): responsável, validação de membership, histórico e testes.
- [#458 — directório de membros](https://github.com/hubrollbox/fact-knowledge-tool/issues/458): privacidade e designação de equipa; não expor emails por defeito.
- [#459 — agregador de pendências](https://github.com/hubrollbox/fact-knowledge-tool/issues/459): dashboard read-only, sem duplicar registos de origem nem executar RPCs com efeitos laterais.

O dashboard não deve reutilizar hooks que gerem alertas/tarefas ao carregar dados. Deve consultar directamente as fontes autorizadas, filtrar o workspace e módulo activo, respeitar RLS e distinguir «sem resultados» de «sem acesso» ou erro.

Estas três issues melhoram o Core, mas não devem bloquear a primeira fatia do Compliance: as acções de Compliance mantêm entidade e histórico próprios. Uma eventual ligação a tarefas Core é posterior e não é fonte de verdade.

## 3. FKT Compliance — módulo obrigatório

### Estado comprovado

- Issue [#433](https://github.com/hubrollbox/fact-knowledge-tool/issues/433) define o MVP inicial para RGPD e Lei n.º 58/2019.
- Decisões F0 aprovadas: workspace como fronteira; perfil organizacional 1:1; capacidade de avaliador explícita; armazenamento privado dedicado; histórico append-only; sem prazos universais; catálogo normativo global sujeito a revisão profissional.
- Documentos F0 e modelo de dados estão em reconciliação documental nas PRs [#463](https://github.com/hubrollbox/fact-knowledge-tool/pull/463) e [#464](https://github.com/hubrollbox/fact-knowledge-tool/pull/464).
- Não existem ainda tabelas `compliance_*`, bucket Compliance ou interface operacional.
- O MVP não inclui incidentes, pedidos de titulares, AIPD/DPIA nem portal multi-cliente; estes ficam para F4. O produto não pode ser anunciado como solução completa de RGPD enquanto estas limitações se mantiverem.

### Sequência obrigatória

**C1 — F1: fundação de dados em local/CI**
- Fechar ERD físico e dicionário.
- Criar migrações locais para perfil, tratamentos, revisões, catálogo, requisitos versionados, controlos, relações, avaliações, gaps, acções e eventos.
- Incluir `workspace_id`, FKs compostas, constraints e transições.
- RLS e grants mínimos; escrita directa bloqueada quando a operação deve passar por RPC.
- Testes pgTAP negativos entre workspaces, papéis, capacidade de avaliador, módulo inactivo e relações cruzadas.
- Não activar o módulo nem aplicar migrações à Supabase remota.

**C2 — F1: evidências**
- A decisão de armazenamento privado dedicado está aprovada, mas o bucket ainda não existe.
- Auditar o pipeline de ficheiros existente.
- Definir nome, caminhos, tamanho, MIME types, verificação de conteúdo, leitura, substituição, eliminação, retenção e policies.
- Testar acesso por caminho conhecido, acesso entre workspaces e revogação de membership.

**C3 — F2: operações server-side**
- RPCs transaccionais para criar/editar tratamentos e revisões.
- RPCs para associar requisitos/controles, avaliar, abrir gaps, criar acções e registar eventos.
- Actor e timestamp obtidos no servidor.
- Capacidade funcional de avaliador explícita e revogável.
- Exportação versionada com âmbito, versões e checksum.

**C4 — F3: interface MVP**
- Dashboard de estado sem declarar conformidade automática.
- Inventário e detalhe de tratamentos.
- Requisitos, controlos, evidências, avaliações, gaps e acções.
- Exportação e histórico.
- Testes browser/mobile e perfis reais de workspace.

**C5 — validação de saída**
- Revisão jurídica portuguesa do catálogo e dos textos.
- Política de retenção por categoria aprovada antes de dados reais/piloto.
- Testes funcionais autenticados, segurança e isolamento.
- Activação apenas por Administrador Global após autorização expressa.

## 4. FKT Works — candidato prioritário a piloto

### Estado comprovado

- O domínio de orçamentação tem fundação de dados, cálculos, versões, aprovações, eventos e RPCs transaccionais integrados.
- A exportação PDF A4 foi implementada, mas a validação visual/runtime continua pendente.
- Importação XLSX/PDF tem preservação do original e validação preliminar, mas faltam testes de ficheiros e decisões de IVA por linha.
- O diário de obra e os fluxos de acções existem; não equivalem ao livro de obra legal do RJUE.

### Portas antes do piloto

- [#135](https://github.com/hubrollbox/fact-knowledge-tool/issues/135): isolamento/permissões, histórico append-only e perfis profissionais; confirmar configuração de taxas IVA. A auditoria read-only de 03/12 encontrou zero taxas em `obras_taxas_iva`.
- [#136](https://github.com/hubrollbox/fact-knowledge-tool/issues/136): validar criação/edição/exportação em sessões autenticadas, desktop e mobile; confirmar PDF A4.
- [#137](https://github.com/hubrollbox/fact-knowledge-tool/issues/137): testar ficheiros válidos/malformados/limites e preservar a distinção IVA incluído/excluído sem inferir taxas.
- [#138](https://github.com/hubrollbox/fact-knowledge-tool/issues/138): testar concorrência e percurso Empreiteiro → Fiscal → decisão.
- [#139](https://github.com/hubrollbox/fact-knowledge-tool/issues/139): fechar comparação previsto/adjudicado/medido/executado e fluxo de trabalhos adicionais/a menos.
- [#318](https://github.com/hubrollbox/fact-knowledge-tool/issues/318): validar demo e runtime com sessões reais; seeds e dados fictícios não substituem a validação visual/RLS.
- [#119](https://github.com/hubrollbox/fact-knowledge-tool/issues/119): acesso externo limitado continua pendente; necessário apenas se o desenho do piloto incluir intervenientes externos.

### Regra jurídica de produto

O diário de fiscalização, relatório de visita e livro de obra são objectos diferentes. O FKT não deve afirmar que substitui o livro de obra previsto no artigo 97.º do RJUE ou o livro electrónico na PEPU sem integração formal comprovada. A emissão fiscal própria fica fora do MVP; usar solução certificada externa se vier a ser necessária.

## 5. FKT Inspect — segundo candidato

### Estado comprovado

A base operacional inclui planos HACCP, monitorização diária, higienização, recepção, lotes/rastreabilidade e motor de não conformidades. Parte relevante do backend já está em produção, mas a existência de tabelas/RPCs não prova que o processo completo esteja pronto para o utilizador.

### Portas antes do piloto

- [#158](https://github.com/hubrollbox/fact-knowledge-tool/issues/158): fechar modelo relacional, RLS/Storage e testes negativos; resolver a policy de snapshots ainda não aplicada.
- [#161](https://github.com/hubrollbox/fact-knowledge-tool/issues/161): concluir interface e validação runtime de modelos versionados, execução, submissão e adendas.
- [#163](https://github.com/hubrollbox/fact-knowledge-tool/issues/163): evidências/medições, upload privado, integridade e testes por caminho conhecido.
- [#165](https://github.com/hubrollbox/fact-knowledge-tool/issues/165): backend NC está presente; faltam permissões externas, UI e validação runtime/piloto. Não duplicar o motor.
- [#167](https://github.com/hubrollbox/fact-knowledge-tool/issues/167): confirmar relatórios versionados e impressão/versões em runtime.
- [#172](https://github.com/hubrollbox/fact-knowledge-tool/issues/172): acesso «Partilhado comigo» e utilizadores externos, se fizerem parte do piloto.
- [#176](https://github.com/hubrollbox/fact-knowledge-tool/issues/176): revisão por profissional competente e validação com restaurante real. É uma porta obrigatória antes de apresentar o modelo HACCP como validado.
- [#177–#179](https://github.com/hubrollbox/fact-knowledge-tool/issues/177): validar os registos diários, higiene, recepção e integração de desvios.
- [#294](https://github.com/hubrollbox/fact-knowledge-tool/issues/294): o guard de rotas e testes CI estão concluídos; falta validação funcional em runtime.
- [#169](https://github.com/hubrollbox/fact-knowledge-tool/issues/169): só iniciar piloto após as dependências anteriores e sessões reais documentadas.

### Regra jurídica de produto

O operador alimentar é responsável pelos procedimentos baseados nos princípios HACCP. O FKT apoia o registo e a demonstração; não certifica o estabelecimento nem substitui controlos oficiais. Não impor PCC, limites ou frequências universais sem validação do processo e profissional competente.

## 6. Outros módulos — estado e decisão

### FKT Lex

- A estrutura FIRAC, cronologia, prazos, actos e relatório consolidado estão implementados em parte.
- [#53](https://github.com/hubrollbox/fact-knowledge-tool/issues/53): CRUD de edição e histórico transversal de factos, questões, fontes e aplicações continuam incompletos; falta validação autenticada.
- [#70](https://github.com/hubrollbox/fact-knowledge-tool/issues/70): o motor de cálculo legal de prazos não está implementado; a aplicação regista datas propostas externamente.
- [#71](https://github.com/hubrollbox/fact-knowledge-tool/issues/71): relatório PDF existe, mas falta validação visual/A4 e testes autenticados.
- [#72](https://github.com/hubrollbox/fact-knowledge-tool/issues/72), [#231](https://github.com/hubrollbox/fact-knowledge-tool/issues/231) e [#232](https://github.com/hubrollbox/fact-knowledge-tool/issues/232) são funcionalidades posteriores; não são bloqueios se ficarem fora do MVP.
- **Decisão:** candidato alternativo ao Inspect apenas depois de fechar CRUD, histórico e validação de relatórios; não prometer motor legal de prazos nem revisão documental por IA.

### FKT Vet

- Testes SQL de RLS/roles existem e a suite CI foi confirmada; faltam E2E e validação manual autenticada.
- [#76](https://github.com/hubrollbox/fact-knowledge-tool/issues/76): falta validação mobile/desktop.
- [#80](https://github.com/hubrollbox/fact-knowledge-tool/issues/80): histórico, documentos privados, alertas vencidos, edição clínica e fuso horário permanecem incompletos.
- [#81](https://github.com/hubrollbox/fact-knowledge-tool/issues/81): E2E dos fluxos principais e validação runtime pendentes.
- **Decisão:** não lançar como sistema clínico completo antes de resolver histórico/alertas/documentos e testes. Não anunciar emissão PEMV ou integração SIAC sem interface oficial autorizada.

### FKT Perito

- PRs #388–#390 integraram fundação de processos, imóveis, vistorias, observações, evidências e versões de relatórios; CI/Database Tests passaram nos commits indicados pela issue #375.
- [#375](https://github.com/hubrollbox/fact-knowledge-tool/issues/375) continua aberta: navegação, activação, permissões e validação funcional permanecem por fechar.
- O modelo actual ainda não distingue formalmente adenda/correcção de nova observação/medição.
- **Decisão:** manter em preparação; não lançar antes de resolver adendas, runtime e permissões. Aplicar requisitos CMVM apenas aos trabalhos abrangidos pela Lei n.º 153/2015.

## 7. Critérios comuns para declarar um módulo pronto

Um módulo só passa a «pronto para piloto» quando todos os pontos aplicáveis estiverem demonstrados:

1. Fluxos principais completos em browser e mobile.
2. Testes automatizados de domínio e permissões aprovados.
3. Sessões autenticadas reais para owner/admin/editor/viewer e utilizador sem acesso, conforme o módulo.
4. Isolamento entre dois workspaces e entre clientes/estabelecimentos quando aplicável.
5. Storage privado testado por autorização do objecto, não apenas por caminho.
6. Erros, estados vazios e falhas de rede apresentados sem sucesso falso.
7. PDFs/exports validados visualmente e com versões/histórico correctos.
8. Conteúdo jurídico/técnico revisto por profissional competente quando aplicável.
9. Demo com dados fictícios identificados e seeds idempotentes, sem tocar em dados reais.
10. Critérios de saída do piloto e responsável pela decisão documentados.

**Não confundir:**
- migração integrada ≠ migração aplicada em produção;
- testes CI ≠ teste E2E autenticado;
- tabela/RPC existente ≠ fluxo funcional;
- checklist preenchida ≠ conformidade legal;
- demo seed ≠ piloto real.

## 8. Ordem de execução proposta

| Ordem | Trabalho | Dependência/saída |
|---|---|---|
| 1 | Integrar PRs #463 e #464 após CI verde | Documentação jurídica e F0 sem contradições |
| 2 | Fechar validação da segurança #461 | PR #462 já integrada; produção só com autorização |
| 3 | Compliance F1 local/CI | ERD, migrações, RLS, grants e pgTAP |
| 4 | Works runtime, IVA, mobile e concorrência | Piloto Works com evidência de sessão real |
| 5 | Inspect auditorias/evidências/relatórios e validação HACCP | Piloto Inspect com profissional e restaurante |
| 6 | Compliance F2/F3 | Módulo operacional, exportação e validação |
| 7 | Gate de lançamento conjunto | Três módulos aprovados pelos critérios da secção 7 |

As fases 3, 4 e 5 podem decorrer em paralelo por equipas/branches independentes, desde que não haja alterações concorrentes ao mesmo esquema ou à Supabase remota.

## 9. Limites operacionais

- Não criar novas branches de Supabase.
- Não aplicar migrações, alterar grants/policies, criar buckets, activar módulos ou inserir dados na Supabase remota sem autorização específica.
- Não activar módulos apenas por os colocar no selector.
- Não publicar conteúdos jurídicos ou comerciais antes de revisão profissional.
- Não reintroduzir o FKT Dev no catálogo público ou na experiência normal.
- Não ampliar o MVP para NIS2, DORA, AI Act, ISO, certificação AT própria ou integrações públicas sem decisão de produto.

**Regra final:** o objectivo é ter três módulos realmente utilizáveis, não três módulos que apenas compilam. A data de lançamento deve depender da evidência de funcionamento e validação, não do número de funcionalidades declaradas.

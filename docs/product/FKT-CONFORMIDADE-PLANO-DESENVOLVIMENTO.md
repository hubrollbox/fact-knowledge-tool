# FKT Conformidade — plano de desenvolvimento funcional

**Estado:** plano de produto aprovado para orientar a evolução do módulo; não representa implementação concluída nem autorização para activação, migração remota ou utilização de dados reais.  
**Issue coordenadora:** [#433 — Definição de produto, arquitectura e preparação do MVP RGPD](https://github.com/hubrollbox/fact-knowledge-tool/issues/433)  
**Posicionamento:** organização e rastreabilidade do cumprimento de obrigações, não uma plataforma GRC completa.

## 1. Objectivo

Permitir que uma organização registe obrigações aplicáveis, defina controlos, associe evidências, realize avaliações humanas fundamentadas e acompanhe lacunas e acções correctivas. O resultado deve permitir demonstrar **o que foi considerado, quem avaliou, quando, com que evidências e com que fundamento**.

O FKT não certifica organizações, não garante conformidade legal e não substitui aconselhamento jurídico ou avaliação profissional.

## 2. Princípios de produto

1. **Avaliação humana:** o sistema organiza e apoia; não declara conformidade automaticamente.
2. **Proveniência:** cada obrigação/requisito deve identificar fonte, disposição, jurisdição, versão e vigência consideradas.
3. **Separação de conceitos:** obrigação, requisito, controlo, evidência, avaliação, lacuna e acção são registos distintos e ligados.
4. **Histórico preservado:** avaliações e decisões anteriores não são sobrescritas; alterações relevantes mantêm autoria e instante.
5. **Evidência não é conclusão:** a existência de um documento ou controlo não prova, por si só, o cumprimento.
6. **Reutilização do Core:** identidade, workspace, papéis, tarefas, agenda, auditoria e Cofre são reutilizados quando os contratos existentes forem adequados e seguros.
7. **Isolamento:** todas as operações respeitam workspace, módulo activo e permissões efectivas; a interface nunca é a única barreira.
8. **Conteúdo legal controlado:** não publicar catálogo normativo sem validação por profissional qualificado e verificação de fontes oficiais.
9. **Sem expansão prematura:** não competir com GRC/ISMS enterprise nem construir monitorização legislativa automática no MVP.

## 3. Âmbito do primeiro lançamento

### Incluído

- Portugal, com âmbito normativo inicial limitado ao RGPD (Regulamento (UE) 2016/679) e à Lei n.º 58/2019.
- Continuação do registo de actividades de tratamento já iniciado, incluindo os campos e relações necessários ao artigo 30.º, após validação profissional.
- Catálogo controlado de fontes, obrigações e requisitos, com versão e vigência.
- Decisão fundamentada sobre aplicabilidade.
- Controlos/práticas associados a requisitos, com responsáveis e estado.
- Evidências privadas ligadas através do FKT Cofre, preservando referência, versão, autoria, data e contexto.
- Avaliações humanas com resultado, fundamento, avaliador e data.
- Lacunas/não conformidades com responsável, prazo, plano de acção, evidência de resolução e validação do encerramento.
- Histórico de alterações e avaliações.
- Prazos, revisões e pendências integrados com os mecanismos Core adequados.
- Painel de acompanhamento e dossier/exportação em português.
- Permissões herdadas do Core, com capacidade específica de avaliação/revisão apenas se necessária e formalmente definida.

### Estados funcionais

O modelo deve distinguir, sem colapsar conceitos diferentes:

- **Aplicabilidade:** por avaliar, aplicável, não aplicável (com fundamento).
- **Avaliação:** não verificado, em avaliação, conforme, parcialmente conforme, não conforme.
- **Controlo:** planeado, implementado, em revisão, suspenso ou descontinuado, conforme decisão de domínio.
- **Acção:** por iniciar, em curso, concluída para verificação, eficaz/encerrada ou reaberta.

Os estados definitivos e transições serão fechados no contrato de domínio antes de DDL. «Não aplicável» exige justificação; «não verificado» nunca pode ser apresentado como «conforme». A conclusão de uma acção não equivale à confirmação da sua eficácia.

### Fora do primeiro lançamento

- NIS2, DORA, AI Act, ISO 27001/9001 e ESG como catálogos operacionais.
- Motor de risco GRC, certificação, pontuação universal ou selo de conformidade.
- Actualização legislativa automática ou aconselhamento jurídico gerado por IA.
- Portal externo de auditores, assinatura electrónica de avaliações e integrações enterprise.
- Biblioteca exaustiva de legislação para todos os sectores.
- Incidentes e pedidos de titulares/AIPD como requisito para concluir o núcleo inicial; permanecem evolução posterior conforme #433.

## 4. Fases de desenvolvimento

### F0 — Reconciliação do estado existente e contratos

**Reconciliação read-only concluída em 29/12/2026.**

- [x] Inventariar o que está realmente em `main`.
- [x] Separar capacidades implementadas, presentes apenas em documentação e ainda ausentes.
- [x] Reconciliar a documentação F0/F1/F1b e as issues existentes; #524 já acompanha intervenientes e evidências, pelo que não se cria uma issue duplicada.
- [x] Fechar o contrato lógico entre FKT Conformidade e FKT Cofre: o Cofre é proprietário do documento, versões, eventos, bytes e ciclo de vida; `compliance_evidence` referencia o documento e a versão exacta consultada, com `workspace_id`; relações a controlos, avaliações e acções permanecem tipadas. Não criar bucket nem ciclo documental paralelo.
- [x] Registar os bloqueios conhecidos: revisão profissional do artigo 30.º, regras de conservação por categoria, matriz de permissões/capacidades, cobertura de testes autenticados e disponibilidade efectiva do scanner.

**Inventário confirmado:**

- **Implementado parcialmente na UI:** perfil organizacional, registo de actividades de tratamento, consulta de revisões e exportação CSV em `src/modules/compliance/pages/ComplianceDashboard.tsx`.
- **Teste de UI existente:** `src/modules/compliance/pages/ComplianceDashboard.test.tsx` cobre a limpeza de estado ao mudar de workspace sem perfil. A existência do teste não prova, por si só, a sua execução actual nem a segurança backend.
- **Fundação F1 candidata:** `20261204180000_fkt_compliance_treatment_register.sql` contém perfil, tratamentos, revisões, RPCs e RLS/grants; o dicionário físico indica que não foi aplicada à Supabase oficial. O estado remoto actual não foi reconsultado nesta reconciliação.
- **Teste SQL F1 existente:** 22 verificações sobretudo de estrutura, grants, funções e imutabilidade. Não substitui testes funcionais autenticados de RPC/RLS com múltiplos workspaces e perfis.
- **Ainda não implementado na UI/fundação física identificada:** catálogo normativo versionado, obrigações/requisitos operacionais, controlos, evidências ligadas ao Cofre, avaliações, não conformidades/acções, painel de conformidade por requisito/controlo, alertas e dossier PDF.
- **Desenho já existente:** modelo lógico F0 em `fkt-compliance-data-model.md`, dicionário físico F1, análise do artigo 30.º, modelo de conservação, contratos F1b e issue #524. Estes artefactos devem ser evoluídos, não reescritos em paralelo.

**Saída:** F0 concluída no plano lógico e documental. Permanecem gates de implementação/segurança em F1/F2/F6: autorização do Cofre para perfis, retenção por categoria, scanner E2E e testes autenticados. Não repetir auditorias concluídas sem alteração concreta.

### F1 — Domínio de obrigações, requisitos e controlos

**Ponto de partida confirmado em 29/12/2026:** o modelo lógico e o dicionário físico já descrevem `compliance_normative_sources`, `compliance_source_versions`, `compliance_obligations`, `compliance_requirements`, `compliance_requirement_versions`, `compliance_controls` e `compliance_requirement_controls`. Isto é desenho documental, não implementação: a migration F1 candidata consultada cobre apenas perfil e actividades de tratamento; não cria o catálogo nem os controlos.

**Contrato F1 revisto em 29/12/2026:** versões de requisito com estados `draft`, `in_review`, `published` e `withdrawn`; publicação imutável; correcção por nova versão; revisor profissional identificado separado do publicador global; aplicabilidade decidida por workspace e versão exacta; avaliações históricas preservadas. O conteúdo jurídico continua por validar profissionalmente e nenhuma versão pode ser publicada nesta fase. O contrato relacional usa decisões de aplicabilidade append-only com sequência, FKs compostas para provar igualdade de workspace/versão na avaliação e inicialização `pending` idempotente no primeiro acesso.

- [x] Rever o modelo lógico e o dicionário físico existentes para fonte normativa versionada, obrigação, requisito, âmbito/aplicabilidade e controlo; corrigir a separação entre aplicabilidade do workspace e relação requisito–controlo.
- [x] Definir o contrato documental de versionamento/publicação: draft → in_review → published → withdrawn, versão publicada imutável, correcção por nova versão, revisor profissional distinto do publicador e histórico append-only.
- [x] Definir que avaliações e decisões de aplicabilidade referenciam a versão exacta; nova versão não migra decisões nem avaliações anteriores e exige decisão própria.
- [x] Fechar no ERD físico as chaves compostas entre versão, aplicabilidade, relação requisito–controlo e avaliação, e especificar as validações RPC/trigger para versões não publicadas.
- [x] Definir inicialização preguiçosa da decisão `pending` por workspace/versão no primeiro acesso, sem fan-out global na publicação.
- [ ] Definir ligações ao perfil e às actividades de tratamento, sem limitar a arquitectura a um único tipo de registo quando o modelo genérico for seguro.
- [ ] Definir responsáveis, periodicidades e datas relevantes sem inventar frequências legais.
- [ ] Validar o conteúdo inicial RGPD/Lei n.º 58/2019 com profissional qualificado; até essa revisão, manter fontes e requisitos como rascunho e não os apresentar como catálogo validado.
- [ ] Definir transições e histórico antes de qualquer migração.

**Saída:** contrato de domínio revisto; catálogo inicial validado; critérios de aceitação claros.

### F2 — Evidências através do Cofre

- [ ] Reutilizar o FKT Cofre e os seus contratos de acesso; não criar um segundo repositório documental.
- [ ] Ligar evidências a controlos/avaliações por referências seguras, com workspace e origem verificáveis.
- [ ] Preservar versão, autor, data, contexto e integridade quando o contrato do Cofre o suportar.
- [ ] Definir comportamento perante nova versão, arquivo, eliminação ou indisponibilidade da evidência.
- [ ] Testar RLS, Storage, permissões e isolamento entre workspaces.

**Saída:** evidência consultável apenas por utilizadores autorizados e com proveniência preservada.

### F3 — Avaliações humanas e lacunas/acções

- [ ] Implementar avaliação com avaliador autorizado, instante, resultado, fundamento e referências às evidências consultadas.
- [ ] Preservar avaliações anteriores; correcções geram novo registo ou revisão rastreável.
- [ ] Criar lacuna/não conformidade a partir de uma avaliação, sem criar um motor genérico paralelo se existir capacidade Core adequada.
- [ ] Atribuir responsável e prazo; acompanhar acções e evidência de execução.
- [ ] Separar conclusão declarada da acção e verificação da eficácia/encerramento.
- [ ] Registar reabertura e justificação sem apagar histórico.

**Saída:** ciclo completo de avaliação → lacuna → acção → evidência → verificação.

### F4 — Operação diária e painel

- [ ] Mostrar estado por obrigação/requisito, controlo e entidade/actividade relevante.
- [ ] Distinguir falta de dados, erro de consulta, não aplicabilidade, não verificado e incumprimento.
- [ ] Mostrar prazos, revisões próximas, obrigações sem responsável e acções atrasadas.
- [ ] Integrar tarefas/agenda do Core por referência, sem duplicar a fonte de verdade.
- [ ] Garantir que o painel não calcula uma percentagem agregada enganadora nem transforma ausência de evidência em conformidade.

**Saída:** acompanhamento accionável sem efeitos laterais nem duplicação de registos.

### F5 — Dossier e exportação

- [ ] Exportar por âmbito e período: obrigações/requisitos, fontes e versões, controlos, avaliações, fundamentos, lacunas, acções e referências de evidência.
- [ ] Incluir data de emissão, workspace, âmbito, autor, limitações e proveniência.
- [ ] Identificar claramente o estado e a data dos dados exportados.
- [ ] Se for necessário um snapshot imutável, definir o contrato de versionamento antes da implementação.
- [ ] Validar legibilidade e consistência do dossier em português.

**Saída:** dossier útil para revisão interna e preparação de auditoria, sem alegar certificação.

### F6 — Segurança, validação funcional e piloto controlado

- [ ] Executar testes positivos e negativos para Owner/Admin/Editor/Viewer e capacidade de avaliador, conforme matriz de permissões aprovada.
- [ ] Provar isolamento entre pelo menos dois workspaces em tabelas, RPCs e Storage.
- [ ] Validar módulo inactivo, acesso revogado, ficheiro removido/arquivado e transições inválidas.
- [ ] Validar fluxos com PME e profissionais de privacidade; documentar problemas reais e decisões.
- [ ] Rever FAQ, guia e comunicação pública apenas depois de confirmar capacidades efectivamente disponíveis.
- [ ] Submeter qualquer aplicação remota, activação e uso com dados reais a autorização própria e explícita.

**Saída:** decisão documentada de prontidão. Não activar nem iniciar piloto com dados reais apenas por conclusão de CI.

## 5. Sequência e dependências

A sequência é F0 → F1 → F2 → F3 → F4 → F5 → F6, admitindo trabalho documental paralelo quando não cria dependências artificiais. Não iniciar UI final de uma capacidade antes de existir contrato de domínio e autorização. Não aplicar migrations na Supabase remota nem activar o módulo no âmbito deste plano.

## 6. Critérios globais de conclusão

- [ ] Uma obrigação pode ser registada com fonte, versão, âmbito e aplicabilidade fundamentada.
- [ ] Um requisito pode ligar-se a controlos, responsáveis e prazos.
- [ ] Um controlo pode ligar-se a evidências privadas do Cofre sem contornar permissões.
- [ ] Uma pessoa autorizada pode avaliar e fundamentar o resultado.
- [ ] Uma avaliação não verificada ou sem evidência não aparece como conforme.
- [ ] Lacunas geram acções acompanháveis e a eficácia é verificada antes do encerramento quando aplicável.
- [ ] Alterações e avaliações mantêm histórico e autoria.
- [ ] Painel e dossier reflectem os dados reais e as suas limitações.
- [ ] Testes provam isolamento multi-workspace e permissões por perfil, incluindo o adaptador tipado para o Cofre.
- [ ] A validação profissional do conteúdo normativo está documentada.
- [ ] A activação/piloto só ocorre após autorização explícita.

## 7. Evolução posterior (não bloquear MVP)

- Modelos setoriais, depois de validados por especialistas.
- Mapeamento entre referenciais, sem duplicar controlos/evidências e sem afirmar equivalência jurídica automática.
- Portal temporário para auditores externos, após modelo de grants e revogação.
- Assinatura electrónica, após análise do nível de assinatura e requisitos probatórios necessários.
- Fontes regulatórias assistidas, sempre com validação humana e histórico da versão consultada.

## 8. Regra de execução

Trabalhar na `main`, sem abrir branches por rotina. Marcar cada item apenas quando existir evidência verificável (commit/PR, teste, consulta ou validação documentada). Não repetir testes já aprovados sem mudança que os justifique. Problemas novos fora do âmbito imediato ficam registados para versão seguinte, sem abrir ciclos de auditoria desnecessários.

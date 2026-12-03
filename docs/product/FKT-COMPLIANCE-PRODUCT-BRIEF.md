# FKT Compliance — definição de produto e preparação do MVP

**Estado:** preparação aprovada; produto ainda não implementado nem disponível para utilização geral.  
**Slug previsto:** `compliance`.  
**Domínio inicial:** RGPD e Lei n.º 58/2019, com foco em PME portuguesas.  
**Issue de acompanhamento:** [#433](https://github.com/hubrollbox/fact-knowledge-tool/issues/433).

## 1. Posicionamento

O FKT Compliance organiza obrigações de conformidade, controlos, evidências, avaliações humanas, decisões e acções correctivas, mantendo a proveniência e o histórico.

A promessa do produto não é certificar uma organização nem garantir que cumpre a lei. É permitir que a organização mantenha informação estruturada e consiga demonstrar o trabalho realizado, os fundamentos considerados, as evidências disponíveis, as lacunas identificadas e as decisões tomadas.

**Cadeia central:**

`fonte normativa → obrigação → requisito aplicável → controlo → evidência → avaliação/gap → decisão → acção → verificação → histórico`

## 2. Público-alvo e hipótese comercial

### Público inicial
- Micro e pequenas empresas portuguesas sem equipa interna de privacidade.
- PME que precisam de organizar o seu registo de tratamentos, documentação e evidências.
- Profissionais independentes de privacidade que apoiam uma organização de cada vez.

### Problemas a validar
- Informação RGPD dispersa por Word, Excel, email e pastas.
- Dificuldade em manter o registo de actividades de tratamento actualizado.
- Falta de ligação entre requisitos, documentos, práticas e responsáveis.
- Dificuldade em identificar lacunas, atribuir acções e provar o seu seguimento.
- Dependência de consultoria pontual sem um sistema contínuo de acompanhamento.

### Hipótese de diferenciação
A diferenciação não pode assentar apenas em checklists, dashboards ou numa cadeia de evidências — funcionalidades que já existem no mercado. Deve ser demonstrada através de:
- experiência simples para PME portuguesas;
- ligação rastreável entre fonte normativa, requisito, evidência, avaliação e acção;
- documentação e exportações em português;
- integração com o FKT Core e, futuramente, com evidências autorizadas de outros módulos;
- controlo humano explícito e histórico que não é sobrescrito.

Os preços de 19 €, 39 €, 79 € e 149 € por mês são apenas hipóteses para entrevistas e testes comerciais. Não são preços aprovados nem devem ser publicados.

## 3. Âmbito funcional

### MVP — RGPD e Lei n.º 58/2019
1. **Organização e contexto:** workspace, identificação e contactos institucionais da organização. O perfil não fixa um papel jurídico único para toda a organização.
2. **Inventário de tratamentos:** cada actividade regista o papel da organização nessa operação (responsável, responsável conjunto, subcontratante ou outro papel validado), além de finalidades, categorias de titulares e dados, destinatários/controladores, transferências, prazos de conservação e medidas de segurança. A mesma organização pode actuar em papéis diferentes consoante a actividade.
3. **Registo de actividades:** suporte ao artigo 30.º do RGPD, incluindo documentação da análise de aplicabilidade e das excepções quando invocadas.
4. **Catálogo normativo inicial:** fonte oficial, instrumento, artigo, jurisdição, versão, datas relevantes, estado de validação e notas de interpretação sujeitas a revisão profissional.
5. **Requisitos e controlos:** tradução operacional de obrigações em requisitos verificáveis, distinguindo texto legal de controlo interno.
6. **Evidências:** documentos, registos e referências associados ao requisito e ao controlo, com proveniência, autoria e data.
7. **Avaliação:** por avaliar, aplicável, não aplicável (com fundamento), conforme, parcialmente conforme, não conforme ou não verificado.
8. **Lacunas e acções:** descrição, prioridade, responsável, prazo, estado, evidência de resolução e verificação.
9. **Dossiê e exportação:** registo de tratamentos e relatório de acompanhamento em português, com data de geração, fontes, âmbito, estado, limitações e proveniência.
10. **Auditoria:** histórico de alterações e decisões relevantes, sem substituição silenciosa de avaliações anteriores.

### Fase posterior
- Gestão de incidentes de dados pessoais, com cronologia, avaliação e registo das decisões sobre notificações.
- Pedidos dos titulares e acompanhamento dos prazos.
- Avaliações de impacto sobre a protecção de dados (AIPD).
- Revisão por segundo utilizador e apoio a consultores.
- Importação assistida de inventários existentes.

### Fora do âmbito inicial
- NIS2, DORA, AI Act, ISO 27001, ISO 9001 e ESG como frameworks operacionais.
- Canal de denúncias.
- Monitorização legislativa automática ou interpretação legal autónoma.
- Certificação, selo de conformidade ou garantia de cumprimento.
- Parecer jurídico automático.
- Portal multi-cliente completo para consultoras antes de validar separação de clientes, permissões e procura.
- Recolha automática de evidências por centenas de integrações.

## 4. Regras jurídicas e de conteúdo

1. O sistema não presume que todas as obrigações se aplicam a todas as organizações.
2. A aplicabilidade é uma decisão registada por pessoa autorizada, com fundamento e data.
3. A derrogação do artigo 30.º, n.º 5, do RGPD não pode ser aplicada automaticamente com base apenas no número de trabalhadores.
4. O conteúdo normativo deve identificar a fonte oficial e a versão temporal utilizada.
5. Uma alteração legislativa não deve alterar retroactivamente o fundamento de uma avaliação anterior.
6. Distinguir texto legal, orientação de autoridade, interpretação profissional e política interna.
7. As avaliações devem permitir estado desconhecido/não verificado; ausência de evidência não equivale a conformidade.
8. A IA pode ajudar a resumir, classificar ou sugerir relações, mas não decide aplicabilidade, conformidade, notificação ou licitude.
9. O conteúdo jurídico deve ser revisto por profissional qualificado antes de ser disponibilizado como biblioteca normativa do produto.

## 5. Modelo funcional e de informação — proposta lógica

Os nomes abaixo são conceitos, não nomes de tabelas aprovados. A auditoria ao Core deve preceder qualquer DDL.

| Conceito | Responsabilidade |
|---|---|
| Organização / perfil de conformidade | Identidade e contexto institucional da organização; não fixa um papel jurídico global |
| Actividade de tratamento | Registo estruturado da operação e do papel da organização nessa actividade |
| Fonte normativa | Instrumento, artigo, jurisdição, versão e vigência |
| Obrigação | Dever ou norma de origem |
| Requisito | Formulação operacional e verificável da obrigação |
| Controlo | Medida, procedimento ou prática adoptada pela organização |
| Avaliação | Estado, fundamento, avaliador e data |
| Evidência | Documento ou registo que suporta um controlo/avaliação |
| Lacuna | Diferença entre requisito e situação demonstrada |
| Acção | Medida correctiva, responsável, prazo e estado |
| Revisão | Histórico de avaliação e decisão |
| Evento de auditoria | Registo de autoria e alteração relevante |

### Relações essenciais
- Uma fonte normativa pode originar várias obrigações.
- Uma obrigação pode ser operacionalizada em vários requisitos.
- Um requisito pode ser satisfeito por vários controlos.
- Um controlo pode ter várias evidências.
- Uma avaliação refere o requisito, o controlo, o âmbito e a versão normativa considerados.
- Uma lacuna pode originar várias acções.
- A avaliação e a acção mantêm histórico próprio; não se apagam ao actualizar o estado actual.

### Reutilização do FKT Core
Antes de criar tabelas próprias, verificar os contratos existentes de:
- workspaces, membros, papéis e autorização;
- documentos e Storage;
- tarefas, responsáveis e prazos;
- auditoria e histórico;
- referências e fontes;
- exportação e geração de relatórios.

Não duplicar identidade, membros, permissões, tarefas, armazenamento ou auditoria sem prova de que o Core não suporta o requisito. Não assumir que um componente existente é seguro ou adequado sem verificar implementação, RLS, grants e testes.

## 6. Segurança, permissões e integridade

- Todas as entidades operacionais devem estar isoladas por workspace.
- Relações entre entidades devem impedir referências cruzadas entre workspaces, preferencialmente com FKs compostas.
- RLS activa e privilégios mínimos em todas as tabelas expostas.
- Escrita através de operações server-side específicas, com validação de papel, workspace, módulo activo e transições permitidas.
- Não confiar em `user_metadata` nem em controlos de interface para autorização.
- Storage privado, com políticas que validem o workspace e a ligação do ficheiro ao registo autorizado.
- Registar autoria, timestamps e proveniência no servidor.
- Preservar versões de fontes normativas, avaliações e exportações relevantes.
- Testes negativos entre workspaces e por perfil: owner, admin, editor e viewer, ajustados aos papéis reais do Core.
- Não abrir activação a utilizadores finais antes de testes, revisão e validação funcional; activação apenas pelo Administrador Global, segundo o modelo do FKT.

## 7. Integração modular

O FKT Compliance deve ser um módulo do catálogo FKT e utilizar o workspace principal e a arquitectura de módulos existente.

No futuro, poderá referenciar evidências originadas noutros módulos, desde que:
- o utilizador tenha autorização no módulo de origem;
- a evidência seja partilhada por referência e não duplicada;
- a origem, o contexto e as permissões sejam preservados;
- a remoção ou alteração da origem não destrua o histórico de uma avaliação já emitida.

Não implementar integrações Works, Perito ou Inspect no primeiro MVP. Primeiro estabilizar o contrato comum de evidências e as permissões.

## 8. Fases de implementação

### F0 — Auditoria e especificação
- Auditar o Core real: documentos, fontes, tarefas, auditoria, Storage, permissões e activação de módulos.
- Auditar o catálogo/selector de módulos e os slugs aceites.
- Definir o dicionário de dados e o modelo temporal de fontes normativas.
- Fechar o conjunto inicial de requisitos RGPD com fontes oficiais e revisão profissional.
- Confirmar o conteúdo e os campos de exportação do registo de tratamentos.

**Saída:** especificação técnica e funcional aprovada; sem migrações.

### F1 — Fundação de dados
- Migrações aditivas.
- Constraints e chaves compostas por workspace.
- RLS, grants mínimos e Storage privado, quando necessário.
- Testes pgTAP para isolamento, papéis, integridade e imutabilidade.
- Sem escrita directa por utilizadores autenticados nas tabelas sensíveis.

### F2 — Operações server-side
- RPCs transaccionais para criar e actualizar tratamentos, controlos, avaliações e acções.
- Validação de autoria, papéis, módulo activo e transições.
- Histórico de avaliações e versões normativas.
- Testes de autorização positiva e negativa.

### F3 — Interface MVP
- Dashboard de conformidade sem percentagens enganosas.
- Inventário e detalhe de actividades de tratamento.
- Catálogo de requisitos e controlos.
- Associação de evidências.
- Avaliação, lacunas e plano de acções.
- Exportação do registo de tratamentos e dossiê de evidências.
- Experiência responsiva e acessível.

### F4 — Operações complementares
- Incidentes, direitos dos titulares e AIPD.
- Revisão por segundo utilizador.
- Importação assistida de dados.
- Só avançar após validação do MVP.

### F5 — Piloto e validação comercial
- 3–5 PME e/ou profissionais de privacidade.
- Medir tempo de configuração, esforço de manutenção, utilidade das exportações e frequência de utilização.
- Testar disposição real para pagar.
- Não usar preços hipotéticos como prova de mercado.

## 9. Critérios de aceitação do MVP

- Criar, editar, consultar e exportar um registo de actividade de tratamento.
- Registar a fonte e a versão normativa exactas consideradas.
- Relacionar requisitos, controlos, evidências, avaliações, lacunas e acções.
- Exigir fundamento e autoria para decisões de aplicabilidade e avaliação.
- Distinguir não verificado de conforme.
- Preservar o histórico de avaliações e versões.
- Gerar documentos em português com âmbito, data, fontes, limitações e proveniência.
- Demonstrar isolamento entre workspaces em tabelas, RPCs e Storage.
- Demonstrar permissões por papel e recusa de operações não autorizadas.
- Não apresentar certificação, selo ou garantia de conformidade.
- Validar os fluxos com utilizadores do público-alvo antes de activar o módulo.

## 10. Métricas do piloto

- Tempo necessário para configurar a primeira actividade de tratamento.
- Percentagem de requisitos com responsável e evidência identificados.
- Número de lacunas convertidas em acções com responsável e prazo.
- Tempo necessário para produzir o dossiê/exportação.
- Frequência de actualização após a configuração inicial.
- Utilidade percebida por quem mantém os registos e por quem os revê.
- Conversão de piloto para utilização paga.

Não utilizar uma percentagem agregada de conformidade como indicador principal: pode ocultar requisitos não avaliados ou não aplicáveis mal fundamentados.

## 11. Fontes oficiais de partida

- [Regulamento (UE) 2016/679 — RGPD, EUR-Lex](https://eur-lex.europa.eu/eli/reg/2016/679/oj)
- [Lei n.º 58/2019, Diário da República](https://diariodarepublica.pt/dr/detalhe/lei/58-2019-123815982)
- [Comissão Nacional de Protecção de Dados](https://www.cnpd.pt/)
- [European Data Protection Board](https://www.edpb.europa.eu/)

Antes de incorporar qualquer conteúdo no catálogo, confirmar a versão consolidada, vigência, eventuais alterações e orientações aplicáveis. A existência de uma ligação não equivale a validação jurídica do conteúdo.

## 12. Decisões em aberto

- O primeiro utilizador pagador será a própria PME ou o consultor que a acompanha?
- Incidentes e pedidos dos titulares entram no piloto inicial ou na fase seguinte?
- Que campos adicionais são necessários para além do conteúdo mínimo do artigo 30.º?
- Que política de arquivo, retenção e eliminação se aplica a evidências e relatórios?
- Qual o modelo de revisão profissional do catálogo normativo?
- Que limites de armazenamento e número de actividades justificam os planos comerciais?

Estas decisões devem ser fechadas com auditoria técnica e entrevistas; não devem ser inventadas para acelerar o DDL.


## 13. Auditoria técnica reconciliada — 03/12/2026

Auditoria read-only ao código e às migrações presentes na `main`, após a integração da PR #449. Não foram feitas alterações funcionais nem escritas na Supabase remota.

### Estado real do módulo

- O tipo `ModuloSlug` já inclui `compliance`.
- `src/data/modulos.ts` já contém a ficha pública do FKT Compliance e apresenta-o como módulo em preparação.
- A página pública de detalhe e a landing page incluem o módulo; a FAQ de preparação continua interna e não publicada.
- `src/App.tsx` não contém páginas, rotas ou fluxo operacional próprio do Compliance.
- Não foram encontrados módulos/páginas operacionais, hooks de domínio, migrações de dados, RPCs ou testes funcionais do domínio RGPD. A migração existente `20261203171500_fkt_compliance_support_module.sql` apenas permite referenciar Compliance nos metadados de suporte; não cria o produto.
- A issue #433 e o Product Brief continuam a ser preparação de produto, não uma implementação funcional.

### Catálogo e activação

- O catálogo já conhece o slug `compliance`, mas isso não significa que esteja activável.
- A migração `20261203000700_fkt_perito_global_admin_activation.sql` restringe actualmente `workspace_modules.module_slug` a `juridico`, `canil`, `dev`, `obras`, `inspect` e `perito`; Compliance não está incluído.
- A consola `GlobalAdminConsole.tsx` tem RPCs e interface de activação global específicas para Perito. Não existe fluxo equivalente para Compliance.
- A activação normal continua limitada pelas RPCs e políticas de preparação. Não alargar a lista nem permitir activação de utilizadores finais nesta fase.

### Contratos Core efectivamente encontrados

- **Workspaces e papéis:** o Core usa `workspaces`, `workspace_members` e helpers privados como `private.workspace_can_read` e `private.workspace_can_write`. Os papéis existentes incluem owner, admin, editor e viewer.
- **Tarefas:** `core_tasks` é transversal e contém `workspace_id`, título, descrição, prazo, prioridade, estado e referência opcional a um registo de módulo. Na auditoria física read-only de 03/12/2026, `authenticated` tinha SELECT e DELETE concedidos, mas não INSERT nem UPDATE. A existência de policies não substitui esses privilégios. Por isso, não está demonstrada a criação/edição directa de tarefas por utilizadores; qualquer reutilização no Compliance depende de validar RPCs, grants e fluxo efectivo. A tabela não substitui o histórico imutável de decisões ou avaliações.
- **Documentos e Storage:** foram encontrados contratos específicos, incluindo o bucket `documentos` legado e o armazenamento privado do FKT Lex, com caminhos e políticas próprias. Não foi demonstrado um serviço documental transversal com autorização por entidade Compliance.
- **Auditoria:** existem históricos e eventos específicos por domínio/módulo. Não foi demonstrado um contrato Core único que possa ser reutilizado para preservar versões de fontes normativas, avaliações e decisões Compliance.
- **Conclusão de reutilização:** é possível reutilizar identidade, workspace, papéis e tarefas Core onde os contratos se adequarem. Não presumir que documentos, evidências ou auditoria podem ser reutilizados sem adaptação e testes específicos.

### Consequências técnicas

1. Manter Compliance fora da activação normal e fora da demo enquanto não existir MVP validado.
2. Criar activação exclusiva do Administrador Global, com RPC server-side, auditoria append-only, idempotência e testes positivos/negativos — seguindo o padrão Perito, mas sem copiar cegamente a sua implementação.
3. Definir tabelas de domínio próprias para tratamentos, fontes/versões normativas, requisitos, controlos, avaliações e acções, com isolamento por workspace e FKs compostas. Não usar tabelas de outros módulos como substituto.
4. Usar `core_tasks` apenas para tarefas operacionais comuns, se o fluxo justificar; preservar separadamente o histórico de avaliações e decisões Compliance.
5. Definir o contrato de evidências e Storage antes de anexar documentos. Não gravar URLs públicos nem conceder acesso apenas por conhecer um caminho.
6. Implementar primeiro o núcleo do registo de actividades de tratamento (art. 30.º), fontes/versionamento, requisitos/controlo, avaliações fundamentadas e acções. Incidentes, direitos dos titulares, AIPD e importação assistida ficam para fase posterior, conforme o âmbito aprovado.
7. Não preencher o catálogo jurídico com interpretações não revistas. As fontes oficiais e a revisão por profissional qualificado são uma porta de validação, não uma tarefa que o código possa declarar concluída.

### Próxima sequência de execução

- F0 — fechar o dicionário físico e o contrato de evidências/histórico, com testes de segurança definidos antes do DDL.
- F1 — implementar migrações aditivas, RLS, grants mínimos, FKs compostas e testes pgTAP.
- F2 — implementar RPCs transaccionais e histórico imutável de avaliações/decisões.
- F3 — implementar a interface vertical do registo de tratamentos, avaliações, acções e exportação.
- F4 — integrar activação exclusiva pelo Administrador Global e executar testes de sessão real por papel/workspace.
- F5 — revisão do conteúdo normativo por profissional qualificado e piloto com PME; só depois considerar disponibilidade comercial.

A auditoria é ao repositório e às migrações versionadas. Não prova o estado de produção, não substitui testes autenticados e não autoriza migrações remotas, activação ou deploy.


## 14. Decisões F0 aprovadas — 03/12/2026

O responsável do produto aprovou as decisões técnicas D1–D7 registadas em [decisões de arquitectura F0](../architecture/fkt-compliance-f0-decisions-and-test-matrix.md): workspace como fronteira de segurança; perfil organizacional principal 1:1 sem papel jurídico global; papel de responsável/subcontratante definido por actividade de tratamento; capacidade de avaliador atribuída explicitamente e nunca inferida do papel Core; evidências em armazenamento privado próprio do módulo; histórico append-only com snapshots; sem eliminação automática nem prazos universais definidos nesta fase; catálogo normativo separado da validação jurídica profissional.

A aprovação permite avançar para F1 em ambiente local/CI. Não autoriza alterações à Supabase remota, deploy, activação ou publicação do catálogo jurídico. Antes de recolher dados reais ou iniciar piloto continuam obrigatórias a política de retenção por categoria, auditoria do pipeline de ficheiros, revisão profissional do conteúdo normativo e validação de segurança com sessões e Storage reais. A ausência de prazos definidos não significa conservação ilimitada nem dispensa as obrigações legais aplicáveis.

# FKT — Visão do Produto

## 1. Propósito

O FKT (Fact Knowledge Tool) é uma plataforma modular para organizar informação, validar referências, fundamentar decisões e acompanhar ações.

O seu propósito é transformar informação dispersa em conhecimento estruturado e rastreável, permitindo compreender o que aconteceu, identificar a evidência disponível, fundamentar decisões e acompanhar o que deve ser feito.

O FKT não é uma aplicação fechada num único setor. É uma plataforma comum, preparada para responder a diferentes contextos operacionais através de módulos especializados.

A identidade do produto assenta em quatro princípios transversais: **estrutura, evidência, rastreabilidade e controlo**.

## 2. O Problema

Em diferentes setores, profissionais e organizações trabalham com informação dispersa por documentos, mensagens, folhas de cálculo, fotografias e aplicações sem ligação entre si.

Esta fragmentação cria problemas recorrentes:

- **Informação dispersa** — os elementos necessários para compreender um assunto encontram-se em locais diferentes.
- **Falta de contexto** — documentos, ocorrências, decisões e ações nem sempre ficam ligados ao mesmo assunto.
- **Evidência insuficiente** — torna-se difícil perceber em que informação se baseou determinada decisão.
- **Perda de histórico** — alterações, responsabilidades e sequência de acontecimentos podem não ficar devidamente registadas.
- **Acompanhamento deficiente** — ações, responsáveis e prazos perdem-se entre ferramentas e canais de comunicação.
- **Dificuldade de auditoria** — reconstruir o percurso entre informação inicial, análise, decisão e execução exige trabalho adicional.

O problema não é apenas guardar informação. É conseguir relacioná-la, perceber a sua origem e acompanhar as consequências das decisões tomadas.

## 3. A Solução

O FKT disponibiliza uma base comum de trabalho e módulos especializados por domínio.

### 3.1. Core transversal

O Core assegura capacidades partilhadas pela plataforma, de acordo com o módulo e as permissões:

- autenticação;
- organização através de um workspace principal por conta;
- gestão de utilizadores e permissões;
- organização de assuntos e registos;
- documentos, fotografias e outras evidências;
- fontes e referências;
- histórico e rastreabilidade;
- ações, responsáveis e prazos;
- consulta e exportação de informação.

Estas capacidades constituem a infraestrutura comum. Não determinam, por si só, a forma como cada setor deve trabalhar.

### 3.2. Módulos especializados

Cada módulo aplica o Core a um domínio concreto. Mantém a sua própria linguagem, estrutura de dados, regras e fluxos de trabalho.

**Modelo de utilização actualmente implementado:** cada conta está associada a um workspace principal e esse workspace tem um único módulo ativo de cada vez. O utilizador pode mudar o módulo ativo através da aplicação. Esta opção não significa que todos os módulos estejam concluídos ou disponíveis para utilização geral.

Os módulos partilham a infraestrutura e os princípios do FKT, preservando a autonomia funcional necessária a cada atividade. Os dados e estruturas específicas de cada domínio não devem ser considerados intercambiáveis.

A utilização simultânea de vários módulos no mesmo workspace não é descrita como capacidade actual nesta visão.

### 3.3. Administração global e administração do workspace

O modelo de governação do produto distingue dois âmbitos de administração:

- **Administrador Global FKT:** deve ter capacidade de controlo transversal sobre toda a plataforma, independentemente do módulo ativo ou da pertença a um workspace. O âmbito previsto inclui gestão de utilizadores e acessos, workspaces, módulos, configurações, subscrições, conteúdos públicos, suporte e consulta da auditoria.
- **Administrador do workspace:** gere os membros, as permissões e as operações do workspace a que pertence. Esse papel não confere autoridade sobre outros workspaces nem sobre a configuração global da plataforma.

Os restantes perfis só podem consultar ou alterar informação dentro do âmbito autorizado para o respetivo workspace e função.

O privilégio global deve ser reconhecido e aplicado no servidor e nas políticas de acesso à base de dados. A interface não pode ser o único mecanismo de autorização. As operações administrativas devem produzir registos de auditoria que identifiquem, pelo menos, o autor, a data, a operação e o alvo.

**Estado actual no repositório:** existe uma consola em `/admin`, protegida por verificação de Administrador Global no servidor através de `is_fkt_global_admin`. O código permite consultar e gerir Administradores Globais, consultar uma visão global de utilizadores e workspaces, consultar o histórico administrativo, gerir taxas de IVA do Works e activar o FKT Perito em workspaces elegíveis. A visão global de contas e workspaces é de consulta; não representa acesso transversal aos documentos e registos operacionais dos módulos.

A gestão global não deve ser confundida com a administração de um workspace. A consola e as RPCs têm de manter autorização server-side, privilégios mínimos e auditoria. A existência da interface e das funções no repositório não comprova, por si só, a aplicação de todas as migrações na base remota nem a validação funcional em produção. Permanecem fora do âmbito desta consola a edição geral de contas comuns, a gestão transversal de todos os dados operacionais e a administração irrestrita de workspaces.

### 3.4. Método de trabalho comum

A plataforma procura assegurar um percurso de trabalho claro:

1. **Organizar** — reunir a informação num contexto identificável.
2. **Registar** — documentar acontecimentos, dados e elementos relevantes.
3. **Evidenciar** — associar documentos, fotografias e outras fontes.
4. **Fundamentar** — explicitar as referências e os elementos que sustentam uma análise ou decisão.
5. **Decidir** — registar a decisão e a respetiva justificação.
6. **Acompanhar** — atribuir ações, responsáveis e prazos.
7. **Consultar e auditar** — reconstruir o histórico e o percurso da informação.

A sequência concreta e a profundidade de cada etapa dependem do módulo. Não existe uma metodologia setorial única imposta a toda a plataforma.

### 3.5. Inteligência artificial

A inteligência artificial poderá ser disponibilizada como apoio opcional, quando fizer sentido para o módulo e para o respetivo fluxo de trabalho.

Não constitui uma condição de utilização do FKT nem substitui a validação humana, as fontes ou a responsabilidade de quem regista e decide.

Qualquer utilização de IA deverá respeitar os princípios de rastreabilidade, transparência e controlo do produto.

## 4. Módulos e âmbito

O FKT desenvolve-se através de módulos verticais. O estado indicado na aplicação deve ser distinguido entre piloto e preparação; a presença de código não equivale a disponibilidade geral.

| Módulo | Âmbito | Estado indicado no produto |
|---|---|---|
| **FKT Works** | Acompanhamento e fiscalização de obras: visitas, diário, ocorrências, evidências, análise, decisões, ações, orçamentos, medições, execução reportada e controlo de desvios. | Módulo prioritário; implementação integrada em evolução e validação operacional do piloto ainda necessária. |
| **FKT Lex** | Organização de processos jurídicos, factos, intervenientes, documentos, fontes, prazos e análise estruturada, incluindo FIRAC. | Em preparação; não disponível para utilização geral. |
| **FKT Vet** | Organização de fichas de animais e dos respectivos registos e operações, incluindo reprodução, ninhadas e alojamento. | Em preparação; não disponível para utilização geral. |
| **FKT Inspect** | Segurança alimentar e higiene na restauração: estrutura HACCP, estabelecimentos, monitorização, higienização, recepção, lotes, rastreabilidade, desvios e acções correctivas. | Em preparação; a fundação de dados não equivale a um fluxo HACCP operacional validado. |
| **FKT Perito** | Processos e vistorias técnicas imobiliárias: imóveis, zonas, observações, evidências, medições, análise e relatórios. | Em preparação; não disponível para utilização geral. |

O FKT Dev deixou de integrar o catálogo activo. O código, as tabelas e os dados históricos Dev são legado e devem ser preservados até existir uma decisão separada de descontinuação. A sua presença no repositório ou em migrações antigas não significa que seja um módulo disponível.

Esta lista distingue o âmbito funcional de cada módulo do seu estado de implementação e validação. Não constitui certificação de conclusão nem garantia de disponibilidade em produção.

### 4.1. FKT Works

O FKT Works é o primeiro módulo vertical seleccionado para validação comercial. Destina-se sobretudo a fiscais de obra independentes e pequenas equipas técnicas que precisam de ligar o trabalho no terreno ao acompanhamento no escritório.

O fluxo implementado em evolução inclui:
- gestão de obras e intervenientes;
- visitas, Diário de Obra e registo de ocorrências com evidência;
- análise estruturada, decisões e acções com responsáveis e prazos;
- orçamentos, versões, importação sujeita a revisão e aprovação registada;
- medições físicas e execução reportada, com estados e histórico;
- trabalhos adicionais e trabalhos a menos associados à versão contratual e a evidência documental;
- controlo de desvios e relatórios imprimíveis de visita, medição e execução reportada.

A importação de PDF utiliza extracção limitada e heurística; não deve ser apresentada como OCR universal. A informação importada exige revisão humana. As funcionalidades integradas no repositório ainda carecem de validação operacional autenticada, incluindo os diferentes perfis e utilização em computador e telemóvel. A existência de CI e testes de base de dados aprovados não substitui essa validação.

O produto distingue expressamente:
- execução reportada pelo Empreiteiro;
- medição física registada e decisão do Fiscal;
- trabalhos adicionais/a menos;
- facturação, certificação e pagamento.

Estes conceitos não são equivalentes. O FKT não emite facturas, não processa pagamentos e não certifica legalmente a execução.

O FKT Works não pretende substituir um ERP, o planeamento global da empreitada ou os sistemas de gestão do empreiteiro. O seu foco é a informação de acompanhamento, a evidência, a rastreabilidade e o seguimento das decisões e acções.

### 4.2. FKT Inspect

O FKT Inspect está em preparação como módulo de segurança alimentar e higiene na restauração. O objectivo funcional é ligar procedimentos e planos HACCP aos registos operacionais, auditorias, evidências, desvios e acções correctivas de cada estabelecimento.

O âmbito definido contempla:
- organização de clientes e estabelecimentos;
- planos HACCP e respectivas versões;
- perigos, etapas, medidas de controlo e critérios associados às fontes aplicáveis;
- monitorização de temperaturas e equipamentos;
- higienização;
- recepção de mercadorias, lotes, conservação e rastreabilidade;
- desvios, acções correctivas e verificação;
- auditorias, evidências, relatórios e histórico.

A fundação relacional e parte da estrutura de dados estão no repositório. Isso não significa que exista já um fluxo completo e validado de criação, revisão, aprovação e utilização diária dos planos HACCP, nem que todos os procedimentos estejam disponíveis na interface.

O Inspect não deve ser apresentado como solução HACCP operacional concluída, autoridade inspectiva, entidade certificadora ou garantia de conformidade legal. Os critérios, limites e frequências dependem do estabelecimento, da avaliação de perigos e das fontes aplicáveis; têm de ser validados por profissional competente.

A prioridade de desenvolvimento e os critérios de aceitação estão coordenados nas issues [#156 — MVP HACCP operacional](https://github.com/hubrollbox/fact-knowledge-tool/issues/156), [#175 — modelo relacional operacional](https://github.com/hubrollbox/fact-knowledge-tool/issues/175) e [#176 — validação com profissional e restaurante piloto](https://github.com/hubrollbox/fact-knowledge-tool/issues/176).

### 4.3. FKT Perito

O FKT Perito está em preparação para profissionais independentes e pequenas empresas que realizam vistorias e inspecções técnicas imobiliárias.

O modelo procura manter uma cadeia rastreável:

**processo → imóvel → vistoria → observação → evidência → análise → conclusão/recomendação → relatório.**

A fundação integrada no repositório inclui processos, imóveis, vistorias, zonas, observações, evidências, medições, entradas de análise e ciclo de vida de relatórios com versões. Existem controlos de acesso e testes de base de dados associados; a validação funcional autenticada, por perfil e workspace, continua necessária.

É essencial distinguir:
- **Observação:** o que o técnico verificou directamente.
- **Evidência:** fotografia, medição, documento ou outro elemento que suporta a observação.
- **Hipótese:** explicação possível ainda não confirmada.
- **Análise:** raciocínio técnico e fundamentos considerados.
- **Conclusão:** resultado que o técnico assume, com as limitações identificadas.
- **Recomendação:** acção proposta, distinta da conclusão.

O âmbito inicial não inclui avaliação formal ou certificada do valor de mercado, peritagem médico-legal ou forense, regulação integral de sinistros, certificação automática ou diagnóstico por IA apresentado como conclusão técnica. O FKT não substitui a competência nem a responsabilidade do profissional.

O FKT Perito não deve ser apresentado como produto disponível para utilização geral enquanto não estiverem concluídas a validação funcional, a elegibilidade de activação e a validação operacional do piloto. A definição do produto e dos limites de âmbito encontra-se em [FKT Perito — definição de produto](product/FKT-PERITO-PRODUCT-BRIEF.md).

### 4.4. FKT Compliance

O FKT Compliance está em preparação para apoiar a organização de informação de privacidade e protecção de dados, inicialmente com foco no RGPD (Regulamento (UE) 2016/679) e na Lei n.º 58/2019, para PME portuguesas.

A cadeia funcional proposta é:

**fonte normativa → obrigação/requisito → controlo → evidência → avaliação → decisão → acção → verificação → histórico.**

O âmbito inicial em definição inclui inventário de actividades de tratamento, suporte ao registo referido no artigo 30.º do RGPD, catálogo normativo versionado, ligação entre requisitos e controlos, evidências, avaliações fundamentadas, acções e exportação de informação em português.

A avaliação da aplicabilidade e do estado de cada requisito deve permanecer humana, autorizada, fundamentada e rastreável. O sistema não deve presumir que todas as obrigações se aplicam a todas as organizações; a ausência de evidência não equivale a conformidade; e uma checklist preenchida não constitui prova de cumprimento legal.

O âmbito inicial exclui outras frameworks operacionais como NIS2, DORA, AI Act, ISO 27001, ISO 9001 e ESG, bem como certificação, garantia de conformidade, parecer jurídico automático e monitorização legislativa automática. A gestão de incidentes, pedidos dos titulares e AIPD está prevista para fase posterior, não devendo ser apresentada como parte do MVP inicial.

**Estado:** preparação documental e técnica. O módulo não está implementado como produto utilizável nem disponível para utilização geral. A documentação de produto está em [FKT Compliance — Product Brief](product/FKT-COMPLIANCE-PRODUCT-BRIEF.md); as perguntas e respostas propostas encontram-se em [FKT Compliance — FAQ de preparação](support/FKT-COMPLIANCE-FAQ-DRAFT.md).

## 5. Princípios fundamentais

- **Estrutura antes da interface** — a informação deve ter organização e contexto.
- **Evidência identificável** — os registos relevantes devem poder ser relacionados com as respetivas fontes.
- **Rastreabilidade** — deve ser possível reconstruir o histórico e compreender a origem das decisões.
- **Responsabilidade explícita** — ações, responsáveis e prazos devem ser identificáveis.
- **Autonomia dos módulos** — cada domínio mantém os seus conceitos, regras e fluxos próprios.
- **Core comum, sem uniformização artificial** — partilham-se capacidades transversais, não se forçam modelos de dados ou metodologias inadequados a cada setor.
- **Controlo de acesso** — a informação deve estar acessível de acordo com a organização, o workspace e as permissões atribuídas.
- **IA opcional e controlada** — nenhuma funcionalidade de IA deve comprometer a validação, a transparência ou a responsabilidade humana.
- **Evolução baseada em utilização real** — as decisões de produto devem ser sustentadas por necessidades verificadas.

## 6. Público-alvo

O público do FKT depende dos módulos utilizados.

De forma transversal, a plataforma destina-se a organizações e profissionais que precisam de:

- organizar informação operacional;
- relacionar registos com documentos e evidências;
- fundamentar decisões;
- acompanhar ações e responsabilidades;
- manter um histórico consultável e auditável.

No primeiro ciclo de validação, o foco comercial está nos profissionais e pequenas organizações ligados à fiscalização e ao acompanhamento de obras.

Os restantes públicos serão trabalhados à medida que os respetivos módulos estejam desenvolvidos e validados.

## 7. Posicionamento

O FKT posiciona-se como uma plataforma de organização, fundamentação e rastreabilidade da informação e da ação.

Não pretende ser um repositório genérico de ficheiros, uma folha de cálculo com outra interface ou um sistema universal que obrigue todos os setores a trabalhar da mesma forma.

Também não pretende substituir automaticamente os sistemas especializados já utilizados pelas organizações. A sua utilidade está em estruturar o percurso entre informação, evidência, decisão e acompanhamento.

A diferenciação pretendida resulta da combinação de uma infraestrutura transversal, módulos adaptados a necessidades concretas e relações explícitas entre registos, fontes, decisões e ações.

## 8. Visão de longo prazo

A evolução do FKT deverá ser progressiva.

**Primeira etapa — validação:** consolidar o Core necessário e validar o FKT Works com profissionais e organizações reais, identificando necessidades, limitações e valor efetivo.

**Segunda etapa — consolidação:** estabilizar a arquitetura modular, as permissões, a gestão de organizações e o modelo de utilização de um módulo ativo por workspace.

**Terceira etapa — expansão:** desenvolver e validar outros módulos, sem comprometer a coerência do Core nem impor dependências desnecessárias entre setores.

Qualquer evolução futura para utilização simultânea de vários módulos no mesmo workspace deverá ser tratada como decisão de arquitetura explícita, acompanhada de análise de permissões, isolamento de dados e migração. Não é assumida como capacidade actual.

**Longo prazo:** evoluir para uma plataforma modular utilizada por diferentes organizações, com módulos próprios para os seus contextos de trabalho e uma base comum de evidência, rastreabilidade e controlo.

Esta evolução deverá ser orientada por utilização real, segurança e sustentabilidade do produto, não por funcionalidades especulativas.

## 9. O que o FKT não é

- Não é uma aplicação exclusivamente jurídica.
- Não impõe o método FIRAC a todos os módulos.
- Não é um sistema universal que obriga setores diferentes a utilizar os mesmos modelos de dados e fluxos.
- Não é, por definição, um CRM ou um ERP.
- Não é um substituto automático de todos os softwares especializados.
- Não é um sistema de aconselhamento ou decisão autónoma por inteligência artificial.
- Não dispensa a validação humana nem a responsabilidade de quem utiliza a plataforma.

O FKT é uma plataforma modular que organiza informação, relaciona evidências, fundamenta decisões e permite acompanhar ações.

## 10. Mensagem central

**Informação organizada. Decisões fundamentadas. Ações acompanhadas.**

O FKT liga aquilo que é registado à evidência que o sustenta, à decisão que dele resulta e às ações que devem ser acompanhadas.

**Estrutura. Evidência. Rastreabilidade. Controlo.**

# FKT — Fact Knowledge Tool

**Informação organizada. Evidência ligada. Decisões rastreáveis.**

O FKT é uma plataforma modular de gestão operacional para profissionais, equipas e PME que precisam de organizar clientes, trabalho, informação e evidências, acompanhar processos e fundamentar decisões. O FKT Core é um produto funcional autónomo e gratuito, dentro das regras de acesso em vigor, e constitui também a base comum da plataforma; os módulos especializados aprofundam essas capacidades em diferentes áreas profissionais.

A experiência assenta numa conta por utilizador, com participação em vários espaços de trabalho. Em cada momento, o utilizador trabalha no espaço seleccionado e acompanha no Painel Hoje o trabalho e as pendências a que tem autorização de acesso.

## A plataforma

O FKT liga o percurso entre contexto, registo, evidência, análise, decisão e acompanhamento.

O **FKT Core** é utilizável sem contratar um módulo especializado e assegura capacidades transversais:

- conta, autenticação, espaços de trabalho, membros, papéis e permissões;
- entidades, clientes, contactos e relações;
- organização flexível de projetos, assuntos e processos;
- registos, documentos, fotografias, fontes e evidências;
- tarefas, responsáveis, agenda e prazos;
- histórico, autoria, decisões e rastreabilidade;
- Painel Hoje, notificações e pesquisa global;
- relatórios, exportação e informação de gestão, de acordo com as capacidades disponíveis.

A existência de uma capacidade nesta descrição não significa que esteja integralmente implementada. O [catálogo funcional do FKT Core](docs/product/FKT-CORE-FUNCTIONAL-CATALOG.md) distingue especificação, estado técnico e prioridades.

Cada espaço de trabalho pode reunir vários módulos, membros e dados próprios. Uma mesma conta pode participar em vários espaços, com papéis e permissões independentes em cada um, alternando entre eles sem misturar informação. A subscrição e os módulos activos são associados ao espaço de trabalho; um utilizador convidado não precisa de contratar individualmente os módulos a que o espaço lhe concede acesso. O Core agrega a visão transversal do espaço seleccionado, enquanto cada módulo mantém as suas páginas, regras e processos próprios.

## Terreno e Escritório

O FKT acompanha duas dimensões complementares do trabalho:

- **Terreno:** experiência móvel para consultar informação, executar operações autorizadas e recolher registos e evidências no local.
- **Escritório:** experiência para organizar e rever informação, analisar, decidir, acompanhar responsabilidades e preparar relatórios.

Não são produtos nem espaços de trabalho separados. A disponibilidade de operações móveis e offline depende das capacidades concretas de cada módulo.

## Módulos

| Módulo | Área de aplicação |
|---|---|
| **FKT Works** | Fiscalização e acompanhamento de obras: visitas, diário, ocorrências, evidências, orçamentos, medições, execução reportada, ações e relatórios. |
| **FKT Inspect** | Segurança alimentar: HACCP, procedimentos, monitorização, higienização, receção, lotes, rastreabilidade, desvios e ações corretivas. |
| **FKT Compliance** | Organização da conformidade, inicialmente centrada no RGPD e na Lei n.º 58/2019: requisitos, controlos, evidências, avaliações humanas e ações. |
| **FKT Perito** | Vistorias técnicas imobiliárias: processos, imóveis, zonas, observações, evidências, medições, análise, conclusões e relatórios. |
| **FKT Lex** | Organização de processos jurídicos: factos, intervenientes, documentos, fontes, prazos e análise estruturada, incluindo FIRAC. |
| **FKT Vet** | Informação e operações relacionadas com animais, ninhadas, agenda, alojamento e histórico. |

O catálogo público da aplicação apresenta o estado de acesso de cada módulo. A descrição de uma área funcional não significa, por si só, que todas as operações estejam disponíveis em todos os módulos.

## Princípios do produto

- **Contexto:** cada registo pertence a um assunto e a um espaço de trabalho identificáveis.
- **Evidência:** documentos, fotografias e fontes devem poder ser ligados ao que suportam.
- **Rastreabilidade:** autoria, alterações e decisões relevantes devem manter histórico.
- **Responsabilidade:** ações, responsáveis e prazos devem ser claros.
- **Autonomia dos módulos:** cada área mantém a sua linguagem, regras e fluxos.
- **Continuidade:** o trabalho iniciado no terreno pode ser tratado e acompanhado no escritório.
- **Controlo humano:** o sistema organiza e apoia o trabalho; não substitui o juízo nem a responsabilidade profissional.

O FKT não é um ERP contabilístico nem um sistema de faturação certificada. Não substitui sistemas especializados por definição e não promete certificação ou conformidade automática. As funcionalidades e os limites de cada módulo devem ser avaliados no respetivo âmbito.

## Documentação

- [Visão do produto e modelo funcional](docs/Visao.md)
- [Catálogo funcional do FKT Core](docs/product/FKT-CORE-FUNCTIONAL-CATALOG.md)
- [Modelo comercial e acesso — Core, Solo, Pro e Enterprise](docs/product/FKT-MODELO-COMERCIAL.md)
- [Manual de utilizador](docs/support/FKT-GUIA-DO-UTILIZADOR.md)
- [Base de Conhecimento e regras editoriais](docs/FAQ-MAINTENANCE.md)
- [Definição do FKT Perito](docs/product/FKT-PERITO-PRODUCT-BRIEF.md)
- [Definição do FKT Compliance](docs/product/FKT-COMPLIANCE-PRODUCT-BRIEF.md)
- [Arquitetura de registo e onboarding modular](docs/architecture/FKT-MODULAR-ONBOARDING.md)

## Desenvolvimento

### Requisitos

- Node.js 22
- npm (package-lock.json é o lockfile mantido)
- Git

### Instalação

~~~bash
git clone https://github.com/hubrollbox/fact-knowledge-tool.git
cd fact-knowledge-tool
npm ci
~~~

Copie .env.example para .env.local e configure VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY com os valores do projecto autorizado. Nunca coloque chaves privilegiadas ou segredos no frontend ou em ficheiros versionados.

~~~bash
npm run dev
npm run build
npm run lint
npm test
~~~

As alterações à base de dados devem ser versionadas em migrações e acompanhadas por testes. Não execute comandos dirigidos à Supabase remota sem revisão e autorização explícitas.

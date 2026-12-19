## FKT

**Gestão técnica com evidência.**

O FKT é software de gestão técnica com evidência, orientado para pequenas empresas e escritórios técnicos. Os profissionais técnicos independentes são um público complementar. O FKT liga clientes, trabalho, assuntos, documentos, evidências, decisões e ações, mantendo o contexto e o histórico associados.

O **FKT Core inclui um período inicial de utilização gratuita de 12 meses**; a continuidade após esse período depende das condições aplicáveis e de eventual extensão autorizada pelo Administrador Global. Os módulos especializados acrescentam fluxos e capacidades próprios para diferentes atividades profissionais.

A versão 1 estabelece uma experiência integrada: uma conta, um espaço de trabalho e um dashboard comum, onde o utilizador acompanha o trabalho e as pendências dos módulos a que tem acesso.

## A plataforma

O FKT não pretende ser um ERP universal. A sua diferenciação está na gestão do trabalho técnico com evidência: relacionar o que foi feito com o contexto, os responsáveis, os documentos e as provas que sustentam o acompanhamento e as decisões.

O FKT liga o percurso entre contexto, registo, evidência, análise, decisão e acompanhamento.

O **FKT Core** assegura as capacidades transversais:

- conta, autenticação e espaço de trabalho;
- membros, papéis e permissões;
- organização de registos e documentos por contexto;
- associação de fotografias, ficheiros, fontes e evidências;
- histórico, autoria e rastreabilidade;
- tarefas, responsáveis e prazos;
- dashboard comum com pendências e informação dos módulos activos.

Um espaço de trabalho pode reunir vários módulos. O utilizador não precisa de mudar de ambiente para acompanhar áreas diferentes da sua actividade: o Core agrega a visão transversal, enquanto cada módulo mantém as suas páginas, regras e processos próprios.

## FKT Core — gestão operacional

O Core é um produto autónomo de gestão diária, não apenas o dashboard ou a camada técnica dos módulos. A organização do trabalho segue um modelo flexível de **Clientes/Entidades, Projetos, Assuntos/Processos e Tarefas**: as relações podem ser directas ou cruzadas, sem impor uma hierarquia obrigatória. Documentos e evidências podem ligar-se a vários elementos, preservando contexto, permissões e proveniência.

O Core dá continuidade à operação transversal — agenda e prazos, documentos, comunicação, decisões, aprovações, pesquisa e gestão do espaço de trabalho. O Painel Hoje sintetiza o que exige atenção; não substitui estas áreas de trabalho. Cada módulo mantém os seus processos e regras especializadas.

## FKT Cofre — requisito da Release 1.0 em implementação

O FKT Cofre integra o âmbito obrigatório de fecho da Release 1.0 como serviço documental transversal do Core. A proposta prevê uma identidade documental comum, associação tipada a vários contextos autorizados, gestão de versões, proveniência, pesquisa e histórico de operações.

**O FKT Cofre ainda não está disponível nem operacional.** A existência de documentos e anexos nas áreas actuais não significa que exista já um serviço documental unificado. A implementação e a migração coordenada dos fluxos existentes dependem da conclusão e validação dos controlos de segurança, incluindo análise antimalware, quarentena, integridade e recuperação de ficheiros. Até esses critérios estarem comprovados, o Cofre não deve ser utilizado como repositório operacional para dados reais de clientes.

## Terreno e Escritório

O FKT acompanha duas dimensões complementares do trabalho:

- **Terreno:** experiência móvel para consultar informação, executar operações autorizadas e recolher registos e evidências no local.
- **Escritório:** experiência para organizar e rever informação, analisar, decidir, acompanhar responsabilidades e preparar relatórios.

Não são produtos nem espaços de trabalho separados. A disponibilidade de operações móveis e offline depende das capacidades concretas de cada módulo.

## Módulos

| Módulo | Área de aplicação |
|---|---|
| **FKT Obras** | Fiscalização e acompanhamento de obras: visitas, diário, ocorrências, evidências, orçamentos, medições, execução reportada, ações e relatórios. |
| **FKT Inspeção** | Segurança alimentar: HACCP, procedimentos, monitorização, higienização, receção, lotes, rastreabilidade, desvios e ações corretivas. |
| **FKT Conformidade** | Organização da conformidade, inicialmente centrada no RGPD e na Lei n.º 58/2019: requisitos, controlos, evidências, avaliações humanas e ações. |
| **FKT Vistoria** | Vistorias técnicas imobiliárias: processos, imóveis, zonas, observações, evidências, medições, análise, conclusões e relatórios. |
| **FKT Jurídico** | Organização de processos jurídicos: factos, intervenientes, documentos, fontes, prazos e análise estruturada, incluindo FIRAC. |
| **FKT Veterinária** | Informação e operações relacionadas com animais, ninhadas, agenda, alojamento e histórico. |
| **FKT Frotas** | Gestão de frotas e activos: veículos e equipamentos, pessoas e afectações, contratos e versões, eventos operacionais, manutenção planeada, alertas por data/odómetro e importação/exportação CSV. |

O FKT Frotas encontra-se em preparação para testes controlados e não está disponível para contratação ou activação pública. A implementação no repositório inclui os fluxos descritos acima, mas a utilização num workspace real depende da aplicação e validação das migrações de base de dados e da activação pelo Administrador Global. Não existe sincronização automática com Uber, Bolt ou outras plataformas, nem cálculo de lucro ou contabilidade certificada.

O catálogo público da aplicação apresenta o estado de acesso de cada módulo. A descrição de uma área funcional não significa, por si só, que todas as operações estejam disponíveis em todos os módulos.

## Princípios do produto

- **Contexto:** cada registo pertence a um assunto e a um espaço de trabalho identificáveis.
- **Evidência:** documentos, fotografias e fontes devem poder ser ligados ao que suportam.
- **Rastreabilidade:** autoria, alterações e decisões relevantes devem manter histórico.
- **Responsabilidade:** ações, responsáveis e prazos devem ser claros.
- **Autonomia dos módulos:** cada área mantém a sua linguagem, regras e fluxos.
- **Continuidade:** o trabalho iniciado no terreno pode ser tratado e acompanhado no escritório.
- **Controlo humano:** o sistema organiza e apoia o trabalho; não substitui o juízo nem a responsabilidade profissional.

O FKT não é um ERP universal, não substitui sistemas especializados por definição e não promete certificação ou conformidade automática. As funcionalidades e os limites de cada módulo devem ser avaliados no respetivo âmbito.

## Documentação

- [Visão do produto e modelo funcional](docs/Visao.md)
- [Estratégia oficial de entrada no mercado](docs/strategy/FKT-ESTRATEGIA-DE-ENTRADA-NO-MERCADO.md)
- [Documento oficial de marca, comunicação e nomenclatura](docs/strategy/FKT-MARCA-COMUNICACAO-NOMENCLATURA.md)
- [Modelo comercial — Solo, Pro e Enterprise](docs/product/FKT-MODELO-COMERCIAL.md)
- [Manual de utilizador](docs/support/FKT-GUIA-DO-UTILIZADOR.md)
- [Definição do FKT Jurídico](docs/product/FKT-LEX-PRODUCT-BRIEF.md)
- [FAQ de preparação do FKT Jurídico](docs/support/FKT-LEX-FAQ-DRAFT.md)
- [Base de Conhecimento e regras editoriais](docs/FAQ-MAINTENANCE.md)
- [Definição do FKT Vistoria](docs/product/FKT-PERITO-PRODUCT-BRIEF.md)
- [Definição do FKT Conformidade](docs/product/FKT-COMPLIANCE-PRODUCT-BRIEF.md)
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

~~~
npm run dev
npm run build
npm run lint
npm test
~~~

As alterações à base de dados devem ser versionadas em migrações e acompanhadas por testes. Não execute comandos dirigidos à Supabase remota sem revisão e autorização explícitas.

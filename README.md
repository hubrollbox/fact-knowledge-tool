# FKT — Fact Knowledge Tool

**Informação organizada. Evidência ligada. Decisões rastreáveis.**

O FKT é uma plataforma modular para profissionais e pequenas organizações que precisam de estruturar informação, acompanhar trabalho e fundamentar decisões. Reúne registos, documentos, evidências, responsáveis e ações num contexto de trabalho coerente.

A plataforma combina um núcleo comum — **FKT Core** — com módulos especializados. Cada módulo responde a um domínio profissional próprio, sem impor a todos os setores os mesmos processos ou modelos de informação.

## O produto

O FKT pretende acompanhar o percurso completo de um assunto: organizar o contexto, registar o que aconteceu, associar evidências, analisar informação, fundamentar decisões e acompanhar as ações resultantes.

O FKT Core assegura as capacidades transversais:

- conta, espaço de trabalho, membros, papéis e permissões;
- registos e documentos associados ao respetivo contexto;
- fotografias, ficheiros, fontes e outras evidências;
- histórico, autoria e rastreabilidade;
- tarefas, responsáveis e prazos, quando aplicáveis;
- consulta e exportação de informação autorizada.

Cada espaço de trabalho utiliza um módulo de cada vez. A mudança de módulo não mistura dados nem elimina as regras específicas de cada domínio.

## Módulos

| Módulo | O que permite organizar |
|---|---|
| **FKT Works** | Fiscalização e acompanhamento de obras: visitas, diário, ocorrências, evidências, orçamentos, medições, execução reportada, ações e relatórios. |
| **FKT Inspect** | Segurança alimentar: planos HACCP, etapas, perigos, controlos, monitorização, higienização, rastreabilidade, desvios e ações corretivas. |
| **FKT Compliance** | Conformidade de PME: requisitos RGPD e Lei n.º 58/2019, controlos, evidências, avaliações humanas, lacunas e ações. |
| **FKT Perito** | Vistorias técnicas imobiliárias: processos, imóveis, zonas, observações, evidências, medições, análise, conclusões e relatórios. |
| **FKT Lex** | Organização de processos jurídicos: factos, intervenientes, documentos, fontes, prazos e análise estruturada, incluindo FIRAC. |
| **FKT Vet** | Informação e acompanhamento de animais, com os respetivos registos e operações. |

O FKT Dev é legado e não integra o catálogo atual. A sua existência histórica no repositório não o torna um módulo comercial.

## Princípios do produto

- **Contexto:** cada registo pertence a um assunto e a um espaço de trabalho identificáveis.
- **Evidência:** documentos, fotografias e fontes devem poder ser ligados ao que suportam.
- **Rastreabilidade:** autoria, alterações e decisões relevantes devem manter histórico.
- **Responsabilidade:** ações, responsáveis e prazos devem ser claros.
- **Autonomia dos módulos:** cada área mantém a sua linguagem, regras e fluxos.
- **Controlo humano:** o sistema organiza e apoia o trabalho; não substitui o juízo nem a responsabilidade profissional.

O FKT não é um ERP universal, não substitui sistemas especializados por definição e não promete certificação ou conformidade automática. As funcionalidades e os limites de cada módulo devem ser avaliados no respetivo âmbito.

## Documentação

- [Visão do produto e modelo funcional](docs/Visao.md)
- [Modelo comercial — Solo, Pro e Enterprise](docs/product/FKT-MODELO-COMERCIAL.md)
- [Manual de utilizador](docs/support/FKT-GUIA-DO-UTILIZADOR.md)
- [Base de Conhecimento e regras editoriais](docs/FAQ-MAINTENANCE.md)
- [Definição do FKT Perito](docs/product/FKT-PERITO-PRODUCT-BRIEF.md)
- [Definição do FKT Compliance](docs/product/FKT-COMPLIANCE-PRODUCT-BRIEF.md)
- [Arquitetura de registo e onboarding modular](docs/architecture/FKT-MODULAR-ONBOARDING.md)

O âmbito descrito apresenta a finalidade do produto. Não constitui, por si só, uma declaração de que todas as funcionalidades estão implementadas, validadas ou disponíveis.

## Desenvolvimento

### Requisitos

- Node.js 22
- npm (gestor de pacotes oficial; `package-lock.json` é o único lockfile mantido)
- Git

### Instalação

```bash
git clone https://github.com/hubrollbox/fact-knowledge-tool.git
cd fact-knowledge-tool
npm ci
```

Copie `.env.example` para `.env.local` e configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` com os valores do projeto autorizado. Nunca coloque chaves privilegiadas ou segredos no frontend ou em ficheiros versionados.

```bash
npm run dev
npm run build
npm run lint
npm test
```

As alterações à base de dados devem ser versionadas em migrações e acompanhadas por testes. Não execute comandos dirigidos à Supabase remota sem revisão e autorização explícitas.

# FKT — Fact Knowledge Tool

**O FKT é uma plataforma modular para organizar informação, evidência, decisões e trabalho.**

Transforma informação dispersa — documentos, fotografias, mensagens, medições, ocorrências e folhas de cálculo — em registos estruturados, relacionados e rastreáveis. O objectivo é conseguir perceber o que aconteceu, em que informação se baseou uma decisão, quem foi responsável e o que ficou por fazer.

O FKT não é um ERP nem uma aplicação fechada num único sector. Tem uma fundação comum, o **FKT Core**, e módulos especializados que aplicam essa fundação a diferentes actividades profissionais.

> **Estado do produto:** o FKT Works é o módulo prioritário para validação em piloto. FKT Lex, FKT Vet, FKT Inspect, FKT Perito e FKT Compliance encontram-se em preparação e não devem ser considerados disponíveis para utilização geral. A existência de código, páginas ou tabelas não equivale a um módulo concluído, activável ou validado em produção.

## O produto

### FKT Core — a fundação comum

O Core fornece os elementos transversais sobre os quais os módulos trabalham:

- autenticação e contas de utilizador;
- workspace principal como contexto de organização e colaboração;
- membros, papéis e permissões;
- organização de registos e informação;
- associação de documentos, fotografias e outras evidências;
- fontes e referências;
- histórico, versões e rastreabilidade;
- tarefas, responsáveis e prazos, quando aplicáveis ao módulo;
- consulta e exportação de informação, de acordo com as permissões.

O Core não força todos os sectores a utilizar os mesmos processos. Uma ocorrência de obra, um acto processual, um registo sanitário ou uma não conformidade HACCP são conceitos diferentes e pertencem aos respectivos módulos.

### Módulos

| Módulo | Finalidade | Estado |
|---|---|---|
| **FKT Works** | Fiscalização e acompanhamento de obras: visitas, diário, ocorrências, fotografias, análise, decisões, acções, orçamentos, medições e relatórios. | **Piloto prioritário**; implementação em evolução e validação operacional pendente. |
| **FKT Lex** | Organização de processos jurídicos, factos, intervenientes, documentos, fontes, prazos e análise estruturada, incluindo FIRAC. | Em preparação; não activável para utilização geral. |
| **FKT Vet** | Informação e operações relacionadas com animais: identificação, histórico, registos, reprodução, ninhadas, agenda e alojamento. | Em preparação; não activável para utilização geral. |
| **FKT Inspect** | Segurança alimentar e higiene na restauração: estabelecimentos, planos HACCP, monitorização, higienização, recepção, lotes, rastreabilidade, desvios e acções correctivas. | Em preparação; não apresentar como solução HACCP operacional ou garantia de conformidade. |
| **FKT Perito** | Vistorias e inspecções técnicas imobiliárias: processos, imóveis, zonas, observações, evidências, medições, análise e relatórios. | Em preparação; não activável para utilização geral. |
| **FKT Compliance** | Organização de obrigações, controlos, evidências, avaliações e acções correctivas; âmbito inicial RGPD e Lei n.º 58/2019 para PME portuguesas. | Em preparação; definição de produto; não activável para utilização geral. |

O **FKT Dev** deixou de fazer parte do catálogo activo. O código e os dados históricos Dev são legado e devem ser preservados até existir uma decisão própria de descontinuação. A sua presença no repositório não significa que seja um módulo comercial ou funcional activo.

### FKT Works — acompanhamento de obras

O FKT Works é o primeiro módulo escolhido para validação comercial. Destina-se sobretudo a fiscais de obra independentes e pequenas equipas técnicas que precisam de ligar o trabalho no terreno ao acompanhamento no escritório.

O fluxo funcional inclui:

1. **Obra e contexto** — identificação da obra, cliente, intervenientes e informação de referência.
2. **Visitas e diário** — registo do que aconteceu, notas e elementos relevantes.
3. **Ocorrências** — descrição, classificação, fotografias, documentos e histórico.
4. **Análise e decisão** — contextualização, referências, análise técnica e decisão registada.
5. **Acções** — responsáveis, prazos, comentários, evidências e acompanhamento.
6. **Orçamentação e controlo** — orçamentos, versões, importação sujeita a revisão, medições, execução reportada e controlo de desvios, conforme os fluxos já integrados e os respectivos critérios de validação.
7. **Relatórios** — consulta e preparação de relatórios de visita, medição e execução reportada.

O produto distingue uma quantidade reportada pelo Empreiteiro de uma medição aprovada pelo Fiscal. Um registo de execução não equivale, por si só, a certificação, factura ou pagamento.

O FKT Works não pretende substituir um ERP, o planeamento global da empreitada ou os sistemas de gestão do empreiteiro. O seu foco é a informação de acompanhamento, a evidência, a rastreabilidade e o seguimento das decisões e acções.

### FKT Perito — vistorias técnicas imobiliárias

O FKT Perito está a ser preparado para profissionais independentes e pequenas empresas que realizam vistorias e inspecções técnicas imobiliárias.

O modelo procura manter uma cadeia rastreável:

**processo → imóvel → vistoria → observação → evidência → análise → conclusão/recomendação → relatório.**

É essencial distinguir:
- **Observação:** o que o técnico verificou directamente.
- **Evidência:** fotografia, medição, documento ou outro elemento que suporta a observação.
- **Hipótese:** explicação possível ainda não confirmada.
- **Análise:** raciocínio técnico e fundamentos considerados.
- **Conclusão:** resultado que o técnico assume, com as limitações identificadas.
- **Recomendação:** acção proposta, distinta da conclusão.

O âmbito inicial não inclui avaliação formal ou certificada do valor de mercado, peritagem médico-legal ou forense, regulação integral de sinistros, certificação automática ou diagnóstico por IA apresentado como conclusão técnica. O FKT não substitui a competência nem a responsabilidade do profissional.

**Estado:** existem fundação de dados e fluxos em desenvolvimento no repositório, mas o módulo permanece em preparação. Não deve ser anunciado como produto disponível nem utilizado como substituto de uma ferramenta profissional validada.

A definição do produto e do seu âmbito está em [FKT Perito — definição de produto](docs/product/FKT-PERITO-PRODUCT-BRIEF.md).

### FKT Lex, FKT Vet e FKT Inspect

Estes módulos pertencem à visão modular do FKT, mas continuam em preparação. A documentação funcional e técnica descreve o âmbito pretendido; não constitui prova de que todos os fluxos estejam implementados, testados com utilizadores ou disponíveis em produção.

- **Lex:** estruturação de processos, factos, questões jurídicas, fontes, aplicação e conclusões. FIRAC é uma metodologia de organização da análise, não aconselhamento jurídico automático.
- **Vet:** organização de fichas de animais e dos respectivos registos e operações. A informação registada não substitui actos clínicos nem a responsabilidade médico-veterinária.
- **Inspect:** organização de procedimentos e registos de segurança alimentar. Os limites, frequências e medidas de controlo dependem do estabelecimento e do seu plano HACCP. A plataforma não certifica nem garante conformidade legal.

## Modelo de utilização e permissões

O modelo de utilização documentado assenta num workspace principal por conta. O workspace define o contexto de membros, papéis e permissões. O utilizador trabalha no contexto de um módulo de cada vez; a mudança de módulo não funde nem transforma os dados de outros domínios.

A administração distingue:
- **Administrador Global FKT:** funções transversais de administração da plataforma, conforme as permissões implementadas.
- **Administrador do workspace:** gestão de membros, papéis e operações do próprio workspace.
- **Restantes utilizadores:** acesso limitado ao workspace, módulo e recursos autorizados.

As permissões têm de ser impostas no servidor e na base de dados. Ocultar uma opção na interface não substitui autorização server-side, Row Level Security (RLS) ou privilégios SQL. O isolamento entre workspaces é um requisito central, incluindo para documentos e ficheiros.

## Princípios do produto

1. **Estrutura:** informação relevante com campos, relações e estados explícitos.
2. **Contexto:** cada registo ligado ao assunto, organização e domínio a que pertence.
3. **Evidência:** factos e decisões relacionados com as respectivas fontes.
4. **Rastreabilidade:** histórico que permita compreender a origem e a evolução dos registos.
5. **Responsabilidade:** autoria, responsáveis, prazos e resultados identificáveis.
6. **Separação de domínios:** cada módulo mantém os seus conceitos e regras de negócio.
7. **Menor privilégio:** cada utilizador acede apenas ao que a sua função exige.
8. **Validação humana:** automatismos e IA podem apoiar o trabalho, mas não substituem a apreciação profissional nem a responsabilidade de quem regista e decide.

## Arquitectura e tecnologias

### Aplicação
- React 18 e TypeScript;
- Vite e React Router;
- TanStack Query;
- Tailwind CSS;
- Radix UI e shadcn/ui;
- Vitest e Testing Library.

### Serviços e dados
- Supabase Auth para autenticação;
- PostgreSQL para persistência relacional;
- Row Level Security (RLS) e privilégios SQL para controlo de acesso;
- Supabase Storage para ficheiros, sujeito às políticas aplicáveis;
- migrações SQL versionadas em `supabase/migrations/`;
- testes de base de dados, incluindo pgTAP, em `supabase/tests/`.

### Alojamento e integração contínua
O projecto utiliza Vercel para alojamento e GitHub Actions para integração contínua. Os workflows verificam a aplicação e podem reconstruir e testar uma instância Supabase local.

**Um build ou workflow aprovado não equivale à validação funcional de todos os percursos, perfis, permissões ou condições de produção.** A disponibilidade de cada módulo deve ser confirmada separadamente.

## Requisitos de desenvolvimento

- Node.js 22;
- npm;
- Git;
- acesso ao repositório.

Para executar os testes locais da base de dados:
- Supabase CLI;
- Docker em execução.

## Configuração local

1. Clonar o repositório:

   ```bash
   git clone https://github.com/hubrollbox/fact-knowledge-tool.git
   cd fact-knowledge-tool
   ```

2. Instalar as dependências:

   ```bash
   npm ci
   ```

3. Criar o ficheiro de ambiente local:

   macOS/Linux:
   ```bash
   cp .env.example .env.local
   ```

   Windows PowerShell:
   ```powershell
   Copy-Item .env.example .env.local
   ```

4. Preencher em `.env.local` as variáveis públicas necessárias:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`

   Confirma os valores no projecto Supabase autorizado antes de executar a aplicação.

   **Nunca coloques no frontend ou em ficheiros versionados chaves `service_role`, chaves secret, palavras-passe ou outros segredos.** Não publiques ficheiros de ambiente com credenciais.

5. Iniciar o servidor:

   ```bash
   npm run dev
   ```

O Vite está configurado para a porta 8080. Utiliza o endereço indicado no terminal.

## Comandos disponíveis

Os comandos correspondem aos scripts definidos em `package.json`.

| Comando | Finalidade |
|---|---|
| `npm run dev` | Iniciar o servidor de desenvolvimento |
| `npm run build` | Criar o build de produção |
| `npm run build:dev` | Criar o build em modo development |
| `npm run preview` | Pré-visualizar o build |
| `npm run lint` | Executar ESLint |
| `npm test` | Executar os testes Vitest uma vez |
| `npm run test:watch` | Executar Vitest em modo watch |

## Testes e validação da base de dados

O workflow [Supabase Database Tests](.github/workflows/database-tests.yml) inicia uma instância Supabase local, reconstrói a base de dados a partir das migrações versionadas e executa verificações de repetibilidade e testes pgTAP.

Com Docker e Supabase CLI instalados:

```bash
supabase start
supabase db reset --local
supabase test db --local
supabase stop
```

Estes comandos actuam sobre a instância local. `supabase db reset --local` reconstrói a base local e elimina os dados locais existentes. Salvaguarda previamente quaisquer dados locais necessários.

**Não uses `supabase db push`, `supabase migration repair`, `supabase link` ou comandos dirigidos à produção como parte da configuração inicial.** Qualquer aplicação de migrações remotas exige revisão específica, confirmação do projecto de destino e validação prévia. Não criar projectos ou bases de dados paralelos.

## Migrações e segurança dos dados

- Todas as alterações ao esquema devem ser versionadas em `supabase/migrations/`.
- As alterações relevantes devem incluir ou actualizar testes em `supabase/tests/`.
- Aplicar RLS e privilégios mínimos; nunca confiar apenas na interface.
- Testar o isolamento entre workspaces e entre os diferentes domínios.
- Preservar a integridade referencial, a consistência temporal e o histórico dos registos.
- Não alterar manualmente o histórico remoto para fazer coincidir versões sem prova da correspondência entre o SQL aplicado e o ficheiro versionado.
- Não executar migrações remotas sem revisão e autorização explícitas.

A divergência histórica da migração Fase 3 do Inspect foi reconciliada e documentada na [issue #192](https://github.com/hubrollbox/fact-knowledge-tool/issues/192). A reconciliação preservou o histórico remoto e foi validada por reconstrução local e CI; não foi feita através de reparação ou alteração SQL na base remota.

## Documentação do projecto

### Produto
- [Visão do produto](docs/Visao.md)
- [Definição do FKT Perito](docs/product/FKT-PERITO-PRODUCT-BRIEF.md)
- [Definição do FKT Compliance](docs/product/FKT-COMPLIANCE-PRODUCT-BRIEF.md)
- [FKT Compliance — FAQ de preparação (rascunho interno)](docs/support/FKT-COMPLIANCE-FAQ-DRAFT.md)
- [Manutenção das FAQ](docs/FAQ-MAINTENANCE.md)

### Arquitectura e módulos
- [Onboarding modular](docs/architecture/FKT-MODULAR-ONBOARDING.md)
- [Selecção de workspace](docs/architecture/FKT-MULTI-WORKSPACE-SELECTION.md)
- [FKT Works — orçamentação e controlo](docs/architecture/fkt-works-budgeting.md)
- [FKT Works — modelo de dados de orçamentação](docs/architecture/fkt-works-budgeting-data-model.md)
- [FKT Lex — modelo de dados](docs/architecture/fkt-lex-data-model.md)
- [FKT Perito — modelo de dados](docs/architecture/fkt-perito-data-model.md)
- [FKT Inspect — arquitectura funcional](docs/architecture/fkt-inspect-functional-architecture.md)
- [FKT Inspect — modelo de dados e segurança](docs/architecture/fkt-inspect-data-model-security.md)
- [FKT Inspect — modelo relacional](docs/architecture/fkt-inspect-relational-model.md)
- [FKT Inspect — ciclo de vida dos planos HACCP](docs/architecture/fkt-inspect-haccp-plan-lifecycle.md)
- [FKT Inspect — matriz de permissões RLS e Storage](docs/architecture/fkt-inspect-rls-policy-matrix.md)

### Base de dados e suporte
- [Migrações Supabase](supabase/migrations/)
- [Testes SQL](supabase/tests/)
- [Configuração Supabase](supabase/config.toml)
- [Documentação de suporte](docs/support/)

Uma proposta arquitectural descreve o desenho pretendido; a implementação e a disponibilidade devem ser confirmadas no código, nas migrações, nos testes e na validação operacional correspondente.

## Contribuição e regras de alteração

Antes de alterar código, dados ou documentação:

1. Consultar as issues abertas e a documentação do módulo afectado.
2. Confirmar o estado actual de `main` e trabalhar sobre uma versão actualizada.
3. Delimitar a alteração e evitar efeitos laterais noutros módulos.
4. Incluir testes para o comportamento alterado e para as permissões relevantes.
5. Rever a documentação e as FAQ quando os percursos ou funcionalidades mudarem.
6. Executar as verificações relevantes antes de integrar.
7. Nunca incluir credenciais, dados pessoais reais ou segredos em commits, testes ou exemplos.
8. Não criar projectos Supabase, bases de dados ou ambientes paralelos sem decisão explícita do responsável pelo projecto.

## Licença

Todos os direitos reservados. Este repositório não concede uma licença open source.

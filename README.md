# FKT — Fact Knowledge Tool

O **FKT (Fact Knowledge Tool)** é uma plataforma modular de trabalho orientada à organização da informação, à evidência, à rastreabilidade e ao acompanhamento de decisões e ações.

O FKT destina-se a profissionais e organizações que precisam de transformar informação dispersa — documentos, mensagens, fotografias, medições, ocorrências e folhas de cálculo — em registos estruturados, relacionados e consultáveis. O objetivo não é apenas guardar ficheiros: é preservar o contexto, identificar as fontes, perceber o que foi decidido, por quem e com base em quê, e acompanhar o que acontece a seguir.

A plataforma combina um **Core transversal** com módulos especializados. O Core fornece a estrutura comum de utilização e colaboração; cada módulo aplica essa estrutura a um domínio profissional concreto, com os seus próprios conceitos, dados, regras e processos.

## 1. O produto

### FKT Core

O FKT Core é a fundação comum da plataforma. Assegura uma experiência coerente sem impor o mesmo modelo de trabalho a atividades diferentes.

As capacidades transversais incluem:

- contas, autenticação e identidade dos utilizadores;
- workspaces como contexto de organização e colaboração;
- membros, papéis e permissões;
- organização de informação e registos;
- associação de documentos, fotografias e outras evidências;
- fontes e referências;
- tarefas, responsáveis e prazos;
- histórico, versões e rastreabilidade;
- consulta e exportação de informação, de acordo com as permissões.

O Core não substitui os processos especializados. Uma tarefa geral do workspace, por exemplo, não é a mesma coisa que uma ocorrência de obra, uma ação corretiva HACCP ou uma tarefa jurídica.

### Módulos especializados

Os módulos são áreas funcionais independentes que partilham a fundação do FKT, mas mantêm modelos de dados e regras de negócio próprios.

| Módulo | Finalidade |
|---|---|
| **FKT Works** | Apoiar a fiscalização e o acompanhamento de obras: visitas, ocorrências, fotografias, evidências, decisões, ações, responsáveis, prazos e relatórios. |
| **FKT Lex** | Organizar trabalho jurídico: processos, factos, documentos, fontes, prazos, análise e fundamentação, incluindo metodologias estruturadas como FIRAC. |
| **FKT Vet** | Organizar informação e operações relacionadas com animais: identificação, historial, registos, reprodução, ninhadas, agenda e alojamento. |
| **FKT Perito** | Organizar processos de vistoria e inspecção técnica imobiliária, imóveis, zonas, anomalias, evidências, medições, análise e relatórios técnicos. |
| **FKT Inspect** | Apoiar a gestão operacional da segurança alimentar e higiene, incluindo planos HACCP, controlos, registos diários, higienização, fornecedores, receções, lotes, rastreabilidade, desvios, ações corretivas e auditorias. |

Cada módulo deve utilizar a linguagem e os procedimentos próprios da atividade a que se destina. A partilha do Core não significa misturar dados de domínios diferentes nem tornar os módulos dependentes das tabelas específicas uns dos outros.

### FKT Inspect — segurança alimentar e HACCP

O FKT Inspect foi concebido para restaurantes e outros estabelecimentos de preparação e serviço de refeições, bem como para consultores e profissionais que acompanham vários operadores.

O seu propósito é apoiar o funcionamento quotidiano do sistema de segurança alimentar, e não limitar-se a preencher checklists ou a realizar auditorias pontuais.

O fluxo de trabalho abrange:

1. **Configurar o estabelecimento** — identificar áreas, equipamentos, responsáveis, produtos e fornecedores relevantes.
2. **Documentar o sistema** — organizar o plano HACCP, os processos, as etapas, os perigos, as medidas de controlo e os procedimentos aplicáveis.
3. **Definir controlos** — registar parâmetros, métodos, unidades, frequências e responsáveis de acordo com o plano específico do estabelecimento.
4. **Executar e registar** — realizar controlos operacionais e tarefas de higienização, guardando resultados, observações e evidências.
5. **Registar receções e lotes** — relacionar fornecedores, produtos, lotes, validades e movimentos relevantes para a rastreabilidade.
6. **Tratar desvios** — documentar não conformidades, contenções, causas, ações corretivas, responsáveis e prazos.
7. **Verificar e acompanhar** — registar a execução das ações e verificar a sua eficácia, preservando o histórico.
8. **Auditar e demonstrar** — realizar auditorias, consultar registos e produzir informação organizada para análise e consulta.

O Inspect deve servir tanto o operador alimentar, que gere os seus próprios estabelecimentos e colaboradores, como o consultor/auditor, que acompanha diferentes clientes. O acesso externo é delimitado e não dá acesso automático à carteira ou aos restantes dados de uma organização.

O sistema não determina universalmente limites, frequências, classificações de risco ou prazos. Esses elementos dependem dos processos reais, dos procedimentos aplicáveis e da validação por pessoas competentes. O FKT é uma ferramenta de apoio à gestão e ao registo: não é uma autoridade inspectiva, entidade certificadora nem garantia automática de conformidade legal.

### Modelo de utilização

O modelo da plataforma organiza a colaboração em torno de um workspace principal por conta. O workspace é o contexto de membros, permissões e partilha. O utilizador pode trabalhar no contexto de um módulo de cada vez, mantendo separados os dados e os processos de cada domínio.

A mudança de módulo altera o contexto funcional, não transforma nem funde os registos de outros módulos. O acesso a informação de outra organização depende de uma autorização explícita e limitada aos recursos concedidos.

## 2. Princípios do produto

1. **Estrutura:** a informação relevante deve ter campos, relações e estados explícitos.
2. **Contexto:** cada registo deve estar ligado ao assunto, organização e domínio a que pertence.
3. **Evidência:** factos e decisões relevantes devem poder ser relacionados com as respetivas fontes.
4. **Rastreabilidade:** o histórico deve permitir compreender a origem e a evolução dos registos.
5. **Responsabilidade:** ações, responsáveis, prazos e resultados devem ser identificáveis.
6. **Separação de domínios:** cada módulo mantém os seus conceitos e regras de negócio.
7. **Menor privilégio:** cada utilizador acede apenas à informação necessária à sua função.
8. **Validação humana:** automatismos e inteligência artificial podem apoiar o trabalho, mas não substituem a apreciação profissional nem a responsabilidade de quem regista e decide.

O método de trabalho comum pode resumir-se a organizar, registar, evidenciar, fundamentar, decidir, acompanhar e consultar. A sequência e a profundidade de cada etapa dependem do módulo.

## 3. Administração e controlo de acessos

O modelo de governação distingue a administração da plataforma da administração de cada workspace.

- **Administrador Global FKT:** gere funções transversais da plataforma, dentro dos privilégios administrativos que lhe forem atribuídos.
- **Administrador do workspace:** gere os membros, papéis, permissões e operações do seu próprio workspace.
- **Restantes utilizadores:** consultam e alteram apenas a informação autorizada para a sua função e contexto.

A autorização deve ser aplicada no servidor e na base de dados. Ocultar uma ação na interface não substitui a validação do servidor, as políticas RLS ou os privilégios SQL. As operações administrativas relevantes devem deixar um registo de auditoria.

## 4. Arquitetura e tecnologias

### Aplicação

- React 18 e TypeScript;
- Vite;
- React Router;
- TanStack Query;
- Tailwind CSS;
- componentes Radix UI e shadcn/ui;
- Vitest e Testing Library para testes da aplicação.

### Serviços e dados

- Supabase Auth para autenticação;
- PostgreSQL para persistência relacional;
- Row Level Security (RLS) e privilégios SQL para controlo de acesso;
- Supabase Storage para ficheiros, sujeito às políticas aplicáveis;
- migrações SQL versionadas em `supabase/migrations/`;
- testes de base de dados, incluindo pgTAP, em `supabase/tests/`.

### Alojamento e integração contínua

O projeto utiliza Vercel para alojamento e GitHub Actions para integração contínua. Os workflows verificam a aplicação e podem reconstruir e testar uma instância Supabase local. A aprovação de workflows não equivale, por si só, a uma validação integral de todos os percursos, permissões ou condições de produção.

As versões exatas das dependências estão definidas em `package.json` e nos ficheiros de lock.

## 5. Requisitos de desenvolvimento

- Node.js 22;
- npm;
- Git;
- acesso ao repositório.

Para executar os testes locais da base de dados:

- Supabase CLI;
- Docker em execução.

## 6. Configuração local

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

   Confirma os valores no projeto Supabase autorizado antes de executar a aplicação.

   **Nunca coloques no frontend ou em ficheiros versionados chaves `service_role`, chaves secret, passwords ou outros segredos.** Não publiques ficheiros de ambiente com credenciais.

5. Iniciar o servidor:

   ```bash
   npm run dev
   ```

O Vite está configurado para a porta 8080. Utiliza o endereço indicado no terminal.

## 7. Comandos disponíveis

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

## 8. Testes e validação da base de dados

O workflow [Supabase Database Tests](.github/workflows/database-tests.yml) inicia uma instância Supabase local, reconstrói a base de dados a partir das migrações versionadas e executa verificações de repetibilidade e testes pgTAP.

Com Docker e Supabase CLI instalados:

```bash
supabase start
supabase db reset --local
supabase test db --local
supabase stop
```

Estes comandos atuam sobre a instância local. `supabase db reset --local` reconstrói a base local e elimina os dados locais existentes. Salvaguarda previamente quaisquer dados locais necessários.

**Não uses `supabase db push`, `supabase migration repair`, `supabase link` ou comandos dirigidos à produção como parte da configuração inicial.** Qualquer aplicação de migrações remotas exige revisão específica, confirmação do projeto de destino e validação prévia. Não criar projetos ou bases de dados paralelos.

## 9. Migrações e segurança dos dados

- Todas as alterações ao esquema devem ser versionadas em `supabase/migrations/`.
- As alterações relevantes devem incluir ou atualizar testes em `supabase/tests/`.
- Aplicar RLS e privilégios mínimos; nunca confiar apenas na interface.
- Testar o isolamento entre workspaces e entre os diferentes domínios.
- Preservar a integridade referencial, a consistência temporal e o histórico dos registos.
- Não alterar manualmente o histórico remoto para fazer coincidir versões sem prova da correspondência entre o SQL aplicado e o ficheiro versionado.
- Não executar migrações remotas sem revisão e autorização explícitas.

A divergência histórica da migração Fase 3 do Inspect foi reconciliada e documentada na [issue #192](https://github.com/hubrollbox/fact-knowledge-tool/issues/192). A reconciliação preservou o histórico remoto e foi validada por reconstrução local e CI; não foi feita através de reparação ou alteração SQL na base remota.

## 10. Documentação técnica

A documentação detalha decisões e modelos que não devem ser inferidos apenas a partir do README.

### Produto e manutenção

- [Visão do produto](docs/Visao.md)
- [Manutenção das FAQ](docs/FAQ-MAINTENANCE.md)

### FKT Works

- [Orçamentação e controlo financeiro](docs/architecture/fkt-works-budgeting.md)

### FKT Lex

- [Modelo funcional e de dados](docs/architecture/fkt-lex-data-model.md)

### FKT Inspect

- [Arquitetura funcional](docs/architecture/fkt-inspect-functional-architecture.md)
- [Modelo de dados e segurança](docs/architecture/fkt-inspect-data-model-security.md)
- [Modelo relacional](docs/architecture/fkt-inspect-relational-model.md)
- [Plano de migrações físicas](docs/architecture/fkt-inspect-migration-phasing.md)
- [Desenho de permissões da carteira — Fase 3](docs/architecture/fkt-inspect-phase3-rls-design.md)
- [Dicionário físico de dados](docs/architecture/fkt-inspect-physical-data-dictionary.md)
- [Arquitetura operacional HACCP](docs/architecture/fkt-inspect-haccp-operational-architecture.md)
- [Ciclo de vida dos planos HACCP](docs/architecture/fkt-inspect-haccp-plan-lifecycle.md)
- [Implementação da higienização](docs/architecture/fkt-inspect-cleaning-hygiene.md)
- [Modelo inicial de auditoria e segurança alimentar](docs/architecture/fkt-food-safety-audit-model.md)
- [Matriz de permissões RLS e Storage](docs/architecture/fkt-inspect-rls-policy-matrix.md)
- [Decisão de arquitetura multi-cliente](docs/architecture/fkt-inspect-multi-client-architecture-decision.md)

### Base de dados

- [Migrações Supabase](supabase/migrations/)
- [Testes SQL](supabase/tests/)
- [Configuração Supabase](supabase/config.toml)

Uma proposta arquitetural descreve o desenho pretendido; a implementação deve ser confirmada no código, nas migrações e nos testes correspondentes.

## 11. Contribuição e regras de alteração

Antes de alterar código, dados ou documentação:

1. Consultar as issues abertas e a documentação do módulo afetado.
2. Confirmar o estado atual de `main` e trabalhar sobre uma versão atualizada.
3. Delimitar a alteração e evitar efeitos laterais noutros módulos.
4. Incluir testes para o comportamento alterado e para as permissões relevantes.
5. Rever a documentação e as FAQ quando os percursos ou funcionalidades mudarem.
6. Executar as verificações relevantes antes de integrar.
7. Nunca incluir credenciais, dados pessoais reais ou segredos em commits, testes ou exemplos.
8. Não criar projetos Supabase, bases de dados ou ambientes paralelos sem decisão explícita do responsável pelo projeto.

## Licença

Todos os direitos reservados. Este repositório não concede uma licença open source.

- `docs/architecture/fkt-inspect-audit-template-contract.md` — contrato físico da primeira fase de modelos de auditoria.

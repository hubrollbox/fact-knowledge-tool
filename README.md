# FKT — Fact Knowledge Tool

Plataforma modular para estruturar informação, relacionar evidências, fundamentar decisões e acompanhar ações.

O FKT combina um **Core transversal** com módulos especializados. Cada módulo mantém o seu domínio funcional, modelo de dados, regras e fluxos de trabalho.

> **Estado do produto:** o FKT Inspect é a prioridade atual de desenvolvimento do MVP. A presença de código, rotas, documentação ou FAQ não significa que uma funcionalidade esteja concluída, validada ou disponível em produção.

## Produto

### Core

O Core disponibiliza capacidades comuns, de acordo com o módulo e as permissões atribuídas:

- autenticação e gestão de contas;
- workspace principal;
- membros e permissões;
- organização de registos e documentos;
- evidências, fontes e referências;
- histórico e rastreabilidade;
- ações, responsáveis e prazos;
- contagens decrescentes e marcos partilhados no workspace;
- planeamento de tarefas comuns, independente dos dossiers e dos fluxos específicos dos módulos.

O dashboard Core reúne estas capacidades transversais. Não substitui os dashboards operacionais dos módulos.

### Administração e permissões

O modelo de produto distingue dois níveis de administração:

- **Administrador Global FKT:** requisito de controlo transversal da plataforma, abrangendo todos os módulos e workspaces, utilizadores, acessos, configurações, conteúdos públicos, suporte e auditoria.
- **Administrador do workspace:** gere os membros, permissões e operações do seu próprio workspace, sem acesso administrativo automático aos restantes.

Os restantes membros ficam limitados ao workspace e às permissões atribuídas. A autorização global deve ser imposta no backend e nas políticas de segurança da base de dados, e não apenas na interface. A primeira fase está em revisão no PR #201: consola autónoma em `/admin`, gestão da lista de Administradores Globais, protecção contra a remoção do último administrador e histórico append-only destas operações. A consola inclui agora uma vista global apenas de leitura das contas e workspaces, com módulo, responsável, datas e contagens de associações. Não permite ainda alterar utilizadores comuns, workspaces, subscrições ou dados operacionais, nem concede acesso transversal aos registos dos módulos.

### Módulos

| Módulo | Âmbito | Estado de referência |
|---|---|---|
| **FKT Works** | Fiscalização e acompanhamento de obras: visitas, ocorrências, evidências, ações e relatórios. | Piloto fechado; acesso sujeito a convite/aceitação. |
| **FKT Lex** | Organização de processos, documentos, prazos e análise jurídica estruturada, incluindo FIRAC. | Em preparação; não apresentar como disponível para utilização geral. |
| **FKT Vet** | Gestão de animais, registos sanitários, ninhadas, agenda e alojamento. | Em preparação; não apresentar como disponível para utilização geral. |
| **FKT Dev** | Organização de projetos, tarefas técnicas e decisões técnicas. | Em preparação; não apresentar como disponível para utilização geral. |
| **FKT Inspect** | Gestão digital diária do HACCP em restauração, incluindo registos, evidências e acompanhamento de desvios. | Próximo MVP prioritário; ainda não disponível em produção. A fundação está no repositório, mas os fluxos operacionais e a ativação ainda não estão concluídos. A divergência histórica das migrações está documentada na [issue #192](https://github.com/hubrollbox/fact-knowledge-tool/issues/192). |

A lista descreve o âmbito dos módulos no produto. Não constitui uma declaração de conformidade legal, certificação, validação funcional ou disponibilidade comercial.

### Modelo de utilização

- Cada conta utiliza um workspace principal.
- O workspace tem um módulo ativo de cada vez.
- A mudança de módulo altera o contexto funcional; não funde os dados dos diferentes domínios.
- O acesso a dados depende das permissões e das políticas de segurança aplicáveis.

## Princípios de produto

1. **Estrutura:** a informação deve ter contexto e relações explícitas.
2. **Evidência:** os registos relevantes devem poder ser associados às respetivas fontes.
3. **Rastreabilidade:** deve ser possível reconstruir o histórico e compreender a origem das decisões.
4. **Responsabilidade:** ações, responsáveis e prazos devem ser identificáveis.
5. **Autonomia dos módulos:** não impor a todos os sectores os mesmos modelos ou metodologias.
6. **Segurança:** aplicar o princípio do menor privilégio e isolamento entre organizações.
7. **Validação humana:** referências, análises e decisões não são substituídas por automatismos ou IA.

## Tecnologias

Tecnologias identificadas no repositório:

- React 18, TypeScript e Vite;
- Tailwind CSS e componentes shadcn/ui;
- Supabase: Auth, PostgreSQL e Storage;
- TanStack Query;
- Vitest e Testing Library;
- Vercel como plataforma de alojamento utilizada pelo projeto.

As versões exactas das dependências estão definidas em `package.json` e no lockfile.

## Requisitos de desenvolvimento

- Node.js 22 (versão usada no workflow de CI);
- npm;
- Git;
- acesso ao repositório.

Para executar e testar a base de dados localmente:

- Supabase CLI;
- Docker em execução.

## Configuração local

1. Clonar o repositório e entrar na pasta:

   ```bash
   git clone https://github.com/hubrollbox/fact-knowledge-tool.git
   cd fact-knowledge-tool
   ```

2. Instalar as dependências:

   ```bash
   npm ci
   ```

3. Criar o ficheiro de ambiente local a partir do exemplo.

   macOS/Linux:

   ```bash
   cp .env.example .env.local
   ```

   Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env.local
   ```

4. Preencher em `.env.local` as variáveis públicas necessárias ao cliente:

   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`

   O ficheiro `.env.example` contém o endereço do projeto e um valor de substituição para a chave publicável. Confirma a chave no painel do projeto autorizado antes de executar a aplicação.

   **Nunca coloques no frontend, em `.env.local` versionado ou em commits uma chave `service_role`, password ou outro segredo.** Não publiques ficheiros de ambiente com credenciais.

5. Iniciar o servidor:

   ```bash
   npm run dev
   ```

O Vite está configurado para a porta 8080. Usa o endereço indicado no terminal.

## Comandos disponíveis

Os comandos correspondem aos scripts definidos em `package.json`.

| Comando | Finalidade |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run build:dev` | Build em modo development |
| `npm run preview` | Pré-visualizar o build |
| `npm run lint` | Análise estática ESLint |
| `npm test` | Executar os testes Vitest uma vez |
| `npm run test:watch` | Executar Vitest em modo watch |

## Testes locais da base de dados

O workflow [Supabase Database Tests](.github/workflows/database-tests.yml) inicia uma instância Supabase local, reconstrói a base de dados a partir das migrações versionadas, verifica a repetibilidade de migrações selecionadas e executa os testes pgTAP.

Com Docker e Supabase CLI instalados:

```bash
supabase start
supabase db reset --local
supabase test db --local
supabase stop
```

Estes comandos actuam sobre a instância local. `supabase db reset --local` reconstrói a base local e elimina os dados locais existentes. Não executar sem salvaguardar dados locais que sejam necessários.

**Não uses `supabase db push`, `supabase migration repair`, `supabase link` ou comandos dirigidos à produção como parte da configuração inicial.** A aplicação de migrações remotas exige revisão específica, confirmação do projeto de destino e validação prévia. O projeto Supabase configurado no repositório é identificado em `supabase/config.toml`; não criar projetos ou bases de dados paralelos.

## Migrações e segurança da base de dados

- As alterações ao esquema devem ser versionadas em `supabase/migrations/`.
- Os testes de base de dados devem acompanhar as alterações relevantes, em `supabase/tests/`.
- Aplicar RLS e GRANT mínimos; não confiar apenas na ocultação de elementos da interface.
- Validar isolamento entre workspaces, organizações, estabelecimentos e perfis.
- Não alterar manualmente o histórico remoto para fazer coincidir versões sem uma análise da sequência e do conteúdo das migrações.
- A divergência de histórico identificada no FKT Inspect está acompanhada na [issue #192](https://github.com/hubrollbox/fact-knowledge-tool/issues/192). Até à sua resolução, não assumir que o histórico remoto e os nomes/ordem dos ficheiros locais estão reconciliados.

## Documentação

### Visão e arquitetura geral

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
- [Dicionário físico de dados](docs/architecture/fkt-inspect-physical-data-dictionary.md) — proposta técnica; não é, por si só, uma migração aprovada ou executável.
- [Arquitetura operacional HACCP](docs/architecture/fkt-inspect-haccp-operational-architecture.md)
- [Modelo inicial de auditoria e segurança alimentar](docs/architecture/fkt-food-safety-audit-model.md)
- [Matriz de permissões RLS e Storage](docs/architecture/fkt-inspect-rls-policy-matrix.md)
- [Decisão de arquitetura multi-cliente](docs/architecture/fkt-inspect-multi-client-architecture-decision.md)

### Base de dados

- [Migrações Supabase](supabase/migrations/)
- [Testes SQL](supabase/tests/)
- [Configuração Supabase](supabase/config.toml)

A documentação descreve decisões e propostas com estados diferentes. Deve ser lida em conjunto com o código, as migrações, os testes e as issues. Uma proposta arquitetural não prova que a funcionalidade esteja implementada.

## Integração contínua

Os workflows em `.github/workflows/` executam verificações em alterações a `main` e em pull requests dirigidos a `main`. Atualmente incluem:

- instalação limpa das dependências;
- build;
- testes Vitest;
- reconstrução e testes da base de dados Supabase local;
- verificações específicas de repetibilidade de migrações e integridade temporal.

O resultado de CI valida apenas os passos efectivamente executados pelo workflow. Não substitui testes manuais dos percursos da interface, revisão de permissões em produção ou validação com utilizadores.

## Contribuição e alterações

Antes de alterar código ou esquema:

1. Consultar as issues abertas e a documentação do módulo afectado.
2. Confirmar o estado atual de `main` e não trabalhar sobre uma cópia desatualizada.
3. Manter as alterações focadas e compatíveis com os módulos existentes.
4. Incluir ou atualizar testes para o comportamento alterado.
5. Rever FAQ e documentação sempre que os percursos ou funcionalidades mudem.
6. Executar as verificações relevantes antes de integrar.
7. Nunca incluir credenciais, dados pessoais reais ou segredos em commits, testes ou exemplos.

Não criar branches, projetos Supabase ou bases de dados adicionais sem decisão explícita do responsável pelo projeto.

## Licença

Todos os direitos reservados. Este repositório não concede uma licença open source.

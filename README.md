# FKT — Fact Knowledge Tool

O **FKT (Fact Knowledge Tool)** é uma plataforma modular para organizar informação de trabalho, relacionar registos com evidências, fundamentar decisões e acompanhar responsabilidades e ações.

Foi concebido para contextos profissionais em que a informação se encontra dispersa por documentos, mensagens, folhas de cálculo e aplicações diferentes. O FKT procura dar-lhe estrutura, contexto e rastreabilidade, sem obrigar áreas de atividade distintas a utilizar os mesmos modelos de trabalho.

A plataforma combina um **Core transversal** com módulos especializados. O Core fornece identidade, workspace, permissões e ferramentas comuns; cada módulo acrescenta os seus próprios dados, regras e processos.

> **Estado do produto:** o FKT está em desenvolvimento e validação por módulos. O FKT Inspect é a prioridade atual para a construção do próximo MVP. Código, documentação, migrações ou interfaces existentes não significam, por si só, que uma funcionalidade esteja concluída, validada ou disponível em produção.

## 1. O produto e a sua organização

### FKT Core

O Core é a base comum da plataforma. Não representa um setor de atividade nem substitui os módulos: assegura que a utilização do FKT mantém uma estrutura coerente.

As capacidades transversais incluem:

- autenticação e gestão de contas;
- workspace principal e respetiva composição de membros;
- papéis e permissões de acesso;
- dashboard geral do workspace;
- tarefas comuns, independentes dos processos específicos dos módulos;
- contagens decrescentes e marcos partilhados no workspace;
- organização e acesso a informação comum;
- mecanismos de evidência, histórico e rastreabilidade disponibilizados pelos módulos.

O **Planner Core** destina-se a tarefas gerais do workspace. Não substitui tarefas, ações corretivas ou fluxos operacionais próprios de Works, Lex, Vet ou Inspect. Do mesmo modo, as contagens do Core pertencem ao workspace e não a uma conta individual.

### Módulos especializados

Cada módulo tem um domínio funcional próprio. A ativação de um módulo não transforma os dados de outro módulo nem elimina a separação entre os respetivos modelos.

| Módulo | Finalidade | Estado de referência |
|---|---|---|
| **FKT Works** | Apoiar a fiscalização e o acompanhamento de obras: visitas, ocorrências, evidências, ações, comunicação e relatórios. | Piloto fechado; utilização sujeita a convite/aceitação. |
| **FKT Lex** | Organizar processos jurídicos, documentos, factos, prazos e análise estruturada, incluindo metodologia FIRAC. | Em preparação; não apresentar como serviço de utilização geral. |
| **FKT Vet** | Organizar informação de animais, historial, reprodução, ninhadas, agenda e alojamento. | Em preparação; não apresentar como serviço de utilização geral. |
| **FKT Dev** | Estruturar projetos, tarefas técnicas, decisões e respetiva documentação. | Em preparação; não apresentar como serviço de utilização geral. |
| **FKT Inspect** | Apoiar a gestão diária de segurança alimentar e HACCP em estabelecimentos de restauração, com planos, registos, evidências, desvios e acompanhamento. | Planos HACCP versionados e revisão/publicação transaccional aplicados em produção. A primeira fatia de monitorização diária foi integrada pela PR #208; a migração de monitorização ainda não foi aplicada à BD remota. A higienização está em desenvolvimento na PR #210. O módulo continua indisponível até concluir os restantes fluxos, validação profissional e piloto. |

O estado indicado é uma referência de produto, não uma declaração de conformidade legal, certificação, validação profissional ou disponibilidade comercial.

## 2. Modelo de utilização

O modelo funcional assenta nas seguintes regras:

- Cada conta utiliza um workspace principal.
- O workspace constitui o contexto de colaboração e de partilha.
- Os membros acedem apenas aos workspaces e aos dados para os quais têm autorização.
- O workspace utiliza um módulo ativo de cada vez.
- A mudança de módulo altera o contexto funcional, sem fundir os dados dos diferentes domínios.
- As tarefas gerais do Core permanecem distintas dos registos e fluxos operacionais dos módulos.

Esta separação permite que a plataforma partilhe identidade e ferramentas comuns sem transformar o FKT numa aplicação monolítica com um único modelo de dados para todos os setores.

## 3. Administração e controlo de acessos

O FKT distingue a administração da plataforma da administração de cada workspace.

### Administrador Global FKT

O Administrador Global tem responsabilidades transversais sobre a plataforma. A fundação da consola global está integrada em `main` e permite:

- consultar e gerir a lista de Administradores Globais;
- impedir, no servidor, a remoção do último Administrador Global;
- manter um histórico append-only das operações de adição e remoção de administradores;
- consultar globalmente contas e workspaces numa vista apenas de leitura, com informação de enquadramento e contagens de associações.

**Limites atuais:** a consola não permite ainda editar ou eliminar contas comuns, alterar workspaces, membros, módulos ou subscrições, nem consultar indiscriminadamente documentos, processos, ocorrências ou outros dados operacionais dos módulos. O controlo global de toda a informação operacional exige desenho de autorização, auditoria e implementação próprios.

### Administrador do workspace

Gere os membros, papéis, permissões e operações do seu workspace, sem adquirir por esse motivo privilégios sobre outros workspaces.

### Segurança

A autorização deve ser aplicada no backend e na base de dados. A interface pode ocultar ações não permitidas, mas essa ocultação nunca substitui a validação do servidor, as políticas RLS ou os privilégios SQL.

O desenho segue o princípio do menor privilégio e exige isolamento entre workspaces, organizações, estabelecimentos e perfis, de acordo com o domínio funcional.

## 4. Princípios de conceção

1. **Contexto:** cada registo deve estar associado ao workspace e ao domínio a que pertence.
2. **Estrutura:** a informação deve ter campos, relações e estados explícitos.
3. **Evidência:** factos e decisões relevantes devem poder ser associados às respetivas fontes.
4. **Rastreabilidade:** o histórico deve permitir compreender a origem e a evolução dos registos.
5. **Responsabilidade:** ações, responsáveis e prazos devem ser identificáveis.
6. **Separação de domínios:** cada módulo mantém os seus modelos e regras de negócio.
7. **Menor privilégio:** cada utilizador recebe apenas o acesso necessário à sua função.
8. **Validação humana:** automatismos e IA podem apoiar o trabalho, mas não substituem a apreciação profissional nem a responsabilidade de quem decide.

## 5. Arquitetura e tecnologias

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

O projeto utiliza Vercel para alojamento e GitHub Actions para integração contínua. Os workflows existentes verificam a aplicação e reconstroem/testam uma instância Supabase local. A aprovação desses workflows não equivale a uma validação integral de todos os percursos, permissões ou condições de produção.

As versões exatas das dependências estão definidas em `package.json` e nos ficheiros de lock.

## 6. Requisitos de desenvolvimento

- Node.js 22;
- npm;
- Git;
- acesso ao repositório.

Para executar os testes locais da base de dados:

- Supabase CLI;
- Docker em execução.

## 7. Configuração local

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

   O exemplo contém o identificador do projeto Supabase configurado e um valor de substituição para a chave publicável. Confirma os valores no projeto autorizado antes de executar a aplicação.

   **Nunca coloques no frontend ou em ficheiros versionados chaves `service_role`, chaves secret, passwords ou outros segredos.** Não publiques ficheiros de ambiente com credenciais.

5. Iniciar o servidor:

   ```bash
   npm run dev
   ```

O Vite está configurado para a porta 8080. Utiliza o endereço indicado no terminal.

## 8. Comandos disponíveis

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

## 9. Testes e validação da base de dados

O workflow [Supabase Database Tests](.github/workflows/database-tests.yml) inicia uma instância Supabase local, reconstrói a base de dados a partir das migrações versionadas e executa verificações de repetibilidade e testes pgTAP.

Com Docker e Supabase CLI instalados:

```bash
supabase start
supabase db reset --local
supabase test db --local
supabase stop
```

Estes comandos atuam sobre a instância local. `supabase db reset --local` reconstrói a base local e elimina os dados locais existentes. Salvaguarda previamente quaisquer dados locais necessários.

**Não uses `supabase db push`, `supabase migration repair`, `supabase link` ou comandos dirigidos à produção como parte da configuração inicial.** Qualquer aplicação de migrações remotas exige revisão específica, confirmação do projeto de destino e validação prévia. O projeto Supabase configurado no repositório está identificado em `supabase/config.toml`. Não criar projetos ou bases de dados paralelos.

## 10. Migrações e segurança dos dados

- Todas as alterações ao esquema devem ser versionadas em `supabase/migrations/`.
- As alterações relevantes devem incluir ou atualizar testes em `supabase/tests/`.
- Aplicar RLS e privilégios mínimos; nunca confiar apenas na interface.
- Testar o isolamento entre workspaces e entre os diferentes domínios.
- Preservar a integridade referencial, a consistência temporal e o histórico dos registos.
- Não alterar manualmente o histórico remoto para fazer coincidir versões sem prova da correspondência entre o SQL aplicado e o ficheiro versionado.
- Não executar migrações remotas sem revisão e autorização explícitas.

A divergência histórica da migração Fase 3 do Inspect foi reconciliada e documentada na [issue #192](https://github.com/hubrollbox/fact-knowledge-tool/issues/192). A reconciliação preservou o histórico remoto e foi validada por reconstrução local e CI; não foi feita através de reparação ou alteração SQL na base remota.

## 11. Documentação técnica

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
- [Dicionário físico de dados](docs/architecture/fkt-inspect-physical-data-dictionary.md) — proposta técnica; não é, por si só, uma migração aprovada ou executável.
- [Arquitetura operacional HACCP](docs/architecture/fkt-inspect-haccp-operational-architecture.md)
- [Ciclo de vida dos planos HACCP](docs/architecture/fkt-inspect-haccp-plan-lifecycle.md)
- [Implementação da higienização](docs/architecture/fkt-inspect-cleaning-hygiene.md) — estado técnico, migração e limites da primeira fatia.
- [Modelo inicial de auditoria e segurança alimentar](docs/architecture/fkt-food-safety-audit-model.md)
- [Matriz de permissões RLS e Storage](docs/architecture/fkt-inspect-rls-policy-matrix.md)
- [Decisão de arquitetura multi-cliente](docs/architecture/fkt-inspect-multi-client-architecture-decision.md)

### Base de dados

- [Migrações Supabase](supabase/migrations/)
- [Testes SQL](supabase/tests/)
- [Configuração Supabase](supabase/config.toml)

Uma proposta arquitetural não prova que a funcionalidade esteja implementada. Para avaliar o estado real, consultar em conjunto o código, as migrações, os testes, os workflows e as issues/PRs relevantes.

## 12. Contribuição e regras de alteração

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

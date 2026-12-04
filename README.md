# FKT — Fact Knowledge Tool

**O FKT é uma plataforma modular para organizar informação, evidência, decisões e trabalho.**

Transforma documentos, fotografias, mensagens, medições e ocorrências em registos estruturados, relacionados e rastreáveis. Permite acompanhar o contexto de um registo, a evidência que o suporta, as decisões tomadas, os responsáveis e as acções pendentes.

O FKT não é um ERP nem um produto fechado num único sector. Tem uma fundação comum — **FKT Core** — e módulos especializados para diferentes actividades profissionais.

> **Estado de acesso:** o catálogo público inclui seis módulos: Works, Inspect, Perito, Lex, Vet e Compliance. O FKT Works aceita manifestações de interesse, sem garantir admissão. O acesso geral aos restantes módulos ainda não está aberto. A existência de código, páginas, tabelas ou documentação não comprova disponibilidade operacional.

## Produto

### FKT Core

O Core fornece os elementos transversais da plataforma:

- contas e autenticação;
- espaço de trabalho como contexto de organização e colaboração;
- membros, papéis e permissões;
- registos, documentos, fotografias e evidências;
- fontes, referências, histórico e rastreabilidade;
- tarefas, responsáveis e prazos, quando aplicáveis ao módulo;
- consulta e exportação de informação, de acordo com as permissões.

Cada módulo mantém os seus conceitos e processos. Uma ocorrência de obra, um processo jurídico, um registo de animal e um controlo HACCP não são o mesmo tipo de registo.

### Módulos

| Módulo | Finalidade | Acesso |
|---|---|---|
| **FKT Works** | Fiscalização e acompanhamento de obras: Diário, visitas, ocorrências, evidências, acções e relatórios. | Manifestação de interesse; acesso sujeito a confirmação. |
| **FKT Inspect** | Segurança alimentar: HACCP, processos, controlos, monitorização, rastreabilidade e acções correctivas. | Ainda não aberto. |
| **FKT Perito** | Vistorias técnicas imobiliárias: processos, imóveis, zonas, observações, evidências, medições e relatórios. | Ainda não aberto. |
| **FKT Lex** | Organização de processos jurídicos, factos, intervenientes, documentos, fontes, prazos e análise FIRAC. | Ainda não aberto. |
| **FKT Vet** | Organização de fichas de animais e respectivos registos e operações. | Ainda não aberto. |
| **FKT Compliance** | Organização de requisitos, controlos, evidências e avaliações humanas; âmbito inicial RGPD e Lei n.º 58/2019 para PME. | Ainda não aberto. |

O **FKT Dev** é legado e fica fora do catálogo comercial, da landing page e da navegação pública. O código e os dados históricos devem ser preservados até existir uma decisão própria de descontinuação.

### FKT Works — do terreno ao escritório

O Works destina-se sobretudo a fiscais de obra independentes e pequenas equipas técnicas. Reúne:

1. **Obra e contexto:** identificação da obra, cliente e intervenientes.
2. **Diário e visitas:** registo do que aconteceu e da informação relevante.
3. **Ocorrências:** descrição, classificação, fotografias e histórico.
4. **Análise e decisão:** contexto, referências, análise técnica e decisão registada.
5. **Acções:** responsáveis, prazos, estado e acompanhamento.
6. **Relatórios:** consulta e preparação de relatórios de visita.

O produto distingue uma quantidade reportada pelo Empreiteiro de uma medição aprovada pelo Fiscal. Um registo de execução não equivale, por si só, a certificação, factura ou pagamento. O Works não substitui um ERP nem o planeamento global da empreitada.

### Limites dos módulos

- **Inspect:** não certifica nem garante conformidade legal; os limites e frequências HACCP dependem do estabelecimento e do seu plano.
- **Perito:** distingue observação, evidência, hipótese, análise, conclusão e recomendação. Não substitui a competência do técnico nem anuncia certificação ou avaliação formal de mercado.
- **Lex:** FIRAC organiza a análise; não é aconselhamento jurídico automático nem valida prazos legais.
- **Vet:** não substitui actos clínicos nem a responsabilidade médico-veterinária.
- **Compliance:** não certifica nem garante conformidade, não substitui aconselhamento jurídico e não decide automaticamente a aplicabilidade de obrigações.

## Modelo de utilização e permissões

O modelo documentado assenta num espaço de trabalho principal por conta. O espaço de trabalho define o contexto de membros, papéis e permissões. O utilizador trabalha num módulo de cada vez; a mudança de módulo não funde nem transforma dados de outros domínios.

A administração distingue o **Administrador Global FKT**, o **Administrador do espaço de trabalho** e os restantes utilizadores. As permissões têm de ser impostas no servidor e na base de dados: ocultar uma opção na interface não substitui autorização server-side, Row Level Security (RLS) ou privilégios SQL.

## Manual de utilizador e suporte

A Base de Conhecimento é o manual de utilização da plataforma, organizado por módulo, categoria e pesquisa. Deve explicar pré-condições, permissões, navegação, passos, resultado esperado e limitações. As instruções operacionais só podem ser publicadas quando o percurso estiver implementado, publicado e validado.

- **[Abrir o Manual de Utilizador FKT](docs/support/FKT-GUIA-DO-UTILIZADOR.md)** — visão geral, conta, espaço de trabalho, permissões, pesquisa, FKT Works, modo offline, relatórios, suporte e estado dos restantes módulos.
- [Regras de manutenção e publicação das FAQ](docs/FAQ-MAINTENANCE.md)
- [Definição do FKT Perito](docs/product/FKT-PERITO-PRODUCT-BRIEF.md)
- [Definição do FKT Compliance](docs/product/FKT-COMPLIANCE-PRODUCT-BRIEF.md)
- [Estratégia de segurança, certificação e conformidade](docs/strategy/FKT-SECURITY-CERTIFICATION-AND-COMPLIANCE-STRATEGY.md)
- [Matriz de capacidades Campo / Escritório](docs/product/FKT-CAMPO-ESCRITORIO-CAPABILITY-MATRIX.md)
- [Onboarding modular](docs/architecture/FKT-MODULAR-ONBOARDING.md)
- [Documentação de suporte](docs/support/)

## Arquitectura e tecnologias

**Aplicação:** React 18, TypeScript, Vite, React Router, TanStack Query, Tailwind CSS, Radix UI, shadcn/ui, Vitest e Testing Library.

**Dados e serviços:** Supabase Auth, PostgreSQL, Row Level Security (RLS), Supabase Storage, migrações SQL versionadas em `supabase/migrations/` e testes de base de dados em `supabase/tests/`.

**Alojamento e CI:** Vercel e GitHub Actions.

Um build ou workflow aprovado não equivale à validação funcional de todos os percursos, perfis, permissões ou condições de produção. A disponibilidade de cada módulo tem de ser confirmada separadamente.

## Desenvolvimento local

### Requisitos

- Node.js 22;
- npm e Git;
- Supabase CLI e Docker para testes locais da base de dados.

### Instalação

```bash
git clone https://github.com/hubrollbox/fact-knowledge-tool.git
cd fact-knowledge-tool
npm ci
```

Copie `.env.example` para `.env.local` (em Windows PowerShell: `Copy-Item .env.example .env.local`) e configure:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Confirme os valores no projecto Supabase autorizado. Nunca coloque no frontend ou em ficheiros versionados chaves `service_role`, segredos, palavras-passe ou credenciais.

Inicie a aplicação:

```bash
npm run dev
```

O Vite está configurado para a porta 8080; utilize o endereço indicado no terminal.

### Comandos

| Comando | Finalidade |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run build:dev` | Build em modo development |
| `npm run preview` | Pré-visualização do build |
| `npm run lint` | ESLint |
| `npm test` | Testes Vitest |
| `npm run test:watch` | Vitest em modo watch |

### Testes locais da base de dados

O workflow [Supabase Database Tests](.github/workflows/database-tests.yml) reconstrói uma instância Supabase local a partir das migrações e executa verificações e testes pgTAP.

```bash
supabase start
supabase db reset --local
supabase test db --local
supabase stop
```

Estes comandos actuam sobre a instância local. `supabase db reset --local` elimina os dados locais existentes. Salvaguarde previamente o que for necessário.

**Não execute `supabase db push`, `supabase migration repair`, `supabase link` ou comandos dirigidos à produção como parte da configuração inicial.** A aplicação de migrações remotas exige revisão específica, confirmação do projecto de destino e validação prévia. Não criar projectos Supabase ou bases de dados paralelos.

## Migrações e segurança dos dados

- Versionar alterações ao esquema em `supabase/migrations/`.
- Incluir ou actualizar testes em `supabase/tests/` para alterações relevantes.
- Aplicar RLS e privilégios mínimos; nunca confiar apenas na interface.
- Testar o isolamento entre espaços de trabalho e domínios.
- Preservar integridade referencial, consistência temporal e histórico.
- Não alterar manualmente o histórico remoto sem prova da correspondência entre SQL aplicado e ficheiros versionados.
- Não executar migrações remotas sem revisão e autorização explícitas.

A divergência histórica da migração Fase 3 do Inspect foi reconciliada e documentada na [issue #192](https://github.com/hubrollbox/fact-knowledge-tool/issues/192). A reconciliação preservou o histórico remoto e foi validada por reconstrução local e CI, sem reparação ou alteração SQL na base remota.

## Contribuir

Antes de alterar código, dados ou documentação:

1. Consultar as issues abertas e a documentação do módulo.
2. Confirmar o estado de `main` e trabalhar sobre uma versão actualizada.
3. Delimitar a alteração e evitar efeitos laterais noutros módulos.
4. Incluir testes para o comportamento alterado e permissões relevantes.
5. Rever o manual e as FAQ sempre que mudar um percurso, campo, permissão ou comportamento.
6. Executar as verificações relevantes antes de integrar.
7. Nunca incluir credenciais, dados pessoais reais ou segredos em commits, testes ou exemplos.
8. Não criar projectos, bases de dados ou ambientes paralelos sem decisão explícita do responsável.

## Licença

Todos os direitos reservados. Este repositório não concede uma licença open source.

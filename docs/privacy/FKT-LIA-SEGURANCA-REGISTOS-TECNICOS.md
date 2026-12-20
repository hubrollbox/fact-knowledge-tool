# FKT — Minuta de avaliação de interesse legítimo para segurança e funcionamento técnico

**Estado:** minuta interna para revisão; não aprovada como decisão jurídica nem como fundamento definitivo.  
**Data:** 18-12-2026  
**Entidade em avaliação:** Obtainssuccess, Lda.  
**Âmbito limitado:** tratamentos próprios da plataforma FKT relacionados com segurança, prevenção de abuso, diagnóstico de erros e integridade técnica.  
**Exclusões:** dados operacionais introduzidos pelos clientes nos workspaces, marketing, analytics comportamental, profiling, treino de modelos e qualquer finalidade não descrita abaixo.

> Esta minuta não é parecer jurídico, não substitui a análise dos contratos dos fornecedores e não autoriza a recolha adicional de dados, a alteração de logs, a publicação da Política de Privacidade ou a abertura de pilotos com dados pessoais reais.

## 1. Base jurídica a avaliar

A hipótese de trabalho é o artigo 6.º, n.º 1, alínea f), do RGPD: tratamento necessário para interesses legítimos prosseguidos pelo responsável ou por terceiro, desde que não prevaleçam os interesses ou direitos e liberdades fundamentais do titular.

A avaliação considera também o considerando 47 do RGPD (expectativas razoáveis e relação com o titular) e o artigo 21.º (direito de oposição, quando aplicável).

O artigo 32.º do RGPD estabelece obrigações de segurança, mas **não constitui, por si só, uma base jurídica autónoma** para cada operação de tratamento. A base jurídica deve ser determinada por finalidade e categoria de dados.

## 2. Teste de finalidade

### Interesse legítimo identificado

A Obtainssuccess, Lda. tem interesse em:
- proteger a disponibilidade, confidencialidade e integridade da plataforma FKT;
- detectar e investigar acessos não autorizados, abuso de autenticação, utilização automatizada abusiva e incidentes técnicos;
- diagnosticar falhas que impeçam a prestação do serviço ou comprometam a integridade dos registos;
- manter evidência técnica proporcional para investigar incidentes e defender direitos em situações concretas.

Estes interesses são, em princípio, lícitos e concretos. Não abrangem vigilância geral dos utilizadores, avaliação de produtividade, monitorização de trabalhadores dos clientes, publicidade ou análise comercial de comportamento.

### Benefício esperado

Registos técnicos mínimos podem permitir relacionar um evento com uma conta/sessão, pedido, serviço ou erro, detectar padrões de abuso e reconstruir incidentes. Sem registos adequados, a investigação e contenção de incidentes pode ficar materialmente limitada.

O benefício não justifica guardar indiscriminadamente payloads, conteúdo de documentos, fotografias, comentários, consultas completas ou identificadores em todos os eventos.

## 3. Teste de necessidade

A necessidade é plausível para alguns metadados técnicos, mas **não está demonstrada para todos os campos actualmente disponibilizados pelos fornecedores**.

| Categoria observada/documentada | Necessidade potencial | Limite proposto |
|---|---|---|
| Data/hora, serviço, tipo de evento, resultado/código de erro, request/trace ID | Correlacionar falhas e incidentes | Preferir identificadores técnicos e eventos estruturados |
| Identificador de conta ou sessão | Investigar acesso indevido e associar eventos | Acesso restrito; pseudonimizar quando a identificação directa não seja necessária |
| Endereço IP e dados de rede | Investigar abuso, origem técnica e incidentes | Recolher/consultar apenas quando necessário; limitar granularidade e retenção |
| User-agent e metadados de dispositivo | Diagnóstico e investigação de padrões de abuso | Evitar fingerprinting e combinações persistentes desnecessárias |
| URL, caminho e referer | Diagnóstico de pedidos e rotas | Remover parâmetros, tokens e conteúdo que possam identificar pessoas ou revelar dados operacionais |
| Mensagens/objetos de erro completos | Diagnóstico pontual | Não registar por defeito; sanitizar e remover payloads, credenciais e dados pessoais |
| SQL/consultas e metadados de base de dados | Diagnóstico de falhas de base de dados | Não guardar valores de parâmetros nem conteúdo de registos; acesso excepcional e controlado |
| Dados de Storage e caminhos de objectos | Investigar falhas de acesso e integridade | Não copiar nomes/conteúdo de ficheiros para logs de segurança sem necessidade demonstrada |

A informação disponível confirma que a Supabase disponibiliza fontes de logs de autenticação, auditoria, Edge Functions, pooler, PostgreSQL, PostgREST e Storage, e que foram observados nomes de campos como identificadores de conta/sessão, IP, user-agent, URLs e, em alguns registos, SQL/mensagens de erro. Esta observação não demonstra que todos os campos estejam preenchidos em todos os eventos, nem que a Obtainssuccess controle a retenção de cada fonte.

Foi concluída uma revisão direccionada dos pontos de logging anteriormente identificados, incluindo `src/lib/error-utils.ts`, `src/main.tsx` e as Edge Functions `oauth-callback`, `oauth-init`, `service-proxy`, `oauth-disconnect` e `save-oauth-credentials`. No estado actual da `main`, `formatDatabaseError` regista apenas um código de erro validado; os fluxos OAuth registam mensagens/eventos fixos e, em alguns casos, metadados limitados (por exemplo, fornecedor, estado HTTP ou código de erro), sem serializar os objectos de erro, tokens ou payloads. Não foi identificada nestes pontos uma correcção adicional pequena e segura que justifique alterar o comportamento. Esta verificação é direccionada aos pontos anteriormente assinalados e não equivale a uma auditoria exaustiva de todos os logs ou dos registos geridos pelos fornecedores.

### Alternativas menos intrusivas

Antes de aceitar cada categoria, devem ser consideradas:
1. eventos estruturados com códigos de erro em vez de objectos completos;
2. remoção/redacção de tokens, emails, parâmetros de URL, conteúdo de pedidos e valores SQL;
3. identificadores pseudónimos ou rotativos quando a identidade directa não seja necessária;
4. amostragem ou redução de detalhe em eventos de baixo risco;
5. consulta excepcional, com registo de acesso, para investigação de incidentes;
6. desactivação de campos ou fontes que não tenham finalidade demonstrada.

**Conclusão do teste de necessidade:** metadados técnicos mínimos parecem necessários para finalidades concretas de segurança e diagnóstico. A necessidade de IP, user-agent, URLs completas, SQL e objectos de erro integrais não está demonstrada de forma geral. A utilização desses campos deve ficar condicionada à confirmação técnica, minimização e justificação por fonte.

## 4. Teste de ponderação

### Impacto possível nos titulares

Os registos podem permitir identificar ou individualizar utilizadores e dispositivos através de IP, identificadores de conta/sessão, user-agent e contexto temporal. URLs, referers, SQL ou mensagens de erro podem, dependendo dos valores, revelar informação sobre utilização da plataforma ou dados de clientes.

Riscos principais:
- acesso interno indevido ou consulta excessiva;
- exposição de tokens, emails ou conteúdo operacional em mensagens de erro;
- correlação de actividade de uma pessoa ao longo do tempo;
- acesso por fornecedores e subprocessadores, incluindo a partir de localizações fora do EEE;
- conservação por períodos superiores ao necessário ou desconhecidos.

Não foi demonstrado que os logs sejam usados para avaliar desempenho profissional, tomar decisões sobre titulares, criar perfis comerciais ou monitorizar sistematicamente trabalhadores. Tais usos ficam fora do interesse aqui avaliado e não são autorizados por esta minuta.

### Expectativas razoáveis

Um utilizador que cria uma conta ou utiliza uma plataforma empresarial pode razoavelmente esperar registos técnicos limitados para autenticação, segurança, prevenção de abuso e diagnóstico. Não é razoável presumir que espere registo indiscriminado de conteúdo, acompanhamento comportamental detalhado ou conservação sem prazo definido.

No contexto de workspaces empresariais, os trabalhadores e terceiros cujos dados são introduzidos por clientes podem não ter uma relação directa com a Obtainssuccess. A sua expectativa de transparência e minimização é, por isso, especialmente relevante. Os logs de segurança da plataforma devem evitar incorporar o conteúdo operacional dos clientes.

### Salvaguardas necessárias para reduzir o impacto

Antes de considerar concluída a ponderação, devem ser verificadas e implementadas, conforme aplicável:
- acesso aos logs limitado a pessoas autorizadas e apenas para suporte, segurança ou investigação;
- autenticação forte nas contas administrativas e revisão periódica de permissões;
- registo de consultas/exportações administrativas relevantes;
- sanitização de mensagens de erro, URLs, referers e SQL;
- proibição de inserir tokens, palavras-passe, conteúdo de documentos ou fotografias nos logs;
- separação entre logs de segurança da plataforma e histórico operacional dos workspaces;
- prazos por fonte e categoria, com eliminação/expiração verificável;
- informação transparente na Política de Privacidade e canal para exercício do direito de oposição;
- avaliação de fornecedores, subprocessadores, localizações e transferências internacionais;
- procedimento de resposta a incidentes e revisão periódica desta avaliação.

A declaração do responsável de que é o único administrador interno foi registada anteriormente, e a equipa Vercel devolveu um único membro OWNER numa consulta efectuada. A lista de membros/permissões da organização Supabase não ficou confirmada de forma independente. A declaração não substitui a verificação técnica dos acessos de fornecedores e do pessoal dos próprios fornecedores.

### Resultado provisório da ponderação

O interesse de segurança pode prevalecer relativamente a metadados técnicos mínimos, com acesso restrito, transparência e retenção limitada. **Não há elementos suficientes para concluir que prevalece relativamente à recolha ou conservação generalizada de IP, user-agent, URLs completas, SQL, mensagens de erro integrais ou payloads.**

O resultado é, portanto, condicional e parcial. Não deve ser usado como validação global de todos os logs ou fornecedores.

## 5. Retenção e acesso — decisões ainda em falta

Não atribuir nesta minuta um prazo numérico único. A evidência disponível não confirma a retenção efectiva por fonte Supabase nem todas as categorias de registos Vercel. A indicação anteriormente consultada de uma hora para runtime logs no plano Vercel Hobby não esclarece retenção de logs de build, deployment, segurança ou outros registos, nem substitui confirmação contratual.

Para cada fonte devem ser registados:
- fornecedor e produto;
- categoria e campos efectivamente presentes;
- finalidade e necessidade;
- localização e subprocessadores relevantes;
- perfis de acesso e método de auditoria;
- retenção contratual e configuração efectiva;
- procedimento de eliminação/expiração;
- limitações e prova da verificação.

Enquanto estes dados não estiverem confirmados, a retenção permanece uma lacuna material e a ponderação não pode ser considerada concluída.

## 6. Direito de oposição e transparência

Quando o tratamento se basear no artigo 6.º, n.º 1, alínea f), o titular pode exercer o direito de oposição nos termos do artigo 21.º do RGPD. Cada pedido deve ser analisado em função da finalidade e dos motivos invocados, sem recusa automática nem promessa de eliminação de registos necessários à segurança, cumprimento de obrigações legais ou defesa de direitos.

A informação ao titular deve identificar a finalidade, a base jurídica, as categorias relevantes, os destinatários/fornecedores, as transferências aplicáveis, o prazo ou critério de conservação e o direito de oposição. A Política de Privacidade só deve ser alterada depois da confirmação dos fluxos reais e da revisão jurídica.

## 7. Decisão proposta para validação

Propõe-se, sujeito a revisão jurídica e confirmação técnica, que a Obtainssuccess, Lda.:
1. reconheça como interesse legítimo potencial a segurança, prevenção de abuso, diagnóstico de erros e integridade técnica do FKT;
2. limite a finalidade a esses objectivos, excluindo monitorização de produtividade, publicidade, profiling e análise comportamental;
3. considere admissíveis apenas os metadados mínimos cuja necessidade seja demonstrada por fonte;
4. não aprove, por defeito, a recolha generalizada de payloads, objectos de erro integrais, URLs completas, SQL com valores ou conteúdo operacional;
5. mantenha pendentes os prazos, acessos, fornecedores, subprocessadores e transferências até existir evidência;
6. conclua a revisão dos pontos de logging no código e configure minimização antes de qualquer piloto com dados pessoais reais;
7. submeta esta avaliação, a matriz de tratamentos e a Política de Privacidade a revisão jurídica antes de aprovar a base jurídica.

## 8. Checklist de conclusão

- [x] Interesse legítimo potencial descrito de forma específica.
- [x] Categorias de dados e riscos conhecidos identificados, sem presumir conteúdo de cada registo.
- [x] Alternativas menos intrusivas e salvaguardas propostas.
- [x] Resultado provisório e limites da ponderação expressos.
- [ ] Confirmar campos e valores efectivamente registados por fonte, sem copiar dados pessoais para a documentação.
- [ ] Confirmar retenção e eliminação por fonte Supabase e Vercel.
- [ ] Confirmar acessos internos e de fornecedores, incluindo organização Supabase.
- [ ] Confirmar contratos, subprocessadores, localizações e transferências dos serviços efectivamente utilizados.
- [x] Rever os pontos de logging anteriormente identificados no código; não foi necessária nova alteração (revisão direccionada de 18-12-2026).
- [ ] Validar a informação ao titular e o processo de oposição.
- [ ] Obter revisão e aprovação jurídica da avaliação.

**Estado final desta minuta:** preparada para revisão. Não aprovada, não publicada e não suficiente para fechar a issue #473. Nenhum dado, log, configuração, fornecedor, plano, política pública ou base de dados foi alterado.


## 6. Fotografia actual dos fornecedores e integrações — 18-12-2026

Esta secção regista apenas o que foi confirmado por leitura do repositório, metadados das contas ligadas e documentação pública. **Uma função implantada ou uma integração no código não prova que exista uma conta contratada, segredo configurado, utilização efectiva ou transferência de dados.** Não foram consultados valores de segredos, conteúdos de mensagens, dados de utilizadores ou logs individuais.

### 6.1 Fornecedores com utilização técnica confirmada

| Fornecedor | Evidência actual | Dados/finalidade visíveis | O que continua por confirmar |
|---|---|---|---|
| **Supabase** | Organização ligada `rollbox`, plano Free; projecto FKT `gllrqrqonwuacjxbtgnp`, região `eu-west-1`, estado `ACTIVE_HEALTHY`. O frontend usa `@supabase/supabase-js`; as Edge Functions usam Supabase Auth/DB/Storage. | Contas, autenticação, dados dos workspaces, ficheiros e metadados técnicos/logs, conforme funcionalidades utilizadas. | Entidade jurídica titular da conta e aceitação/eficácia do DPA; lista de subprocessadores efectivamente relevantes; acessos internos; retenção por fonte e localização dos logs/telemetria. A região da base de dados não prova residência de todos os dados auxiliares. |
| **Vercel** | Projecto `fkt-fact-knowledge-tool` na equipa `rollbox`; deployment Production `READY`. A configuração do projecto devolveu Web Analytics activo. O plano Hobby foi confirmado em consulta anterior e mantém-se como contexto contratual. | Alojamento/deployment do frontend; Web Analytics está marcado como activo no projecto. | Entidade contratante e termos aceites; dados/campos recolhidos pelo Web Analytics e retenção efectiva; logs de plataforma/build/deployment; subprocessadores/localizações. O DPA público consultado aplica-se a clientes Pro e Enterprise, não demonstra cobertura para o plano Hobby. A utilização comercial do Hobby também permanece um bloqueio contratual já registado. |

### 6.2 Serviços com integração implantada, mas utilização/contratação não demonstrada

| Serviço | Evidência actual | Tratamento potencial | Estado probatório |
|---|---|---|---|
| **Resend** | A Edge Function `core-workspace-invitations` está `ACTIVE` na Supabase e chama `https://api.resend.com/emails`. O código envia destinatário, nome do workspace, URL de login, assunto e texto de confirmação. Lê `RESEND_API_KEY` e `INVITATIONS_FROM_EMAIL` do ambiente. | Envio de email transaccional; o fornecedor recebe pelo menos endereço de email e conteúdo da mensagem. | Não foi inspeccionado o valor nem confirmada a presença dos segredos, nem testada entrega. O responsável confirmou que existe uma conta Resend do FKT e que está configurada para envio. Esta é uma confirmação declarativa; não foi feito teste de entrega nem inspeccionado qualquer segredo. Continuam por confirmar a entidade contratante, o plano, a aceitação/eficácia do DPA, os subprocessadores efectivamente relevantes e os detalhes de retenção aplicáveis à conta. A documentação Resend indica armazenamento de dados nos EUA; a retenção anunciada para planos Free/Pro/Scale é 30 dias, mas o plano FKT não foi confirmado. |
| **Stripe** | As Edge Functions `create-module-checkout` e `stripe-webhook` estão `ACTIVE`; o repositório contém integração e variáveis esperadas para Stripe. | Checkout/subscrições de módulos e eventos de pagamento, se activados e utilizados. | Não foi inspeccionado o valor/presença de `STRIPE_SECRET_KEY`, nem confirmada conta, contrato, checkout ou pagamento real. A implantação das funções não prova utilização comercial. A decisão de produto V1 mantém pagamentos/checkout fora do âmbito activo; manter como integração técnica implantada, não como fornecedor de pagamentos comprovadamente em uso. |
| **Google, Microsoft e GitHub** | As funções OAuth correspondentes estão `ACTIVE`; o código suporta Google, Microsoft e GitHub. | Autenticação/ligação de serviços externos e acesso a dados dos serviços, se uma conta for efectivamente ligada. | Não há evidência nesta verificação de contas ligadas, tokens válidos ou utilização. A matriz de dados mantém estas integrações fora do piloto até decisão expressa. Determinar o papel jurídico de cada fornecedor por fluxo, sem os classificar automaticamente como subcontratantes. |

### 6.3 Alternativa não confirmada como fornecedor activo

- **Cloudflare:** não há evidência de Cloudflare Pages como alojamento de produção. Contudo, a integração Cloudflare Workers está ligada ao GitHub e, nesta PR, o bot oficial confirmou um build de preview em curso, ainda sem deployment. Assim, Cloudflare deve constar como fornecedor de CI/build e potencial alojamento de previews, mas não como alojamento de produção nem como processador de dados de utilizadores finais sem prova de tráfego/preview publicado. Documentação: https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/ e https://www.cloudflare.com/trust-hub/privacy-and-data-protection/

### 6.4 Documentação pública oficial consultada — 20/12/2026

A documentação pública permite apurar as condições gerais, os mecanismos de transferência e os subprocessadores publicados. Não substitui a prova de qual contrato, plano ou configuração está associado à conta FKT.

**Supabase**
- DPA: https://supabase.com/legal/customer-resources/data-processing-addendum
- FAQ oficial sobre residência e transferências: https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq
- Guia RGPD: https://supabase.com/docs/guides/security/gdpr-compliance
- Regiões disponíveis: https://supabase.com/docs/guides/platform/regions
- Lista de subprocessadores: https://supabase.com/legal/customer-resources/subprocessor-list

O projecto FKT está configurado em `eu-west-1`. A documentação confirma que a região escolhida aloja a base de dados principal, Auth, Storage e backups. Não garante que todos os dados auxiliares permaneçam nessa região: informação de conta/facturação, suporte, telemetria/logs e distribuição CDN podem envolver outros locais. A Supabase declara que logs/telemetria operacionais são ingeridos e armazenados em centros de dados da UE; o suporte pode ser prestado por equipas globais. A região europeia é, portanto, um controlo relevante, mas não prova residência integral nem elimina a análise de transferências.

**Vercel**
- DPA: https://vercel.com/legal/dpa
- Trust Center e subprocessadores: https://security.vercel.com
- Web Analytics: https://vercel.com/docs/analytics
- Privacidade e dados recolhidos pelo Web Analytics: https://vercel.com/docs/analytics/privacy-policy

O DPA público consultado aplica-se a clientes Pro e Enterprise. O contexto técnico/contratual registado para o FKT é o plano Hobby; não há, por isso, prova de que o DPA publicado cubra a conta actual. A configuração do projecto indica Web Analytics activo. A Vercel descreve este produto como recolha agregada/anónima, sem associação a identificadores pessoais ou endereços IP. Esta descrição do produto não dispensa confirmar configuração e eventos personalizados activos na conta.

**Resend**
- DPA: https://resend.com/legal/dpa
- RGPD, localização, transferências e retenção: https://resend.com/security/gdpr
- Subprocessadores: https://resend.com/legal/subprocessors

A documentação actual indica que os dados de cliente — incluindo conteúdo de mensagens e registos de entrega — são armazenados nos EUA, mesmo quando se escolhe uma região europeia para envio. As transferências são enquadradas pelas Cláusulas Contratuais-Tipo e pelo EU-U.S. Data Privacy Framework. A Resend declara que o DPA do artigo 28.º está em vigor para todas as contas após registo. A retenção publicada para email e logs é de 30 dias nos planos Free, Pro e Scale; após cessação da conta, os dados remanescentes são eliminados no prazo indicado de 90 dias. O plano concreto da conta FKT continua por confirmar. A lista pública de subprocessadores, actualizada em 09/12/2026, inclui fornecedores nos EUA, entre os quais AWS, Cloudflare, Datadog, Google, Stripe, Supabase e Vercel; a inclusão na lista geral não prova que todos intervenham no envio transaccional usado pelo FKT.

**Stripe**
- DPA: https://stripe.com/legal/dpa
- FAQ oficial do DPA e transferências: https://stripe.com/legal/dpa/faqs
- Subprocessadores: https://stripe.com/legal/service-providers

A Stripe declara que o DPA integra o contrato de serviços e publica mecanismos de transferência, incluindo DPF e Cláusulas Contratuais-Tipo. A integração técnica do FKT não demonstra que exista conta activa, credenciais configuradas ou pagamentos realizados. Manter como integração implantada, não como fornecedor comprovadamente utilizado na V1.

**GitHub — repositório e desenvolvimento**
- DPA: https://github.com/customer-terms/github-data-protection-agreement
- Subprocessadores: https://docs.github.com/en/site-policy/privacy-policies/github-subprocessors

O repositório e o fluxo de pull requests/CI são alojados no GitHub. O DPA público consultado está associado a produtos/planos específicos (incluindo Enterprise Cloud, Teams e Copilot), pelo que não se presume que cubra a conta FKT. O GitHub deve ser tratado separadamente como fornecedor de desenvolvimento e alojamento de código, não como fornecedor de alojamento da aplicação nem como processador dos dados dos workspaces. Evitar colocar dados reais de clientes, credenciais ou segredos no repositório e nas issues.

**Google, Microsoft e GitHub**
- Google Cloud DPA: https://cloud.google.com/terms/data-processing-addendum
- Microsoft DPA: https://www.microsoft.com/licensing/docs/view/Microsoft-Products-and-Services-Data-Protection-Addendum-DPA
- GitHub DPA: https://github.com/customer-terms/github-data-protection-agreement
- GitHub subprocessadores: https://docs.github.com/en/site-policy/privacy-policies/github-subprocessors

Os fluxos OAuth estão implantados, mas não foi confirmada a ligação de contas externas. Não os classificar como subprocessadores do FKT sem confirmar que os utilizadores activaram essas integrações e qual o serviço concreto utilizado. GitHub como alojamento do código-fonte e GitHub como fornecedor OAuth são finalidades distintas.

As listas públicas de subprocessadores são listas gerais do fornecedor e **não provam que cada entidade listada tenha tratado dados FKT**. Devem ser cruzadas com os produtos e funcionalidades efectivamente utilizados.

### 6.5 Conclusão e pendências

1. **Supabase:** fornecedor activo confirmado; projecto na região `eu-west-1`. DPA e lista de subprocessadores públicos identificados. Falta comprovar a eficácia do DPA para a conta e mapear os fluxos auxiliares fora da região.
2. **Vercel:** alojamento e Web Analytics activos. O DPA público está limitado a Pro/Enterprise; o FKT está registado em Hobby. Este é um bloqueio contratual concreto a resolver antes de tratar dados pessoais reais em produção.
3. **Resend:** integração implantada e conta declarada pelo responsável como existente/configurada. A documentação pública confirma armazenamento nos EUA, mecanismos de transferência e retenção geral. Falta confirmar plano e obter evidência da versão do DPA associada à conta; não é necessário pedir ao utilizador que forneça a documentação pública.
4. **Stripe:** integração implantada, mas sem prova de uso comercial efectivo; fora do âmbito activo V1.
5. **Google/Microsoft/GitHub OAuth:** integrações implantadas, sem prova de contas ligadas; avaliar apenas se e quando forem activadas.
6. **Cloudflare:** fornecedor activo na integração GitHub/Workers para builds de preview; sem deployment de preview concluído nesta verificação e sem prova de alojamento de produção ou tratamento de dados de utilizadores finais.
7. **GitHub:** fornecedor activo de alojamento do repositório e colaboração de desenvolvimento; confirmar o plano e a cobertura contratual/DPA da conta. Não confundir esta função com o OAuth GitHub disponível na aplicação.
8. A documentação pública resolve as condições gerais dos fornecedores, mas não prova a entidade contratante, o plano, a aceitação contratual ou a configuração concreta das contas FKT.

**Acção seguinte:** concluir a verificação técnica/contratual das contas Supabase, Vercel e Resend. Não pedir ao utilizador para procurar páginas públicas que já foram identificadas. Não solicitar nem registar chaves, tokens ou outros segredos. A política de privacidade só deve ser finalizada depois de resolvidos os pontos contratuais e de confirmadas as configurações efectivas.

# FKT — Registo, acesso e onboarding modular

## Regra normativa vigente — reconciliação de 13-12-2026

Esta secção prevalece sobre decisões e notas históricas incompatíveis abaixo.

- **FKT Core:** gratuito, sem subscrição própria, sem preço e sem pagamento. É um produto funcional autónomo de gestão operacional e, simultaneamente, a base comum dos módulos especializados.
- **Validade:** o Core é gratuito permanentemente, sem período experimental. A conta é bloqueada após 12 meses consecutivos sem actividade funcional iniciada por utilizador autorizado e concluída com sucesso. Uma subscrição activa de qualquer módulo mantém a conta activa até ao termo da subscrição. Terminado esse período, se a conta continuar sem actividade funcional há 12 meses ou mais, aplica-se o bloqueio. Login, navegação, leitura e automações sem acção funcional humana não contam como actividade.
- **Acesso inicial ao Core:** após registo, confirmação de email (quando exigida) e aceitação dos Termos aplicáveis, a conta pode concluir a configuração e utilizar o Core sem aprovação manual. A decisão manual do Administrador Global aplica-se à activação de módulos operacionais por workspace.
- **Activação de módulos na V1:** continua a ser individual por workspace e executada pelo Administrador Global, com actor, motivo e data auditáveis. A criação da conta não activa módulos.
- **Pagamentos futuros:** só depois de a integração estar implementada e validada se aplica a activação comercial após confirmação de pagamento válido pelo servidor. Escolher um plano, iniciar checkout ou receber um callback não verificado não prova pagamento.
- **Modelo comercial:** Solo, Pro e Enterprise permanecem os níveis comerciais transversais existentes; os módulos especializados continuam add-ons. O Core não ganha níveis comerciais nem uma subscrição própria.
- **Registo público:** mantém-se condicionado à resolução do bloqueio de privacidade #473.

O Core gratuito e a sua validade de 12 meses são regras de acesso, não um segundo modelo comercial. Não alterar estas regras nem o comportamento de produção sem decisão específica.

---

## Registo histórico — proposta comercial Works pós-V1 — Solo e Pro (06-12-2026)

Esta proposta é anterior à consolidação do modelo comercial transversal Solo, Pro e Enterprise. A associação Fiscal/Solo e Empreiteiro/Pro é apenas uma hipótese de enquadramento do Works; não cria planos independentes por módulo nem substitui o modelo comercial global.

Esta é uma decisão de produto para uma fase comercial posterior à versão 1. Não integra o onboarding nem concede acesso na V1: Core gratuito, sem pagamentos, checkout, subscrições, cobranças ou Stripe. Não significa que checkout, cobrança ou entitlements estejam implementados.

- Numa futura fase comercial, poderá ser apresentada a escolha entre **Solo (Fiscal)** e **Pro (Empreiteiro)**. Esta escolha não deve aparecer como subscrição operacional nem condicionar o onboarding da V1.
- O subscritor de qualquer um dos planos é sempre o **Owner/Proprietário** do workspace. Fiscal e Empreiteiro não são papéis Core, não são memberships e não são atribuídos por obra.
- Solo e Pro são planos comerciais. As diferenças funcionais devem ser expressas num catálogo de entitlements associado à subscrição e verificadas no servidor.
- Editor e Viewer são convidados pelo Owner e mantêm os respectivos papéis de acesso, independentemente do plano.
- Quando o modelo comercial for implementado após a V1, o plano escolhido não poderá, por si só, activar o módulo: a activação dependerá de subscrição válida e confirmação fiável do pagamento. Na V1, a activação de piloto é manual, individual, autorizada pelo Administrador Global e auditada.
- A implementação actual ainda não comprova checkout/entitlements Solo e Pro para Works. Até essa entrega, apresentar os planos como decisão de produto, não como subscrições operacionais.

## Registo histórico — reconciliação de 05-12-2026 (ultrapassada pela regra de 13-12-2026)

Esta secção é preservada para rastreabilidade. Não prevalece sobre a regra normativa de 13-12-2026.

### Decisões vigentes da versão 1

- O FKT Core é gratuito; não há pagamentos, checkout, subscrições, cobranças ou Stripe na versão 1.
- A conta é criada sem aprovação administrativa. O workspace Core é criado gratuitamente e não activa automaticamente módulos operacionais.
- A preferência/seleção de módulo não concede acesso. A activação é individual por workspace, executada pelo Administrador Global e registada com actor, motivo e data.
- Os MVP destinados a piloto são Works, Inspect, Perito e Compliance, cada um sujeito ao gate funcional, de segurança, privacidade e documentação definido na issue #511. A activação administrativa não substitui esse gate.
- Dev está retirado do catálogo activo; preservar código e dados históricos sem o apresentar como módulo disponível.
- O registo público permanece bloqueado até à resolução da issue #473. O código de registo existente não deve ser interpretado como autorização para abrir publicamente o registo.
- A aceitação expressa e versionada dos Termos está implementada no formulário de registo, enviada com a versão corrente e persistida pela infraestrutura de Auth/trigger e pela tabela `user_terms_acceptances`. A aceitação não equivale a consentimento de privacidade.
- A activação genérica auditada de módulos está instalada na Supabase oficial. A allowlist actual é Works (`obras`), Inspect, Perito, Lex (`juridico`) e Vet (`canil`). Core é criado automaticamente. Dev e Compliance não são activáveis por esta RPC nesta fase; Compliance só deve ser incluído depois de demonstrada a sua prontidão operacional e alinhada a allowlist com o gate #511.
- As RPCs de Administrador Global existem em produção; a sua existência e os testes SQL não substituem a validação do percurso autenticado real na interface.

### Estado técnico observado em `main`

- `src/pages/Login.tsx` exige uma caixa de aceitação dos Termos no registo e envia `CURRENT_TERMS_VERSION`.
- `src/contexts/AuthContext.tsx` envia a versão para o fluxo Supabase Auth; a persistência é complementada pelas migrações Core/Termos aplicadas na base oficial.
- `src/pages/ConfiguracaoInicial.tsx` cria o workspace gratuito seleccionando Core; para workspaces existentes só permite escolher módulos já activos.
- `src/hooks/useModuloActivo.ts` consulta `workspace_modules` para determinar os módulos activos e usa `user_workspace_preferences` apenas como preferência.
- `src/pages/CoreDashboard.tsx` ainda apresenta `CountdownWidgetsBoard` e `CorePlanner`; não é ainda o dashboard transversal «O que exige a minha atenção». A implementação read-only definida na issue #459 permanece pendente.
- A issue #473 continua aberta: a retenção efectiva dos logs Supabase, os acessos efectivos na organização Supabase e outras verificações de privacidade permanecem por confirmar. Não declarar a política nem a abertura pública do registo concluídas.

### Pendências Core que não devem ser marcadas como concluídas

1. Resolver as verificações de privacidade e logging da issue #473 antes de abrir o registo público.
2. Concluir o dashboard operacional read-only da issue #459, sem efeitos laterais nem contornar RLS.
3. Validar em sessão autenticada real o registo, confirmação de email, criação do Core, aceitação de Termos e acesso à consola Global Admin.
4. Validar a activação de um módulo num workspace autorizado e confirmar o registo de auditoria; não criar utilizadores ou dados artificiais em produção.
5. Separar e validar a informação de privacidade e eventuais consentimentos opcionais, sem os confundir com a aceitação dos Termos.

---


## Registo histórico — regra comercial e de acesso de 05-12-2026 (substituída em 13-12-2026)

> A regra normativa no início deste documento prevalece. As formulações abaixo são preservadas para rastreabilidade e não substituem a decisão de 13-12-2026.

- O registo é **público e aberto**, sem convite prévio obrigatório.
- A confirmação do endereço de email segue a configuração de Supabase Auth.
- O FKT Core básico é gratuito e não exige subscrição nem pagamento.
- Criar uma conta não activa automaticamente módulos pagos nem garante acesso a módulos que estejam limitados, em piloto ou indisponíveis.
- A escolha de um módulo pago inicia o processo comercial; a subscrição exige pagamento.
- A activação normal de um módulo pago deve ocorrer automaticamente após confirmação fiável do pagamento e validação das condições da subscrição.
- O Administrador Global pode activar módulos manualmente em backoffice para demonstrações, pilotos e testes. A operação deve identificar actor, workspace, módulo, motivo e data.
- A selecção/preferência de módulo não pode, por si só, conceder acesso a um módulo que não esteja activo.
- Não existe aprovação administrativa global como etapa normal do registo, nem aprovação manual como etapa normal de cada subscrição.

### Estado técnico confirmado em main — revisão de 04-12-2026

A implementação evoluiu desde o registo histórico abaixo:

1. A criação inicial do workspace Core gratuito está implementada; não exige subscrição nem activa automaticamente um módulo pago.
2. A preferência de módulo não concede acesso. O acesso depende de existir uma activação válida em `workspace_modules`.
3. Existe activação administrativa manual com registo de auditoria para demonstrações, pilotos e testes. Não substitui um pagamento.
4. Existe código de checkout e webhook Stripe para módulos já previstos no mapa de preços, mas a presença do código não comprova configuração operacional em produção.
5. O checkout/webhook ainda não inclui Compliance. A configuração de secrets, Price IDs e webhook em produção não está comprovada.
6. No catálogo consultado, Works está activo mas limitado a convite; Inspect e Compliance permanecem desactivados. A abertura do registo público não altera, por si só, a disponibilidade ou as regras de activação dos módulos. A presença de páginas ou código não significa que um módulo esteja pronto para utilização comercial.
7. O percurso de configuração inicial cria o Core e recolhe o nome do workspace. Ainda não recolhe contexto profissional, tipo de organização, relação do utilizador com a organização ou autorizações específicas.
8. O registo/login ainda não regista aceitação expressa e versionada dos Termos.

**Regra de implementação da versão 1:** manter o Core gratuito e utilizável; disponibilizar apenas módulos que tenham implementação funcional, autorização server-side, documentação e condições comerciais efectivamente operacionais. A activação paga depende de confirmação fiável do pagamento. A activação administrativa excepcional exige actor, workspace, módulo, motivo e data. Não activar Compliance nem Inspect apenas para fazer o catálogo parecer completo.

---
## Estado técnico confirmado em main — auditoria de 04-12-2026; regra de acesso actualizada em 05-12-2026

Esta secção substitui, para efeitos de leitura do estado actual, as descrições históricas datadas de 29-11-2026 que permanecem abaixo como registo de decisões e implementação anterior.

A auditoria do código e das migrations actualmente presentes em `main` confirma:

- O registo em `src/pages/Login.tsx` recolhe email e palavra-passe. Não apresenta uma aceitação expressa dos Termos nem envia uma versão de termos para persistência.
- O fluxo de confirmação de email é preparado em `src/contexts/authRedirect.ts`: o destino seguro é preservado e o callback regressa a `/login` com o parâmetro `next`. O destino por omissão é `/configuracao-inicial`.
- `ProtectedRoute` exige autenticação, workspace e módulo activo; utilizadores sem workspace são encaminhados para `/configuracao-inicial`.
- `src/pages/ConfiguracaoInicial.tsx` permite escolher um workspace existente ou criar um novo. Na criação, recolhe o nome do workspace e o módulo disponível; não recolhe tipo de organização, função profissional, poderes de representação ou autorizações.
- `workspace_modules` é a fonte de verdade para os módulos activos por workspace.
- `user_workspace_preferences` guarda a preferência individual de módulo; não activa módulos.
- `workspaces.modulo` permanece como campo legado/primário. Não concede acesso por si só; o fallback do frontend só é aceite quando o módulo também consta dos módulos activos.
- `workspace_module_onboarding` guarda apenas estado e etapa de onboarding por workspace+módulo. Os estados actualmente definidos são `not_started`, `in_progress` e `completed`.
- A criação do workspace, activação do primeiro módulo, preferência individual e início do onboarding Works é feita pela RPC `create_workspace_with_module`.
- A selecção de módulo usa `select_workspace_module`; a activação de novos módulos pelo fluxo comum está limitada a Works. A activação de outros módulos depende dos caminhos privilegiados próprios.
- O onboarding Works é marcado como concluído por trigger após a criação da primeira obra. Isto não equivale a uma validação da organização, da identidade profissional ou de requisitos legais.
- As páginas públicas `src/pages/Termos.tsx` e `src/pages/Privacidade.tsx` existem, mas a sua existência não constitui prova de aceitação ou de consentimento registado.

### Lacunas confirmadas

1. **Contexto profissional e organização:** o percurso normal não distingue profissional individual, trabalhador independente, empresa ou membro convidado.
2. **Papel e autoridade:** não recolhe nem verifica a relação do utilizador com a organização. Os papéis técnicos de workspace não devem ser confundidos com qualificações profissionais ou poderes de representação.
3. **Termos:** os Termos afirmam que a criação de conta implica aceitação, mas o registo não exige acção expressa nem guarda versão, actor e data/hora da aceitação. Existe uma divergência entre o texto jurídico e a experiência técnica.
4. **Privacidade e consentimento:** não foi identificado no registo normal um fluxo separado para consentimentos opcionais. A informação de privacidade deve ser disponibilizada, sem criar um consentimento genérico para tratamentos necessários à prestação do serviço.
5. **Requisitos granulares:** o modelo actual não representa requisitos por conta, workspace, membro, módulo ou operação, nem estados como declarado, em verificação, verificado, recusado ou não aplicável.
6. **Progresso:** o estado actual é demasiado geral para mostrar requisitos aplicáveis e bloqueios proporcionais. O trigger Works apenas observa a criação da primeira obra.
7. **Validação:** não existe no percurso auditado um mecanismo transversal que distinga dados declarados de dados verificados por uma fonte ou actor competente.

### Regras para a evolução

- Não pedir NIF, documentos de identificação, comprovativos empresariais ou prova de representação a todos os utilizadores por defeito.
- Definir finalidade, necessidade, fundamento jurídico, acesso e conservação antes de recolher cada categoria de dados.
- Distinguir aceitação contratual dos Termos, disponibilização da informação de privacidade, consentimentos opcionais e autorizações específicas.
- Registar a versão exacta dos Termos aceite, actor e data/hora; preservar o histórico quando existam novas versões.
- Não tratar a consulta da Política de Privacidade como consentimento.
- Não apresentar informação declarada pelo utilizador como verificada.
- Aplicar bloqueios apenas à operação, organização ou módulo que dependa do requisito pendente.
- Reutilizar workspace, membership, módulos activos e configurações dos módulos existentes; não criar fontes de identidade ou directórios paralelos sem necessidade demonstrada.
- Manter as verificações de autorização no servidor/base de dados, com RLS e validação de relações entre workspaces.
- Não criar uma tabela genérica nem uma migração até estar aprovada a matriz de requisitos e auditadas as estruturas já existentes.

### Próxima sequência aprovada para implementação

1. Definir a matriz mínima de requisitos por tipo de utilizador, organização, papel, módulo e operação.
2. Rever juridicamente a relação entre os Termos, o momento de contratação e o mecanismo de aceitação; alinhar a Política de Privacidade com as operações efectivas.
3. Especificar o registo de aceitação dos Termos e, separadamente, os consentimentos opcionais e autorizações específicas.
4. Definir o modelo de requisitos e histórico, incluindo âmbito, estado, actor, fonte/método de verificação, timestamps e validade quando aplicável.
5. Preparar migração aditiva, RLS, RPCs e testes negativos por papel/workspace.
6. Implementar a interface progressiva, retomável e responsiva.
7. Actualizar o Manual de Utilizador e FAQs apenas depois de os fluxos estarem implementados e validados.

### Limites desta auditoria

A descrição acima resulta da leitura do código e das migrations versionadas em `main`, bem como da documentação de auditoria Core existente. Não constitui uma nova consulta ao catálogo da Supabase nem confirma por si só que o histórico remoto de migrations coincide integralmente com o repositório. Não foram aplicadas alterações à base de dados nesta auditoria.

---

## Registo histórico — arquitectura e implementação de 29-11-2026

O conteúdo seguinte preserva o registo histórico da proposta e da implementação modular inicial. As afirmações de estado abaixo não devem ser interpretadas como descrição actual de `main` quando contrariem a secção superior.

## Princípios de arquitectura

1. Uma identidade Auth por pessoa.
2. Um workspace principal por conta, mantendo a regra e os dados existentes.
3. Os módulos são activados ao nível do workspace.
4. Cada utilizador escolhe o módulo em que está a trabalhar; essa escolha não deve alterar a escolha dos restantes membros.
5. A configuração operacional é específica do módulo e pertence ao workspace, não à conta pessoal.
6. A mudança de módulo não elimina nem substitui configurações ou dados de outros módulos.
7. O onboarding pode ser interrompido e retomado.
8. Um passo opcional não bloqueia o acesso ao que já está configurado.
9. As permissões são verificadas no servidor/base de dados; nunca confiar em metadados editáveis pelo utilizador para conceder acesso.
10. A migração é aditiva. Não apagar nem renomear `workspaces.modulo` nesta fase.

## Modelo de dados modular

### Manter

- `auth.users`: identidade e autenticação.
- `workspaces`: workspace principal e proprietário.
- `workspace_members`: associação de membros e papéis.
- Todas as tabelas operacionais actuais dos módulos.

### Acrescentar

- `workspace_modules`: módulos activados por workspace, com estado, data de activação e actor. Chave única por workspace e módulo.
- `user_workspace_preferences`: módulo activo/preferido por utilizador dentro do workspace. Chave única por utilizador e workspace. O módulo escolhido tem obrigatoriamente de estar activado em `workspace_modules`.
- `workspace_module_onboarding`: estado de configuração por workspace e módulo (estado, etapa actual, conclusão e datas). Não guardar aqui dados operacionais.
- Configurações específicas devem ficar em tabelas relacionais do módulo quando o domínio o exigir. Não introduzir um JSON genérico como substituto de um modelo de domínio.

Não criar uma tabela `profiles` sem um requisito funcional concreto que justifique duplicar dados de Auth.

## Compatibilidade e migração

1. Criar as novas tabelas com RLS e constraints, sem alterar as tabelas operacionais.
2. Popular `workspace_modules` a partir do valor actual de `workspaces.modulo`, preservando o módulo existente.
3. Inicializar a preferência do proprietário com o módulo actual; os membros sem preferência usam o módulo activo legado como fallback até escolherem um módulo.
4. Manter `workspaces.modulo` durante a transição para compatibilidade com código antigo. Não o tornar fonte de verdade depois da migração dos consumidores.
5. Só remover a dependência antiga numa migração posterior, depois de pesquisa global no código, validação de dados e testes.
6. Não criar projectos nem branches Supabase. Trabalhar na base de dados existente e entregar migrações versionadas no repositório.

## Fluxo modular inicialmente pretendido

1. O utilizador inicia o registo a partir do FKT ou de uma página de módulo.
2. A aplicação preserva o destino pretendido e o módulo de origem através do fluxo de confirmação de email.
3. Após confirmação, retoma o onboarding em vez de perder o contexto na landing page.
4. O utilizador autentica-se.
5. Sem workspace: cria o workspace principal e é associado como proprietário.
6. Escolhe um módulo que esteja disponível para activação; a activação é registada no workspace.
7. Executa a configuração específica desse módulo, com progresso guardado.
8. Quando os requisitos mínimos estiverem cumpridos, entra no módulo. Pode regressar mais tarde a passos não obrigatórios.
9. Num login posterior, retoma a etapa obrigatória pendente ou segue para o último módulo escolhido, desde que continue activado.

## Requisitos específicos por módulo — registo histórico

Os passos exactos devem ser definidos com base nas tabelas e fluxos reais de cada módulo. Não presumir que todos exigem o mesmo tipo de organização nem criar formulários fictícios.

- Works: identificar os dados mínimos exigidos para criar a primeira obra e associar o workspace.
- Inspect: aproveitar a configuração existente de organização, perfil (consultant/operator/hybrid), clientes e estabelecimentos; evitar duplicar esses registos no onboarding Core.
- Lex, Vet e Dev: a documentação original remetia a definição do onboarding para quando os fluxos funcionais e modelos de dados estivessem prontos. Dev foi entretanto retirado do catálogo activo e não deve ser apresentado como módulo disponível.

## Critérios de aceitação da fundação modular

- Registo novo, com e sem confirmação de email.
- Registo iniciado a partir de uma página de módulo preserva o destino.
- Login normal respeita o módulo activo/preferido e retoma onboarding obrigatório.
- Utilizador sem workspace é encaminhado para criação do workspace.
- Membro convidado entra no workspace a que foi associado e não cria outro.
- Um membro pode escolher outro módulo activo sem alterar a preferência dos restantes.
- Um módulo não activado não pode ser aberto por URL directa nem através de chamadas à API.
- Configuração e dados de um módulo permanecem intactos ao mudar para outro.
- Utilizadores e workspaces existentes continuam a funcionar durante a migração.
- RLS, constraints e permissões são testadas para owner, editor, viewer e utilizador sem associação.

## Estado de implementação — registo histórico de 29-11-2026

O registo de 29-11 descreveu a aplicação de migrations aditivas para:

- Criar `workspace_modules`, `user_workspace_preferences` e `workspace_module_onboarding`.
- Migrar o módulo legado de cada workspace e inicializar preferências dos membros existentes.
- Activar RLS e políticas por papel nas três tabelas.
- Impedir, por trigger, a selecção de módulos inactivos.
- Criar workspace, activar o primeiro módulo e iniciar onboarding numa operação transaccional.
- Activar/seleccionar um módulo e actualizar a preferência individual numa operação transaccional, com RPCs SECURITY INVOKER e controlo de permissões por RLS.
- Concluir automaticamente o onboarding do Works quando é criada a primeira obra.

O mesmo registo histórico indicava que o código da branch lia módulos activos e preferências individuais, usava as RPCs para criar workspace e seleccionar módulo, e preservava o destino durante login, registo e confirmação de email. Indicava também testes pgTAP e um limite de builds Vercel pendentes nessa data.

A afirmação histórica de que esta implementação estava numa pull request Draft e não integrada em `main` está ultrapassada: a auditoria de 04-12-2026 confirma que a fundação modular descrita está actualmente presente em `main`.

---


## Decisão vinculativa — escolha da experiência Campo / Escritório (08-12-2026)

Esta decisão complementa o percurso de onboarding Core e prevalece sobre qualquer descrição histórica incompatível.

### Momento da escolha

Durante o onboarding, o utilizador escolhe a experiência inicial **Campo** ou **Escritório**:

- **Campo:** encaminha para a experiência móvel instalável FKT Campo. Se já estiver instalada, abre/encaminha para a aplicação; se não, apresenta a ligação e as instruções de instalação.
- **Escritório:** prossegue no percurso web actual, sem alterar o destino ou o fluxo existente.

A escolha é recolhida e persistida no onboarding. Não concede acesso, não altera papel, membership, módulo activo ou âmbito de recursos. Não existe selector Campo/Escritório no dashboard/painel. A autorização é sempre determinada separadamente pelo modelo Core e pelas atribuições efectivas.

### Convite exclusivo para Campo

Quando o Owner convida alguém com acesso apenas ao terreno:
1. Selecciona a experiência permitida Campo e define módulo, workspace, recursos/entidades e permissões concretas.
2. O sistema envia uma ligação de convite e a ligação/instruções de instalação da PWA Campo.
3. O destinatário instala ou abre a PWA, autentica-se e aceita o convite.
4. O servidor valida token, validade, revogação, destinatário quando vinculativo, workspace, módulo e âmbito antes de criar/activar a associação autorizada.
5. A sessão encaminha directamente para Campo. Não apresenta a escolha de Escritório e não permite acesso ao Escritório.

A instalação, por si só, nunca aceita o convite nem cria membership. Um convite não pode ser reutilizado depois de consumido, expirado ou revogado. O acesso às entidades atribuídas é revalidado no servidor em cada operação.

### Regra de entrada após o onboarding

A escolha feita no onboarding determina o destino inicial: Campo abre a aplicação móvel (ou apresenta a instalação) e Escritório mantém a experiência web. Não deve ser acrescentado um selector permanente ao dashboard/painel. A escolha de experiência não altera as permissões e não deve ser usada como prova de autorização.

### Separação obrigatória de conceitos

- autorização efectiva: papel, módulo activo, membership, permissões e âmbito de recursos;
- experiências permitidas: derivadas da autorização e do convite;
- preferência de entrada: Campo ou Escritório, apenas para encaminhamento.

Antes de criar campos/tabelas, auditar workspace_members, convites e preferências existentes. Reutilizar o modelo Core e preservar o princípio da #576: Owner, Editor e Viewer são papéis de workspace; nenhum papel de workspace equivale a Administrador Global. Não criar perfis paralelos nem confiar em metadados editáveis no cliente.

### Critérios de aceitação adicionais

- [ ] O onboarding apresenta escolha Campo/Escritório apenas a utilizadores autorizados para ambos.
- [ ] Campo abre a PWA instalada ou apresenta instalação/instruções; Escritório mantém o encaminhamento web actual.
- [ ] Utilizador Campo-only entra exclusivamente por convite e não recebe opção de Escritório.
- [ ] Convite define workspace, módulo, recursos, permissões, experiência, emissor, validade e estado.
- [ ] Aceitação exige autenticação e validação server-side; instalação não concede acesso.
- [ ] Convites expirados, revogados ou consumidos não podem ser aceites novamente.
- [ ] O acesso Campo-only é limitado a recursos atribuídos e é aplicado em RLS/RPC/API/Storage, não apenas na interface.
- [ ] A preferência inicial não concede nem retira permissões.
- [ ] Utilizador autorizado para ambos pode usar a outra experiência sem repetir onboarding.
- [ ] Não existe selector persistente no dashboard/painel.

**Estado:** decisão de produto documentada; auditoria técnica e implementação pendentes. Não declarar os fluxos prontos até testes funcionais e negativos em dispositivos reais.


## Auditoria do suporte actual a convites e PWA — 08-12-2026

**Verificação efectuada:** código de main, catálogo de migrations da Supabase oficial e lista de Edge Functions. A migration de convites consta da BD oficial (20261208183156, create_core_workspace_invites); a função Edge core-workspace-invitations consta como ACTIVE (versão 1). Isto confirma a presença da fundação, não valida todos os fluxos em runtime.

### Modelo actualmente existente

A tabela workspace_invites contém:
- workspace_id, invited_email, role (editor/viewer), invited_by;
- status, token_hash, expires_at;
- accepted_by, accepted_at e timestamps.

A tabela tem RLS activo e não expõe acesso directo a anon/authenticated; a função Edge gere os registos com credencial de servidor. A aceitação valida token, validade, email verificado, identidade de Administrador Global e membership existente antes de criar a associação workspace_members.

### Limitações confirmadas face ao requisito Campo-only

- Não existem no convite campos de experiência permitida, módulo, recurso/entidade ou conjunto de operações.
- A aceitação cria membership de workspace com papel Editor/Viewer; não cria autorização limitada a obras ou recursos específicos.
- O email enviado contém a ligação /convite/aceitar, não uma ligação/instrução específica de instalação Campo.
- A página de aceitação encaminha para /dashboard depois de aceitar.
- ConfiguracaoInicial encaminha automaticamente quando já existe workspace e módulo; ainda não apresenta a escolha de experiência.
- O manifest PWA é único, com start_url "/" e display standalone. A auditoria não encontrou shell ou rotas /m/* em src/App.tsx.
- O fluxo de convite e a PWA têm, portanto, fundação reutilizável, mas não satisfazem o caso Campo-only.

### Orientação de implementação

Não criar nova tabela de convites nem novo sistema de memberships. Evoluir o convite actual com um âmbito de autorização explícito e validado no servidor, reutilizando a membership Core apenas como pertença ao workspace. O acesso a recursos deve ser aplicado por políticas/helpers e contratos próprios dos módulos; não presumir que um campo JSON genérico, uma role Editor/Viewer ou a ocultação da interface garantem isolamento. Antes da migração, inventariar os modelos reais de atribuição por módulo e decidir a representação comum mínima e os adaptadores de domínio.

**Limite:** não foram feitas alterações à Supabase nesta auditoria. A presença de migrations no histórico não equivale a teste funcional completo.


---

## Decisão confirmada — âmbito dos dados em Campo (08-12-2026)

O utilizador que trabalha em Campo só pode consultar as obras, processos, tarefas ou outras entidades que lhe tenham sido explicitamente atribuídas. A simples pertença ao workspace ou a escolha do modo Campo não concede acesso geral aos dados do módulo/workspace.

Esta restrição tem de ser aplicada no servidor (RLS, RPCs, Edge Functions e Storage, conforme cada domínio) e respeitada pela cache e sincronização da aplicação. Ocultar registos apenas na interface não satisfaz o requisito.

Antes de implementar alterações técnicas, mapear por módulo as atribuições existentes, as tabelas filhas, anexos/Storage, RPCs, exportações e operações em lote. Reutilizar atribuições de domínio existentes quando adequadas; não criar um modelo genérico paralelo nem presumir que as policies actuais já isolam leituras.


---


## Decisão confirmada — convites Campo-only e isolamento por atribuição (08-12-2026)

O utilizador convidado apenas para Campo só pode consultar e operar sobre obras, processos, tarefas ou outras entidades que lhe tenham sido explicitamente atribuídas. Não pode herdar acesso geral aos dados do módulo ou workspace pela simples aceitação de um convite.

O fluxo deverá:
1. O Owner/Editor autorizado escolhe Campo-only no convite e selecciona o módulo e as entidades concretas a atribuir.
2. Define operações permitidas dentro das capacidades do módulo (por exemplo, consultar, registar observações, anexar evidências ou submeter validação, conforme o módulo).
3. O destinatário recebe a ligação de convite e a ligação/instruções da PWA Campo.
4. Autentica-se e aceita o convite; o servidor valida token, validade, revogação, email/identidade, workspace, módulo, entidades e permissões.
5. O servidor cria/activa apenas as memberships e atribuições estritamente necessárias, sem acesso workspace-wide implícito.
6. A PWA encaminha para a lista de entidades atribuídas. Todas as leituras e operações são novamente autorizadas no servidor.

A atribuição tem de ser revogável e auditável. A revogação deve bloquear novas leituras e operações sobre a entidade, incluindo anexos e ficheiros associados.

### Separação entre papel e atribuição

- O papel de workspace identifica a relação geral com o workspace; não substitui a atribuição de domínio.
- A atribuição identifica a entidade concreta e o conjunto de operações permitido ao utilizador.
- A experiência Campo define a superfície de utilização; não concede permissões.
- Não usar a preferência de onboarding, metadados do cliente ou ocultação de menus como autorização.
- O sistema de convites existente deve ser evoluído; não criar um segundo sistema de convites ou memberships paralelas.

### Gate técnico

Antes de criar migrações:
- Inventariar por módulo as tabelas de atribuição já existentes e os respectivos estados, datas e revogações.
- Mapear todas as tabelas filhas, anexos/Storage, RPCs, Edge Functions, exportações e operações em lote.
- Reutilizar atribuições existentes quando representam a mesma relação de domínio; não forçar um modelo genérico que perca semântica.
- Definir um contrato comum mínimo para identidade, entidade, módulo, permissões, estado e auditoria, com adaptadores por módulo.
- Escrever testes negativos de acesso a entidade não atribuída, ID directo, Storage e RPC antes de activar o fluxo Campo-only.

**Estado:** regra funcional confirmada; desenho técnico e implementação por módulo pendentes. A auditoria anterior mantém-se como base, mas já não existe dúvida sobre o âmbito pretendido.

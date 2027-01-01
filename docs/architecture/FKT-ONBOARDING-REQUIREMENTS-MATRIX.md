> **REGRA NORMATIVA VIGENTE — 13-12-2026 (prevalece sobre as notas históricas abaixo)**
>
> - O FKT Core é gratuito, sem subscrição própria, preço ou pagamento. É um produto funcional autónomo e a base comum da plataforma.
> - A conta é bloqueada após 12 meses consecutivos sem actividade funcional iniciada por utilizador autorizado e concluída com sucesso.
> - Uma subscrição activa de qualquer módulo mantém a conta activa até ao termo da subscrição, mesmo que já tenham decorrido 12 meses sem actividade. Terminado esse período, se a conta continuar sem actividade funcional há 12 meses ou mais, aplica-se o bloqueio.
> - Login, navegação, leitura e automações sem acção funcional humana não contam como actividade.
> - **Na V1, não existe aprovação manual da conta para aceder ao Core.** Após confirmação do email, quando exigida, e aceitação dos Termos aplicáveis, a conta pode concluir a configuração e utilizar o Core. Uma conta explicitamente rejeitada é bloqueada. Esta regra é distinta da activação de módulos.
> - A activação de módulos é individual por workspace e continua a depender de decisão do Administrador Global, com actor, motivo e data auditáveis. A conta aprovada pode continuar apenas com Core.
> - **Identificação fiscal no onboarding:** Empresa e Profissional fornecem NIF ao criar o workspace Core; o nome do responsável legal só é recolhido quando uma operação exigir prova de representação. Particular pode criar o Core sem NIF.
> - **Subscrição futura:** antes de concluir uma subscrição de qualquer perfil, será obrigatório recolher o NIF para facturação. Esta regra futura não introduz checkout, pagamentos ou subscrições na V1.
> - A V1 não tem pagamentos, checkout, cobranças ou activação comercial automática. A activação automática após pagamento só se aplica quando a integração futura estiver implementada e validada.
> - A abertura do registo público continua condicionada à resolução do bloqueio de privacidade #473.
>
> O Core gratuito e o seu período de validade não constituem uma segunda subscrição nem uma grelha de planos. Solo, Pro e Enterprise pertencem ao modelo comercial transversal dos módulos/serviços especializados.
>
> As secções históricas que descrevem regras anteriores de aprovação, acesso ou activação devem ser lidas à luz desta decisão e da issue #808, actualizada em 13-12-2026.

---

# FKT Core — matriz mínima de requisitos de onboarding

**Estado:** proposta funcional para revisão; não constitui parecer jurídico nem declara conformidade.  
**Data:** 04-12-2026  
**Relacionada com:** issue #526 e `docs/architecture/FKT-MODULAR-ONBOARDING.md`.

## 1. Regra de desenho

O onboarding recolhe apenas o necessário para:
- criar e proteger a conta;
- estabelecer a relação contratual com o utilizador;
- criar ou associar o workspace;
- atribuir permissões;
- habilitar o módulo e a operação concreta.

Não existe um formulário universal de identificação empresarial/profissional. O requisito depende do tipo de utilizador, da acção que pretende executar e das funcionalidades efectivamente disponibilizadas.

## 2. Tipos funcionais de utilizador

Estas categorias descrevem a relação com o serviço. Não substituem os papéis técnicos de autorização nem qualificações profissionais.

| Tipo funcional | Situação | Tratamento inicial |
|---|---|---|
| Profissional individual | Trabalha por conta própria e gere o seu espaço | Pode criar workspace individual; não exigir dados de sociedade |
| Trabalhador independente | Presta serviços em nome próprio | Dados fiscais apenas quando necessários à facturação ou obrigação aplicável |
| Representante de empresa | Cria/contrata ou gere workspace de uma entidade | Identificar entidade apenas na medida necessária; declarar autoridade para a acção de criação/contratação |
| Colaborador/convidado | É associado a workspace existente por convite | Aceitar convite e autenticar-se; não exigir prova de representação da entidade |
| Consultor/prestador externo | Trabalha em workspace de cliente ou em vários contextos autorizados | Acesso por convite/associação e âmbito definido; não presumir poderes de administração |
| Administrador global FKT | Opera funções internas da plataforma | Atribuição interna privilegiada, nunca auto-selecção no registo público |

Uma pessoa pode acumular mais do que uma relação funcional, sem criar contas Auth duplicadas.

## 3. Matriz de requisitos por âmbito

| Requisito | Conta | Workspace/organização | Membro | Módulo/operação |
|---|---|---|---|---|
| Email e autenticação | Obrigatório | — | — | — |
| Confirmação de email | Conforme configuração de Auth | — | — | — |
| Nome de apresentação | Só se funcionalidade o exigir | — | Por membro, se necessário | — |
| Termos de utilização | Aceitação expressa antes do uso contratual reservado | Termos comerciais específicos se houver contratação da entidade | Reaceitação apenas se nova versão/alteração exigir | Condições específicas antes de activar/contratar funcionalidade quando aplicável |
| Informação de privacidade | Disponibilizar de forma acessível | Informação contextual se a entidade assumir papel próprio no tratamento | Idem | Informação específica se surgirem finalidades/categorias novas |
| Consentimento opcional | Apenas por finalidade específica e separado dos Termos | Não presumir | Não presumir | Só se a operação depender legitimamente de consentimento |
| Tipo de utilizador | Seleccionar apenas se alterar o percurso | — | — | Pode determinar requisitos específicos |
| Nome do workspace | — | Obrigatório para criar | Não pedir ao convidado | — |
| Tipo de organização | — | Pedir quando necessário ao módulo, contrato ou facturação | Não pedir ao membro | Pode ser necessário para configurar módulo |
| Identificação fiscal | — | Empresa e Profissional: NIF obrigatório na criação do workspace; Particular: opcional | Não pedir por defeito ao membro convidado | Subscrição futura: NIF obrigatório para facturação em qualquer perfil |
| Relação com organização | — | — | Obrigatório: convite/associação válida | — |
| Papel técnico | — | — | Atribuído por Owner autorizado; não auto-declarado | Permissões verificadas no servidor |
| Poderes de representação | — | Declaração apenas quando a pessoa pratica acto em nome da entidade; verificação adicional baseada no risco/acto | Não exigir ao convidado | Exigir apenas para acção reservada |
| Qualificação profissional | — | — | Não exigir universalmente | Exigir apenas se uma função concreta ou regime aplicável o determinar |
| Autorizações específicas | — | — | Apenas quando o acto o exige | Escopo, concedente, validade e revogação registados |
| Configuração operacional | — | Dados comuns estritamente necessários | — | No módulo, reutilizando os seus próprios modelos |

## 4. Percursos mínimos

### A. Profissional individual / trabalhador independente

1. Criar conta e confirmar email, conforme configuração Auth.
2. Consultar e aceitar expressamente a versão vigente dos Termos.
3. Aceder à informação de privacidade.
4. Indicar o NIF no onboarding e criar o workspace.
5. Preencher apenas configuração mínima do módulo.
6. Não exigir certificação ou prova profissional sem requisito específico.

Não pedir certidão permanente, documento de identificação ou prova de empresa apenas para criar um espaço individual.

### B. Empresa / representante de empresa

1. Cumprir os passos de conta e Termos.
2. Indicar o NIF da empresa no onboarding e criar ou associar o workspace.
3. Recolher o nome do responsável legal apenas quando necessário para comprovar representação ou praticar um acto que o exija.
4. Pedir evidência adicional apenas quando o risco, o contrato, a funcionalidade ou a obrigação aplicável o justificar.
5. Registar quem declarou, o âmbito e a data; se existir verificação independente, guardar fonte/método e resultado.

Uma declaração não equivale a verificação independente.

### C. Colaborador ou consultor convidado

1. Criar/confirmar conta.
2. Aceitar convite dirigido à conta/email.
3. Consultar a informação de privacidade aplicável.
4. Entrar no workspace com o papel atribuído por pessoa autorizada.
5. Cumprir apenas os requisitos específicos do módulo/operação a que acede.

Não criar um workspace paralelo, não pedir dados da empresa que já estão no workspace e não exigir prova de poderes de representação.

### D. Administrador global

Atribuição e revogação exclusivamente por mecanismo administrativo controlado e auditável. Nunca disponibilizar escolha de administrador global no registo ou onboarding público.

## 5. Estados de requisito

O catálogo de requisitos deve suportar, no mínimo:

- `not_started`
- `in_progress`
- `declared`
- `pending_verification`
- `verified`
- `rejected`
- `waived`
- `not_applicable`

Cada requisito deve ainda declarar:
- âmbito: conta, workspace, membro, módulo ou operação;
- obrigatório, recomendado ou opcional;
- condição de aplicabilidade;
- efeito exacto no acesso;
- finalidade e fundamento a validar;
- dados/evidência estritamente necessários;
- actor e origem da declaração/decisão;
- método/fonte de verificação, se existir;
- data de criação/actualização e validade, quando aplicável;
- regra de retenção e eliminação.

Não marcar como `verified` um campo preenchido pelo próprio utilizador sem validação independente. `waived` exige actor autorizado e motivo; `not_applicable` resulta da regra de aplicabilidade, não de uma omissão silenciosa.

## 6. Aceitação contratual, privacidade e consentimento

### Termos de utilização
- O utilizador deve ter acesso à versão aplicável e executar uma acção afirmativa de aceitação antes do uso reservado sujeito a contrato.
- Registar identificador/versão ou hash imutável do documento, utilizador, data/hora UTC e contexto técnico mínimo.
- A nova versão não apaga a aceitação anterior. Determinar previamente quando uma alteração exige nova aceitação.
- Não inferir aceitação a partir de login, navegação ou mera existência de uma página pública.

### Informação de privacidade
- Disponibilizar informação clara antes ou no momento da recolha, com ligação permanente acessível.
- Registar versão apresentada/fornecida quando necessário para demonstrar informação, sem rotular esse evento como consentimento.
- Actualizar a informação quando mudem finalidades, categorias, destinatários, prazos ou direitos relevantes.

### Consentimentos opcionais
- Cada consentimento deve ter finalidade específica, texto/versão, escolha afirmativa, data/hora e mecanismo de retirada.
- Não agrupar marketing com aceitação dos Termos.
- Não usar consentimento como fundamento genérico para tratamentos necessários à conta, segurança ou prestação do serviço.

### Autorizações
- São distintas de consentimentos de privacidade e de aceitação dos Termos.
- Devem indicar quem concede, a quem, para que acção/âmbito, data, validade e revogação.
- A autorização deve ser verificada no servidor no momento da operação protegida.

## 7. Bloqueios proporcionais

| Estado | Comportamento |
|---|---|
| Obrigatório pendente | Bloquear apenas a operação dependente; explicar o requisito e como o cumprir |
| Em verificação | Permitir operações não dependentes; apresentar estado sem declarar conclusão |
| Rejeitado | Explicar motivo possível, correcção/recurso e actor de contacto quando aplicável |
| Recomendado | Não bloquear; mostrar como próxima acção |
| Opcional | Não bloquear nem pressionar o utilizador |
| Não aplicável | Ocultar da lista de pendências |
| Isento | Não bloquear, mantendo motivo, actor e histórico da decisão |

## 8. Decisões ainda necessárias antes da implementação

- Confirmar a entidade/parte contratante e o modelo de contratação para contas individuais versus workspaces empresariais.
- Rever juridicamente os Termos e a Política de Privacidade actualmente publicados.
- Definir se a aceitação dos Termos ocorre na criação de conta ou no primeiro acesso reservado, considerando o fluxo real de confirmação de email.
- Definir a lista de dados de facturação e o momento em que são necessários.
- Identificar módulos/operações que exigem qualificação, licença, autorização ou evidência profissional.
- Definir retenção dos registos de aceitação e de eventuais evidências.
- Confirmar o modelo de convite e concessão de papéis já existente antes de adicionar qualquer novo campo ou tabela.

## 9. Critérios de aceitação

- O registo público não exige dados empresariais ou documentos sem fundamento concreto.
- O utilizador convidado não é obrigado a provar representação da organização.
- O papel técnico é atribuído por actor autorizado e verificado no servidor.
- Termos, privacidade, consentimentos opcionais e autorizações têm significado e registos distintos.
- A aceitação aponta para uma versão imutável dos Termos.
- Dados declarados não são apresentados como verificados.
- Requisitos pendentes bloqueiam apenas a operação que deles depende.
- O percurso pode ser interrompido e retomado.
- Dados comuns são recolhidos uma vez e reutilizados nos módulos.
- A implementação tem testes positivos e negativos de acesso cruzado entre workspaces e por papel.

## 10. Fora do âmbito

- KYC universal ou verificação documental de todas as pessoas.
- Recolha universal de NIF, morada, certidão permanente ou documento de identificação.
- Consentimento obrigatório para todos os tratamentos de dados.
- Aprovação manual global de todos os registos.
- Qualificação profissional presumida a partir do papel técnico no workspace.
- Declaração automática de conformidade legal pelo FKT.


## 11. Decisão histórica de 04-12-2026 — aprovação de novos registos (substituída)

**Esta decisão foi substituída pela regra normativa de 13-12-2026 no início deste documento e pela separação entre estado da conta e acesso aos módulos.** O texto seguinte é mantido apenas como histórico; não deve orientar a implementação actual. A conta não exige aprovação manual para aceder ao Core. A aprovação do Administrador Global aplica-se à activação de módulos por workspace.

### Percurso único
1. Cada pessoa cria a sua própria conta individual.
2. Confirma o email, quando exigido pela configuração de autenticação.
3. A conta fica em estado **pendente de aprovação administrativa**. Enquanto aguarda, não acede ao workspace nem aos dados operacionais.
4. O Administrador Global aprova ou rejeita o novo registo. A decisão deve ficar auditada, com actor, data/hora e motivo quando aplicável.
5. Após aprovação, a pessoa completa o onboarding progressivo: contexto profissional, empresa/actividade quando aplicável, relação com a organização, autoridade para os actos pretendidos, aceitação versionada dos Termos e informação de privacidade.
6. Configura o workspace, membros e permissões. Os dados já recolhidos são reutilizados.
7. O FKT Core básico fica disponível gratuitamente.
8. O utilizador pode contratar módulos adicionais. Preço, condições e requisitos são apresentados antes da contratação; um módulo pago só fica activo após confirmação da contratação/pagamento.
9. O acesso operacional respeita as permissões e os requisitos específicos efectivamente cumpridos.

### Limites da aprovação
- A aprovação é uma decisão administrativa de acesso à plataforma. Não certifica identidade, empresa, poderes de representação, qualificação ou autorização profissional.
- A aprovação global não substitui os papéis e permissões de cada workspace.
- O papel global de utilizador, a função profissional na organização e o papel técnico no workspace são conceitos distintos.
- Convites para workspaces existentes constituem um percurso separado: autenticação, aceitação do convite e aplicação das permissões atribuídas. Não devem criar contas duplicadas.
- Não exigir documentos, NIF ou prova de representação a todos. Pedir apenas o que for necessário para a contratação, facturação, módulo ou operação concreta.
- Termos, informação de privacidade, consentimentos opcionais e autorizações profissionais mantêm finalidades e registos distintos.

### Requisitos técnicos para implementação
- Auditar primeiro se já existe mecanismo de aprovação/estado de conta, incluindo Auth hooks, tabelas, RPCs, RLS e rotas.
- Não criar uma segunda identidade nem duplicar estruturas existentes.
- Garantir bloqueio no servidor/base de dados, não apenas esconder menus na interface.
- O estado pendente/rejeitado deve impedir acesso aos dados operacionais; a aprovação deve permitir retomar o onboarding sem perder o progresso.
- Registar actor, decisão, timestamps e motivo, com histórico auditável.
- Testar conta pendente, aprovada, rejeitada, convidado e Administrador Global, incluindo acesso directo por URL e chamadas RPC.
- Esta decisão não autoriza alterações à Supabase de produção. A implementação deve ser proposta em alterações versionadas e validada antes de qualquer operação remota.


## 12. Matriz de autorização e testes de aprovação — baseline histórico de produção

**Nota de supersessão:** esta matriz descreve o estado observado em 04-12-2026, antes da alteração de 13-12-2026 que separou aprovação da conta e acesso aos módulos. As linhas que indicam bloqueio de contas pendentes no Core são históricas e não representam a regra vigente. A regra actual consta no início deste documento e na migration `20261213180000_separate_account_core_trial_and_module_access.sql`.

**Fonte:** inventário read-only do catálogo Supabase de produção, efectuado em 04-12-2026. Esta matriz identifica superfícies e âncoras de policy confirmadas; não substitui a revisão individual de todas as 417 policies públicas, 20 policies de Storage e 160 funções `SECURITY DEFINER`.

### 12.1. Regras transversais

| Actor/estado | Dados operacionais | Gestão da própria conta/pedido | Convites | FAQ pública | Administração global |
|---|---|---|---|---|---|
| Pendente | Negado | Permitida apenas a informação mínima necessária ao estado do pedido e suporte | Aceitar convite não concede acesso operacional antes da aprovação global | Permitida | Negada |
| Aprovado | Conforme workspace, módulo e papel | Permitida | Conforme convite e papel atribuído | Permitida | Negada |
| Rejeitado | Negado | Consultar decisão, motivo comunicável e canal de reapreciação; sem dados operacionais | Sem acesso operacional | Permitida | Negada |
| Administrador Global | Não herda acesso automático aos dados de clientes; acesso apenas pelas funções administrativas autorizadas e auditadas | Gerir estado de aprovação | Gerir apenas nos limites administrativos previstos | Gestão conforme policy global | Permitida pelas funções já existentes |

A aprovação não deve transformar o Administrador Global num membro implícito de todos os workspaces nem dispensar a auditoria de acessos privilegiados.

### 12.2. Superfícies de dados e âncoras identificadas

| Domínio | Superfície/policies confirmadas | Gate de aprovação a garantir | Teste mínimo |
|---|---|---|---|
| Core | `workspaces_select_authorized`, `workspaces_insert_owner`, `workspace_members_select_authorized`, policies de `workspace_modules` | Bloquear leitura/criação/alteração de workspace por conta pendente/rejeitada; permitir apenas o fluxo mínimo de pedido e decisão | Pendente não lista nem lê workspace; aprovado acede apenas ao seu; rejeitado não acede |
| Works | `obras_*` e helpers `private.obras_can_read/write` → `public.workspace_can_read/write` | Gate no helper central efectivo e nos caminhos alternativos; manter papéis e isolamento por workspace | Pendente não lê obra, orçamento, medição, documento ou anexo; aprovado mantém permissões; outro workspace é sempre negado |
| Vet | `canil_animais_*`, `canil_cachorros_*`, `canil_ninhadas_*`, `canil_registos_clinicos_*`, `canil_reservas_*` | Gate nas policies próprias por owner/membro/papel, não presumir cobertura Works | Pendente não lê nem altera registos; aprovado respeita papel e owner; utilizador de outro workspace negado |
| Lex | `juridico_processos_*`, `juridico_partes_*`, `juridico_prazos_*`, `juridico_questoes_*`, `juridico_fontes_*`; Storage `fkt_lex_documents_workspace_*` e legado `documentos_legacy_*` | Cobrir modelo actual workspace e modelo legado por utilizador; verificar leitura e escrita de ficheiros | Pendente não lê processo/documento; aprovado lê só processos autorizados; legado não permite contornar o gate |
| Inspect — operação | `inspect_areas_*`, `inspect_food_safety_plans_*`, `inspect_monitoring_records_select`, `inspect_cleaning_records_select`, `inspect_lots_*`, `inspect_nonconformities_*` | Gate sem substituir organização/estabelecimento activos, membership Core, papel Inspect, atribuição e validade temporal | Pendente não lê nem escreve; aprovado com papel válido acede; papel expirado/inactivo é negado |
| Inspect — auditorias | `inspect_audits_select_authorized`, `inspect_audit_assignments_select`, `inspect_audit_results_*`, `inspect_audit_evidence_select`; helpers `inspect_can_read_audit`, `inspect_can_edit_audit_results` | Gate adicional nos helpers de atribuição e edição; preservar separação auditor/reviewer/observer | Pendente não acede; observer não edita; reviewer não executa acções exclusivas de auditor; auditor só edita nos estados permitidos |
| Perito | `perito_cases_workspace_select`, `perito_evidence_workspace_select`, `perito_reports_workspace_select` e restantes policies `perito_*_workspace_select`; Storage `FKT Perito evidence read/upload/cleanup` | Gate de workspace mais validação das RPCs privilegiadas de escrita e evidência | Pendente não lê caso nem evidência; aprovado respeita papel; URL/storage path de outro workspace negado |
| Suporte | `fkt_support_tickets_create_own`, `fkt_support_tickets_read_own_or_admin`, `fkt_support_messages_*`, `fkt_support_files_*` | Manter criação/consulta do próprio pedido e anexos necessários ao pedido; Admin Global consulta conforme policy | Pendente cria pedido e lê apenas o seu; não lê tickets de terceiros; admin consulta e fica auditado |
| FAQ pública | `fkt_support_faq_public_read` | Não bloquear leitura pública por estado da conta | Anónimo e pendente conseguem ler FAQ publicada |
| Administração | `fkt_global_admins_select_self`, `fkt_global_admin_audit_read`, `fkt_global_admin_module_audit_read` e `private.is_fkt_global_admin()` | A decisão de aprovação só é executável por Administrador Global verificado no servidor | Utilizador comum não lista fila nem decide; Admin Global decide e gera evento auditável |

### 12.3. Matriz de testes negativos e positivos obrigatórios

| ID | Preparação | Acção | Resultado esperado |
|---|---|---|---|
| APR-01 | Conta nova pendente | Aceder directamente a rota operacional | Bloqueado no servidor; não basta esconder o menu |
| APR-02 | Conta pendente | Consultar tabelas Core e tabelas de cada módulo via API | Sem dados operacionais |
| APR-03 | Conta pendente | Invocar RPC de leitura/escrita privilegiada | Negado, sem efeitos laterais |
| APR-04 | Conta pendente | Consultar estado do próprio pedido e abrir FAQ pública | Permitido, apenas dados mínimos |
| APR-05 | Conta pendente | Criar ticket de suporte próprio e anexar ficheiro | Permitido segundo as policies de suporte |
| APR-06 | Conta pendente | Consultar ticket/anexo de outro utilizador | Negado |
| APR-07 | Conta pendente | Aceitar convite para workspace | Convite pode ficar aceite/registado, mas não abre dados operacionais antes da aprovação |
| APR-08 | Conta aprovada | Retomar onboarding e aceder ao Core gratuito | Permitido; sem subscrição paga exigida para Core básico |
| APR-09 | Conta aprovada | Aceder a módulo não contratado/inactivo | Negado pelo controlo de módulo, independentemente da aprovação global |
| APR-10 | Conta aprovada | Aceder a workspace de que não é membro | Negado |
| APR-11 | Conta rejeitada | Tentar rota, API, Storage e RPC operacional | Negado; consulta apenas da decisão própria e suporte |
| APR-12 | Utilizador comum | Invocar operação de aprovar/rejeitar | Negado; sem alteração de estado |
| APR-13 | Administrador Global | Aprovar conta pendente | Permitido; actor, instante, decisão e motivo ficam auditados |
| APR-14 | Administrador Global | Rejeitar conta pendente | Permitido; utilizador não recebe acesso operacional |
| APR-15 | Conta aprovada | Revogar aprovação durante sessão activa | Próxima operação protegida é negada; testar também sessão/token já emitido |
| APR-16 | Qualquer estado | Consultar FAQ pública e fluxo de recuperação/confirmação de email | Fluxos públicos continuam funcionais |
| APR-17 | Conta aprovada | Operar Works, Vet, Lex, Inspect e Perito com papéis válidos | A aprovação não contorna permissões, atribuições, estados nem isolamento existentes |
| APR-18 | Utilizador pendente/rejeitado | Tentar usar URL assinada ou caminho Storage conhecido | Sem obter novos acessos; avaliar expiração/revogação de URLs já emitidas |

### 12.4. RPCs e funções privilegiadas

O inventário identificou 160 funções `SECURITY DEFINER`, das quais 114 são executáveis por `authenticated` (91 em `private` e 23 em `public`). A classificação por nome é apenas triagem. Antes de implementar o gate, cada função executável por `authenticated` deve ser registada num inventário com:

- nome e assinatura exacta;
- schema e grants efectivos;
- operação: leitura sensível, mutação, administração, convite ou fluxo público;
- actor obtido de `auth.uid()` ou parâmetro recebido;
- helper/policy que valida workspace, módulo, papel e atribuição;
- confirmação explícita do estado de aprovação;
- efeitos laterais e transacção;
- teste negativo e positivo associado.

**Não é aceitável** considerar uma RPC coberta só porque o nome sugere um módulo ou porque a chamada vem de uma rota protegida. A função deve validar o actor e o estado no servidor, ou delegar num helper que o faça de forma demonstrável.

### 12.5. Critério de fecho desta matriz

A matriz só fica fechada quando:
1. Cada policy das 417 policies públicas e 20 policies Storage estiver associada a um domínio, actor, decisão de gate e teste, ou marcada como excepção fundamentada.
2. Cada função `SECURITY DEFINER` executável por `authenticated` estiver classificada individualmente e ligada a teste.
3. Os fluxos de autenticação, confirmação, recuperação, convite, suporte e FAQ pública estiverem cobertos por testes de não-regressão.
4. Os testes forem executados com identidades distintas (pendente, aprovado, rejeitado, membro convidado e Administrador Global), não apenas com mocks de frontend.
5. O resultado for validado em CI/pgTAP e em sessão autenticada antes de propor qualquer migração de produção.

**Estado desta secção:** plano de cobertura e testes definido; inventário nominal integral de policies/RPCs e execução dos testes continuam pendentes. Não constitui autorização para DDL remoto.


## 13. Resultados da inspecção nominal — policies e funções privilegiadas

**Fonte:** consultas read-only ao catálogo PostgreSQL de produção em 04-12-2026. Não foram executadas alterações.

### 13.1. Correcção da leitura das policies Lex e Vet

A consulta das expressões `USING` e `WITH CHECK` permite precisar a secção 12.2:

- **Lex:** as policies consultadas em `juridico_*` usam `workspace_can_read(workspace_id, auth.uid())` e `workspace_can_write(workspace_id, auth.uid())`. Não se confirmou, nessas tabelas, uma policy simples de acesso directo apenas por `auth.uid()`. O controlo depende da implementação efectiva dos helpers públicos/privados e da revisão de Storage/legado.
- **Vet:** as cinco famílias `canil_*` consultadas usam subconsultas directas a `workspaces.user_id` e `workspace_members`. Leitura: proprietário ou membro. Escrita: proprietário ou membro com papel `editor`/`admin`. Estas policies não chamam os helpers Core/Works; precisam de gate explícito próprio ou de helper comum comprovadamente aplicado.
- **Core:** `workspaces_select_authorized` usa `private.workspace_can_read(id)`; `workspace_members_select_authorized` permite ao membro ler a própria linha ou ao actor que pode gerir membros; `workspace_modules_select_member` usa `private.workspace_can_read(workspace_id)`. Estes caminhos são relevantes para bloquear contas pendentes sem retirar a possibilidade de consultar o pedido de aprovação, que ainda não tem estrutura própria.
- **Suporte:** `fkt_support_tickets_create_own` permite criar ticket com `created_by = auth.uid()` e estado inicial aberto; leitura limita-se ao criador ou Administrador Global. Mensagens e anexos verificam a titularidade do ticket. `fkt_support_faq_public_read` permite leitura de FAQs publicadas sem exigir conta. São excepções funcionais a preservar, mas ainda carecem de testes autenticados para conta pendente.

### 13.1.1. Actualização de autorização Core — 07-12-2026

Nova consulta read-only ao catálogo da BD oficial confirmou que o estado observado em 04-12 ainda não tinha sido corrigido em produção:

- 26 policies de escrita em Alertas, Vet e Dev continuavam a consultar directamente memberships Core com papel `admin`.
- Duas policies Inspect ainda continham referências ao papel Core `admin`; as funções de leitura histórica/gestão de memberships também precisavam de validar a membership Core efectiva.
- Três validadores/triggers Works e a RPC de anexos de acções ainda aceitavam `admin` como papel de responsável/actor.

A PR #585 acrescenta migrações forward-only para substituir esses caminhos pelo resolvedor Core Owner/Editor e para retirar `admin` das verificações Works/Inspect. **Estas migrações ainda não foram aplicadas à BD oficial**; até à aprovação e aplicação, as constatações acima continuam a descrever o risco remoto.

### 13.2. Contagem confirmada de funções SECURITY DEFINER executáveis

O catálogo confirma 114 funções (91 em `private`, 23 em `public`) executáveis por `authenticated`. A distribuição por prefixo é indicativa e sobrepõe-se a outras classificações:

| Schema | Total | Administração global | Inspect | Perito | Works | Lex |
|---|---:|---:|---:|---:|---:|---:|
| private | 91 | 8 | 40 | 16 | 25 | 0 |
| public | 23 | 0 | 16 | 0 | 1 | 2 |

A classificação por prefixo não é uma avaliação de segurança nem uma lista completa de funções de negócio: existem helpers transversais, funções de alertas e outras operações. A contagem anterior de 114 mantém-se; a divisão por módulo foi agora acrescentada para orientar a revisão.

### 13.3. Exemplos de contratos privilegiados confirmados

- Administração global: `fkt_global_admin_add` e `fkt_global_admin_remove` foram retiradas; a identidade única é provisionada/recuperada apenas por procedimento DBA controlado, sem RPC de aplicação. As RPCs de leitura `fkt_global_admin_list`, `fkt_global_admin_audit_list` e `fkt_global_admin_overview`, bem como `fkt_global_admin_activate_perito`, permanecem restritas ao Administrador Global e devem manter auditoria nas operações sensíveis. A função de overview devolve informação global de contas e workspaces.
- Inspect: `inspect_approve_publish_haccp_version` verifica papel activo no estabelecimento e separa preparador/submissor de aprovador. `inspect_register_audit_evidence` valida a permissão de anexação e a correspondência do caminho Storage ao actor, organização, estabelecimento e auditoria. `inspect_submit_monitoring_record` e `inspect_submit_cleaning_record` verificam atribuição e papel activo. Estes controlos de domínio têm de ser preservados, acrescentando a condição global de aprovação sem os substituir.
- Perito: existem RPCs privilegiadas de criação/edição de processos, propriedades, vistorias, observações, medições, relatórios e evidências. A revisão deve confirmar em cada corpo a validação do actor, workspace e papel de escrita, bem como módulo activo. A mera existência de policies de leitura `perito_*_workspace_select` não protege, por si só, estas RPCs de escrita.
- Works: as RPCs de orçamento, execução, medição e decisão são privilegiadas e devem continuar a validar workspace, papel e estado do registo. `works_remove_photo` delega para uma função privada, pelo que a validação efectiva deve ser verificada no destino.
- Lex: `transition_juridico_conclusao` consulta `auth.uid()` e valida `workspace_can_write` antes de transitar a conclusão. Outras funções públicas de criação de conclusões/aplicações continuam a exigir leitura individual do corpo.

### 13.4. Pontos de revisão prioritária

1. **Gate global ainda ausente:** nenhum mecanismo de aprovação de conta foi identificado na base de dados. Os helpers Core e as policies Vet/Lex/Inspect/Perito descritos acima não podem, por definição, verificar um estado que não existe.
2. **Funções privilegiadas:** a presença de `SECURITY DEFINER` torna insuficiente esconder botões ou proteger apenas rotas. Cada RPC executável por `authenticated` deve validar aprovação, ou delegar num helper de autorização central que a valide, sem quebrar os fluxos públicos e administrativos expressamente permitidos.
3. **Inspect:** não substituir verificações de organização/estabelecimento, papel, atribuição, validade, estado de auditoria e separação de funções.
4. **Perito:** validar as RPCs de escrita, não apenas as policies de leitura.
5. **Alertas:** `sincronizar_alertas_inspect` e `sincronizar_alertas_obras_acoes` são funções privilegiadas executáveis por `authenticated`; confirmar se o actor só consegue gerar alertas a partir de registos a que tem acesso e se não há efeitos colaterais indevidos.
6. **Convites Inspect:** `inspect_accept_access_invitation` verifica autenticação, email confirmado, token e validade; a decisão de aprovação global ainda não existe no corpo observado. O comportamento de convite deverá ser especificado para permitir recuperação/aceitação sem conceder acesso operacional a conta pendente.
7. **Storage:** uma URL assinada já emitida pode continuar utilizável até expirar. A política de aprovação deve limitar emissão/acesso futuro e a duração das URLs; não presumir revogação retroactiva automática.

**Estado:** consulta nominal das policies Core, Lex, Vet e suporte efectuada; inventário de nomes e assinaturas das 114 funções obtido; revisão completa do corpo e dependências das 114 funções, das policies Inspect/Perito/Works restantes e das 20 policies Storage ainda pendente. Não foi feita qualquer alteração à base de dados.


## 14. Revisão dirigida dos corpos RPC — Perito, Works e Inspect

### 14.1. Perito — helper central de escrita confirmado

As 16 RPCs privadas `perito_*` delegam em `private.perito_assert_workspace_write(_workspace_id)`, que obtém o actor por `auth.uid()`, exige `private.workspace_can_write(_workspace_id)`, exige o módulo Perito activo em `workspace_modules` e devolve o actor. As RPCs verificam ainda a pertença dos registos relacionados ao mesmo workspace. A triagem anterior por pesquisa textual classificou-as erradamente como sem âncora de autorização; a revisão dos corpos resolveu esse falso positivo.

**Limite:** o helper não verifica aprovação global da conta porque esse estado ainda não existe. É um ponto central adequado para integrar a futura condição, preservando papel e módulo.

### 14.2. Works — delegação e validação por operação

`private.works_create_budget` valida actor autenticado, `private.obras_can_write(p_workspace_id)`, existência da obra no workspace e taxa de IVA activa/vigente. `private.works_create_budget_variation` delega em `works_create_budget` e `works_register_budget_variation`; não deve ser avaliada isoladamente por não repetir o actor no próprio corpo.

**Limite:** o gate global não existe no helper Works/Core. As restantes RPCs Works devem ser revistas uma a uma, incluindo as funções chamadas.

### 14.3. Inspect — convites e operações

- `private.inspect_accept_access_invitation` verifica actor, email confirmado, token, destinatário, validade, estado da auditoria, organização activa e módulo activo. Depois cria/reactiva uma concessão e aplica permissões. Não verifica aprovação global da conta. Recomendação técnica: não perder o convite, mas não activar uma concessão operacional utilizável até aprovação.
- `private.inspect_submit_audit` exige auditoria em estado aprovado e papel de gestor da organização para emitir submissão.
- `private.inspect_transition_audit` aplica transições por papel/atribuição activa (auditor, reviewer ou gestor) e estado actual.
- `private.inspect_close_nonconformity` exige papel activo manager/responsável HACCP, origem tipada, evidência, acção correctiva/preventiva eficazmente verificada e ausência de acções por concluir.
- `private.inspect_is_audit_module_active` consulta o estado da organização/módulo; não é uma função de autorização do actor nem prova de aprovação global.

As verificações de domínio Inspect são específicas e têm de ser preservadas; não substituem o futuro gate global.

### 14.4. Triagem por pesquisa textual — interpretação correcta

A ausência de texto `auth.uid()` não prova ausência de autorização: várias RPCs delegam num helper (ex.: Perito) ou noutra função. A presença de `auth.uid()` também não prova autorização suficiente. A unidade de revisão é o grafo de chamadas completo, incluindo funções privadas chamadas, policies RLS, grants e efeitos laterais.

**Estado:** corpos representativos de Perito, Works e Inspect revistos. A revisão integral das 114 funções e do grafo de chamadas permanece pendente; não foram alteradas funções nem dados.


## 15. Classificação das 20 políticas Storage — produção

**Fonte:** `pg_policies` no schema `storage`, tabela `objects`, consulta read-only em 04-12-2026. Foram encontradas 20 políticas: 4 legado `documentos`, 4 Lex, 3 Perito, 2 suporte, 1 Inspect e 6 Works.

| Área/bucket | Políticas | Controlo observado | Implicação para aprovação global |
|---|---:|---|---|
| Legado `documentos` | 4 | SELECT/INSERT/UPDATE/DELETE verificam que a primeira pasta corresponde a `auth.uid()` e que o caminho tem duas pastas | **Não verifica workspace nem aprovação global.** É uma via autónoma por utilizador e precisa de decisão de migração/compatibilidade e gate próprio. |
| Lex — bucket `documentos` | 4 | SELECT/UPDATE/DELETE validam workspace e processo; INSERT valida também a pasta do actor | Acesso de leitura/alteração depende dos helpers de workspace. INSERT combina identidade e workspace. Gate global deve ser aplicado no helper e manter validação do processo/caminho. |
| Perito — `fkt-perito-evidence` | 3 | SELECT valida workspace e registo de evidência; INSERT/DELETE exigem escrita no workspace, módulo Perito activo e relação com observação/evidência | Integrar aprovação no controlo central sem remover verificação de módulo, workspace e ligação ao registo. |
| Suporte — `fkt-support-attachments` | 2 | INSERT exige pasta do actor e ticket próprio; SELECT permite titular ou Administrador Global | Excepção deliberada: conta pendente deve poder anexar ao próprio pedido e consultar apenas o próprio anexo; nunca tickets/anexos de terceiros. |
| Inspect — `inspect-evidencias` | 1 | SELECT exige registo de evidência associado e helper de acesso a evidência de monitorização/limpeza/recepção ou auditoria | Gate deve entrar nos helpers de acesso à evidência e manter associação ao registo e papéis/atribuições Inspect. Não foi identificada policy INSERT/UPDATE/DELETE neste conjunto. |
| Works — `obras-acoes-anexos`, `obras-documentos`, `obras-fotos` | 6 | Helpers `obras_can_read/write`, ligação a obra/documento/versão e estado de remoção | Gate no helper Works/Core cobre estes caminhos de Storage se confirmado que todas as funções que emitem URLs também o validam. |

### 15.1. Riscos e decisões

1. **Documentos legados:** não basta acrescentar o gate às policies de workspace, porque estas quatro policies não usam workspace. Antes da implementação, identificar o código que usa o bucket, a estrutura real dos caminhos e se há ficheiros ainda necessários. Depois escolher entre gate por actor no Storage, migração para workspace ou descontinuação controlada. Não apagar nem mover ficheiros sem inventário e plano de compatibilidade.
2. **URLs assinadas:** políticas RLS são verificadas quando o acesso é feito através do Storage; uma URL assinada já emitida pode continuar válida até expirar. As funções que geram URLs devem verificar aprovação no momento da emissão e usar validade curta. A revogação retroactiva deve ser tratada como limitação explícita.
3. **Suporte:** manter uma via mínima para pendentes/rejeitados submeterem pedido e anexos próprios. Esta permissão não pode abrir acesso a dados operacionais ou a tickets alheios.
4. **Lex INSERT:** a policy exige a pasta do actor e workspace, mas as restantes operações usam o workspace/processo sem a mesma condição explícita de pasta. Confirmar que o caminho canónico e a associação ao processo impedem colisões/alterações de objectos alheios.
5. **Inspect:** a policy de leitura depende de helpers próprios; auditar o corpo desses helpers e qualquer RPC de emissão de URL, não apenas a policy Storage.

**Estado actualizado em 13/12/2026:** as 20 policies Storage foram classificadas por bucket/operação e cruzadas com os consumidores do código e Edge Functions activas. A maioria dos downloads observados usa a sessão autenticada e RLS no momento do pedido; Perito mantém URLs assinadas de 300 s. Relatórios Inspect usam Edge Functions separadas de geração e descarga, sem URL reutilizável. Continuam pendentes testes E2E, revogação em runtime e cobertura de todos os fluxos legados. Nenhuma policy ou ficheiro foi alterado nesta revisão.


## 16. Código consumidor de Storage e emissão/acesso a ficheiros — revisão dirigida

A pesquisa no código do branch principal identificou estes consumidores concretos:

| Ficheiro/área | Bucket | Emissão/acesso actual | Validade | Observação |
|---|---|---|---:|---|
| `src/pages/AjudaSuporte.tsx` | `fkt-support-attachments` | `openPrivateStorageFile` → `storage.download` com sessão actual | Sem URL reutilizável | RLS é avaliada no download; não há URL assinada emitida pelo componente. |
| `src/components/processos/DocumentosTab.tsx` | `documentos` | `openPrivateStorageFile` → `storage.download` | Sem URL reutilizável | Percurso legado de duas pastas; Storage exige pasta do actor e conta aprovada; RLS de `documentos`/`dossiers` limita o dossier ao titular. |
| `src/modules/juridico/hooks/useDocumentos.ts` + `FIRACSections.tsx` | `documentos` | Upload directo; download por `openPrivateStorageFile` | Sem URL reutilizável | Path Lex de três pastas; metadados em `juridico_documentos`; RLS exige workspace legível/escrevível e módulo jurídico activo. O hook devolve `signed_url: null`, mas não valida explicitamente tamanho/MIME e o input não restringe tipos. |
| `src/modules/perito/pages/PeritoInspectionDetail.tsx`, `PeritoCampo.tsx` | `fkt-perito-evidence` | `openPrivateStorageFile` → `storage.download` com sessão autenticada | Sem URL assinada reutilizável | RLS é avaliada no pedido; o URL de objecto local é revogado ao sair da página. Não foi observado URL Storage assinado neste percurso. |
| Componentes Works: `DocumentosAssociados.tsx`, `DocumentosObra.tsx`, `RelatorioDiario.tsx`, `AnaliseOcorrencia.tsx` | `obras-documentos` | `openPrivateStorageFile` → `storage.download` | Sem URL reutilizável | Download com sessão actual; RLS e módulo Works são reavaliados no pedido. |
| Componentes Works: `AcaoAnexos.tsx`, `RelatorioDiario.tsx`, `useFotosObra.ts` | `obras-acoes-anexos` / `obras-fotos` | `openPrivateStorageFile` ou download directo | Sem URL reutilizável | Anexos de acção são carregados pela Edge Function v40; fotos usam policy Storage; leitura é feita com sessão actual. |
| `generate-inspect-audit-report` / `download-inspect-audit-report` | `inspect-relatorios` | Geração v20 devolve metadados; descarga v11 transmite PDF após revalidar autorização | Sem URL reutilizável | Ambas ACTIVE com JWT obrigatório; download verifica tamanho e SHA-256 antes de devolver bytes. |
| `src/modules/inspect/pages/InspectAudits.tsx` | `inspect-evidencias` | `storage.download` directo | Sem URL reutilizável | RLS e helper Inspect aplicam-se no download; atribuição/actor continuam obrigatórios para o conteúdo da auditoria. |

### 16.1. Achados prioritários

- **Suporte, legado e Works:** os consumidores identificados usam `openPrivateStorageFile` ou descarga directa com sessão autenticada. O helper descarrega com a sessão actual, não cria URL assinada reutilizável e revoga a URL de objecto local ao sair da página. As policies Storage continuam a ser a fronteira de autorização; testar pedidos directos e revogação.
- **Lex:** carregamento pelo endpoint `upload-lex-document`; leitura em `FIRACSections.tsx` pelo helper com sessão actual e RLS. Não foi identificado endpoint comum de descarga nem URL assinada reutilizável.
- **Perito:** Campo e Escritório usam `openPrivateStorageFile` para ler evidências registadas. A leitura é feita com sessão actual e RLS; não foi confirmado neste percurso qualquer TTL de URL assinada.
- **Inspect evidência operacional:** `InspectRecordEvidenceList.tsx` usa `download-inspect-record-evidence`. Os anexos de evidência de auditoria em `InspectAudits.tsx` usam `download-inspect-audit-evidence`, que valida token, conta, autorização por RLS/atribuição e dimensão antes de descarregar com service role; a função está ACTIVE v1, mas `verify_jwt=false` na configuração remota e depende da validação explícita interna.
- **Inspect relatórios:** geração e descarga são Edge Functions separadas; a geração devolve metadados e a descarga revalida autorização e integridade, sem URL Storage reutilizável.

**Estado actualizado em 28/12/2026:** consumidores e mecanismos de acesso reconciliados com o código actual consultado. Esta matriz não demonstra validação runtime de todos os downloads, revogação ou isolamento entre workspaces. Faltam testes E2E autenticados por perfil/workspace e confirmação dos percursos remotos ainda não publicados.


## 17. Edge Functions de upload com privilégios de serviço — revisão dos controlos

### 17.1. Inspect — `upload-inspect-record-evidence`

Fluxo observado no código:
1. valida Bearer token com `auth.getUser(token)` e obtém o actor real;
2. valida tipo/ID do registo;
3. chama, com o JWT do utilizador, `inspect_can_upload_audit_evidence` ou `inspect_can_upload_record_evidence` antes de ler o ficheiro;
4. usa service role para consultar a organização/estabelecimento e carregar o objecto no bucket;
5. chama novamente uma RPC autenticada para registar a evidência; em caso de falha remove o objecto através da service role.

**Estado actual — Supabase oficial, 13/12/2026:** `upload-inspect-record-evidence` está ACTIVE v33 com JWT obrigatório. Valida token/actor, aprovação global via `fkt_account_access_status`, preflight autenticado por RPC antes de ler o ficheiro, tamanho máximo 10 MiB e conteúdo real PDF/JPEG/PNG. Usa service role apenas após o preflight, regista pela RPC autenticada e remove o objecto temporário se o registo falhar. Não existe INSERT directo no bucket. O controlo está implementado; falta teste E2E com sessões reais, revogação/concorrência e falhas entre upload e registo.

### 17.2. Works — `upload-works-action-attachment`

Fluxo observado:
1. valida Bearer token através de `auth.getUser(token)`;
2. obtém a acção através da service role;
3. verifica com service role se o actor é o titular real do workspace, Administrador Global ou membro com papel `editor`; não aceita `admin` legado;
4. valida a aprovação global da conta e se o módulo Works está activo no workspace;
5. carrega o ficheiro no bucket privado com service role;
6. chama `public.create_obras_acao_anexo` com `_actor_id` obtido do token;
7. a RPC valida actor/workspace, caminho Storage, metadados e relação da acção/obra antes de inserir documento, versão e anexo; se o registo falhar, a Edge Function tenta remover o objecto temporário.

A RPC `create_obras_acao_anexo` está concedida apenas a `service_role`; o parâmetro `_actor_id` é obtido pela Edge Function após `auth.getUser(token)`. A versão remota ACTIVE v40 valida aprovação global antes do upload, resolve Owner real/Administrador Global/Editor, confirma Works activo e só depois usa service role. A autorização da aplicação depende, por isso, da Edge Function como fronteira de confiança; não existe upload directo de utilizador autenticado no bucket. Os testes SQL existentes verificam a configuração/policies do bucket, mas não substituem testes E2E autenticados da Edge Function.

### 17.3. Legado — `DocumentosTab.tsx`

O componente usa caminhos `{user.id}/{processoId}/{timestamp}.{ext}` (duas pastas) no percurso legado, com metadados em `public.documentos` ligados a `dossiers`. A policy Storage exige pasta do próprio actor e conta aprovada; RLS de `documentos`/`dossiers` limita o registo ao dossier do utilizador. A abertura usa `openPrivateStorageFile` e download directo com a sessão actual, não URL assinada. O input restringe extensões, mas não valida tamanho; o bucket não define limite de tamanho/MIME. O fluxo Lex (`useDocumentos`/`FIRACSections`) também não valida explicitamente tamanho/MIME e o input não restringe tipos. O limite global de upload do projecto não foi verificado.

### 17.4. Critérios obrigatórios antes de implementação

- Edge Functions com service role devem validar actor e aprovação no servidor antes de qualquer leitura sensível, upload, assinatura ou mutação privilegiada.
- Operações com várias fases devem validar novamente antes da gravação final, mantendo integridade e limpeza compensatória dos objectos.
- RPCs acessíveis apenas por service role devem validar os pressupostos de actor recebidos da Edge Function ou limitar a chamada a uma Edge Function que obtenha o actor exclusivamente de `auth.getUser`.
- Não confiar em `user_id`, `actor_id`, workspace ou papel enviados no body pelo cliente.
- Não permitir que a service role transforme uma conta pendente/rejeitada num actor autorizado por omissão.

**Estado:** duas Edge Functions de upload privilegiado e uma via legada de documentos foram revistas; os contratos de autorização foram registados. Falta rever as restantes Edge Functions com service role, as RPCs de emissão de URLs e a tabela/rotas do legado. Nenhum código, função, policy ou dado de produção foi alterado.


## 18. Restantes Edge Functions com service role — triagem de aprovação

A pesquisa no branch principal encontrou ainda OAuth, proxy de serviços e funções de preparação da demonstração.

| Edge Function | Actor/controlo observado | Decisão para o futuro gate |
|---|---|---|
| `service-proxy` | Valida Bearer com `auth.getUser()`; usa service role para ler/actualizar tokens OAuth e executa acções nos fornecedores externos em nome do próprio utilizador | Exigir conta aprovada antes de qualquer acção externa e antes de renovar tokens. Revalidar aprovação em cada pedido. |
| `oauth-init` | Valida JWT por `auth.getClaims()`; obtém credenciais OAuth e cria nonce associado ao actor autenticado | Exigir aprovação antes de iniciar uma nova ligação OAuth. |
| `oauth-callback` | Callback externo sem sessão; consome nonce válido atomicamente, recupera actor/serviço e grava tokens OAuth | Não bloquear cegamente por aprovação no callback: concluir com segurança a autorização externa já iniciada. Se a aprovação tiver sido revogada, impedir a utilização posterior no `service-proxy`; preservar controlo do nonce. |
| `provision-fkt-demo-users` | Valida utilizador autenticado e `is_fkt_global_admin()` antes de usar service role para provisionar contas/workspaces demo | Manter acesso exclusivo ao Administrador Global e auditar a operação. |
| `seed-fkt-demo-works` | Valida actor e `is_fkt_global_admin()`; usa service role para preparar dados e sessões demo e RPCs com identidades de demonstração | Manter exclusiva ao Administrador Global e confinada aos workspaces demo. |
| `seed-fkt-demo-inspect` | Valida actor e `is_fkt_global_admin()`; usa service role para consultar contexto demo e sessões autenticadas/RPCs por papéis | Mesmo critério: Admin Global, isolamento estrito de workspace demo e auditoria. |
| `seed-fkt-demo-perito` | Valida actor e `is_fkt_global_admin()`; activa Perito por RPC administrativa e executa RPCs com actor demo | Manter exclusiva ao Administrador Global e limitada ao workspace demo. |

### 18.1. Observações

- O callback OAuth é um fluxo técnico de conclusão; bloqueá-lo por falta de sessão pode deixar credenciais/nonce inconsistentes. A autorização de utilização do serviço deve ser aplicada no proxy a cada pedido.
- O `service-proxy` pode ler mensagens/ficheiros externos e actualizar tokens. Deve ser bloqueado para contas pendentes/rejeitadas, mesmo que a rota frontend esteja protegida.
- As funções demo são excepções administrativas legítimas. A autorização global já é verificada no código consultado; preservar e testar esta restrição.

**Estado:** funções OAuth/proxy e três funções demo analisadas por actor e privilégio. Falta rever as restantes Edge Functions e clientes privilegiados sob outros nomes. Nenhuma função ou credencial foi alterada.


## 19. Reconciliação do acesso à conta, Core e módulos — PR #829 (13-12-2026)

Esta secção é a referência mais recente para interpretar as observações históricas das secções 13 a 18. Não apaga os resultados das consultas anteriores; distingue o desenho actualmente integrado no código do estado efectivamente aplicado na BD oficial.

### Código integrado

A PR #829 foi integrada na `main` pelo merge commit `97b03a03c97549faad5e07b43fc84c8d52170082`. A migration `20261213180000_separate_account_core_trial_and_module_access.sql` estabelece:

- `pending` e `approved` são estados elegíveis para autenticação/acesso; `rejected` continua bloqueado.
- A elegibilidade da conta não concede membership, titularidade nem acesso a workspaces de terceiros.
- A validade do Core é avaliada separadamente através do período inicial e da respectiva validade.
- A activação de cada módulo depende de `workspace_modules.is_active`; a ausência de registo ou `is_active = false` nega o acesso ao módulo.
- Membership, papel Core, autorização por recurso e isolamento de workspace continuam a ser exigidos. O gate de módulo é adicional, não substitui esses controlos.
- Foram revistos caminhos de autorização específicos de Works, Inspect e Lex e ajustados testes de regressão dos módulos afectados.

### Validação do commit integrado

- `typecheck`: success.
- `validate`: success.
- `FKT Vet database tests (local)`: success.
- Deployment Vercel: bloqueado pelo limite diário de deployments; não constitui validação de produção.

### Estado da BD oficial e limites

A migration da PR #829 **não foi aplicada à única BD Supabase oficial** na reconciliação de 13-12-2026. Por isso:

1. O comportamento descrito em «Código integrado» representa o estado pretendido do código após integração, não prova que a produção já permita acesso inicial ao Core sem aprovação manual.
2. As observações de catálogo e policies das secções anteriores continuam a descrever a BD remota na data em que foram recolhidas, salvo confirmação read-only posterior.
3. A aplicação remota exige revisão técnica e autorização explícita; esta documentação não autoriza DDL.
4. Continuam necessários testes autenticados de conta nova/pending, conta rejected/suspensa, Core expirado/prorrogado, módulos activos/inactivos e isolamento entre workspaces.

**Nota de leitura:** a formulação da secção 13.4 sobre ausência de gate global é uma observação histórica de 04-12-2026. Foi substituída, no desenho do código, pela separação implementada na PR #829; não deve ser citada como descrição do código actual nem como prova de que a migration já está em produção.

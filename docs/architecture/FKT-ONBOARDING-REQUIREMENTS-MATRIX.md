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
| Identificação fiscal | — | Apenas para facturação/obrigação concreta ou funcionalidade que a exija | Não pedir por defeito | Só quando necessário e justificado |
| Relação com organização | — | — | Obrigatório: convite/associação válida | — |
| Papel técnico | — | — | Atribuído por owner/admin autorizado; não auto-declarado | Permissões verificadas no servidor |
| Poderes de representação | — | Declaração apenas quando a pessoa pratica acto em nome da entidade; verificação adicional baseada no risco/acto | Não exigir ao convidado | Exigir apenas para acção reservada |
| Qualificação profissional | — | — | Não exigir universalmente | Exigir apenas se uma função concreta ou regime aplicável o determinar |
| Autorizações específicas | — | — | Apenas quando o acto o exige | Escopo, concedente, validade e revogação registados |
| Configuração operacional | — | Dados comuns estritamente necessários | — | No módulo, reutilizando os seus próprios modelos |

## 4. Percursos mínimos

### A. Profissional individual / trabalhador independente

1. Criar conta e confirmar email, conforme configuração Auth.
2. Consultar e aceitar expressamente a versão vigente dos Termos.
3. Aceder à informação de privacidade.
4. Criar workspace e escolher módulo disponível.
5. Preencher apenas configuração mínima do módulo.
6. Dados fiscais/comerciais são pedidos quando houver contratação paga, facturação ou outra necessidade concreta.

Não pedir certidão permanente, documento de identificação ou prova de empresa apenas para criar um espaço individual.

### B. Representante de empresa

1. Cumprir os passos de conta e Termos.
2. Criar ou associar o workspace.
3. Indicar a entidade e o tipo de organização apenas quando necessários.
4. Declarar a relação/poder para a acção praticada (por exemplo, criação do workspace ou contratação).
5. Pedir evidência adicional apenas quando o risco, o contrato, a funcionalidade ou a obrigação aplicável o justificar.
6. Registar quem declarou, o âmbito e a data; se existir verificação independente, guardar fonte/método e resultado.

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


## 11. Decisão aprovada para o FKT 1.0 — aprovação de novos registos

**Esta secção prevalece sobre a proposta anterior da secção 10 que excluía a aprovação manual global.** Decisão confirmada pelo responsável do produto em 04-12-2026 e registada na issue #526.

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

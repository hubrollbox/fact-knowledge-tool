# FKT Core — catálogo funcional transversal

**Estado:** especificação funcional consolidada; inventário técnico inicial, sujeito a validação por capacidade.  
**Âmbito:** FKT Core e capacidades partilhadas pelos módulos Works, Inspect, Lex, Perito, Vet, Compliance e módulos futuros.  
**Documentos relacionados:** [Modelo comercial](FKT-MODELO-COMERCIAL.md), [Matriz Campo/Escritório](../architecture/FKT-FIELD-OFFICE-CAPABILITY-MATRIX.md), [Onboarding modular](../architecture/FKT-MODULAR-ONBOARDING.md).  
**Issues:** #468, #459, #576, #566, #511 e #808.

## 1. Decisão de produto

O FKT Core é simultaneamente:

1. **Um produto funcional autónomo**, orientado à gestão operacional de profissionais, equipas e PME, utilizável sem contratar um módulo especializado, dentro das regras de acesso em vigor.
2. **A base comum da plataforma modular**, fornecendo identidade, workspace, membros, permissões, entidades, assuntos, tarefas, agenda, documentos, actividade, pesquisa, auditoria, administração e continuidade aos módulos.

O Core não substitui os módulos nem passa a conter a semântica dos seus domínios. Uma obra, auditoria HACCP, processo jurídico, caso pericial, registo clínico ou tratamento de Compliance continua a pertencer ao módulo correspondente. O Core fornece primitivas reutilizáveis e serviços transversais; o módulo define tipos, campos, estados, validações e regras profissionais.

O Core não deve ser reduzido a uma camada técnica invisível: tem páginas, operações e valor autónomo para o cliente. Também não deve duplicar funcionalidades especializadas de cada módulo.

## 2. Modelo comercial e acesso — decisões fechadas

Estas decisões prevalecem sobre propostas comerciais ou notas históricas incompatíveis:

- O FKT Core é **gratuito permanentemente**, sem preço próprio, subscrição autónoma ou cobrança como add-on.
- Não existe subscrição paga apenas pelo acesso à plataforma. A cobrança só pode existir quando a organização contrata um ou mais módulos especializados.
- Solo e Pro são escalões comerciais aplicados ao preço de cada módulo; não são subscrições autónomas da plataforma. Enterprise é apresentado sob proposta.
- Preços mensais por módulo, sem IVA: Obras — Solo 29 €, Pro 69 €; Inspeção — 19 €, 39 €; Conformidade — 19 €, 49 €; Vistoria — 15 €, 35 €; Jurídico — 19 €, 49 €; Veterinária — 19 €, 49 €; Frotas — base de 19 € ou 49 €, acrescida de componente por viatura ainda por definir. Enterprise: sob proposta.
- Descontos por acumulação: 2 módulos 5%; 3 a 4 módulos 10%; 5 ou mais módulos 15%.
- Pagamento anual: 10% de desconto sobre 12 mensalidades. O desconto anual não acumula com o desconto por módulos; aplica-se apenas o mais vantajoso.
- FKT Campo e FKT Escritório são aplicações da mesma plataforma e não têm cobrança separada nem duplicada.
- O Programa Fundador prevê condições comerciais especiais para clientes elegíveis, comunicadas e formalizadas individualmente; não divulgar números, limites ou benefícios quantitativos não aprovados.
- A conta é bloqueada após 12 meses consecutivos sem actividade funcional iniciada por utilizador autorizado e concluída com sucesso. A actividade funcional de qualquer membro autorizado renova o período de actividade da conta. Login, navegação, leitura e automações sem acção funcional iniciada pelo utilizador não contam. A existência de módulos activos não elimina esta regra; a reactivação depende do Administrador Global, com motivo obrigatório e registo de auditoria.
- Na V1, a aprovação da conta e a activação de módulos são manuais pelo Administrador Global, de acordo com #808. Aprovar uma conta não activa um módulo.
- O checkout legado de subscrição base foi desactivado. Não existe checkout nem cobrança automática de módulos. Qualquer integração futura exige implementação e validação próprias, com confirmação válida do servidor.

A fonte normativa dos preços e condições comerciais é docs/product/FKT-MODELO-COMERCIAL.md. Este catálogo não substitui esse documento.

## 3. Princípios de arquitectura

### 3.1 Dono da primitiva e dono da semântica
- O Core é dono dos serviços e primitivas comuns.
- Cada módulo é dono da semântica do domínio, dos seus tipos, estados, validações e vocabulário.
- A reutilização não pode apagar diferenças profissionais ou regulamentares entre módulos.
- A meta indicativa de um módulo novo usar maioritariamente configuração e uma parte menor de código específico é uma **aspiração de arquitectura**, não uma métrica aprovada nem uma promessa de que 80% de cada módulo já pode ser configurado.

### 3.2 Tenancy e autorização
- O workspace é a fronteira de propriedade e autorização transversal.
- O objectivo arquitectural é uma resolução consistente do workspace em dados, ficheiros, pesquisa, eventos, caches e jobs.
- A implementação actual não é homogénea: Inspect conserva identificadores próprios de organização em partes do modelo. A convergência para workspace_id exige mapeamento de relações, compatibilidade e migração faseada; não se deve declarar concluída nem fazer substituição mecânica.
- A selecção de workspace nunca substitui a autorização. RLS e validação no servidor continuam obrigatórias em queries, RPCs, Edge Functions, Storage e tarefas assíncronas.
- As permissões devem combinar papel no workspace, função/atribuição no assunto, concessão externa e entitlement aplicável. O Administrador Global é uma identidade da plataforma, não um papel de workspace.

### 3.3 Integridade e proveniência
- Registos submetidos devem, como regra de desenho para novos fluxos, ser preservados. Correcções devem usar retificação/versionamento com autor, instante e motivo, quando adequado ao domínio.
- Esta regra não prova que todos os registos actuais sejam imutáveis. A adopção em cada módulo exige inventário e reconciliação com o seu modelo jurídico/profissional.
- Evidências devem preservar a origem e os metadados disponíveis; hash, EXIF/GPS, dispositivo, cadeia de custódia, retenção e derivados só podem ser anunciados quando implementados e testados.
- A timeline transversal é uma projecção de leitura, nunca substitui os eventos e históricos de origem.

### 3.4 Campo e Escritório
- Campo e Escritório são modos de trabalho da mesma aplicação, identidade e workspace.
- Campo privilegia recolha, execução e consulta essencial; Escritório privilegia preparação, análise, revisão, decisão, configuração e emissão.
- O modo não é sinónimo de telemóvel/desktop nem de papel profissional.
- Offline é uma capacidade por operação e por módulo. Não se presume que todos os dados ou fluxos possam ser armazenados localmente.

### 3.5 Configuração, IA e extensibilidade
- Configuração tem limites, validação e versionamento; não equivale a desenvolvimento à medida.
- Entitlements representam direitos comerciais/funcionais efectivos. Feature flags destinam-se a rollout técnico temporário, não a substituir o modelo de subscrição.
- IA é assistiva: apresenta sugestões identificadas como geradas, conserva proveniência e exige aceitação humana antes de alterar ou publicar registos.
- Serviços regulados ou certificados devem ser integrados com fornecedores adequados; o FKT não deve alegar certificação própria sem prova formal.

## 4. Catálogo funcional

A prioridade indica sequência de produto, não estado de implementação nem compromisso de calendário.

- **P0:** fundação necessária para o Core funcionar como produto e plataforma transversal.
- **P1:** capacidades que aprofundam diferenciação, colaboração e retenção.
- **P2:** capacidades avançadas, escala e ecossistema.

O estado é prudente: **Existe** significa que há uma capacidade identificada; **Parcial/fragmentado** significa que existe em parte, por módulo ou sem contrato transversal; **Planeado** significa que há decisão conceptual mas não implementação comprovada; **Por inventariar** significa que a evidência disponível não permite classificar.

### A. Plataforma, identidade e acesso

| Capacidade | Conteúdo funcional | Prioridade | Estado conhecido |
|---|---|---:|---|
| Contas e autenticação | Conta, sessão, recuperação, OAuth e gestão de dispositivos; MFA/passkeys quando suportados e validados. | P0 | Parcial; OAuth existe, MFA não confirmado. |
| Workspaces | Organização, contexto, dados de identificação, marca e isolamento. | P0 | Existe; gestão multi-workspace requer validação por percurso. |
| Membros e papéis | Owner, Editor e Viewer; gestão de membros e permissões coerentes entre módulos. | P0 | Parcial; modelo global em consolidação na #576. |
| Funções de domínio | Atribuições por assunto, estabelecimento, obra ou caso, com permissões específicas do módulo. | P0 | Parcial e distribuído por módulos. |
| Convites e acessos externos | Convites e concessões limitados por workspace, assunto, recurso, operação e validade. | P0 | Parcial; implementações específicas existentes. |
| Administração global | Activação de módulos, suporte e operações administrativas auditáveis. | P0 | Activação manual por workspace na V1; acesso inicial ao Core sem aprovação global da conta (#576, #808). |
| Subscrições e entitlements | Estado comercial, módulos activos e direitos/limites efectivos por workspace. | P0 | Parcial; activação V1 manual, sem checkout/pagamentos operacionais. |
| Preferências e internacionalização | Idioma, fuso horário, formatos, unidades e preferências de comunicação. | P1 | Por inventariar. |
| Autenticação.gov/CMD e atributos profissionais | Autenticação/assinatura ou prova de atributos profissionais quando legal e tecnicamente aplicável. | P1 | Planeado; exige análise de fornecedor, requisitos e casos de uso. |
| Portal de cliente | Espaço externo controlado para documentos, pedidos, decisões e comunicação. | P1 | Planeado. |

### B. Dados partilhados

| Capacidade | Conteúdo funcional | Prioridade | Estado conhecido |
|---|---|---:|---|
| Entidades e contactos | Pessoas e organizações, contactos, identificadores, relações e deduplicação; visão autorizada dos assuntos relacionados. | P0 | Implementadas em `main` pela PR #858: `core_entities` e relações projectos-entidades com RLS por workspace. A aplicação da migration na BD oficial não foi confirmada. `clientes` e modelos dos módulos continuam separados; deduplicação e visão transversal ainda não concluídas. |
| Produtos e serviços | Catálogo transversal de bens e prestações, com referência, categoria, unidade, preço-base opcional, perfil fiscal predefinido e estado; reutilizável pelos módulos sem gerir stock ou compras. | P0 | Esquema aplicado na Supabase oficial e versionado; interface Core inicial, hook/selector partilhados e integração inicial nas linhas de orçamento FKT Obras implementados em `main`. A linha guarda `catalog_item_id` opcional e mantém os valores comerciais copiados; o IVA continua no modelo Works. CI de build/typecheck e testes pgTAP ainda sem resultado confirmado. Perfis fiscais configuráveis por workspace, sem taxas oficiais pré-carregadas nem cálculo fiscal automático. |
| Projectos | Contentor transversal para organizar trabalho e relacionar várias entidades, sem impor hierarquia exclusiva. | P0 | Implementados em `main` pela PR #858: `core_projects` e relação muitos-para-muitos `core_project_entities`, limitadas ao mesmo workspace. A aplicação da migration na BD oficial não foi confirmada. |
| Assuntos/dossiers | Contentor transversal com tipo, código, título, estado, datas, responsável, participantes, cliente e ligações. | P0 | Implementados em `main` pelas PRs #858/#859: `core_subjects` pertence ao workspace e relaciona entidades, projectos e tarefas através de FKs compostas e RLS; gravação das relações atómica. Datas em desenvolvimento na PR desta sequência; responsável/participantes com validação de membership e integração com clientes/módulos continuam pendentes. O dossier legado continua pessoal (`user_id`) e não é convertido nem partilhado automaticamente. |
| Etiquetas e classificações | Etiquetas e taxonomias controladas, mantendo vocabulários de domínio. | P0 | Parcial. |
| Ligações genéricas | Relações tipadas entre entidades, assuntos, registos, documentos e acções, sem substituir FKs e relações fortes onde são necessárias. | P0 | Planeado; não foi identificado um motor genérico `core_links`. Existem FKs e relações específicas de cada domínio. |
| Locais e activos | Hierarquia de locais/equipamentos/imóveis, morada, localização e identificação QR quando aplicável. | P1 | Parcial por módulo. |
| Campos personalizados | Campos configuráveis, tipados, validados, pesquisáveis e exportáveis por tipo de assunto/registo. | P1 | Não identificado como capacidade transversal. |

### C. Primitivas de trabalho

| Capacidade | Conteúdo funcional | Prioridade | Estado conhecido |
|---|---|---:|---|
| Registos e constatações | Registos tipados com autor, instante, assunto, estado, gravidade e relações. O módulo define a semântica. | P0 | Parcial e específico por domínio: Works, Lex, Inspect e Perito têm registos e regras próprias. Não existe ainda contrato único de registo Core. |
| Evidências e documentos | Upload e consulta autorizados, metadados, versões, hash, pré-visualização e ciclo de vida comum. | P0 | Parcial e fragmentado: 8 buckets privados, metadados por domínio e diferentes percursos directos/Edge Functions. Inspect e Works têm preflight/validações específicas; não há contrato de ficheiros comum. |
| Formulários e checklists | Templates versionados, secções, campos obrigatórios, lógica condicional e respostas ligadas à versão usada. | P0 | Parcial e não transversal: Works tem templates/versões/respostas ligados a obra e visita; Inspect tem templates de auditoria próprios. Não há contrato/construtor comum comprovado. |
| Acções e CAPA | Correcção, causa, responsável, prazo, verificação de eficácia e reabertura, mantendo regras do domínio. | P0 | Parcial e específico: Works e Inspect mantêm modelos e ciclos próprios. `core_tasks` não substitui CAPA nem acções de domínio. |
| Decisões e aprovações | Fluxos configuráveis, aprovadores, separação de funções, sequência/paralelismo, delegação e histórico da decisão. | P0 | Parcial e específico: existem aprovações de orçamento/reconciliação em Works e transições/autorizações em Inspect; não foi identificado motor transversal configurável. |
| Actividade e auditoria | Eventos de origem, actor, instante, contexto e histórico; projecção transversal read-only. | P0 | Parcial; fontes heterogéneas e adaptadores read-only no Painel Hoje. A projecção não é um ledger único nem substitui históricos de origem. Contrato em FKT-CORE-ACTIVITY-PROJECTION.md. |
| Tarefas transversais | Tarefas genéricas do Core, distintas de acções e prazos de domínio. | P0 | Existe em versão básica: `core_tasks` tem workspace, criador, estado, prioridade, prazo e ligação opcional a registo de módulo; o Planner permite criar, concluir/reabrir e eliminar. Não há atribuição individual nem histórico append-only. |
| Agenda e prazos | Marcos, eventos e prazos, com recorrência e ligações a assuntos; não duplicar prazos de domínio. | P0 | Fragmentada: `countdown_events` gere marcos editáveis do workspace; `AgendaWidget` legado junta datas de documentos/factos de dossiers pessoais e eventos Google Calendar por utilizador; os prazos operacionais continuam nos módulos. Sem agenda única, recorrência ou sincronização bidireccional comprovadas. |
| Análise estruturada | Facto, fonte, questão/regra, aplicação e conclusão (FIRAC ou variante), com rastreabilidade e snapshots. | P1 | Núcleos especializados existem; reutilização transversal não comprovada. |
| Medições | Grandeza, unidade, valor, instrumento, tolerância/limite e séries, sem impor parâmetros universais. | P1 | Parcial por módulo. |
| Cadeia de custódia | Transferências, actor, instante, motivo, hash e registo de cópias/transformações. | P1 | Parcial; requisitos específicos em Perito e Jurídico. |
| Retificações e versões | Correcções versionadas com motivo, actor e ligação à versão anterior. | P1 | Parcial por módulo. |
| Tempo e despesas | Registo de tempo/custos associado a assuntos, actividades e aprovação. | P2 | Por inventariar. |

### D. Coordenação e comunicação

| Capacidade | Conteúdo funcional | Prioridade | Estado conhecido |
|---|---|---:|---|
| Painel Hoje | Visão do que exige atenção no workspace, com tarefas Core e pendências dos módulos autorizados. | P0 | Parcial/implementado tecnicamente; validação funcional em #459. |
| Notificações | Notificações relevantes, preferências, deduplicação, entrega e histórico. | P1 | Parcial: `alertas` suporta alertas pessoais/do workspace e marcação de leitura; há sincronização idempotente sob consulta para Inspect e fluxos específicos Works/Lex/Vet. Não foi comprovada entrega push/email/SMS, preferências centrais por canal ou histórico completo de entrega. |
| Comentários e conversa contextual | Comentários, menções e mensagens ligadas a assuntos/registos, com permissões e retenção. | P1 | Não existe chatter transversal comprovado. Works tem migration específica para comentários/anexos em acções, mas a migration consultada está marcada como não aplicada; não contar como capacidade disponível. |
| Email arquivado e comunicação externa | Registo de comunicações relevantes e ligações a assuntos, sem capturar caixas de correio indiscriminadamente. | P2 | Por inventariar. |
| Pedidos de ficheiros, reuniões e actas | Pedidos externos, reuniões, decisões e documentos associados. | P2 | Planeado/por inventariar. |
| Automações e escalonamentos | Regras explícitas para eventos, prazos, alertas e acções, com histórico de execução. | P1 | Existem triggers, RPCs e Edge Functions específicos por domínio; não foi identificado motor Core configurável de regras/gatilhos/acções com histórico de execução. |

### E. Documentos e entregáveis

| Capacidade | Conteúdo funcional | Prioridade | Estado conhecido |
|---|---|---:|---|
| Relatórios e documentos emitidos | Geração, versão, autor, instante, snapshot e integridade do documento emitido. | P0 | Parcial e específico: Works tem snapshots server-side versionados de visitas; Perito tem ciclo de versões/snapshots e bloqueio de mutação após emissão; Inspect tem Edge Functions de PDF com hash e revalidação de acesso, mas a migration de artefactos está marcada Local/CI only. Não há motor comum. |
| Exportação e importação | Formatos documentados, validação, permissões, proveniência e relatório de erros. | P1 | Parcial e específico: Works importa orçamentos XLSX com confirmação humana, reconciliação server-side e proveniência; PDF fica para análise manual. Não foi comprovada exportação/importação transversal Core. |
| Assinatura electrónica e selo temporal | Integração com fornecedores e níveis de assinatura adequados ao acto. | P1 | Planeado; não afirmar certificação própria. |
| Dossier de auditoria | Exportação organizada de registos, evidências, decisões e histórico autorizado. | P1 | Parcial por módulo: Inspect gera PDF a partir de submissão/snapshot e Perito constrói snapshots de relatório; não existe pacote transversal multi-módulo comprovado. |
| Partilha segura por ligação | Acesso externo temporário, escopo mínimo, expiração e revogação controlada. | P2 | Parcial em convites/concessões; partilha genérica não comprovada. |

### F. Gestão e informação de negócio

| Capacidade | Conteúdo funcional | Prioridade | Estado conhecido |
|---|---|---:|---|
| Propostas e orçamentos comerciais | Propostas, versões, aprovação e ligação a cliente/assunto. | P1 | Parcial por módulo: Works tem orçamentos técnicos de obra; não foi comprovado um CRM/propostas comerciais transversal Core. |
| Facturação certificada | Integração com fornecedor certificado, documentos fiscais e reconciliação. | P1 | Planeado; não foi encontrado fluxo de emissão fiscal. A subscrição Stripe é cobrança de módulos, não facturação certificada ao cliente. |
| Finance — tesouraria e controlo operacional | Contas, compromissos, receitas, despesas, movimentos, transferências e permissões financeiras por workspace. Capacidade do Core, sem add-on ou ativação comercial própria. | P0 | A primeira versão da PR #899 está integrada em `main` e incluída na implantação de produção `READY` de 15-12-2026; fundação Supabase e RPC de capacidades aplicadas. Âmbito comprovado: contas Banco/Caixa/Outra, compromissos em aberto, movimentos manuais e transferências internas. Falta validação funcional autenticada em browser. Importação de extratos, reconciliação bancária, Open Banking e emissão fiscal não fazem parte desta versão. |
| Indicadores e analytics | Métricas autorizadas e rastreáveis, com definições e limites de agregação. | P1 | Parcial/legado: Analytics agrega dossiers, acções e disciplinas filtrados por user_id; não é analytics transversal multi-módulo nem empresarial por workspace. |

### G. Conhecimento e IA

| Capacidade | Conteúdo funcional | Prioridade | Estado conhecido |
|---|---|---:|---|
| Base de Conhecimento por workspace | Fontes autorizadas, proveniência, versão, validação e isolamento entre clientes. | P1 | Planeado; implementação adiada em #566. |
| Fontes normativas e biblioteca de modelos | Fontes com versão, jurisdição, data, estado de validação e responsável editorial. | P1 | Parcial por domínio; governação transversal por definir. |
| IA assistiva | Pesquisa, resumo, extracção e sugestões contextualizadas, sujeitas a permissões e validação humana. | P1 | Planeado; não é fonte de verdade. |
| OCR e voz | Extracção/transcrição com origem, confiança, revisão e controlo de dados. | P2 | Não foi identificado fluxo funcional de OCR ou transcrição de voz no código pesquisado; manter como não comprovado, não como capacidade disponível. |
| Governação de IA | Registo de modelo/finalidade, fontes, versões, revisão humana, incidentes e transparência aplicável. | P1 | Planeado. |

### H. Experiência, confiança e extensibilidade

| Capacidade | Conteúdo funcional | Prioridade | Estado conhecido |
|---|---|---:|---|
| Campo/Escritório | Modos explícitos da mesma aplicação, com capacidades por operação. | P0 | Parcial; especificação em #468. |
| Pesquisa global | Pesquisa transversal autorizada por workspace, módulo, tipo e estado. | P1 | Parcial: RPC `fkt_global_search` é `SECURITY INVOKER` e deixa a RLS das tabelas de origem aplicar-se; cobre Works, Lex, Vet, Core pessoal e Dev (a UI remove Dev). UI pede 50 resultados e oferece filtros por módulo/tipo/workspace/obra/data/estado. Inspect, Perito e Compliance não aparecem na cobertura SQL; binários não são indexados. |
| Timeline transversal | Projecção de actividade com origem e autorização preservadas. | P1 | Contrato documentado; implementação transversal por validar. |
| Vistas guardadas e acessibilidade | Preferências de apresentação, navegação e requisitos de acessibilidade. | P2 | Por inventariar. |
| Auditoria, RGPD operacional e retenção | Responsabilidade, acesso, finalidade, retenção, eliminação, legal hold e evidência de operações. | P0 | Parcial: há trilhos append-only em domínios concretos (Lex, Works, Perito e Inspect em migration local/CI), mas não um ledger transversal; retenção, eliminação e legal hold exigem inventário próprio. |
| Segurança e continuidade | RLS, gestão de sessão, backups, recuperação, observabilidade e resposta a incidentes. | P0 | Parcial: RLS e permissões workspace/domain existem; o modelo Owner/Editor/Viewer foi endurecido. Backups, recuperação, observabilidade e resposta a incidentes não estão demonstrados como capacidade Core completa (#511/#579). |
| Contratos e DPA | Condições de tratamento, subcontratantes, responsabilidades e informação ao cliente. | P0 | Parcial; documentação de privacidade em evolução. |
| Manifesto de módulo e extensibilidade | Declaração de capacidades, rotas, permissões, eventos, dependências e entitlements de cada módulo. | P2 | Não comprovado como contrato único. |
| Eventos, API, webhooks e integrações | Eventos de domínio e interfaces externas versionadas, autenticadas, auditáveis e limitadas por entitlement. | P2 | Parcial: OAuth por utilizador e Edge Function `service-proxy` suportam operações limitadas em Gmail, Google Calendar, OneDrive e GitHub; Google Drive está listado/configurável mas sem acção implementada no proxy. Não foi identificado contrato de API pública nem entrega de webhooks de saída. |

## 5. Reconciliação com a realidade actual

A proposta original identificou duplicações entre módulos — entidades/partes, assuntos, evidências, eventos, acções, medições, formulários, relatórios, aprovações, retificações e offline. Estas duplicações são uma **hipótese de consolidação arquitectural sustentada por inventário**, não autorização para fundir tabelas ou apagar modelos existentes.

### 5.5 Coordenação do trabalho: tarefas, agenda, alertas e comunicação

A revisão do código actual confirma:

- **Planner Core:** `core_tasks` é partilhado por workspace. A tarefa tem criador, título, descrição, prazo, prioridade, estado e ligação opcional a registo de módulo. O ecrã permite criar, concluir/reabrir e eliminar. Não existe campo de responsável individual nem histórico append-only nesta tabela; a evolução depende de resolver a apresentação privada dos membros e os papéis elegíveis. Não se devem copiar para aqui as acções/prazos que pertencem aos módulos.
- **Marcos:** `countdown_events` é uma lista operacional editável (criar, alterar e eliminar), não um registo de actividade imutável nem uma agenda de equipa.
- **Agenda:** o widget legado agrega datas futuras de documentos e factos em dossiers pessoais e, se o utilizador ligar a integração, eventos do Google Calendar via `service-proxy`. Não foi comprovada sincronização bidireccional, calendário partilhado do workspace ou inclusão consistente dos prazos de todos os módulos.
- **Alertas:** o centro `AlertasBadge` lê alertas não lidos do workspace, respeitando o destinatário pessoal, e permite marcar como lido. A cobertura inclui Lex, Vet/Canil, Works e Inspect. A sincronização de tarefas Inspect é invocada quando o centro é consultado, sem scheduler assumido; Works/Lex têm fluxos específicos. Não foi comprovada infraestrutura transversal de push, email/SMS, preferências por canal ou confirmação de entrega.
- **Comunicação:** não foi identificado chat/chatter transversal. A migration de comentários/anexos em acções Works consultada declara expressamente que é apenas source control e não aplicada nesse contexto; não a considerar funcionalidade disponível em produção.
- **Automação:** existem triggers, RPCs e Edge Functions específicas de módulos e serviços. Não foi encontrado motor Core configurável de regras/gatilhos/acções com histórico de execução.

Conclusão: o Core já oferece tarefas simples de workspace, marcos e um centro de alertas multi-módulo. Ainda não coordena o trabalho completo de uma PME: faltam atribuição/histórico de tarefas Core, agenda de equipa, entrega multicanal e preferências de notificação, comunicação transversal e automação configurável. As capacidades de domínio devem permanecer nos módulos.

### 5.6 Pesquisa, conhecimento, IA e integrações externas

A revisão read-only de `GlobalSearch.tsx`, da RPC `fkt_global_search`, da página de Perfil e da Edge Function `service-proxy` confirma:

- **Pesquisa global:** a interface chama a RPC `fkt_global_search`, com atraso de pesquisa, filtros por módulo/tipo/workspace/obra/data/estado e pedido de 50 resultados. A RPC é `SECURITY INVOKER`, pelo que a RLS das tabelas de origem continua a ser a fronteira de autorização. A SQL inclui Works, Lex, Vet, Dev e conhecimento/dossiers pessoais Core; a interface remove resultados Dev. Inspect, Perito e Compliance não têm ramos na RPC consultada. A pesquisa incide em campos textuais/metadados; não indexa o conteúdo binário dos ficheiros. O limite de 50 é limite de apresentação, não garantia de contagem total.
- **Base de Conhecimento:** não foi identificado um repositório de conhecimento por workspace nem pipeline de ingestão/indexação transversal. A pesquisa Core actual cobre disciplinas, tópicos e dossiers pessoais, não constitui uma base de conhecimento partilhada por workspace. A issue #566 mantém a decisão conceptual e adia a implementação.
- **IA:** não foi identificado, no âmbito desta revisão, um serviço central de IA, chat/agent, RAG ou fluxo de sugestões ligado a fontes autorizadas do workspace. Não anunciar IA central como funcionalidade existente.
- **OCR e voz:** não foi identificado fluxo funcional de OCR ou transcrição de voz nos componentes/funções pesquisados. A capacidade permanece não comprovada.
- **Integrações OAuth:** a página Perfil lista Google Drive, OneDrive, Gmail, Google Calendar e GitHub. As credenciais e ligações são geridas por utilizador, não por workspace. A existência da opção de configuração não significa que todas as integrações tenham uma experiência funcional completa.
- **Acções efectivamente implementadas no `service-proxy`:** Gmail lista mensagens não lidas recentes; Google Calendar lista próximos eventos; OneDrive lista ficheiros da raiz; GitHub lista repositórios recentes. O Google Drive está mapeado para o provider Google, mas não tem ramo de acção no proxy consultado. Não foi encontrado consumidor de UI para listar ficheiros OneDrive/GitHub nesta revisão; a presença de acção no proxy, por si só, não prova uma integração de produto completa.
- **API e webhooks:** a revisão não identificou API pública versionada para clientes nem mecanismo transversal de webhooks de saída. OAuth callback e Stripe webhook são fluxos técnicos específicos, não API pública ou barramento de eventos de domínio.

Conclusão: o Core tem pesquisa textual útil, mas incompleta, e integrações OAuth pontuais centradas no utilizador. Não existe evidência suficiente para anunciar base de conhecimento por workspace, IA central, OCR/voz, pesquisa documental binária, API pública ou webhooks transversais. A prioridade é fechar cobertura/autorização da pesquisa e definir fontes/isolamento da Base de Conhecimento antes de introduzir IA.

### 5.4 Gestão empresarial, CRM, tesouraria e indicadores

A revisão das páginas de Gestão confirma uma separação importante entre o workspace actual e algumas ferramentas legadas:

- **Workspace e equipa:** a página Gestão permite alterar o nome da organização, gerir convites e consultar/alterar membros e papéis através da Edge Function `core-workspace-invitations`. Esta é gestão real do workspace, mas não equivale a CRM.
- **Clientes:** a página `Clientes.tsx` cria, edita e elimina registos na tabela `clientes`, filtrados por `user_id`. Os dossiers também são carregados por `user_id`; não foi comprovada uma entidade de cliente partilhada por `workspace_id`, nem fornecedores, contactos múltiplos, oportunidades ou histórico comercial transversal.
- **Finance (entrega actual):** a página `src/pages/gestao/Tesouraria.tsx`, acessível pela rota `/finance`, usa as tabelas `finance_accounts`, `finance_items`, `finance_transactions` e a RPC de transferências, com isolamento por workspace e capacidades Finance. Permite contas Banco/Caixa/Outra, compromissos abertos, movimentos manuais e transferências internas. A PR #899 foi integrada em `main`; a implantação Vercel de produção `READY` (commit `e361068`, 15-12-2026 19:03 UTC) inclui o merge da PR. A fundação e a RPC de capacidades estão aplicadas na Supabase oficial e as tabelas/helper principais foram confirmados por consulta read-only em 15-12-2026. A validação autenticada em browser continua pendente. A migration das 11 FAQ Finance ainda não foi aplicada (zero registos na categoria `core / Finanças`). Não inclui importação/reconciliação bancária, Open Banking ou emissão fiscal.
- **Tesouraria legada:** a versão experimental anterior guardava movimentos no `localStorage` do browser, por utilizador. Esses dados não constituem livro financeiro partilhado e não são migrados automaticamente para a nova área Finance.
- **Analytics:** `Analytics.tsx` agrega dossiers, acções e disciplinas ligados ao utilizador autenticado. Não demonstra indicadores transversais do workspace ou consolidação dos módulos.
- **Facturação e subscrições:** existe integração Stripe para checkout/webhook de subscrições de módulos. Esse fluxo gere o direito de acesso ao módulo; não é emissão de facturas fiscais aos clientes FKT. Não foi identificado módulo de facturação certificada nem gestão de IVA.
- **Orçamentos:** Works dispõe de orçamentos técnicos de obra e importação controlada; não confundir com propostas comerciais gerais, CRM ou orçamento operacional da própria empresa cliente.

Conclusão: o Core gere identidade, workspace e equipa e passa a incluir uma fundação de tesouraria operacional persistente por workspace através do Finance. A PR #899 ainda carece de validação autenticada e deployment autorizado. O Core não deve ser apresentado como ERP/CRM completo: continuam fora desta entrega o CRM partilhado, vendas/propostas, facturação fiscal certificada, importação/reconciliação bancária e indicadores empresariais consolidados.

### 5.3 Relatórios, importação/exportação e entregáveis

A revisão de código e migrations distingue os fluxos seguintes:

- **Works — relatórios de visita:** a RPC `emitir_relatorio_visita` constrói no servidor um snapshot versionado a partir dos registos persistidos, incluindo ocorrências, acções, fotografias, respostas de formulários e análises. O conteúdo do relatório não é aceite do cliente como fonte de verdade. É uma capacidade de Works, não um gerador transversal.
- **Works — importação de orçamento:** existe registo de proveniência ligado à versão documental original, com dados extraídos e relatório de validação. A confirmação exige acção humana explícita; o servidor cria o orçamento e reconcilia os valores. A confirmação automatizada está limitada a XLSX; PDF permanece arquivado para análise manual. Isto não equivale a importação genérica de dados FKT.
- **Perito — relatórios:** existe ciclo próprio de criação, versões draft, submissão/revisão e snapshots construídos no servidor; versões emitidas são protegidas contra alteração/eliminação. O modelo e o conteúdo são específicos de Perito.
- **Inspect — PDF de auditoria:** existem Edge Functions para gerar e descarregar PDF a partir de uma submissão autorizada. O fluxo valida o snapshot/hash, regista versão do gerador, hash SHA-256 e dimensão; a descarga volta a validar a atribuição/permissão e a integridade do binário. Contudo, a migration que cria a tabela/bucket de artefactos está marcada Local/CI only. Não se presume que o respectivo esquema esteja aplicado remotamente apenas porque o código da função existe.
- **Gestão Core legada:** a página de relatórios FIRAC produz visualização de análise ligada a dossiers pessoais; não foi comprovado um mecanismo comum de emissão/arquivo/exportação. A página Analytics agrega dados desses dossiers pessoais. A antiga Tesouraria experimental persistia no `localStorage`; a nova área Finance usa persistência Supabase por workspace e encontra-se documentada na secção 5.4.
- **Exportação transversal:** na revisão das páginas e funções acima não foi identificado um contrato Core para CSV/XLSX/PDF, exportação completa de workspace, importação genérica, pacote de auditoria multi-módulo ou política comum de retenção/expiração de exportações.

Conclusão: o FKT já possui entregáveis relevantes e tecnicamente controlados em módulos específicos. A lacuna é a orquestração transversal — catálogo de documentos emitidos, formatos, permissões, proveniência, versões e exportação — e não a ausência total de relatórios.

### 5.2 Registos, evidências, auditoria e permissões

A leitura das migrations em `main` confirma padrões úteis, mas separados por domínio:

- **Lex:** conclusões versionadas e eventos de ciclo de vida; triggers impedem mutação/eliminação de conclusões e eventos. A tabela de eventos reserva INSERT aos triggers/RPCs e permite SELECT autenticado sujeito a RLS.
- **Works:** existem históricos de eventos para documentos/fotografias e registos append-only específicos, como verificações e reaberturas. Isto não prova que todas as tabelas Works sejam imutáveis nem que exista um ledger comum a toda a plataforma.
- **Perito:** existe migration para rectificações/adendas append-only de observações, medições e entradas de análise, com motivo, actor, timestamp, RLS por workspace e trigger contra UPDATE/DELETE. A presença da migration no repositório não foi usada como prova de aplicação na Supabase oficial.
- **Inspect:** a migration de adendas imutáveis a submissões está explicitamente marcada **Local/CI only — não aplicar remotamente sem aprovação explícita**. Por isso, não é contabilizada como capacidade disponível em produção. A fundação de evidências e relatórios Inspect tem fluxos próprios, já inventariados na matriz Storage.
- **Evidências:** os oito buckets privados e os seus metadados/consumidores estão descritos na matriz de dados e na reconciliação Storage da PR #826. Os mecanismos variam: downloads autenticados directos, URLs assinados temporários em Perito e transmissão PDF mediada por Edge Functions em Inspect.
- **Permissões:** o modelo Core distingue Owner, Editor e Viewer; o papel legado `admin` é reduzido a Viewer na resolução de permissões de workspace. O Administrador Global é uma identidade de plataforma separada e não recebe automaticamente atribuições funcionais de domínio. Convites são geridos no servidor, com hash de token e sem acesso directo autenticado à tabela.
- **Limite transversal:** há controlos de imutabilidade, auditoria e RLS robustos em percursos específicos, mas não um serviço único de registos, evidências, cadeia de custódia ou auditoria que todos os módulos consumam.

**Cautela de deployment:** esta secção descreve o código/migrations existentes no repositório. Só se afirma aplicação na Supabase oficial quando existe confirmação explícita no ledger/catálogo remoto; não se presume deployment pela mera presença de um ficheiro de migration.

### 5.1 Evidência técnica P0 — revisão de código e migrations

A revisão read-only de 13/12/2026 confirma as seguintes distinções, que devem orientar a próxima fase:

- **Entidades:** a migration inicial define `clientes.user_id`; a UI actual lista clientes pelo utilizador autenticado. Os modelos de partes, clientes e fornecedores dos módulos continuam separados. Não anunciar CRM comum por workspace.
- **Dossiers:** a página, criação e hooks usam `dossiers.user_id` e associam clientes pessoais. A rota navegável não prova que o dossier seja o contentor genérico multi-módulo descrito neste catálogo.
- **Tarefas:** `core_tasks` é uma primitiva Core real, com RLS por workspace e ligação opcional a um registo de módulo. A migration consultada define criador, estado e prazo, mas não atribuição individual nem tabela de histórico.
- **Agenda:** o dashboard actual apresenta marcos/countdowns e agregações de módulos. O widget legado `AgendaWidget` consulta datas de documentos/factos ligados a dossiers pessoais e, opcionalmente, Google Calendar. São percursos distintos, não uma agenda transversal única.
- **Formulários:** Works tem templates, versões e respostas com integridade referencial ao workspace/obra/visita; Inspect mantém o seu modelo de templates de auditoria. A existência de duas implementações versionadas não demonstra um construtor partilhado.
- **Acções e aprovações:** os ciclos de CAPA e aprovação permanecem semântica de domínio. Não foi identificado um motor genérico de workflow que os substitua.
- **Ligações:** não foi identificado `core_links`; as relações actuais são FKs e ligações específicas dos domínios.

Esta evidência é de leitura de código e migrations. Não substitui testes autenticados, análise integral de RLS/Storage nem validação funcional em browser. Também não autoriza migração de dados, substituição de tabelas ou alteração de produção.

Regras obrigatórias:
1. Não criar uma tabela genérica para substituir várias tabelas apenas porque os nomes parecem semelhantes.
2. Mapear relações, semântica, RLS, grants, RPCs, Storage, consumidores, testes e histórico antes de qualquer consolidação.
3. Preservar os modelos especializados até existir contrato comum comprovado e plano de migração compatível.
4. Não duplicar fontes de verdade: dashboards, pesquisa e timeline devem usar adaptadores/projecções de leitura quando adequado.
5. Não declarar uma capacidade transversal apenas porque existe uma implementação num módulo.
6. Classificar cada pedido como capacidade partilhada, configuração, capacidade dependente de entitlement, integração, desenvolvimento específico ou não suportado.
7. Não transformar prazos legais citados na proposta inicial em requisitos de produto sem validação jurídica da norma, âmbito, destinatários, datas e aplicação ao FKT.

### 5.7 Navegação, criação global e indicadores do Core

A implementação actual da navegação autenticada em `src/components/layout/AppLayout.tsx` inclui:

- Agenda como família recolhível, com Tarefas como destino subordinado.
- Áreas transversais do Core e entradas dos módulos activos no workspace.
- Acção global «Criar», que apresenta as operações gerais do Core e acrescenta operações especializadas dos módulos activos.
- Visibilidade das opções especializadas condicionada à activação do módulo; a execução permanece sujeita às permissões e capacidades específicas.
- Os indicadores do dashboard Core apresentam informação operacional agregada dos módulos para os quais existe integração. Não substituem os registos nem os históricos das fontes de origem.

Desactivar um módulo não apaga os respectivos dados. A presença de uma opção na interface não substitui a autorização no servidor. A revisão visual e a validação ponta a ponta devem ser registadas separadamente da existência do código.

## 6. Sequência de consolidação

A ordem abaixo é uma proposta de dependências, não um calendário aprovado.

**Fase 0 — especificação e inventário**
- Aprovar este catálogo e resolver divergências com documentação existente.
- Mapear entidades, assuntos, eventos, tarefas, ficheiros e permissões por módulo.
- Identificar fontes de verdade e dependências entre tabelas, RPCs, Edge Functions, Storage e UI.
- Definir contratos comuns sem impor já um modelo físico.
- Associar cada capacidade às issues existentes e aos critérios de release.

**Fase 1 — fundação transversal**
- Identidade, workspace, membros, papéis, funções de domínio e entitlements.
- Contratos de entidades e assuntos, com ligações tipadas.
- Auditoria, proveniência e eventos de domínio.
- Ficheiros/evidências e permissões consistentes.
- Tarefas Core, agenda e painel Hoje sem duplicar acções dos módulos.

**Fase 2 — trabalho e coordenação**
- Registos, formulários, medições e acções reutilizáveis.
- Aprovações, retificações e versões.
- Comentários, notificações e timeline.
- Relatórios e exportação com origem e integridade.

**Fase 3 — experiência e conhecimento**
- Pesquisa global, Campo/Escritório e offline por operação.
- Base de Conhecimento por workspace.
- IA assistiva e automações após autorização, proveniência e governação.

**Fase 4 — ecossistema**
- Portal de cliente, assinatura, facturação integrada, API, webhooks e integrações.
- Escala, analytics e capacidades Enterprise.

## 7. Síntese de prioridades e sequência recomendada

Esta síntese cruza os inventários das secções 5.1–5.6. P0/P1/P2 são prioridades propostas para orientar decisões; não são compromissos de calendário, autorização de implementação nem afirmação de que todas as capacidades P0 têm de ser construídas de raiz.

### P0 — proteger e tornar fiável o que já existe

1. **Identidade, workspace e autorização:** concluir a reconciliação de papéis e Administração Global (#576); validar isolamento por workspace/estabelecimento, atribuições de domínio, revogação e gates de conta/módulo (#808, #579).
2. **Acesso e entitlements:** manter inequívoca a separação entre aprovação de conta, validade gratuita do Core e activação de módulos. Até pagamentos operacionais, a activação permanece manual nos termos da #808.
3. **Ficheiros e evidências:** fechar a validação de uploads/downloads por percurso, incluindo MIME, dimensão, autorização, objectos órfãos, revogação e retenção. A configuração do bucket `documentos` sem limites próprios de MIME/dimensão é uma lacuna a avaliar; não prova ausência de limites globais e não deve ser alterada sem decisão específica.
4. **Painel Hoje e pesquisa:** executar validação autenticada/browser do dashboard e dos adaptadores read-only (#459); confirmar estados vazio/erro/sem acesso e isolamento. Na pesquisa, validar filtros e RLS e corrigir primeiro eventuais falhas de autorização antes de alargar cobertura (#511, #579).
5. **Tarefas e administração Core:** validar o comportamento real de `core_tasks`, `countdown_events`, memberships e permissões. Distinguir as limitações funcionais conhecidas — sem responsável individual/histórico append-only nas tarefas — de defeitos de segurança.
6. **Release:** manter os gates da #511, incluindo testes por perfil e workspace, privacidade #473 e validação funcional dos módulos. Não declarar o Core ou os módulos prontos apenas com CI e testes SQL.

**Resultado esperado de P0:** comportamento existente validado e lacunas de segurança tratadas antes de aumentar a superfície funcional. Nesta fase, privilegiar testes, reconciliação e correcções delimitadas; não iniciar uma consolidação de tabelas ou reescrita transversal.

### P1 — consolidar operações partilhadas depois de P0

1. **Entidades e assuntos por workspace:** definir contratos e migração compatível para CRM/contactos e dossiers partilhados. Actualmente, clientes e dossiers Core são pessoais (`user_id`); não os promover a partilhados sem mapear propriedade, relações, RLS e consumidores.
2. **Registos, evidências e actividade:** definir interfaces comuns e projecções de leitura sobre os históricos de domínio. Preservar os modelos Lex, Works, Perito e Inspect; não substituir os seus registos por uma tabela genérica.
3. **Coordenação:** evoluir tarefas com atribuição/histórico, agenda de workspace, notificações e timeline, sem duplicar CAPA, acções e prazos especializados. A issue #456 está fechada e serve apenas de referência; avaliar trabalho novo no âmbito das #459/#468 antes de abrir qualquer issue.
4. **Pesquisa transversal:** alargar cobertura a Inspect, Perito e Compliance apenas após definir campos indexáveis, autorização e testes negativos. Indexação de conteúdo de ficheiros é uma etapa separada, sujeita a segurança, custos e retenção.
5. **Entregáveis:** harmonizar catálogo, permissões e proveniência de relatórios/exportações sem retirar os fluxos já funcionais de Works, Perito e Inspect.
6. **Gestão PME:** substituir gradualmente ferramentas pessoais/locais por CRM partilhado, tesouraria persistente e indicadores de workspace, depois de definidos requisitos contabilísticos, fiscais e de auditoria. Não tratar a tesouraria em `localStorage` como registo financeiro fiável.

**Resultado esperado de P1:** Core mais útil para equipas e PME, com serviços partilhados reais e consumo pelos módulos, sem duplicação da semântica de domínio.

### P2 — expansão após fundação e operações estabilizadas

- Base de Conhecimento por workspace e IA/RAG, dependentes de fontes autorizadas, isolamento, proveniência, governação e revisão humana (#566).
- OCR, voz e pesquisa de conteúdo binário, depois de definidos os casos de uso, retenção e controlos de acesso.
- Chatter, portal de cliente, pedidos de ficheiros, reuniões e comunicação externa.
- Motor configurável de automação, API pública versionada, webhooks de saída e integrações externas alargadas.
- Assinatura electrónica, selo temporal e facturação fiscal através de fornecedores adequados; não alegar certificação própria.
- Analytics avançado, escala e capacidades Enterprise.

**Resultado esperado de P2:** expansão do ecossistema sem antecipar funcionalidades cuja base de dados, autorização ou governação ainda não esteja consolidada.

### Ordem de execução e dependências

1. **Validar antes de construir:** perfis, isolamento, RLS, atribuições, onboarding, entitlements, dashboard, pesquisa e Storage. Registar evidência de testes na #511 e nas issues responsáveis.
2. **Fechar a fundação de confiança:** corrigir apenas falhas confirmadas; definir proveniência, auditoria e ciclo de vida de ficheiros/evidências. Qualquer alteração a buckets, policies, migrations ou dados exige análise e autorização próprias.
3. **Definir contratos partilhados:** entidades, assuntos e ligações tipadas; só depois desenhar migrações e compatibilidade com os módulos.
4. **Consolidar coordenação:** tarefas, agenda, notificações, actividade e pesquisa, consumindo fontes de domínio sem as duplicar.
5. **Consolidar entregáveis e gestão:** relatórios, exportação, CRM, tesouraria e analytics com autorização e auditoria.
6. **Expandir conhecimento e ecossistema:** Base de Conhecimento, IA, OCR/voz, automação, API, webhooks e integrações.

### Regra de decisão para cada trabalho

Cada proposta deve ser classificada antes de entrar em execução como:
- **Validar:** comportamento existente sem prova funcional suficiente.
- **Corrigir:** defeito confirmado de segurança, integridade ou comportamento.
- **Construir:** capacidade inexistente, com contrato funcional e dependências definidos.
- **Adiar:** depende de decisões comerciais, legais, fornecedores ou fundação ainda não concluída.

Não converter automaticamente uma linha P0/P1/P2 em tarefa de código. Primeiro confirmar a evidência, a issue responsável, os critérios de aceitação e o impacto nos módulos.

## 8. Issues existentes — sem criar backlog duplicado


| Issue | Responsabilidade |
|---|---|
| #468 | Arquitectura Campo/Escritório, continuidade, offline e matriz de capacidades. |
| #459 | Painel Hoje e agregação read-only das pendências dos módulos. |
| #576 | Administração Global, Owner, Editor, Viewer e permissões transversais. |
| #566 | Base de Conhecimento por workspace e futura IA central; implementação adiada. |
| #511 | Gates de piloto/release, validação autenticada, segurança, privacidade e coerência do Core. |
| #808 | Regras normativas de onboarding, aprovação, validade e activação de módulos. |
| #456 / #458 | Tarefas, responsáveis/histórico e directório de membros; issues fechadas, manter como referência. |
| #579 | Auditoria técnica transversal, Supabase, OAuth, CI/CD e qualidade. |

Não abrir novas issues para capacidades já cobertas por estes itens. Se uma capacidade exigir trabalho independente, primeiro actualizar a issue responsável ou demonstrar que o âmbito actual não a comporta.

## 9. Critérios para considerar uma capacidade transversal

Uma capacidade só pode ser marcada como transversal implementada quando:
- existe contrato funcional comum e documentação do comportamento;
- pelo menos dois módulos a consomem sem duplicar a fonte de verdade;
- a autorização é validada no servidor e preserva RLS e limites do domínio;
- existem testes positivos e negativos de workspace, papel, atribuição e revogação aplicáveis;
- os fluxos de erro, histórico, versionamento e retenção estão definidos;
- a interface e a documentação correspondem ao comportamento realmente disponível.

**Este catálogo é uma especificação e instrumento de priorização. Não declara a plataforma pronta, não altera preços ou direitos comerciais e não autoriza alterações de código, migrations, dados ou configuração de produção.**

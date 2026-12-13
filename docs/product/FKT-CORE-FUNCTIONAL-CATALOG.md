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

- O Core é **gratuito**, sem preço próprio, subscrição autónoma ou cobrança como add-on.
- O Core é utilizável como produto autónomo e acompanha a utilização dos módulos sem custo adicional pelo Core.
- O período inicial de acesso é de **12 meses**, contado desde a conclusão da configuração inicial do workspace. Existe mecanismo administrativo de prorrogação/renovação com motivo e histórico auditável.
- A continuidade após o período inicial obedece às regras de acesso implementadas, incluindo a existência de pelo menos um módulo operacional activo ou prorrogação administrativa válida.
- Solo, Pro e Enterprise são os níveis comerciais transversais já definidos. Não são planos do Core nem criam uma segunda grelha comercial.
- Os módulos especializados são add-ons; não ficam automaticamente incluídos por se escolher Solo, Pro ou Enterprise.
- Programa Fundador: primeiros 20 clientes elegíveis, 3 meses gratuitos e depois 50% de desconto enquanto a subscrição base se mantiver activa sem interrupção. O benefício aplica-se **apenas à subscrição base**, nunca aos módulos ou outros add-ons.
- Na V1, a aprovação da conta e a activação de módulos são manuais pelo Administrador Global, de acordo com #808. Aprovar uma conta não activa um módulo. A integração futura de pagamentos só poderá activar subscrições após confirmação válida do servidor.
- Preços gerais, limites comerciais, matriz de entitlements e condições contratuais ainda por definir. Não inferir preços, quotas ou direitos de utilização a partir deste catálogo.

A documentação normativa destas decisões está em docs/product/FKT-MODELO-COMERCIAL.md e docs/architecture/FKT-MODULAR-ONBOARDING.md; este documento não as substitui.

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
| Administração global | Aprovação de contas, activação de módulos, suporte e operações administrativas auditáveis. | P0 | Existe; modelo e validações acompanhados em #576 e #808. |
| Subscrições e entitlements | Estado comercial, módulos activos e direitos/limites efectivos por workspace. | P0 | Parcial; activação V1 manual, sem checkout/pagamentos operacionais. |
| Preferências e internacionalização | Idioma, fuso horário, formatos, unidades e preferências de comunicação. | P1 | Por inventariar. |
| Autenticação.gov/CMD e atributos profissionais | Autenticação/assinatura ou prova de atributos profissionais quando legal e tecnicamente aplicável. | P1 | Planeado; exige análise de fornecedor, requisitos e casos de uso. |
| Portal de cliente | Espaço externo controlado para documentos, pedidos, decisões e comunicação. | P1 | Planeado. |

### B. Dados partilhados

| Capacidade | Conteúdo funcional | Prioridade | Estado conhecido |
|---|---|---:|---|
| Entidades e contactos | Pessoas e organizações, contactos, identificadores, relações e deduplicação; visão autorizada dos assuntos relacionados. | P0 | Fragmentado: `clientes` é propriedade de utilizador (`user_id`), e os módulos mantêm modelos próprios de partes/clientes/fornecedores. Não foi identificado um CRM partilhado por `workspace_id`. |
| Assuntos/dossiers | Contentor genérico com tipo, código, título, estado, datas, responsável, participantes, cliente e ligações. | P0 | Parcial, mas o dossier navegável actual é legado e pessoal: UI/hooks filtram por `user_id`; o cliente associado também é pessoal. Não constitui ainda um contentor transversal por `workspace_id` consumido pelos módulos. |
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
| Tarefas transversais | Tarefas genéricas do Core, distintas de acções e prazos de domínio. | P0 | Existe em versão básica: `core_tasks` tem `workspace_id`, criador, estado, prioridade e prazo; a estrutura consultada não contém atribuição individual nem histórico append-only. Não confundir com tarefas dos módulos. |
| Agenda e prazos | Marcos, eventos e prazos, com recorrência e ligações a assuntos; não duplicar prazos de domínio. | P0 | Parcial: `countdown_events` suporta marcos; o dashboard agrega fontes de módulos. O `AgendaWidget` legado consulta datas de documentos/factos de dossiers pessoais e Google Calendar; não existe ainda uma agenda única transversal comprovada. |
| Análise estruturada | Facto, fonte, questão/regra, aplicação e conclusão (FIRAC ou variante), com rastreabilidade e snapshots. | P1 | Núcleos especializados existem; reutilização transversal não comprovada. |
| Medições | Grandeza, unidade, valor, instrumento, tolerância/limite e séries, sem impor parâmetros universais. | P1 | Parcial por módulo. |
| Cadeia de custódia | Transferências, actor, instante, motivo, hash e registo de cópias/transformações. | P1 | Parcial; requisitos específicos em Perito e Jurídico. |
| Retificações e versões | Correcções versionadas com motivo, actor e ligação à versão anterior. | P1 | Parcial por módulo. |
| Tempo e despesas | Registo de tempo/custos associado a assuntos, actividades e aprovação. | P2 | Por inventariar. |

### D. Coordenação e comunicação

| Capacidade | Conteúdo funcional | Prioridade | Estado conhecido |
|---|---|---:|---|
| Painel Hoje | Visão do que exige atenção no workspace, com tarefas Core e pendências dos módulos autorizados. | P0 | Parcial/implementado tecnicamente; validação funcional em #459. |
| Notificações | Notificações relevantes, preferências, deduplicação, entrega e histórico. | P1 | Parcial; cobertura transversal não comprovada. |
| Comentários e conversa contextual | Comentários, menções e mensagens ligadas a assuntos/registos, com permissões e retenção. | P1 | Parcial por módulo. |
| Email arquivado e comunicação externa | Registo de comunicações relevantes e ligações a assuntos, sem capturar caixas de correio indiscriminadamente. | P2 | Por inventariar. |
| Pedidos de ficheiros, reuniões e actas | Pedidos externos, reuniões, decisões e documentos associados. | P2 | Planeado/por inventariar. |
| Automações e escalonamentos | Regras explícitas para eventos, prazos, alertas e acções, com histórico de execução. | P1 | Parcial ou não comprovado transversalmente. |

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
| Tesouraria, IVA e reconciliação | Informação financeira operacional, sem substituir contabilista ou sistema fiscal certificado. | P2 | Legado demonstrativo: Tesouraria usa localStorage por utilizador; sem ledger partilhado por workspace, IVA ou reconciliação comprovados. |
| Indicadores e analytics | Métricas autorizadas e rastreáveis, com definições e limites de agregação. | P1 | Parcial/legado: Analytics agrega dossiers, acções e disciplinas filtrados por user_id; não é analytics transversal multi-módulo nem empresarial por workspace. |

### G. Conhecimento e IA

| Capacidade | Conteúdo funcional | Prioridade | Estado conhecido |
|---|---|---:|---|
| Base de Conhecimento por workspace | Fontes autorizadas, proveniência, versão, validação e isolamento entre clientes. | P1 | Planeado; implementação adiada em #566. |
| Fontes normativas e biblioteca de modelos | Fontes com versão, jurisdição, data, estado de validação e responsável editorial. | P1 | Parcial por domínio; governação transversal por definir. |
| IA assistiva | Pesquisa, resumo, extracção e sugestões contextualizadas, sujeitas a permissões e validação humana. | P1 | Planeado; não é fonte de verdade. |
| OCR e voz | Extracção/transcrição com origem, confiança, revisão e controlo de dados. | P2 | Por inventariar. |
| Governação de IA | Registo de modelo/finalidade, fontes, versões, revisão humana, incidentes e transparência aplicável. | P1 | Planeado. |

### H. Experiência, confiança e extensibilidade

| Capacidade | Conteúdo funcional | Prioridade | Estado conhecido |
|---|---|---:|---|
| Campo/Escritório | Modos explícitos da mesma aplicação, com capacidades por operação. | P0 | Parcial; especificação em #468. |
| Pesquisa global | Pesquisa transversal autorizada por workspace, módulo, tipo e estado. | P1 | Parcial: RPC `fkt_global_search` com `SECURITY INVOKER` e RLS da origem; cobre Works, Lex, Vet e Core, com filtros e limite de apresentação de 50 resultados. Inspect, Perito e Compliance não aparecem na cobertura actual; binários de ficheiros não são indexados. |
| Timeline transversal | Projecção de actividade com origem e autorização preservadas. | P1 | Contrato documentado; implementação transversal por validar. |
| Vistas guardadas e acessibilidade | Preferências de apresentação, navegação e requisitos de acessibilidade. | P2 | Por inventariar. |
| Auditoria, RGPD operacional e retenção | Responsabilidade, acesso, finalidade, retenção, eliminação, legal hold e evidência de operações. | P0 | Parcial: há trilhos append-only em domínios concretos (Lex, Works, Perito e Inspect em migration local/CI), mas não um ledger transversal; retenção, eliminação e legal hold exigem inventário próprio. |
| Segurança e continuidade | RLS, gestão de sessão, backups, recuperação, observabilidade e resposta a incidentes. | P0 | Parcial: RLS e permissões workspace/domain existem; o modelo Owner/Editor/Viewer foi endurecido. Backups, recuperação, observabilidade e resposta a incidentes não estão demonstrados como capacidade Core completa (#511/#579). |
| Contratos e DPA | Condições de tratamento, subcontratantes, responsabilidades e informação ao cliente. | P0 | Parcial; documentação de privacidade em evolução. |
| Manifesto de módulo e extensibilidade | Declaração de capacidades, rotas, permissões, eventos, dependências e entitlements de cada módulo. | P2 | Não comprovado como contrato único. |
| Eventos, API, webhooks e integrações | Eventos de domínio e interfaces externas versionadas, autenticadas, auditáveis e limitadas por entitlement. | P2 | Parcial/por inventariar. |

## 5. Reconciliação com a realidade actual

A proposta original identificou duplicações entre módulos — entidades/partes, assuntos, evidências, eventos, acções, medições, formulários, relatórios, aprovações, retificações e offline. Estas duplicações são uma **hipótese de consolidação arquitectural sustentada por inventário**, não autorização para fundir tabelas ou apagar modelos existentes.

### 5.4 Gestão empresarial, CRM, tesouraria e indicadores

A revisão das páginas de Gestão confirma uma separação importante entre o workspace actual e algumas ferramentas legadas:

- **Workspace e equipa:** a página Gestão permite alterar o nome da organização, gerir convites e consultar/alterar membros e papéis através da Edge Function `core-workspace-invitations`. Esta é gestão real do workspace, mas não equivale a CRM.
- **Clientes:** a página `Clientes.tsx` cria, edita e elimina registos na tabela `clientes`, filtrados por `user_id`. Os dossiers também são carregados por `user_id`; não foi comprovada uma entidade de cliente partilhada por `workspace_id`, nem fornecedores, contactos múltiplos, oportunidades ou histórico comercial transversal.
- **Tesouraria:** a página `Tesouraria.tsx` guarda movimentos no `localStorage` do browser, por utilizador. Os dados não constituem livro financeiro partilhado, não têm persistência central, trilho de auditoria ou reconciliação bancária comprovados.
- **Analytics:** `Analytics.tsx` agrega dossiers, acções e disciplinas ligados ao utilizador autenticado. Não demonstra indicadores transversais do workspace ou consolidação dos módulos.
- **Facturação e subscrições:** existe integração Stripe para checkout/webhook de subscrições de módulos. Esse fluxo gere o direito de acesso ao módulo; não é emissão de facturas fiscais aos clientes FKT. Não foi identificado módulo de facturação certificada nem gestão de IVA.
- **Orçamentos:** Works dispõe de orçamentos técnicos de obra e importação controlada; não confundir com propostas comerciais gerais, CRM ou orçamento operacional da própria empresa cliente.

Conclusão: o Core já gere identidade, workspace, equipa e algumas listas pessoais. Ainda não está demonstrado como ERP/CRM de PME: faltam CRM partilhado por workspace, fornecedores, vendas/propostas, facturação fiscal integrada, tesouraria persistente e indicadores empresariais consolidados. A Tesouraria actual deve ser tratada como ferramenta local demonstrativa, não como registo financeiro fiável.

### 5.3 Relatórios, importação/exportação e entregáveis

A revisão de código e migrations distingue os fluxos seguintes:

- **Works — relatórios de visita:** a RPC `emitir_relatorio_visita` constrói no servidor um snapshot versionado a partir dos registos persistidos, incluindo ocorrências, acções, fotografias, respostas de formulários e análises. O conteúdo do relatório não é aceite do cliente como fonte de verdade. É uma capacidade de Works, não um gerador transversal.
- **Works — importação de orçamento:** existe registo de proveniência ligado à versão documental original, com dados extraídos e relatório de validação. A confirmação exige acção humana explícita; o servidor cria o orçamento e reconcilia os valores. A confirmação automatizada está limitada a XLSX; PDF permanece arquivado para análise manual. Isto não equivale a importação genérica de dados FKT.
- **Perito — relatórios:** existe ciclo próprio de criação, versões draft, submissão/revisão e snapshots construídos no servidor; versões emitidas são protegidas contra alteração/eliminação. O modelo e o conteúdo são específicos de Perito.
- **Inspect — PDF de auditoria:** existem Edge Functions para gerar e descarregar PDF a partir de uma submissão autorizada. O fluxo valida o snapshot/hash, regista versão do gerador, hash SHA-256 e dimensão; a descarga volta a validar a atribuição/permissão e a integridade do binário. Contudo, a migration que cria a tabela/bucket de artefactos está marcada Local/CI only. Não se presume que o respectivo esquema esteja aplicado remotamente apenas porque o código da função existe.
- **Gestão Core legada:** a página de relatórios FIRAC produz visualização de análise ligada a dossiers pessoais; não foi comprovado um mecanismo comum de emissão/arquivo/exportação. A página Analytics agrega dados desses dossiers pessoais. A Tesouraria consultada persiste no `localStorage` do utilizador, não numa tesouraria partilhada por workspace.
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

## 7. Issues existentes — sem criar backlog duplicado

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

## 8. Critérios para considerar uma capacidade transversal

Uma capacidade só pode ser marcada como transversal implementada quando:
- existe contrato funcional comum e documentação do comportamento;
- pelo menos dois módulos a consomem sem duplicar a fonte de verdade;
- a autorização é validada no servidor e preserva RLS e limites do domínio;
- existem testes positivos e negativos de workspace, papel, atribuição e revogação aplicáveis;
- os fluxos de erro, histórico, versionamento e retenção estão definidos;
- a interface e a documentação correspondem ao comportamento realmente disponível.

**Este catálogo é uma especificação e instrumento de priorização. Não declara a plataforma pronta, não altera preços ou direitos comerciais e não autoriza alterações de código, migrations, dados ou configuração de produção.**

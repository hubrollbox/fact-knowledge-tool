# FKT Vet — reconciliação de domínio e estado funcional

**Data:** 29 de dezembro de 2026  
**Branch de referência:** `main`  
**Commit revisto:** `564633d72c609bf7c9b69f1026e8327cf1856e8b`  
**Issue coordenadora:** [#1128](https://github.com/hubrollbox/fact-knowledge-tool/issues/1128)

Este documento regista uma revisão estática do código, migrações, testes e issues históricas. Não é uma validação funcional autenticada, nem prova de que todas as migrações presentes no repositório estejam aplicadas na Supabase remota.

## 1. Decisão de produto

O FKT Vet é uma camada de organização longitudinal da informação sobre animais. Não é um PIMS clínico completo e não substitui actos clínicos, profissionais veterinários, SIAC/PEMV, faturação certificada ou stock clínico.

A ficha do animal deve ser o centro de navegação. Ninhadas, estadias, histórico sanitário, ocorrências, responsáveis e documentos devem relacionar-se com essa identidade, preservando autoria, proveniência e histórico.

Mercado inicial: criadores e centros de alojamento. Associações e unidades veterinárias são contextos adicionais que devem reutilizar o mesmo núcleo, sem criar produtos independentes.

## 2. Inventário confirmado no código

### Interface e navegação

Rotas protegidas pelo módulo `canil` em `src/App.tsx`:
- `/canil` — dashboard e listagem de animais.
- `/canil/animal/novo` e `/canil/animal/:id` — criação e ficha individual.
- `/canil/ninhadas` e `/canil/ninhada/:id` — gestão de ninhadas e crias.
- `/canil/agenda` — agenda diária.

A navegação do módulo em `AppLayout.tsx` expõe a entrada FKT Veterinária, Agenda e Ninhadas.

### Modelo de dados encontrado

| Entidade | Conteúdo/uso confirmado |
|---|---|
| `canil_animais` | Identidade do animal, nome, raça, sexo, nascimento, microchip, LOP, fotografia, proprietário/contacto, observações e arquivo lógico. |
| `canil_ninhadas` | Progenitores, datas de cobertura/parto, contagens e observações. |
| `canil_cachorros` | Crias ligadas à ninhada, sexo, cor, estado, comprador/contacto, preço/data de saída e ligação opcional a animal. |
| `canil_cachorro_pesagens` | Registos datados de peso em gramas. |
| `canil_cachorro_historico` | Eventos de criação/alteração das crias, com snapshots anterior/novo e actor. |
| `canil_registos_clinicos` | Registos sanitários associados ao animal, com tipo, descrição, datas, produto, veterinário, custo e estado de acompanhamento. |
| `canil_reservas` | Reservas/estadias associadas a animal e workspace, com datas, box, instruções, preço e estado. |

Não foram encontrados modelos de instalações, espaços/boxes como entidades próprias, ciclos reprodutivos autónomos, genealogia navegável, transferência de responsabilidade entre organizações ou linha cronológica unificada do animal.

### Hooks e reutilização Core

- Os hooks Vet obtêm o workspace activo através de `useModuloActivo()` em `useWorkspaceId.ts`.
- As operações de escrita da interface usam `useWorkspaceRole()` para condicionar controlos; a autorização efectiva tem de continuar na BD/RLS.
- O modelo de animais, ninhadas, registos clínicos e reservas é próprio do Vet.
- Não foi encontrada duplicação de serviços Core de identidade/workspace. Tarefas, notificações e Cofre não estão ainda integrados como percurso documental transversal completo no Vet.

## 3. Estado funcional por área

### Ficha individual — implementação substancial

Confirmado no código:
- criação e consulta de animais;
- edição dos campos existentes;
- arquivo/restauro sem eliminação física;
- pesquisa por nome, microchip e LOP e filtros de activos/arquivados;
- separação de microchip e LOP, ambos opcionais;
- consulta separada de historial clínico e ninhadas.

Não confirmado:
- experiência funcional em dispositivos reais e sessões autenticadas de diferentes papéis;
- validação formal de formato/unicidade de microchip ou LOP — não impor regras sem definir fonte e âmbito de unicidade;
- linha cronológica que agregue todos os acontecimentos;
- transferência controlada de responsabilidade/dados entre workspaces.

### Ninhadas e crias — implementação substancial

Confirmado no código:
- criar e listar ninhadas;
- consultar e editar ninhadas;
- registar e actualizar cachorros;
- registar pesagens;
- consultar histórico de alterações;
- transições de estado validadas na BD;
- conversão transaccional de cachorro em animal, preservando a ligação e evitando conversões duplicadas;
- testes SQL para histórico, pesagens, transições e conversão.

Limites:
- não existe fluxo de cio/acasalamento/ciclo reprodutivo autónomo;
- as datas de cobertura/parto em ninhadas não constituem, por si, acompanhamento reprodutivo;
- não foi comprovada validação funcional mobile/desktop com utilizadores reais;
- a genealogia/pedigree não está implementada.

### Histórico sanitário — implementação parcial

Confirmado no código:
- criação e consulta de registos por animal;
- edição de registos e estado do acompanhamento;
- estados `pending`, `completed` e `cancelled`, com data de conclusão obrigatória quando concluído;
- agenda diária separa cuidados vencidos e próximos;
- a query limita-se ao workspace activo e a registos pendentes com data prevista até 30 dias.

Lacunas confirmadas:
- não foi encontrado fluxo Vet de associação de documentos a animais/registos através do Cofre;
- não foram encontrados filtros por tipo/período no historial;
- não foi confirmada validação de datas no fuso horário do workspace;
- a cobertura actual é um registo administrativo de cuidados e não um sistema de decisão clínica.

### Reservas e alojamento — implementação inicial

Confirmado no código:
- criação de reserva com animal, data de entrada, data de saída, box textual, preço/dia e instruções;
- agenda diária apresenta movimentos de entrada/saída e consultas registadas para o dia.

Lacunas confirmadas:
- não foi encontrado cadastro de instalações/áreas/boxes nem definição de capacidade;
- não foi encontrada grelha de ocupação futura;
- não foi encontrada detecção comprovada de sobreposição de reservas/lotação;
- não foi encontrado fluxo completo de alteração/cancelamento e estado operacional da estadia;
- ocorrências e cuidados durante estadia não têm um fluxo dedicado ligado à reserva.

A reserva actual é uma fundação útil, mas não equivale a gestão de alojamento operacional completa.

### Segurança e integridade

A migração `20261120183029_fkt_vet_workspace_integrity_and_history.sql` define FKs compostas para relações entre animais, ninhadas, crias, registos clínicos e reservas; reforça RLS e impede alterações de workspace em registos existentes. As issues #75 e #81 documentam testes SQL de isolamento e matriz de permissões.

A migração `20261209140000_fkt_vet_puppy_history_growth_and_conversion.sql` acrescenta histórico de crias, pesagens, transições de estado e RPC de conversão.

**Estado de validação nesta revisão:** a existência dos testes está confirmada; a execução mais recente não está verde. Os workflows CI e Supabase Database Tests associados ao commit revisto terminaram com falha. Os logs não ficaram acessíveis nesta consulta, pelo que a causa não é atribuída ao Vet nem declarada resolvida. Não marcar CI como aprovado com base em execuções anteriores.

## 4. Reconciliação das issues históricas

| Issue | Estado GitHub | Evidência actual | Conclusão para #1128 |
|---|---|---|---|
| #75 — RLS/integridade | Fechada | Migração, FKs compostas, políticas e testes SQL presentes. | Base de segurança implementada no código; manter validação autenticada como porta de prontidão, sem reabrir por rotina. |
| #76 — ficha animal | Fechada | Edição, arquivo/restauro, pesquisa e filtros presentes. | Implementação substancial; validação funcional em dispositivos/perfis continua distinta. |
| #77 — reprodução | Fechada | Não foram encontrados modelo nem fluxos de cio/acasalamento. | Lacuna real; criar issue técnica sucessora. |
| #78 — ninhadas/crias | Fechada | Páginas e hooks de gestão, pesagens, histórico, estados e conversão presentes. | Implementação substancial; confirmar validação funcional e não confundir com reprodução completa. |
| #79 — genealogia | Fechada | Relações de progenitores existem; árvore e cálculo não encontrados. | Evolução posterior; não bloquear o núcleo inicial. |
| #80 — saúde/documentos/alertas | Fechada como `not_planned` | Edição e alertas vencidos/próximos estão agora no código; anexos Cofre e filtros não encontrados. | Parcial; criar issue sucessora limitada às lacunas ainda reais. |
| #81 — testes | Fechada como `not_planned` | Testes SQL e de regressão existem; E2E e validação autenticada não comprovados. | Não reabrir automaticamente; critérios de validação ficam na issue coordenadora e nas issues técnicas relevantes. |

O fecho administrativo das issues não é usado como prova de implementação integral. Também não se reabrem issues antigas apenas por conterem checklists históricas incompletas.

## 5. Lacunas confirmadas a acompanhar

1. **Linha cronológica longitudinal do animal:** hoje os dados estão separados por separadores/áreas; falta uma vista unificada com eventos datados e ligações à origem.
2. **Reprodução:** falta registo de cio, acasalamento e acompanhamento, sem inferir gestação ou ninhada.
3. **Alojamento:** falta modelo de instalações/capacidade, ocupação e prevenção de conflitos.
4. **Documentação Vet:** falta associação tipada entre animal/ninhada/registo/estadia e documentos do Cofre Core. O desenho Core determina que os módulos não criem um segundo ciclo de vida documental.
5. **Validação:** E2E e sessões autenticadas desktop/mobile continuam por comprovar; CI e Database Tests no commit revisto falharam e requerem triagem separada antes de declarar a suite verde.

## 6. Modelo de domínio proposto

- **Animal** — identidade central e arquivo lógico.
- **Relações** — progenitores, ninhadas, responsáveis/tutores e ligações a outras entidades.
- **Eventos do percurso** — acontecimentos datados, com tipo, origem, actor, data do acontecimento e data de registo.
- **Reprodução** — eventos de cio/acasalamento/acompanhamento; ninhada só quando confirmada/registada.
- **Alojamento** — instalação, espaço, capacidade, reserva e estadia, com transições rastreáveis.
- **Histórico sanitário** — registos e acompanhamentos administrativos; não produz diagnóstico ou prescrição.
- **Documentos** — referências e associações tipadas ao Cofre Core; sem bucket, upload ou ciclo de versões paralelo no Vet.
- **Auditoria e autorização** — workspace, actor, permissões e proveniência verificados no servidor/BD.

A linha cronológica deve agregar referências a estes registos, não copiar os seus dados nem criar uma segunda fonte de verdade.

## 7. Sequência de evolução

1. Resolver F0 e as falhas actuais de CI/Database Tests sem atribuir causa antes de ler evidência.
2. Construir a linha cronológica longitudinal sobre os registos existentes.
3. Completar reprodução para o segmento de criadores.
4. Completar alojamento para o segmento de centros de alojamento.
5. Integrar referências documentais Vet com o Cofre quando o contrato Core aplicável estiver pronto.
6. Fazer validação funcional autenticada por fluxo e perfil; testar em dispositivos reais antes de declarar prontidão.

Genealogia avançada, portal do tutor, integrações SIAC/PIMS, notificações externas e offline permanecem evolução posterior e dependem de viabilidade, autorização e procura demonstrada.

## 8. Limites desta revisão

- Revisão estática do repositório e das issues; não foram alterados dados da Supabase remota.
- Não foram criadas contas/dados de teste nem executados testes autenticados no browser.
- Não foi confirmada a aplicação remota de cada migração.
- Não foi comprovada integração SIAC, PEMV ou PIMS.
- As falhas de CI/Database Tests foram registadas como estado observado; causa ainda não identificada.


## Implementação posterior — ciclos reprodutivos

Foi acrescentada à `main` uma primeira implementação funcional de eventos reprodutivos:
- Nova tabela `canil_eventos_reprodutivos` para início/fim de cio, acasalamento, gestação confirmada, não gestante e fim de acompanhamento.
- Validação server-side: animal principal fêmea; parceiro macho activo e do mesmo workspace nos acasalamentos; não permite associar o mesmo animal aos dois papéis.
- Datas previstas separadas da data do acontecimento e sem criação automática de ninhadas.
- Histórico append-only de correcções, com snapshots anterior/novo e actor.
- Página `/canil/reproducao`, navegação no módulo e integração dos acontecimentos na cronologia da ficha do animal, incluindo quando o animal é o parceiro.
- A nova tabela foi incluída na cobertura de actividade funcional do Core.

Commits principais: `01b42204900d809e32b8fc185ba1257032127b1b` (migração), `ca9eb14c126b195ebfbf1b5a150a7c0e973c9d16` (página), `2e059d4bfec2966b3b5d4a7f85cc6ef24ea2c850` (cronologia), `05ffc2e476f3c66cd6acf3ea145e96ba933a7ea0` (actividade Core).

**Limite de validação:** a migração permanece apenas no repositório; não foi aplicada à Supabase remota. Não foram executados testes nem validação autenticada. A issue #1130 mantém-se aberta até validação real, incluindo RLS, histórico e fluxo desktop/mobile.


## Implementação posterior — filtros do histórico sanitário

A ficha individual passou a permitir filtrar o historial clínico por tipo de registo e intervalo de datas, sem alterar os registos de origem. A lista distingue ausência de registos de ausência de resultados para os filtros aplicados. Commit: `79a1bdf6c2bd6a2cf077eeedd9b73b45c054626a`.

A associação de documentos ao Cofre continua pendente: não foi criado armazenamento paralelo nem activado upload Vet. O gate Core/antimalware e o contrato de associações tipadas continuam a ser dependências obrigatórias.


## Implementação posterior — consulta de ocupação e ciclo de vida da reserva

Foi acrescentada a página `/canil/ocupacao`, com consulta por intervalo de datas, agrupamento pelas identificações textuais de box existentes e sinalização de possíveis sobreposições no mesmo box. Reservas sem box atribuído não são tratadas como se partilhassem o mesmo espaço. A página identifica explicitamente que não representa capacidade física validada.

Na agenda, utilizadores com permissão de escrita podem registar entrada (`confirmada → checkin`), saída (`checkin → checkout`) e cancelamento (`confirmada → cancelada`). A alteração usa comparação do estado anterior no UPDATE para rejeitar transições concorrentes ou obsoletas; as políticas RLS existentes limitam a escrita ao workspace autorizado. Não foi criado um estado de proposta, porque o esquema actual só admite `confirmada`, `checkin`, `checkout` e `cancelada`.

Commits: `2b367f6f8f0bf79f321020d4c2c9de1569208cae` (consulta por período), `38206b8c6227bc8b42b8bb8ed653340909e476f8` (página), `9522c0986c56aa29b565e4d10eb0cd9cdac36784` e `88c73372c99e25edcbdbdf9f24aa8aba14e233f9` (rota e navegação), `b4fb1cec8ee8a7bb024f150b1d455ca33f099db6` e `d47bace0f032202cbcf665ea22f321933c5c088d` (transições), `60a65e6327ff167414615fddde8e93ffc8e333c2` (conflitos sem box).

**Pendente:** modelo aprovado de instalações/áreas/espaços, capacidade, associação por ID, controlo transaccional de lotação e sobreposição real, reconciliação do campo legado `box` e histórico auditável de transições. A implementação actual é uma vista operacional dos dados legados, não substitui esses requisitos. A migração estrutural não foi criada porque a issue exige aprovação do modelo antes da alteração da base de dados.


## Implementação posterior — execução de acompanhamentos sanitários

O formulário clínico e as mutações de dados passaram a validar as mesmas invariantes: data prevista não anterior à data do registo; custo numérico finito e não negativo; estado limitado a `pending`, `completed` ou `cancelled`; conclusão obrigatória e não anterior ao registo apenas quando o estado é `completed`; estados não concluídos não podem conservar data de conclusão.

Na Agenda diária, utilizadores com permissão de escrita podem concluir ou cancelar directamente um acompanhamento vencido ou próximo. A conclusão regista a data local actual; a operação actualiza a ficha clínica e invalida as consultas de acompanhamento. Commits: `0b1146f6b5f7894dede7d011597888713a92ae63` (validação do formulário), `9057ee9dfda263f6eea9d6430574dd9eeb2f0536` (acções directas na agenda), `d6f27f14ea7b0ca18c3755d56339a022167c2129` (validação nas mutações).

Não foi alterado o modelo clínico nem aplicada qualquer migração remota. Não foram executados testes.


## Integridade dos registos sanitários — migração local/CI

Foi acrescentada a migração `20261229160000_fkt_vet_clinical_data_integrity.sql` (commit `8d457b6f0b75b51fd21fe64276ca506f15701588`). A BD passa a rejeitar, em novas inserções e actualizações, datas previstas ou de conclusão anteriores à data do registo e custos negativos. As constraints são criadas como `NOT VALID`: não bloqueiam a migração por eventuais dados históricos incompatíveis, mas são aplicadas a todas as novas escritas. A validação integral das linhas antigas fica por fazer. Migração não aplicada à Supabase remota.


## Integridade de ninhadas, cachorros e pesagens

As mutações de ninhadas validam datas de cobertura/parto e totais (inteiros não negativos; sobreviventes não superiores ao total), tanto na criação como na edição. As mutações de cachorros validam preços de venda finitos e não negativos, incluindo alterações directas. A edição de cachorros invalida também as consultas de histórico longitudinal. O formulário de pesagens usa agora a data local também no campo de observações, eliminando a última conversão UTC identificada nesta página.

Commit: `099f2ac7f73e330c7371203349c91e8b5ac58830` (invariantes nas mutações); `1e399da35374f77d309f28266bd65f702a96ba3d` (data local). Sem alterações ao esquema ou à Supabase remota; sem testes executados.


## Integridade de ninhadas na base de dados

A migração `20261229173000_fkt_vet_litter_integrity.sql` acrescenta validação na fronteira da base de dados: parto não anterior à cobertura; totais e sobreviventes não negativos; sobreviventes não superiores ao total; preço de venda não negativo. As constraints são `NOT VALID`, preservando registos históricos existentes enquanto aplicam as regras a novas escritas e actualizações.

Um trigger valida ainda que a mãe e o pai são animais distintos, existem no mesmo workspace da ninhada e têm o sexo correspondente ao papel parental. A validação não depende apenas da interface ou dos hooks.

Migração criada no repositório, commit `5595ef446419c6e9a05ba19feb528704197d2ac8`. Não aplicada à Supabase remota nem testada.


## Validação do registo de pesagens

O hook `useCreatePesagem` valida agora a data ISO (incluindo a validade real do dia/mês), impede datas futuras na interface e exige peso inteiro positivo antes de iniciar a mutação. A tabela já impõe `peso_gramas > 0` na base de dados, pelo que a regra do peso também é aplicada a chamadas que contornem a interface. A data continua tipada como `date` no PostgreSQL.

Commit: `73aa307eb9bb5a26268d0fe0c8bb5c6873d81654`. Não foram executados testes nem alterada a Supabase remota.


## Sincronização da cronologia após alterações reprodutivas

As mutações de criação e correcção de eventos reprodutivos invalidam agora as consultas da lista geral, das cronologias por animal e do histórico longitudinal. A correcção invalida também o histórico de correcções do próprio evento. Isto evita que a ficha individual continue a apresentar dados em cache depois de uma alteração na página Reprodução.

Commits: `696b32aa4f0c33748dee986d64f50a9198bce7b5` e `74a118b383ac9324fd0623523e597b2a40bbf930`. Não foram executados testes nem alterada a Supabase remota.

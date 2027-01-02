# Manutenção das FAQ FKT

As FAQ são documentação funcional da plataforma. Não devem ser atualizadas apenas quando alguém detecta uma resposta errada: devem ser revistas sempre que o produto muda.

## Revisão editorial das páginas públicas

As páginas públicas e a área Ajuda e Suporte devem usar a mesma descrição do produto e os mesmos estados de acesso. A disponibilidade comercial e a possibilidade técnica de activar um módulo são conceitos separados.

- **FKT Core:** gratuito permanentemente e transversal. A regra de elegibilidade por inactividade e a reactivação administrativa são explicadas apenas nos Termos e Condições públicos; não divulgar o período interno nas páginas comerciais, FAQ ou conteúdos de descoberta.
- **FKT Obras, FKT Inspecção, FKT Vistoria e FKT Conformidade:** estão em preparação para os respectivos gates. Só poderão ser apresentados como piloto depois de cumpridos os critérios de prontidão da issue #511; não existe, nesta fase, candidatura pública nem pedido normal de activação.
- **FKT Jurídico:** avaliação exclusivamente por convite; não existe pedido público de activação nem acesso operacional.
- **FKT Veterinária:** em preparação; acesso geral ainda não aberto.
- **FKT Frotas:** módulo disponível, com activação por workspace pelo Administrador Global. A disponibilidade do módulo não significa que integrações externas ou capacidades ainda em desenvolvimento estejam concluídas. Eventos com custo positivo criam um compromisso a pagar na Tesouraria; compromissos de receita são criados a partir de valores expressamente registados numa versão contratual e geram recebíveis ligados à contraparte. Os recebimentos, incluindo parciais, são registados exclusivamente pela liquidação da Tesouraria; criar um compromisso não cria movimento de caixa. O pipeline de importação persistente é executado no servidor e conserva hash, fonte e campos financeiros mapeados, sem guardar o ficheiro original nem nomes de motoristas. Continuam por validar amostras reais Uber/Bolt e formatos específicos; não existe sincronização automática nem API directa. A integração documental pelo FKT Cofre continua em desenvolvimento.
- **FKT Dev:** fora do catálogo comercial e da navegação pública dos módulos. Preservar código e registos históricos; as FAQ Dev devem permanecer despublicadas.

A ordem pública do catálogo deve seguir a nomenclatura aprovada: Obras, Inspecção, Vistoria, Jurídico, Veterinária, Conformidade e Frotas. O catálogo público é uma lista própria; não deve ser inferido da lista interna usada pelos selectors da aplicação.

**FKT Campo e FKT Escritório** são duas aplicações instaláveis da mesma plataforma, com alvos e experiências distintos. Partilham identidade, workspace, permissões, dados e backend; não são módulos nem contas independentes.

### FKT Portal — regras editoriais

- O FKT Portal destina-se exclusivamente a utilizadores externos à organização que concede o acesso. Colaboradores/membros internos usam FKT Escritório ou FKT Campo com o perfil interno.
- Existe um Portal por organização e uma identidade externa comum; não criar contas, autenticações ou portais independentes por módulo.
- A mesma identidade pode ser externa numa organização e interna noutra. A separação e autorização são avaliadas por workspace.
- Aceitar convite cria uma relação externa, não uma membership interna nem acesso geral ao workspace. Os acessos a recursos dependem de concessões específicas do módulo, validadas no servidor.
- O primeiro contexto é o Portal do Motorista no FKT Frotas. Documentar apenas operações efectivamente implementadas: viatura atribuída, ocorrências, tarefas publicadas, checklists, instruções e notificações.
- Não anunciar carregamento de fotografias/evidências ou publicação de documentos do Cofre no Portal; estes fluxos continuam bloqueados pelos controlos antimalware.
- Não afirmar que o Portal está operacional na Supabase oficial enquanto as migrations não forem aplicadas e o runtime com contas reais não for validado.
- A entrada no FKT Campo distingue explicitamente colaborador interno e utilizador externo. Android App Links/deep links ficam por documentar como disponíveis até existir domínio confirmado e associação Android configurada.

### Papéis e permissões — nomenclatura vinculativa

Usar exclusivamente a matriz aprovada em #576:
- **Administrador Global:** identidade única, administração transversal da plataforma; único papel autorizado a gerir FAQ e pedidos de suporte.
- **Owner:** titular do workspace do cliente; gere os membros do seu workspace, atribuindo apenas Editor ou Viewer.
- **Editor:** membro com permissões de edição autorizadas; não gere membros, titularidade, subscrição ou configurações exclusivas do Owner.
- **Viewer:** membro estritamente de consulta.
- Não existe papel `admin` de workspace. O Administrador Global não é Owner nem membro dos workspaces dos clientes.

Na V1 não existem pagamentos, checkout, cobranças nem activação comercial automática. Não publicar instruções sobre subscrição/cancelamento como se existisse esse fluxo.

Em cada revisão pública, confirmar a página inicial, o catálogo de módulos, as páginas individuais, o início de sessão, os preços, a Ajuda e Suporte, os Termos, a Política de Privacidade e a Licença.

Não actualizar datas de revisão de FAQ nem datas de documentos legais sem revisão efectiva. Dados de identificação, contactos, fornecedores, regiões de alojamento, fundamentos jurídicos, prazos de conservação e condições comerciais exigem confirmação documental; não devem ser inferidos a partir do código da interface.

## Regra obrigatória para alterações ao produto

Sempre que uma alteração afete um ecrã, percurso, botão, campo, permissão, estado, pesquisa, relatório, integração ou comportamento de um módulo:

1. Identificar as FAQ relacionadas com o fluxo alterado.
2. Confirmar se a resposta continua correta na versão que vai ser publicada.
3. Actualizar, criar ou retirar de publicação as FAQ afetadas.
4. Validar o percurso na aplicação; não basta confirmar que o componente existe no código.
5. Registar na issue de desenvolvimento quais as FAQ revistas e quais foram alteradas.
6. Só concluir a issue quando a documentação afetada estiver tratada ou explicitamente marcada como não aplicável.

Se a alteração não afectar a experiência do utilizador, registar «Sem impacto nas FAQ» na issue.

## Revisão mensal

No primeiro dia útil de cada mês, o responsável pelo produto deve percorrer a área Ajuda e Suporte e:

- testar as instruções de acesso, conta, workspaces, módulos e permissões;
- verificar os percursos principais de FKT Obras, FKT Inspecção, FKT Vistoria e FKT Conformidade, e confirmar o estado/âmbito de Lex e Vet nas respectivas decisões de produto;
- pesquisar respostas duplicadas, contraditórias ou sem percurso de navegação;
- confirmar que as limitações conhecidas continuam actuais;
- rever a data de revisão apenas depois de validar o conteúdo;
- retirar de publicação instruções que deixaram de corresponder ao produto.

A revisão mensal é uma rede de segurança. Não substitui a revisão feita juntamente com cada alteração.

## Publicação e responsabilidades

- Apenas o Administrador Global pode criar, editar, ordenar, publicar ou retirar FAQ.
- Os utilizadores podem sugerir correções através de um pedido em Ajuda e Suporte.
- O responsável pela alteração do produto prepara a proposta; o Administrador Global valida e publica.
- As respostas devem usar os nomes exatos dos ecrãs e controlos, em português europeu.
- Funcionalidades planeadas, escondidas ou sem percurso utilizável não podem ser descritas como disponíveis.

## Registo de revisão existente

A tabela `public.fkt_support_faq` já possui `reviewed_at`. Ao guardar uma FAQ publicada pela área de Administração, a aplicação atualiza esta data. A data só deve ser renovada depois de uma verificação real.

A FAQ não guarda o commit nem a versão exata da aplicação contra a qual foi testada. Não se deve inferir essa informação a partir da data de revisão. As FAQ incluídas em migrações só ficam disponíveis na BD depois de a migração correspondente ser aplicada; a existência do ficheiro no GitHub não comprova a publicação.

## Auditoria da Base de Conhecimento — 03-12-2026

Consulta read-only à base Supabase de produção `gllrqrqonwuacjxbtgnp`:

| Módulo | FAQ publicadas | FAQ em rascunho |
|---|---:|---:|
| Core | 26 | 2 |
| Works | 33 | 12 |
| Inspect | 7 | 11 |
| Lex | 9 | 6 |
| Vet | 7 | 10 |
| Perito | 0 | 7 |
| Compliance | 0 | 0 |
| Dev | 0 | 12 |

Foram detectadas respostas públicas Core com a expressão «Em preparação» e referências ao piloto/validação. Há também respostas públicas Lex e Vet com instruções operacionais, embora ambos estejam actualmente bloqueados para activação. As respostas publicadas do Inspect são sobretudo descritivas e incluem limitações de responsabilidade e conformidade.

**Acções pendentes antes de considerar a Base de Conhecimento conciliada:**
- Rever e reescrever as respostas Core que ainda usam estados internos antigos.
- Manter no Lex e no Vet apenas informação descritiva e avisos de acesso; retirar de publicação os passos operacionais até os módulos estarem disponíveis e os fluxos validados.
- Rever a FAQ Inspect para manter coerência com o estado real do módulo e evitar que a descrição do âmbito seja interpretada como disponibilidade.
- Manter Perito sem FAQ públicas até existir conteúdo de âmbito revisto. Em Compliance, permitir apenas a selecção pública não operacional descrita na regra específica; manter todas as instruções operacionais em rascunho.
- Não publicar FAQ Dev.

Esta auditoria não alterou a base de dados. A alteração dos registos deve ser feita através de migração SQL versionada, com a CLI Supabase disponível, seguida de consulta de verificação. Não actualizar `reviewed_at` sem revisão funcional efectiva.


## Correcção proposta das FAQ públicas — 03-12-2026

Foi criada a migração `supabase/migrations/20261204000400_align_public_faq_with_module_availability.sql` e o teste pgTAP correspondente. A migração:

- actualiza cinco respostas Core para substituir estados internos antigos por regras de acesso efectivas;
- actualiza as respostas públicas de disponibilidade e âmbito do Lex e Vet;
- retira de publicação seis instruções operacionais Lex e cinco instruções operacionais Vet;
- mantém públicas as descrições de âmbito e os avisos de limites profissionais.

**Estado: preparada, não aplicada à produção.** A reconciliação do histórico de migrações identificou divergências entre versões locais e remotas. Não executar `db push` nem aplicar esta migração directamente antes de comparar o SQL com o estado remoto e reconciliar o ledger. Após a reconciliação, aplicar de forma controlada e repetir a consulta de verificação. A migração não elimina FAQ nem altera tickets, mensagens ou histórico de suporte.

## Checklist para cada alteração

- [ ] A alteração afecta algum percurso ou comportamento documentado?
- [ ] As FAQ relacionadas foram identificadas?
- [ ] Os nomes e passos foram confirmados na aplicação?
- [ ] As respostas desatualizadas foram corrigidas ou retiradas?
- [ ] A issue regista as FAQ revistas/alteradas ou «Sem impacto nas FAQ»?
- [ ] A publicação foi feita pelo Administrador Global?

## Regra específica do FKT Frotas

- O FKT Frotas está disponível e é activado por workspace pelo Administrador Global; não confundir a disponibilidade do módulo com acesso irrestrito a todos os dados ou com a conclusão de integrações externas.
- A base funcional contempla activos, pessoas, afectações, contratos e versões, eventos operacionais, importação/exportação CSV, manutenção e alertas por data/odómetro.
- Eventos Fleet com custo positivo criam automaticamente um compromisso a pagar na Tesouraria do mesmo workspace. A criação do compromisso não cria movimento de caixa nem liquidação.
- A criação de compromissos de receita contratual está implementada: cada valor explicitamente registado numa versão contratual gera um recebível na Tesouraria, sem criar um recebimento ou movimento de caixa. A liquidação parcial ou total usa o fluxo normal da Tesouraria. O pipeline persistente de importações também está implementado no servidor, mas os formatos Uber/Bolt ainda não foram validados com ficheiros reais. O acesso documental pelo FKT Cofre continua por implementar.
- Não anunciar sincronização automática com Uber, Bolt ou outras plataformas, rastreamento GPS, despacho, pagamentos automáticos, contabilidade certificada ou cálculo de lucro.
- A análise preliminar de cabeçalhos financeiros Uber/Bolt não cria receitas nem movimentos na Tesouraria. Os formatos específicos destas plataformas não estão validados.
- Os alertas por odómetro utilizam a leitura mais recente registada em eventos; não estimam quilometragem futura. Os custos dependem das permissões económicas.
- Não publicar instruções operacionais como disponíveis em produção enquanto os critérios funcionais e os percursos autenticados não estiverem validados. A presença de código no repositório não comprova disponibilidade na Base de Conhecimento.

## Regra específica do FKT Jurídico

- O FKT Jurídico está em avaliação exclusivamente por convite. Não existe pedido público de activação nem acesso operacional; uma avaliação ou convite não concede acesso automaticamente.
- A comunicação pública deve distinguir o âmbito previsto de funcionalidades operacionais. Não apresentar a descrição de âmbito como instrução de utilização nem usar «MVP» como promessa comercial.
- O Product Brief canónico é `docs/product/FKT-LEX-PRODUCT-BRIEF.md`; o rascunho editorial de Ajuda e Suporte é `docs/support/FKT-LEX-FAQ-DRAFT.md`. O manual transversal é `docs/support/FKT-GUIA-DO-UTILIZADOR.md`.
- O MVP inclui dossier, factos com origem/data, análise FIRAC por questão, prazos/diligências, documentos privados, clientes reutilizáveis por workspace, pesquisa de potenciais conflitos no workspace, cronologia e relatório imprimível/PDF.
- O cadastro reutilizável de clientes não é um CRM geral. As partes processuais continuam a representar a participação concreta no processo e podem referenciar um cliente; não duplicar nem reutilizar automaticamente a tabela legada `clientes`.
- A verificação de conflitos limita-se ao workspace. Os resultados são potenciais correspondências para apreciação humana; não anunciar pesquisa externa, cruzamento entre workspaces ou decisão automática de conflito.
- A auditoria da pesquisa deve registar apenas os elementos necessários (termo, autor, data e resultado mínimo), respeitando RLS, minimização de dados e isolamento por workspace.
- Distinguir o histórico de transições das conclusões e os snapshots do contexto analítico. A migração `20261120145052_fkt_lex_immutable_conclusion_audit.sql` está registada na BD de produção e implementa o histórico de eventos e as transições.
- A migração `20261128130000_fkt_lex_conclusion_context_snapshots.sql` existe no repositório, mas não consta do histórico remoto consultado em 28-11-2026. Não documentar snapshots de contexto como disponíveis até ser aplicada e testada.
- Não afirmar que o histórico antigo foi reconstruído: a migração de snapshots declara expressamente que as versões anteriores não são reconstruídas.
- Os prazos são introduzidos pelo utilizador. Os alertas comparam a data registada com o dia actual; não calcular nem validar prazos legais, suspensões, interrupções, feriados ou férias judiciais.
- Os relatórios são documentos de trabalho imprimíveis/guardáveis em PDF; não anunciar assinatura electrónica, certificação ou submissão judicial.
- Não declarar o fluxo integralmente validado apenas porque o código, a migração ou o deployment existem. Distinguir código integrado, migração aplicada, deployment, validação autenticada e activação do módulo.
- Até ao gate de disponibilidade estar cumprido, manter o acesso fechado e não publicar instruções operacionais. A página do módulo pode descrever o âmbito do MVP, identificando claramente que o acesso ainda não está aberto.
- Rever em conjunto a página pública do Lex, o manual, a FAQ da Base de Conhecimento e o selector de pedidos de suporte sempre que o âmbito ou um percurso mudar.


## Regra específica do FKT Inspecção

- As migrações `20261128182700_fkt_inspect_support_faq.sql`, `20261128182705_fkt_inspect_client_establishments.sql`, `20261128183315_fkt_inspect_faq_database_sync.sql`, `20261128192138_fkt_inspect_haccp_support_faq_refresh.sql`, `20261128192322_fkt_inspect_haccp_support_faq_refresh.sql`, `20261128192401_fkt_inspect_retire_legacy_faq.sql` e `20261128193443_fkt_inspect_portfolio_permissions.sql` constam do histórico da base de dados de produção consultado em 28-11-2026. Não afirmar que estas migrações estão pendentes.
- A FAQ pública do módulo é mantida em `src/data/modulos.ts`; a FAQ da área Ajuda e Suporte é publicada por migrações na tabela `public.fkt_support_faq`. As duas superfícies devem manter as mesmas decisões de produto e o mesmo estado de disponibilidade.
- Os tipos `inspect` e `perito` na área de suporte devem manter-se alinhados com as constraints de `fkt_support_faq.module` e `fkt_support_tickets.module`.
- O slug `dev` mantém-se nas constraints apenas para preservar registos históricos; não deve aparecer no selector de novos pedidos nem na Base de Conhecimento pública.
- A consulta pública exclui explicitamente `module='dev'`, mesmo antes da migração de despublicação. A área administrativa conserva leitura e capacidade de retirar de publicação FAQ antigas, mas a aplicação bloqueia a sua republicação.
- A migração `20261203001400_retire_dev_support_public_content.sql` despublica as FAQ Dev existentes sem eliminar FAQ, tickets, mensagens ou eventos. Não remover `dev` das constraints nesta fase.
- Descrever a carteira de clientes/estabelecimentos como primeira interface no repositório, não como funcionalidade disponível em produção enquanto a migração e a ativação não estiverem concluídas.
- O âmbito comercial aprovado é HACCP digital completo para restaurantes, incluindo registos diários, temperaturas, higienização, receção, rastreabilidade, validades, não conformidades, ações corretivas, auditorias e relatórios. Até esses fluxos estarem implementados e testados, descrevê-los sempre como âmbito previsto, não como funcionalidades disponíveis.
- A identidade verde tropa escuro é exclusiva das rotas `/inspect`; não aplicar ao login, dashboard geral ou outros módulos.
- A existência de uma migração no histórico confirma a sua aplicação à base de dados consultada; não confirma, por si só, que os fluxos funcionais do módulo estejam concluídos ou disponíveis.


## Base de Conhecimento e suporte

- A rota pública `/ajuda-suporte` é o Centro de Conhecimento do produto. Deve reunir onboarding, informação transversal do FKT e artigos/FAQ por módulo e assunto.
- A rota `/suporte` é dedicada à abertura e acompanhamento de pedidos. Não duplicar aqui a navegação de artigos.
- Os artigos públicos são lidos de `public.fkt_support_faq`; a gestão editorial continua reservada ao Administrador Global.
- Não apresentar datas de revisão, datas de atualização editorial ou carimbos temporais dos artigos nas páginas públicas de Ajuda e Suporte. A experiência pública deve manter-se intemporal.
- Manter `reviewed_at` como metadado interno de controlo editorial; só actualizar após revisão funcional efectiva. Não actualizar em lote sem verificação do conteúdo.
- Organizar os artigos por módulo e categoria, manter pesquisa transversal e não apresentar estados internos de desenvolvimento ou disponibilidade nas descrições públicas dos módulos.
- O formulário de suporte e o histórico dos pedidos conservam os respectivos carimbos temporais operacionais, necessários ao acompanhamento dos pedidos. Esta excepção não autoriza datas editoriais nas páginas de artigos.

## Comportamento contextual da Base de Conhecimento

- A página não deve apresentar todas as FAQ por defeito.
- O estado inicial deve apresentar a pesquisa e a navegação por áreas, sem despejar a lista completa de artigos.
- Os artigos só aparecem depois de o utilizador escrever uma pesquisa ou escolher explicitamente um módulo.
- A pesquisa deve considerar todos os termos introduzidos, sem exigir que sejam uma frase literal contínua.
- Os resultados devem incluir apenas artigos publicados e respeitar sempre o módulo e a categoria selecionados.
- A pesquisa global pode devolver artigos de vários módulos, mas cada resultado deve identificar claramente o módulo e a categoria.
- As páginas de gestão podem mostrar rascunhos e artigos retirados de publicação ao Administrador Global; a consulta pública nunca os deve apresentar.
- Não publicar instruções operacionais de funcionalidades planeadas, ocultas ou sem percurso de navegação utilizável. Quando relevante, manter apenas uma resposta curta sobre disponibilidade ou âmbito previsto.
- O conteúdo publicado deve ser redigido como instruções concretas: pré-condições/permissões, caminho de navegação, passos, campos relevantes, resultado esperado e limitações.
- Não atualizar `reviewed_at` por simples alterações técnicas ou ortográficas. A data só muda após revisão funcional real do percurso descrito.

## Manual operacional do FKT Obras

O manual do Works deve usar os nomes e percursos que existem na interface:
- Dashboard: «Obras», «Ocorrências por resolver» e «Acompanhamento operacional» com «Modelos de formulários» e «Fila de acções».
- Detalhe da obra: «Indicadores», «Diário», «Ocorrências», «Ações», «Planeamento», «Documentos» e «Recepção».
- O Diário agrega registos do tipo Diário de obra, Visita, Reunião e Fiscalização; não inventar um separador separado chamado «Visitas».
- O registo do Diário exige data e descrição do que aconteceu; hora e informação complementar são opcionais.
- A ocorrência exige título; fotografia é opcional, imagem até 20 MB, pode ser captada pela câmara ou escolhida no dispositivo. A ocorrência pode ficar guardada mesmo que o envio da foto falhe.
- A acção exige descrição; responsável, prazo, prioridade, visita e ocorrência associadas são opcionais.
- Modelos de formulário: nome, pelo menos uma secção e campos com rótulos; tipos suportados Texto, Número, Data, Escolha, Confirmação, Anexo e Fotografia. Escolha exige opções. Guardar rascunho ou publicar versão.
- Relatórios do Diário: filtrar o período e usar «Relatório do período»; a página usa impressão do dispositivo para guardar PDF.
- Offline: não prometer funcionamento integral. A fila suporta operações de Diário/visitas, ocorrências e novas fotografias pendentes de envio. Fotografias já submetidas exigem ligação à Internet e não ficam disponíveis em cache offline. Documentos, acções, planeamento e formulários não devem ser descritos como offline sem validação específica.
- Conflitos: comparar versão local e servidor; manter servidor descarta as alterações locais em conflito; manter local exige ligação para sincronizar.

## Validação adicional do FKT Obras

- Os formulários dinâmicos são iniciados no detalhe de uma visita ou de uma ocorrência ligada a visita. Uma ocorrência sem visita não apresenta o bloco de formulários.
- Só os modelos com estado activo aparecem para iniciar uma resposta.
- A resposta começa em rascunho. Guardar respostas persiste o conteúdo; «Validar e concluir» executa validação no servidor e, depois de concluído, o formulário fica bloqueado.
- A conclusão valida campos obrigatórios e tipos; anexos/fotografias têm de pertencer à visita ou ocorrência correspondente.
- A conclusão do formulário deve persistir primeiro o estado actualmente visível no formulário antes de chamar a validação do servidor.
- O relatório individual de visita permite emitir uma versão registada e imprimir/guardar PDF. O relatório do Diário é um relatório cronológico do período e não substitui o relatório individual.
- A Fila de acções é transversal ao workspace e permite filtros por estado, responsável, obra e prazo; inclui indicadores de atraso/próximos três dias e ocorrências sem análise/conclusão.
- A verificação da eficácia de uma acção só é permitida depois de a acção estar concluída e se estiver associada a uma ocorrência.
- Os anexos de acções aceitam PDF, DOCX, XLSX, PPTX, TXT, JPG, JPEG e PNG até 25 MB.
- A fila offline cobre entidades visita, ocorrência e fotografia; documentos, acções, planeamento e formulários não devem ser apresentados como operações offline.


## Regra específica do FKT Vistoria — revisão de FAQ

- O rascunho canónico é `docs/support/FKT-PERITO-FAQ-DRAFT.md`; deve acompanhar o estado real do código, das migrações e da validação funcional.
- Distinguir sempre código integrado, migração aplicada à BD, deployment e validação autenticada. Nenhum destes estados prova automaticamente os restantes.
- Não publicar passos operacionais enquanto não existir um percurso utilizável e validado na aplicação publicada.
- A decisão aprovada é suportar rectificação e adenda sem alterar o registo original: rectificação com referência e motivo; adenda como informação adicional sem invalidar a anterior. Até à implementação e validação, esta decisão só pode ser descrita como planeada.
- Quando forem implementadas alterações em processos, imóveis, vistorias, observações, evidências, medições, análise ou relatórios, rever simultaneamente a FAQ pública do módulo, a Base de Conhecimento e este rascunho.
- Não anunciar PDF paginado, assinatura electrónica, certificação ou avaliação formal de mercado sem implementação e validação específicas.


## Regra específica do FKT Obras — medições e execução reportada

- O código actual contém criação, edição de rascunhos, submissão e decisão de medições físicas e de execução reportada; a edição está limitada ao autor/Empreiteiro designado e ao estado rascunho.
- As edições de rascunho registam snapshots anteriores e novos em eventos. Não apresentar este mecanismo como edição de registos já submetidos, aprovados ou confirmados.
- Existe relatório individual de execução reportada com impressão/Guardar PDF. Distinguir sempre execução reportada pelo Empreiteiro de execução confirmada pelo Fiscal e de medição física aprovada.
- A comparação de desvios considera apenas medições aprovadas e execução confirmada da mesma versão contratual. Valores apresentados são indicativos, não facturação, certificação ou pagamento.
- A migração local `20261203002000_works_edit_measurement_execution_drafts.sql` foi reconciliada com a versão remota `20261203123031` (`works_edit_measurement_execution_drafts`), que consta do ledger de produção consultado em 05-12-2026. A aplicação da migração não comprova, por si só, a validação funcional autenticada; manter as FAQ operacionais em rascunho até confirmar os percursos na aplicação publicada.
- As FAQ correspondentes devem permanecer como rascunho até a migração estar aplicada e os percursos autenticados confirmados. Rever também as respostas sobre medições, relatórios e desvios após cada alteração deste domínio.

## Regra específica do FKT Conformidade

- O Product Brief canónico é `docs/product/FKT-COMPLIANCE-PRODUCT-BRIEF.md`; a FAQ editorial de preparação é `docs/support/FKT-COMPLIANCE-FAQ-DRAFT.md`.
- O FKT Conformidade está em preparação documental e técnica. Não apresentar o módulo como implementado, activável ou disponível para utilização geral.
- O FKT Conformidade deve estar disponível como categoria de encaminhamento de pedidos em Ajuda e Suporte, identificado como «Em preparação · ainda indisponível». Esta opção não activa o módulo nem publica a FAQ interna.
- O âmbito inicial documentado é RGPD (Regulamento (UE) 2016/679) e Lei n.º 58/2019, com foco em PME portuguesas. Não acrescentar frameworks ou obrigações fora do âmbito aprovado sem decisão explícita e revisão do Product Brief.
- O rascunho editorial completo continua interno. Pode ser publicada uma selecção curta de FAQ exclusivamente informativas sobre público-alvo, âmbito aprovado, estado de disponibilidade e limites do produto, desde que não contenha instruções operacionais nem interpretação jurídica.
- As FAQ públicas de Compliance não podem sugerir que o módulo está implementado, activável ou disponível. Devem declarar expressamente que o acesso ainda não está aberto.
- Não converter descrições de produto em instruções operacionais: não existem ainda percursos de interface validados para documentar.
- Conteúdo que interprete obrigações legais, recomende medidas para casos concretos ou descreva requisitos normativos exige revisão por profissional qualificado antes de publicação.
- Distinguir obrigação/requisito, controlo interno, evidência, avaliação humana, decisão e acção. Não afirmar que uma evidência ou checklist preenchida prova conformidade.
- A aplicabilidade e as avaliações devem ser decisões humanas, autorizadas, fundamentadas e datadas. Não descrever a IA como decisora de aplicabilidade, conformidade, notificação ou licitude.
- Não anunciar certificação, selo, garantia de conformidade, parecer jurídico automático ou monitorização legislativa automática.
- Incidentes, pedidos dos titulares e AIPD estão definidos como fase posterior no Product Brief; não os apresentar como funcionalidades do MVP inicial.
- Antes de publicar conteúdo normativo, confirmar fonte oficial, versão temporal, vigência e alterações, distinguindo texto legal, orientação de autoridade, interpretação profissional e política interna. Exigir revisão por profissional qualificado.
- As fontes oficiais de partida estão listadas no Product Brief e na FAQ de preparação. A presença de uma ligação não equivale a validação jurídica do conteúdo.


## Regras para a apresentação pública dos módulos

- A página inicial, o catálogo, as páginas individuais, os preços e a Ajuda e Suporte devem usar a mesma descrição e o mesmo estado de acesso.
- **FKT Obras:** inscrição disponível; não prometer admissão nem criação automática de conta.
- **FKT Inspecção, FKT Vistoria, FKT Jurídico, FKT Veterinária e FKT Conformidade:** acesso ainda não aberto. Não anunciar lista de espera, aviso por email, convite ou subscrição enquanto o formulário, o destino e o tratamento de dados não estiverem implementados.
- **FKT Conformidade:** âmbito público inicial limitado ao RGPD e à Lei n.º 58/2019 para PME portuguesas. Não prometer certificação, garantia de conformidade, parecer automático ou monitorização legislativa.
- **FKT Dev:** manter fora do catálogo e da comunicação comercial pública; preservar o legado.
- Não publicar preços, condições, integrações, prazos de lançamento, resultados ou capacidades sem decisão e evidência documental. A linguagem comercial pode explicar problemas, público e benefícios pretendidos, mas não converter objectivos em resultados garantidos.
- A disponibilidade comercial não altera a activação técnica. Os módulos não activáveis devem continuar bloqueados nos selectors, na configuração inicial e nas mutações de workspace.

## Auditoria read-only da Base de Conhecimento — 05-12-2026

Consulta efectuada directamente à única BD Supabase de produção `gllrqrqonwuacjxbtgnp`. Nenhum registo foi alterado.

| Módulo | Total | Publicadas | Rascunhos | Publicadas sem `reviewed_at` |
|---|---:|---:|---:|---:|
| Core | 35 | 33 | 2 | 11 |
| Works | 60 | 43 | 17 | 39 |
| Inspect | 19 | 8 | 11 | 1 |
| Lex | 16 | 4 | 12 | 1 |
| Vet | 18 | 3 | 15 | 1 |
| Perito | 8 | 1 | 7 | 1 |
| Compliance | 5 | 5 | 0 | 0 |
| Dev | 12 | 0 | 12 | 0 |
| **Total** | **173** | **97** | **76** | **54** |

### Resultados e decisões

- **Dev:** nenhuma FAQ publicada; os 12 registos permanecem como histórico/rascunhos.
- **Compliance:** cinco FAQ públicas, todas descritivas e não operacionais; a resposta de disponibilidade declara que o módulo não está aberto. Não activar o módulo por efeito desta publicação.
- **Perito:** existe uma FAQ pública exclusivamente sobre disponibilidade e âmbito previsto. É compatível com a regra de comunicação não operacional; as sete restantes continuam em rascunho. Não publicar passos operacionais sem validação autenticada ponta a ponta.
- **Inspect, Lex e Vet:** cada módulo tem uma FAQ antiga de disponibilidade e outra formulação mais recente com a mesma finalidade. A sobreposição semântica deve ser resolvida mantendo uma resposta canónica por módulo, depois de confirmar a resposta mais actual; não foram encontrados duplicados textuais exactos por módulo.
- **Core:** há perguntas com sobreposição temática sobre criação de conta/início de sessão, organização da plataforma e selecção de módulos. Consolidar apenas depois de comparar o texto integral e garantir que não se perdem instruções específicas.
- **Works:** 43 FAQ estão publicadas; 39 não têm `reviewed_at`. A ausência da data não prova que o conteúdo esteja errado, mas impede afirmar que houve revisão funcional registada. Não preencher datas em lote. Os 17 rascunhos, em especial orçamentos e medições/execução, exigem decisão individual e confirmação do estado publicado.
- A pesquisa por igualdade normalizada de pergunta não encontrou duplicados exactos. As sobreposições acima são semânticas e não devem ser tratadas como duplicação técnica confirmada.

### Estado da auditoria

- [x] Contagem actual de produção por módulo e estado.
- [x] Verificação de FAQ publicadas sem data de revisão.
- [x] Verificação de duplicados textuais exactos.
- [x] Identificação de sobreposições semânticas e conteúdos de disponibilidade a consolidar.
- [ ] Rever integralmente as 97 respostas publicadas contra os fluxos e permissões da versão publicada.
- [ ] Rever individualmente os 76 rascunhos.
- [ ] Validar os percursos Works e Core em browser autenticado, com perfis distintos.
- [ ] Preparar alterações de conteúdo em migração versionada, sem aplicar directamente SQL à produção.
- [ ] Validar a Base de Conhecimento em computador e telemóvel.

**Nota de rigor:** `reviewed_at` nulo significa apenas que não existe data de revisão registada. Não permite concluir, isoladamente, que a FAQ está errada ou que nunca foi verificada. A data global apresentada na página deriva da maior data não nula entre as FAQ publicadas e não comprova a revisão das restantes.

### Divergência adicional confirmada no FKT Obras — 05-12-2026

A FAQ publicada «Como entro no detalhe de uma obra?» ainda não contém os separadores «Orçamentos» e «Medições e execução», nem a ressalva de que a reconciliação automática entre medição física e execução reportada não está disponível.

A PR #542 actualizou o ficheiro `supabase/migrations/20261203160000_correct_works_detail_faq_tabs.sql` para incluir esses elementos. Contudo, a consulta ao histórico remoto de migrações da produção não encontrou a versão `20261203160000`. A existência da PR integrada e do ficheiro em `main` não prova que o conteúdo tenha sido aplicado à BD. A resposta em produção permanece, portanto, desactualizada.

**Acção:** reconciliar a migração com o ledger e o estado remoto antes de a aplicar; depois confirmar a resposta por consulta read-only. Não aplicar SQL ad hoc nem alterar `reviewed_at`. A FAQ «Como abro uma obra e consulto a sua informação?» também apresenta uma lista de separadores incompleta e deve ser corrigida na mesma revisão, se o percurso for confirmado.

### Revisão de conteúdo — Core, Works e módulos em preparação — 05-12-2026

A leitura integral das FAQ públicas Core (33), Works (43) e dos conteúdos públicos de Inspect, Lex, Vet, Perito e Compliance identificou:

**Core**
- As respostas de conta, início de sessão, recuperação de palavra-passe, workspace, permissões, pesquisa e suporte descrevem, em geral, o percurso e as limitações sem prometer acesso aos módulos bloqueados.
- Há sobreposição editorial entre «Como crio uma conta ou inicio sessão no FKT?» e as duas respostas separadas de criação de conta/início de sessão.
- Há sobreposição entre «Como estão organizadas as ferramentas do FKT?» e «Como está organizada a plataforma FKT?».
- Há sobreposição entre as respostas sobre mudar, escolher e activar o módulo, bem como entre as duas perguntas sobre pesquisa de texto dentro de ficheiros.
- Estas respostas devem ser consolidadas sem perder os passos específicos de cada operação. A revisão não confirmou qualquer necessidade de alterar permissões ou comportamento da aplicação.

**Works**
- A resposta «Como entro no detalhe de uma obra?» em produção não reflecte os separadores acrescentados de «Orçamentos» e «Medições e execução». A migração actualizada pela PR #542 não consta do ledger remoto consultado.
- A resposta «Como abro uma obra e consulto a sua informação?» também apresenta uma lista incompleta dos separadores.
- Existem duas respostas publicadas sobre criação de acção com formulações muito próximas; consolidar numa resposta canónica.
- As respostas sobre relatórios individual/cronológico, formulários, fila de acções e modo offline distinguem os fluxos e respectivas limitações. A exactidão final dos passos operacionais continua dependente de validação autenticada na versão publicada.
- A FAQ de anexos de acções enumera os formatos principais, mas deve explicitar também `.jpeg`, que o endpoint de upload aceita juntamente com `.jpg`.

**Inspect, Lex, Vet, Perito e Compliance**
- Os conteúdos públicos consultados são descritivos, de âmbito, disponibilidade ou limites profissionais; não apresentam passos operacionais como disponíveis.
- Inspect, Lex e Vet mantêm duas formulações publicadas sobre disponibilidade. Consolidar para uma resposta canónica, sem alterar o estado de acesso.
- A resposta Lex «O FKT Jurídico presta aconselhamento jurídico?» contém o erro ortográfico «fatual»; corrigir para «factual» numa revisão editorial.
- A FAQ pública de Perito é exclusivamente de disponibilidade e âmbito previsto; não é uma instrução operacional e pode manter-se publicada.
- As cinco FAQ públicas de Compliance descrevem público, âmbito, estado e limites; não constituem guia jurídico nem anunciam acesso operacional.

**Limite da revisão:** a comparação de conteúdo e de código não substitui ensaios autenticados em produção. Nenhuma data `reviewed_at` foi alterada e nenhum registo de FAQ foi modificado nesta etapa.



## Reorganização da experiência pública de Ajuda — 05/12/2026

### Decisão editorial e de produto

A Base de Conhecimento deve funcionar como uma ferramenta de resposta, não como um catálogo integral de artigos. O conteúdo público pode explicar de forma completa o âmbito, os requisitos, os procedimentos confirmados, as limitações e o estado de cada módulo. A publicação de informação descritiva ou operacional não significa, por si só, que o módulo esteja aberto à activação ou disponível comercialmente.

A regra anterior de manter instruções públicas em rascunho até validação autenticada deixa de ser uma regra editorial geral. Mantém-se, porém, a obrigação de não inventar passos nem apresentar como funcional uma operação que o código/estado do produto não confirme. Quando um percurso ainda não foi validado na aplicação publicada, a resposta deve distinguir claramente o que está implementado no produto do que ainda não está disponível ou confirmado em produção.

### Nova experiência da Base de Conhecimento

- Pesquisa como ponto de entrada principal; não apresentar todas as FAQ por defeito.
- Filtro compacto por módulo, em vez de cartões extensos para todos os módulos.
- Resultados apenas depois de pesquisa ou selecção de módulo.
- Categorias como filtro secundário dos resultados, sem duplicar a navegação.
- Guia completo do utilizador recolhido numa secção secundária, para não competir com a pesquisa.
- Manter o contacto com o suporte como acção distinta da consulta de conhecimento.
- Excluir Dev da experiência pública e preservar o histórico legado.

### Alteração de código

Commit `7bc7aa8429f882355f75268d8c2374d31ea8e3da` actualiza `src/pages/BaseConhecimento.tsx` na `main`:
- substitui os cartões de módulos por um selector compacto;
- recolhe o manual completo numa secção expansível;
- não apresenta resultados até existir pesquisa ou filtro por módulo;
- mantém pesquisa por pergunta, resposta, categoria e nome do módulo, bem como os filtros de categoria e as respostas expansíveis.

### Revisão editorial a executar

- Consolidar perguntas semanticamente repetidas e criar uma resposta canónica por assunto.
- Completar FAQ por módulo para utilizadores e interessados, incluindo âmbito, público-alvo, dados tratados, requisitos, permissões, procedimentos, limitações, estado de disponibilidade e condições de acesso, quando aplicável.
- Separar claramente funcionalidades disponíveis, em piloto, em preparação e não disponíveis.
- Não publicar instruções fictícias nem converter funcionalidades previstas em promessas de produto.
- Rever o conteúdo público de todos os módulos, incluindo Perito, Inspect, Lex, Vet e Compliance; manter Dev fora da publicação.
- Validar a nova experiência em desktop e telemóvel e confirmar CI/Database Tests do commit.

A alteração de interface não modifica a tabela de FAQ, os estados de publicação, as permissões nem o ledger de migrações Supabase. A divergência Works da PR #542 continua pendente de reconciliação e aplicação versionada.


## Reconciliação read-only da FAQ de produção — 09-12-2026

Consulta read-only à tabela `public.fkt_support_faq` da BD oficial. Não foram alterados registos.

| Módulo | Total | Publicadas | Rascunhos | Publicadas sem data de revisão |
|---|---:|---:|---:|---:|
| Core | 35 | 29 | 6 | 10 |
| Works | 60 | 42 | 18 | 38 |
| Inspect | 19 | 7 | 12 | 1 |
| Lex | 16 | 3 | 13 | 1 |
| Vet | 18 | 2 | 16 | 1 |
| Perito | 8 | 1 | 7 | 1 |
| Compliance | 5 | 5 | 0 | 0 |
| Dev | 12 | 0 | 12 | 0 |
| **Total** | **173** | **89** | **84** | **52** |

### Divergências e decisões

- **Core — papéis:** uma resposta publicada sobre selecção de workspace ainda usa «Proprietário» e «Membro», nomenclatura insuficiente face ao modelo #576. Deve passar a distinguir Owner, Editor e Viewer, sem inventar permissões ainda não validadas em runtime.
- **Core — acesso aos módulos:** uma resposta publicada afirma que Works é o único módulo aberto à activação normal. Rever a formulação à luz do modelo de pilotos de #511; não anunciar activação de Inspect, Perito ou Compliance antes de cada gate ser cumprido.
- **Core — revisão:** 10 das 29 FAQ publicadas não têm `reviewed_at`. A ausência da data não prova erro, mas não permite afirmar que houve revisão registada.
- **Works — revisão:** 38 das 42 FAQ publicadas não têm `reviewed_at`. Não preencher datas em lote. As respostas sobre Diário, sincronização, fotografias e acções devem ser revistas nos fluxos reais, sem presumir que a publicação anterior prova a exactidão actual.
- **Inspect, Lex, Vet e Perito:** existem respostas publicadas sobre âmbito/disponibilidade e conteúdo operacional maioritariamente em rascunho. Confirmar o estado de cada módulo antes de promover rascunhos; a existência de FAQ não prova que o módulo esteja disponível para piloto.
- **Compliance:** as cinco FAQ publicadas são descritivas e a resposta de estado declara que o módulo ainda não está disponível para activação/utilização geral. Manter esta distinção até o gate de piloto estar efectivamente cumprido.
- **Dev:** 12 registos preservados como rascunho e zero publicados.

### Próximo trabalho seguro

1. Corrigir a nomenclatura de papéis nas FAQ Core afectadas.
2. Rever a resposta Core sobre acesso/activação para distinguir piloto de release comercial e reflectir o gate de #511.
3. Rever as respostas Works publicadas sem alterar `reviewed_at` antes de validação efectiva.
4. Não promover em lote os rascunhos de Inspect, Lex, Vet, Perito, Works ou Compliance.
5. Preparar alterações em migração versionada; não executar SQL de escrita directamente na BD oficial sem autorização específica.


## Política editorial de datas — páginas públicas

As páginas públicas do FKT devem ter apresentação intemporal. Não mostrar datas de publicação, revisão ou actualização na Ajuda e Suporte, FAQ ou manual público. Os campos internos de controlo editorial, incluindo `reviewed_at`, podem continuar a existir e a ser usados na administração, mas nunca devem ser apresentados como metadados públicos.

O rodapé apresenta apenas o ano corrente, calculado automaticamente, e a menção «© [ano] FKT. Todos os direitos reservados.» Não fixar o ano manualmente.

As páginas de natureza legal mantêm a identificação de versão e/ou a data efectiva da última revisão/actualização, conforme aplicável. Exemplos: Termos e Condições e Política de Privacidade. A data só deve ser alterada quando o documento for realmente revisto; não usar datas automáticas nestes documentos.

As datas de pedidos de suporte, mensagens e histórico de actividade permanecem visíveis dentro da área autenticada do próprio utilizador, por serem dados operacionais necessários ao acompanhamento do pedido. Não são datas editoriais de conteúdo público.

### Correcção da interpretação da consulta FAQ de 09-12-2026

A contagem de 52 registos publicados sem `reviewed_at` é apenas um indicador interno de metadados. Não constitui defeito de apresentação pública nem obriga a preencher datas. O produto está em construção e ainda não foi apresentado a utilizadores; a revisão de conteúdo deve ocorrer como parte da preparação da V1, sem simular histórico de publicação ou revisão.


### Precisão sobre o estado de publicação — 09-12-2026

Os valores `is_published = true` consultados na BD indicam apenas que os registos estão marcados para publicação na configuração da aplicação. Não demonstram que a V1 tenha sido apresentada, lançada ou utilizada por clientes. O FKT continua em construção e a preparação editorial/funcional da V1 ainda está em curso. A contagem anterior deve ser lida como inventário interno da BD, não como métricas de utilização ou prova de exposição pública.


## Correcção Core — papéis e acesso V1 (09/12/2026)

A consulta read-only a `public.fkt_support_faq` identificou respostas Core que ainda confundiam piloto com disponibilidade comercial e usavam nomenclatura de papéis desactualizada.

Foi preparada a migração `20261209190000_reconcile_core_faq_v1_roles_and_access.sql` e o teste pgTAP `supabase/tests/fkt_core_faq_roles_access.test.sql`.

A correcção cobre oito respostas:
- configuração inicial e acesso a módulos;
- abertura/activação e mudança de módulo;
- motivos para não conseguir activar um módulo;
- organização da plataforma;
- escolha entre vários workspaces;
- permissões de operações;
- gestão editorial das FAQ.

A redacção distingue FKT Core gratuito, acesso a módulos sujeito ao estado e gate de piloto, e ausência de checkout/pagamentos/activação comercial automática na V1. Usa a matriz aprovada: Administrador Global, Owner, Editor e Viewer; não apresenta um papel de administrador de workspace.

**Limites:** a migração altera apenas respostas; preserva `is_published` e `reviewed_at`. Não foi aplicada à Supabase oficial. A validação CI/pgTAP ainda não está confirmada; o check Vercel do commit do teste falhou por `build-rate-limit`. A revisão funcional em browser permanece pendente.


### FAQ Core — convites e equipa (09/12/2026)

A interface `src/pages/gestao/Gestao.tsx` e a Edge Function `core-workspace-invitations` confirmam os fluxos de convite, alteração entre Editor/Viewer, remoção de membros, reenvio de convites pendentes de entrega e revogação. Os convites expiram ao fim de 7 dias e o destinatário tem de aceitar com uma conta FKT do mesmo endereço de email.

Foi preparada a migração `20261209193000_add_core_workspace_invitation_faq.sql` com quatro FAQ Core e alargado o teste `supabase/tests/fkt_core_faq_roles_access.test.sql` para cobrir esses fluxos. Conteúdo preparado para a Base de Conhecimento; não aplicado à BD oficial. Não afirmar entrega de email garantida: a interface distingue convites enviados de convites pendentes de entrega.


## Finance — FAQ e suporte no FKT Core

O Finance deve ser documentado como área funcional do módulo **Core**, não como módulo autónomo. A tabela de FAQ aceita a chave de módulo `core`; as perguntas Finance usam a categoria «Finanças». Não acrescentar uma chave `finance` ao selector de módulos sem alterar e validar o contrato de dados.

A revisão de Finance deve cobrir, no mínimo:
- inclusão no Core e acesso automático do Owner;
- concessão explícita de capacidades a membros e bloqueio global de contas rejeitadas;
- uma entidade legal por workspace e múltiplas contas bancárias/caixa;
- criação de contas, movimentos, compromissos e transferências;
- moedas fiduciárias e BTC, incluindo precisão de oito casas decimais;
- distinção entre saldo operacional, compromissos e movimentos efectivos;
- ausência de emissão fiscal certificada, ligação bancária automática, importação de extractos e reconciliação assistida na interface inicial;
- ausência de migração automática dos dados da antiga Tesouraria local.

As FAQ Finance são publicadas sob `module = 'core'`, categoria «Finanças». Não declarar importação bancária, reconciliação, Open Banking, pagamentos ou emissão fiscal como disponíveis até existir implementação e validação funcional. O conteúdo pode ser preparado/publicado por migration idempotente; a aplicação à Supabase oficial exige autorização explícita. Não preencher `reviewed_at` como se tivesse ocorrido validação em browser quando esta ainda não foi feita.


## Reconciliação dos estados públicos — 20-12-2026

A issue #511 continua a apresentar por concluir os gates de entrada em piloto dos quatro MVP (Works, Inspect, Perito e Compliance). Até existir prova de cumprimento do gate de cada módulo, nenhum deve ser rotulado publicamente como «Piloto controlado» nem aceitar candidaturas públicas que recolham dados pessoais sem a resolução da issue #473. O estado público deve permanecer «Em preparação».

O FKT Jurídico não integra os quatro MVP destinados a piloto na V1. O estado comunicado é «Informação»; qualquer avaliação é exclusivamente por convite, não constitui piloto, não concede acesso operacional e não deve ser apresentada como candidatura pública.

A issue #473 mantém pendentes fundamentos jurídicos, fornecedores/transferências, retenção e validação jurídica. Até à sua resolução, não abrir publicamente formulários de candidatura a piloto nem promover recolha de dados pessoais para esse fim. Esta regra não impede a apresentação descritiva dos módulos, desde que os estados e limites sejam claros.

## Auditoria da FAQ pública — 20-12-2026

Consulta read-only à Supabase de produção confirmou uma resposta pública desactualizada em Core:

- Pergunta: «Durante quanto tempo posso utilizar o FKT Core gratuitamente?»
- Estado: publicada.
- Resposta actual: apresenta um período inicial de 12 meses e eventual extensão pelo Administrador Global.
- Registo: `a705f23b-37f7-4ed5-bcf8-f759511fb557`.

A sequência de migrações mostra que `20261216141112_remove_internal_core_trial_details_from_public_faq` foi seguida por `20261219151056_clarify_core_initial_free_period_faq`, que voltou a publicar a referência ao período inicial. A comunicação pública do Core deve ser «gratuito», sem prazo, contador ou reactivação administrativa.

**Correcção preparada na branch `communication/review-dec-2026`:** a migração `20261220140000_correct_public_core_faq_free_offer.sql` actualiza a FAQ identificada, normaliza a pergunta para «O FKT Core é gratuito?» e preserva o histórico e `reviewed_at`. A migração ainda não foi aplicada à Supabase de produção. A consulta original foi exclusivamente de leitura; nenhum registo de produção foi alterado nesta revisão. A validação da migração e dos testes pgTAP permanece pendente.

### Segunda divergência e inconsistência do fluxo de activação — 20/12/2026

A consulta read-only identificou outra FAQ publicada que enumera Works, Inspect, Perito, Lex e Vet como módulos para os quais o Owner pode pedir activação. A resposta precisa de revisão depois de reconciliado o fluxo real de onboarding.

A leitura de `src/pages/OnboardingModulos.tsx` confirmou que a interface autenticada permitia pedidos para módulos fora do estado público de piloto e não tratava Lex de forma consistente. A correcção foi implementada na branch `communication/review-dec-2026`:
- a elegibilidade exige estado público `controlled-pilot`, disponibilidade por pedido e activação técnica habilitada;
- Lex é sempre excluído do pedido normal;
- com o catálogo actual, nenhum módulo cumpre os critérios e o onboarding apresenta uma explicação para continuar com o FKT Core;
- a mensagem inicial deixou de prometer pedidos de activação imediatos.

A correcção funcional está no código da PR, mas ainda não foi integrada nem publicada. A migração de FAQ correspondente está preparada, não aplicada à Supabase de produção.

### FAQ Core — modelo de workspace e pedidos de activação — 20/12/2026

A consulta integral das FAQ públicas confirmou que o modelo multi-workspace descrito na resposta «Como estão organizadas as ferramentas do FKT?» é coerente com a decisão registada na issue #511 em 13/12/2026. A revisão agora harmoniza a nomenclatura Owner, Editor e Viewer e distingue esses papéis do Administrador Global, sem alterar permissões.

As respostas sobre configuração inicial, selecção e activação de módulos foram revistas em conjunto. A migração `20261220150000_align_core_module_request_faq.sql` actualiza dez respostas Core para reflectir que não existem módulos abertos a pedido nesta fase, que Lex permanece em avaliação por convite e que a aprovação administrativa não substitui os critérios de acesso. A migração preserva `reviewed_at` e `is_published`; não foi aplicada à Supabase de produção.


## Resolução funcional — onboarding e FAQ de activação — 20/12/2026

Na branch `communication/review-dec-2026`:
- `src/pages/OnboardingModulos.tsx` deixou de apresentar pedidos para módulos apenas em preparação e exclui sempre Lex do pedido normal. A elegibilidade exige estado público de piloto, activação técnica habilitada e disponibilidade por pedido.
- O estado actual do catálogo não contém nenhum módulo elegível; a configuração inicial explica que o utilizador pode continuar com o FKT Core gratuito e que os módulos em preparação não podem ser solicitados ou activados antes dos respectivos critérios.
- Foi preparada a migração `20261220150000_align_core_module_request_faq.sql` e o teste pgTAP correspondente para corrigir dez respostas Core sobre configuração, pedidos de módulo, workspace e papéis. A migração preserva `is_published` e `reviewed_at`; não foi aplicada à Supabase de produção.
- Os testes pgTAP anteriores que ainda exigiam a antiga lista de módulos solicitáveis ou o ciclo interno de 12 meses foram actualizados para verificar as regras actuais.

A decisão multi-workspace da issue #511 mantém-se: uma conta pode participar em vários workspaces, com selecção do contexto activo. A FAQ de organização não deve ser reescrita para um workspace único. A nomenclatura de papéis Owner/Editor/Viewer continua a merecer revisão editorial separada, sem alterar permissões.

A PR permanece draft. Ainda faltam CI, validação funcional/visual e revisão da restante FAQ antes de considerar esta fase concluída.


## Reconciliação factual da Política de Privacidade — 20/12/2026

Verificações read-only à Supabase oficial e ao código:

- A migração de retenção automática consta do ledger remoto sob a versão `20261212122358`, nome `fkt_pilot_access_automatic_retention`.
- O job `fkt-pilot-access-retention-daily` está activo, agendado diariamente às 03:17 UTC.
- A tabela de execução regista 8 execuções; a mais recente ocorreu em 20/12/2026 às 03:17 UTC. O total de pedidos eliminados é zero e a tabela de pedidos contém actualmente zero registos.
- O formulário público de piloto não é actualmente apresentado: Obras está em preparação e `ModuloCTA` bloqueia estados `preparing`/`information`; `ModuloDetalhe` só renderiza o formulário quando o estado é `controlled-pilot`. O componente e a tabela continuam no repositório/base de dados, mas não estão expostos no percurso público actual.

Estas verificações ultrapassam a nota anterior que indicava ausência de eliminação automática. A execução técnica de retenção está implementada e activa; isso não fecha a revisão jurídica do prazo, da base legal, da informação aos titulares, dos fornecedores/subcontratantes, das transferências ou dos papéis de tratamento da issue #473.

A Política de Privacidade ainda contém referências ao formulário público de piloto e a prestadores de pagamento potenciais (Revolut/Stripe), enquanto a versão actual não tem formulário público de candidatura nem checkout/pagamentos activos. Não alterar a política para declarar conformidade: primeiro reconciliar o inventário de fornecedores, as finalidades/fundamentos e a retenção por categoria, e obter validação jurídica. A página permanece um bloqueio de abertura pública até essa revisão.


## FAQ de módulos — reconciliação de estados — 20/12/2026

Na branch `communication/review-dec-2026`:
- O selector de suporte passou a apresentar FKT Frotas como «Em preparação; não disponível para pedido de activação», sem a expressão «testes controlados».
- O catálogo público do FKT Frotas foi revisto para apresentar o conteúdo como âmbito previsto, não como funcionalidades operacionais já disponíveis.
- O rascunho de Ajuda e Suporte do FKT Jurídico foi alinhado com a avaliação exclusivamente por convite e sem acesso operacional.
- Foi preparada a migração `20261220160000_align_lex_frotas_public_faq.sql` e o teste pgTAP correspondente para corrigir quatro respostas Lex e nove respostas Frotas, incluindo a nomenclatura oficial «FKT Frotas».
- A migração não foi aplicada à Base de Conhecimento de produção. A alteração de estado e copy permanece dependente de CI e revisão visual da PR.


## Arquivo — enquadramento de comunicação — 22/12/2026

O Arquivo é o serviço documental transversal incluído no FKT Core. A comunicação deve usar a designação «Arquivo» e não apresentar capacidades operacionais específicas sem validação do respectivo fluxo na aplicação.

A pesquisa do repositório encontrou migrations e funções de base para documentos, versões, eventos, quarentena e registo de anexos Works. Contudo, a consulta read-only ao ledger da Supabase de produção terminou na versão `20261219151056`; as migrations Cofre de 19 e 20/12 não constam do ledger remoto. Assim, não há prova de que essa base esteja aplicada em produção nem de que o Cofre esteja operacional para os utilizadores.

A formulação pública em `public/llms.txt` passa a ser: componente documental transversal prevista no Core para a Release 1.0, em preparação e ainda sem acesso geral. Não anunciar pesquisa documental, gestão de versões ou arquivo transversal como funcionalidades disponíveis antes da implementação, aplicação das migrations e validação dos percursos completos.


## Reconciliação editorial das novas implementações — 25/12/2026

- Landing page: substituída a afirmação de indisponibilidade total do arquivo pelo estado progressivo do FKT Cofre, sem prometer disponibilidade universal.
- Preços: confirmado Core gratuito sem período experimental; a regra interna de inactividade é remetida para os Termos e Condições.
- Segurança e Privacidade: distinguidos metadados/checksums e quarentena por percurso, sem afirmar cobertura universal; backups documentados como manuais e ainda não testados.
- Termos: actualizada a regra de bloqueio por inactividade, incluindo a condição de não existir módulo operacional activo e a reactivação exclusiva pelo Administrador Global.
- FKT Frotas: actualizada a integração automática de custos positivos para compromissos a pagar na Tesouraria; não confundir com movimento, liquidação ou receita.
- FAQ Core: criada migração `20261225090000_align_public_core_faq_with_permanent_free_core.sql`. **Preparada no Git; ainda não aplicada à Supabase de produção.**
- Não foi executada qualquer alteração à Supabase de produção nesta revisão.


## Revisão editorial FKT Fleet — 27/12/2026

A revisão da base publicada identificou nove FAQ Fleet desactualizadas: descreviam fluxos já implementados como indisponíveis. Foi preparada a migration `20261227170000_align_fkt_fleet_faq_with_contract_finance.sql` para alinhar as respostas com a implementação actual e acrescentar a explicação dos compromissos de receita contratual.

- A gestão operacional, contratos/versionamento, eventos, manutenção e importação CSV genérica são descritos como funcionalidades da base operacional sujeita a activação controlada.
- A disponibilidade pública/comercial continua limitada; não prometer activação geral.
- Os formatos Uber/Bolt não estão validados; não anunciar API, sincronização automática ou GPS.
- Distinguir sempre compromisso a receber/pagar de recebimento/pagamento e movimento de caixa.
- Não afirmar cálculo de lucro líquido nem contabilidade certificada.
- `reviewed_at` permanece NULL até confirmação visual da FAQ publicada.
- A migration está preparada na `main`, mas ainda não foi aplicada à Supabase oficial; requer autorização específica.



## Revisão documental — 29-12-2026

Foram identificadas alterações recentes na navegação autenticada e na criação global que exigem alinhamento do manual e das FAQ:

- Agenda passou a funcionar como família recolhível, com Tarefas subordinada.
- A acção global «Criar» apresenta as operações gerais do Core e acrescenta as operações dos módulos activos. A visibilidade não substitui a autorização: a execução continua sujeita às permissões.
- A desactivação de um módulo retira as respectivas opções especializadas da navegação e da criação global, sem apagar os dados existentes.
- O painel do Core pode apresentar indicadores operacionais agregados; estes não substituem os registos e históricos dos módulos.

O README, o manual de utilizador e a arquitectura de navegação foram alinhados com estes comportamentos observados no código. Esta actualização documental **não comprova a publicação de novas FAQ na base de dados**. A migration de distribuição das aplicações já consta da base de dados, mas as respostas que descrevem os artefactos continuam sujeitas ao estado e à validade indicados no próprio conteúdo. As três novas FAQ de navegação foram aplicadas à base de dados como rascunhos: `is_published = false` e `reviewed_at = NULL`. A migration aplicada ficou registada com a versão `20261229034307`; o ficheiro no repositório usa o mesmo identificador temporal. Não publicar nem preencher `reviewed_at` antes da validação visual dos percursos na versão publicada.

Antes de publicar novas respostas sobre estes percursos, validar o comportamento na aplicação publicada. Enquanto a implantação de produção não incluir as alterações recentes, não apresentar o novo comportamento como já disponível para todos os utilizadores. Não actualizar `reviewed_at` sem essa validação.


## Revisão de alterações implementadas — 30-12-2026

Foram revistas as alterações recentes do FKT Core, dos dashboards e das aplicações instaláveis. A documentação funcional deve reflectir apenas os percursos confirmados no código e os limites de validação abaixo:

- **Tarefas e projectos:** a tarefa pode ter zero, um ou vários projectos associados. A relação é muitos-para-muitos, opcional e independente da relação com assuntos. O dashboard conta tarefas através da relação directa tarefa-projecto.
- **Painel Hoje:** o cabeçalho descritivo foi removido; a contagem decrescente e o resumo financeiro partilham a grelha em ecrãs largos. Os dashboards Core e módulos apresentam estados distintos de carregamento, vazio e erro; os erros com consulta repetível oferecem nova tentativa.
- **Navegação e criação:** Tarefas estão agrupadas em Agenda. A acção global «Criar» reúne operações Core e opções dos módulos activos, condicionadas pelas permissões; as opções estão organizadas por grupos temáticos e incluem operações gerais de equipa disponíveis ao utilizador.
- **FKT Escritório:** o build desktop abre directamente em `/login` e não inclui páginas institucionais públicas. A versão web mantém as páginas públicas.
- **Transferências:** a página `/downloads` aponta para os artefactos publicados nas releases `campo-v1.0.0` e `desktop-evaluation`, incluindo os ficheiros SHA-256. Os nomes e URLs dos artefactos foram confirmados nas releases do GitHub em 30-12-2026.

### FAQ pública — estado de publicação

A migration `20261229034307_add_core_navigation_and_global_create_faq_drafts.sql` contém três respostas sobre localização das Tarefas e criação global, mas mantém-nas deliberadamente em rascunho (`is_published = false`, `reviewed_at = NULL`). A existência da migration não comprova que tenha sido aplicada à base de dados nem que as respostas estejam publicadas. Não as apresentar como FAQ pública até validar o percurso na versão publicada e confirmar a publicação pelo Administrador Global.

A associação opcional entre tarefas e projectos é uma alteração funcional nova. A proposta está registada em [FKT Core — propostas de actualização de FAQ](support/FKT-CORE-FAQ-ALTERACOES-2026-12-30.md) e permanece em rascunho. Só pode ser publicada depois de validado o percurso na aplicação. Não actualizar `reviewed_at` sem essa verificação.

## Revisão documental — acesso comum e modelo comercial — 02-01-2027

A página `/login` passou a apresentar duas opções distintas: FKT Portal (utilizadores externos convidados) e Plataforma FKT (utilizadores internos). Ambas usam a mesma autenticação, mas encaminham para contextos diferentes; a escolha não concede permissões. O menu público deixou de apresentar um botão autónomo «FKT Portal».

- O manual de utilizador e o README foram alinhados com o novo percurso de acesso.
- Foi criada a migration `20270102121000_fkt_access_and_commercial_public_faq.sql` com FAQ sobre a distinção dos acessos, identidade comum, Core gratuito, preços/descontos modulares e ausência de checkout.
- Foi criado o teste pgTAP `20270102121000_fkt_access_and_commercial_public_faq.test.sql`.
- **Estado de publicação:** migration e teste estão no repositório; não foram aplicados à Supabase oficial nem validados na FAQ publicada. Não afirmar que estas respostas já estão visíveis aos utilizadores.
- A página pública de preços e a documentação comercial são a fonte para valores exactos. A FAQ resume regras e remete para a página Preços.
- A documentação de produto deve manter explícito que o FKT Portal ainda depende da aplicação das migrations e de validação runtime com contas reais.

A auditoria identificou também referências antigas segundo as quais uma subscrição activa de módulo adiaria o bloqueio por inactividade. Foram corrigidas nos documentos normativos e de comunicação encontrados nesta revisão: a existência de módulos activos, contratados ou de subscrições não dispensa os 12 meses de actividade funcional.


## Verificação read-only da FAQ oficial — 02-01-2027

Foi consultado o ledger de migrations e o conteúdo actual de `public.fkt_support_faq` na Supabase oficial (`gllrqrqonwuacjxbtgnp`), sem efectuar alterações à base de dados.

- A última migration registada no ledger é `20270101215641`.
- A migration `20261230300000_fkt_portal_public_faq.sql` não consta do ledger. As FAQ específicas do Portal não estão, por isso, confirmadas como publicadas.
- A FAQ Core publicada não contém ainda respostas sobre a nova página de acesso dividida nem sobre o modelo de preços modular e os descontos.
- Foram encontradas respostas publicadas desactualizadas: «Como inicio sessão no FKT?» não distingue Portal/Plataforma; «Como mudo de espaço de trabalho?» ainda refere um selector no cabeçalho; «Como termino a sessão no FKT?» aponta para o menu lateral em vez de Definições.
- A resposta pública sobre gratuitidade do Core e a resposta sobre bloqueio por inactividade estão correctas e referem que módulos activos não dispensam actividade funcional.
- A consulta contou 40 FAQ publicadas com `reviewed_at = NULL`, distribuídas por várias categorias de Core, Obras, Inspeção, Vistoria e Veterinária. A presença de uma FAQ publicada não prova que tenha sido revista recentemente.

A migration `20270102121000_fkt_access_and_commercial_public_faq.sql` prepara as correcções de acesso, workspace e logout, acrescenta respostas sobre preços e checkout e esclarece que o Portal ainda não está disponível para utilização geral. A migration e o teste pgTAP estão apenas em `main`; não foram aplicados nem testados na Supabase oficial.

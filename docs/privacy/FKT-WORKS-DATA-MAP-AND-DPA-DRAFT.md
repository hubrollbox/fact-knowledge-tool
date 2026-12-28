# FKT Works — Matriz de tratamento de dados e minuta de acordo de subcontratação

**Estado:** documento de trabalho interno — não aprovado para assinatura nem publicação  
**Data:** 2026-12-04  
**Âmbito:** FKT Works / piloto empresarial  
**Natureza:** matriz técnica e minuta-base sujeitas a validação jurídica, operacional e contratual

> Este documento não declara conformidade com o RGPD. Distingue factos observados no código/esquema, hipóteses de tratamento e decisões ainda por tomar. Os campos livres, formulários configuráveis, fotografias e anexos podem conter dados que não são previsíveis apenas pelo esquema.

## 1. Princípios de utilização

1. A empresa cliente define, em regra, as finalidades e os meios essenciais do tratamento dos dados operacionais que introduz no Works. Nessa relação, o cliente será normalmente responsável pelo tratamento e o operador do FKT poderá ser subcontratante, desde que os factos e instruções confirmem essa configuração.
2. O operador do FKT pode ser responsável autónomo por tratamentos próprios, como gestão da relação contratual, gestão de contas próprias, segurança da plataforma e prevenção de abuso. A qualificação deve ser feita por finalidade.
3. A designação contratual não substitui a análise funcional dos papéis. Se o operador do FKT determinar finalidades e meios de um tratamento concreto, não deve ser tratado como mero subcontratante nesse tratamento.
4. O cliente deve limitar a introdução de dados pessoais ao estritamente necessário para a gestão da obra e informar os titulares quando tal lhe competir.
5. O FKT não deve ser promovido como sistema de gestão documental legal, diário de obra oficial, sistema de recursos humanos ou ferramenta de vigilância de trabalhadores.

## 2. Matriz de tratamentos — FKT Works

| Tratamento / finalidade | Dados e fontes possíveis | Titulares possíveis | Papel provável do cliente | Papel provável do operador FKT | Estado / observações |
|---|---|---|---|---|---|
| Conta e autenticação | Identificador de conta, email, credenciais geridas pelo fornecedor de autenticação, sessões | Utilizadores | Responsável pelos dados que decide fornecer/gerir no seu workspace | A determinar por finalidade: pode ser responsável autónomo pela segurança e gestão da conta; pode existir tratamento por conta do cliente para administração de utilizadores | Esquema de Auth e política completa de logs não foram integralmente auditados nesta passagem |
| Workspace e permissões | IDs de utilizador, workspace, papel, estado de acesso, atribuições | Utilizadores e trabalhadores | Responsável pela gestão de acessos da sua organização | Subcontratante para permissões definidas pelo cliente; responsável autónomo para segurança global da plataforma, conforme finalidade | Esquema e código confirmam IDs e papéis |
| Registo da obra | Nome, morada, dono da obra, equipa, técnico, responsável, intervenientes, datas e notas | Trabalhadores, técnicos, representantes do dono da obra e contactos | Responsável | Subcontratante | Campos identificados no modelo Works |
| Acções e comentários | Descrição, responsável, autor, mensagens, datas, estado, verificações | Utilizadores e pessoas mencionadas | Responsável | Subcontratante | Texto livre pode conter dados excessivos |
| Visitas | Data/hora, autor, notas, observações e ligações a registos | Técnicos, trabalhadores e pessoas mencionadas | Responsável | Subcontratante | Registos podem documentar presença/actividade profissional |
| Ocorrências e análises | Factos, causas, interpretação, conclusão, recomendações, evidências e autores | Trabalhadores, terceiros mencionados e utilizadores | Responsável | Subcontratante | Evitar dados de saúde, disciplinares ou outras categorias especiais sem necessidade e avaliação próprias |
| Fotografias | Imagem, legenda, timestamp, latitude/longitude quando a permissão de geolocalização é concedida | Pessoas fotografadas ou identificáveis pelo contexto/localização | Responsável | Subcontratante | O código tenta obter geolocalização no upload; deve ser tornada opcional e transparente antes do piloto |
| Documentos e versões | Nome do ficheiro, MIME, tamanho, notas, caminho de armazenamento, autor e conteúdo do ficheiro | Pessoas identificadas nos documentos | Responsável | Subcontratante | O conteúdo pode incluir dados não previstos; estabelecer regras de utilização |
| Formulários e respostas | Definição e respostas JSONB configuráveis, autores, datas e snapshots | Depende dos campos configurados | Responsável | Subcontratante | Não é possível enumerar previamente os dados; restringir campos e instruir clientes |
| Histórico e auditoria funcional | Actor, operação, datas, dados anteriores/novos em JSONB | Utilizadores e pessoas presentes nos registos alterados | Responsável | Subcontratante para histórico operacional; possível finalidade autónoma limitada para segurança/integridade da plataforma, a documentar | Snapshots podem perpetuar dados pessoais após alteração do registo |
| Relatórios emitidos | Snapshot, versão, autor, data, ligações à obra/visita | Utilizadores e pessoas mencionadas no conteúdo | Responsável | Subcontratante | Retenção e imutabilidade devem ser definidas por contrato e finalidade |
| Suporte e pedidos de piloto | Nome, email, função/empresa, dimensão da operação, comunicações, data do último contacto e data de revisão | Contactos empresariais | Não aplicável ao workspace do cliente | Em regra responsável autónomo pela relação comercial e gestão do pedido | Prazo de revisão aprovado: 12 meses após o último contacto registado; a data de submissão inicia a contagem; a execução da eliminação/anonimização exige revisão e registo operativo |
| Cache local / funcionamento offline | Fotografias, blobs, snapshots, operações pendentes e IDs | Os mesmos titulares dos registos em cache | Responsável pelos dados operacionais | Subcontratante, com obrigações de segurança e instruções; operador também define aspectos técnicos | Código confirma IndexedDB e fila offline; logout/limpeza e revogação carecem de validação antes de activar Field |

### 2.1 Categorias de dados a desencorajar ou proibir no piloto

Salvo necessidade demonstrada, base jurídica própria, informação aos titulares e avaliação específica, o cliente não deve introduzir:
- dados de saúde ou deficiência;
- dados biométricos;
- origem racial ou étnica, convicções religiosas ou filosóficas, opiniões políticas, filiação sindical, vida sexual ou orientação sexual;
- dados relativos a condenações penais ou infracções;
- números completos de documentos de identificação, dados bancários ou informação privada sem relação necessária com a obra.

Esta lista é uma regra de minimização proposta para o piloto, não uma afirmação de que o software detecta ou bloqueia esses conteúdos.

## 3. Papéis e responsabilidades por finalidade

| Finalidade | Papel inicial proposto | Condição / decisão |
|---|---|---|
| Gestão operacional da obra pelo cliente | Cliente: responsável; FKT: subcontratante | Confirmar instruções, contrato e funcionamento real |
| Administração de utilizadores por conta do cliente | Cliente: responsável; FKT: subcontratante | Delimitar quais os dados e operações executados por instrução |
| Segurança, prevenção de abuso e defesa da plataforma | FKT: possível responsável autónomo | Definir finalidades, dados, base jurídica, prazos, acessos e fornecedores |
| Gestão comercial, pedidos de piloto e contrato | FKT: provável responsável autónomo | Confirmar entidade jurídica, contacto, base jurídica e retenção |
| Facturação e obrigações legais próprias | FKT: responsável autónomo, se aplicável | Confirmar entidade contratante e sistema de facturação |
| Integrações Google, Microsoft e GitHub | Fora do âmbito do piloto até decisão expressa | Não anunciar nem activar como fluxo operacional do piloto |

Não usar uma única cláusula genérica para todos estes tratamentos. A matriz deve ser revista sempre que seja acrescentada uma finalidade, integração ou módulo.

## 4. Minuta-base — acordo de tratamento de dados pessoais (artigo 28.º RGPD)

**Atenção:** preencher todos os campos entre parênteses rectos e validar a minuta com advogado/consultor de protecção de dados antes de assinatura. Não constitui contrato pronto a usar.

### 4.1 Partes

Entre:

**Responsável pelo tratamento:** [denominação social completa do cliente], [NIPC], com sede em [morada], representada por [nome e qualidade], adiante «Responsável»;

e

**Subcontratante:** [denominação social/identificação jurídica do operador FKT], [NIPC/NIF], com sede em [morada], representada por [nome e qualidade], adiante «Subcontratante».

As partes celebram o presente acordo como anexo ao contrato de subscrição/serviços FKT Works.

### 4.2 Objecto, duração, natureza e finalidade

1. O Subcontratante trata dados pessoais por conta do Responsável exclusivamente para disponibilizar e prestar o serviço FKT Works, incluindo alojamento lógico dos registos, consulta, organização, edição, associação de fotografias e documentos, histórico funcional, emissão de relatórios e suporte técnico estritamente necessário.
2. O tratamento tem a duração do contrato principal e dos períodos técnicos de transição, conservação ou eliminação que venham a ser expressamente definidos no Anexo A.
3. A natureza das operações inclui recolha através da aplicação, registo, estruturação, conservação, consulta, utilização, associação, alteração, exportação, limitação e apagamento, de acordo com as funcionalidades efectivamente disponibilizadas e instruções documentadas do Responsável.
4. O Subcontratante não utiliza os dados operacionais do Responsável para publicidade, venda de dados, treino de modelos ou finalidades próprias incompatíveis.

### 4.3 Tipos de dados e categorias de titulares

1. Os tipos de dados e categorias de titulares são os constantes do Anexo A.
2. O Responsável não deve introduzir categorias especiais de dados nem dados relativos a condenações penais, salvo se existir necessidade legítima documentada, fundamento jurídico aplicável e acordo escrito prévio sobre medidas adicionais.
3. O Responsável deve evitar dados pessoais em campos livres, fotografias e anexos quando não sejam necessários à finalidade operacional.

### 4.4 Instruções documentadas

1. O Subcontratante trata os dados apenas segundo instruções documentadas do Responsável, incluindo quanto a transferências internacionais, salvo obrigação legal aplicável.
2. O contrato principal, este acordo, as configurações do workspace e as instruções escritas de administradores autorizados constituem instruções documentadas, dentro dos limites funcionais do serviço.
3. Se uma instrução violar, na opinião fundamentada do Subcontratante, o RGPD ou outra disposição aplicável, o Subcontratante informa o Responsável sem demora injustificada.
4. O Subcontratante não decide a finalidade empresarial dos registos de obra nem a legitimidade da recolha efectuada pelo Responsável.

### 4.5 Confidencialidade e pessoas autorizadas

1. O Subcontratante assegura que as pessoas autorizadas a tratar dados estão sujeitas a dever adequado de confidencialidade e recebem instruções proporcionais às suas funções.
2. O acesso deve obedecer ao princípio do menor privilégio e ser limitado ao necessário para prestação, manutenção, segurança e suporte autorizado.
3. O Responsável gere as contas e permissões dos seus utilizadores, sem prejuízo dos controlos de segurança da plataforma.

### 4.6 Segurança

1. Cada parte aplica medidas técnicas e organizativas adequadas ao risco, nos termos do artigo 32.º do RGPD.
2. As medidas efectivamente implementadas pelo Subcontratante serão descritas no Anexo B, sem alegar funcionalidades ainda não implementadas ou testadas.
3. O Subcontratante informa o Responsável de alterações materiais às medidas que afectem o serviço.
4. O Responsável protege os dispositivos, credenciais, contas de email e terminais que utiliza para aceder ao FKT.

### 4.7 Subcontratação ulterior

1. O Responsável autoriza apenas os subcontratantes ulteriores identificados no Anexo C, para as operações e localizações aí descritas.
2. Qualquer adição ou substituição deve ser comunicada com antecedência razoável, concedendo ao Responsável oportunidade de se opor por motivos fundamentados relacionados com a protecção de dados.
3. O Subcontratante impõe ao subcontratante ulterior obrigações de protecção de dados não menos exigentes do que as previstas neste acordo e mantém responsabilidade perante o Responsável pelo cumprimento das obrigações do subcontratante ulterior, nos termos legais.
4. Nenhum fornecedor deve ser incluído no Anexo C sem confirmação da utilização efectiva, entidade contratante, serviço, localização relevante, condições contratuais e mecanismo de transferência aplicável.

### 4.8 Assistência ao Responsável

Tendo em conta a natureza do tratamento e a informação disponível, o Subcontratante presta assistência razoável para:
- responder a pedidos de exercício de direitos dos titulares;
- cumprir obrigações de segurança e avaliação de impacto, quando aplicável;
- investigar e documentar violações de dados pessoais;
- demonstrar cumprimento das obrigações do artigo 28.º.

A assistência, prazos, custos e canais de contacto devem ser concretizados no contrato principal ou no Anexo D.

### 4.9 Violação de dados pessoais

1. O Subcontratante notifica o Responsável sem demora injustificada após tomar conhecimento de uma violação de dados pessoais que afecte dados tratados por conta do Responsável.
2. A comunicação inclui, na medida da informação disponível, natureza do incidente, categorias e número aproximado de titulares/registos, consequências prováveis, medidas adoptadas e ponto de contacto.
3. O Subcontratante coopera na investigação e mitigação. A decisão de notificar a autoridade de controlo e os titulares cabe ao Responsável, salvo obrigação legal própria do Subcontratante.
4. O canal de incidente e o prazo operacional interno devem ser definidos no Anexo D. Não se promete um prazo contratual ainda não suportado por processo de resposta testado.

### 4.10 Destino dos dados no termo do serviço

1. No termo do serviço, o Responsável escolhe entre exportação e apagamento dos dados pessoais tratados por sua conta, salvo conservação exigida por lei.
2. O método, formato, prazo de disponibilização, custo, eliminação de cópias activas e ciclo de expiração de cópias de segurança devem ser definidos no Anexo E antes da assinatura.
3. O Subcontratante emite confirmação de execução quando o processo estiver concluído.
4. Não se promete eliminação imediata de backups, logs de segurança ou registos sujeitos a obrigação legal sem existir política técnica e jurídica validada.

### 4.11 Auditoria e demonstração de cumprimento

1. O Subcontratante disponibiliza informação razoavelmente necessária para demonstrar o cumprimento deste acordo e permite auditorias proporcionais, com aviso prévio, confidencialidade, protecção de outros clientes e sem acesso injustificado a dados de terceiros.
2. O âmbito, frequência, custos e condições das auditorias são definidos no contrato principal.
3. Certificações ou relatórios de auditoria só podem ser referidos se existirem e forem aplicáveis ao serviço concreto.

### 4.12 Transferências internacionais

Nenhuma transferência para país terceiro ou organização internacional é autorizada apenas por este texto. As localizações, destinatários, mecanismo do Capítulo V do RGPD, avaliação de transferência e medidas suplementares aplicáveis devem constar do Anexo C e ser confirmados antes da entrada em produção.

### 4.13 Prevalência e alterações

Este acordo complementa o contrato principal. Em matéria de tratamento de dados pessoais por conta do Responsável, prevalece em caso de conflito. Qualquer alteração material às finalidades, categorias, subcontratantes, transferências ou medidas de segurança exige revisão documentada.

## 5. Anexos obrigatórios a completar antes de assinatura

### Anexo A — Descrição do tratamento

- Objecto: disponibilização do FKT Works.
- Duração: [preencher com período contratual e transição].
- Natureza e finalidades: as descritas na secção 4.2, ajustadas ao plano e funcionalidades contratadas.
- Categorias de titulares: utilizadores, trabalhadores, técnicos, fiscais, empreiteiros, subempreiteiros, representantes de clientes/fornecedores e pessoas incidentalmente identificadas em anexos.
- Categorias de dados: identificação e contacto profissional, identificadores de conta, funções, registos operacionais, imagem, localização associada a fotografias quando activada, conteúdo documental, comentários, histórico e metadados.
- Dados especiais: não previstos para o piloto; qualquer excepção exige avaliação e acordo prévios.
- Operações: recolha, registo, armazenamento, consulta, associação, alteração, emissão de relatórios, exportação e eliminação, conforme funcionalidades activas.

### Anexo B — Medidas técnicas e organizativas

**Factos observados, sujeitos a validação contínua:**
- Supabase em região eu-west-1 para a base de dados do projecto.
- Buckets de Storage identificados como privados.
- RLS e permissões por workspace presentes em várias áreas do produto.
- Controlo de acesso e histórico funcional existentes em partes do Works.

**Lacunas que impedem uma declaração completa de segurança:**
- Política de cache local, logout, revogação e eliminação não validada de ponta a ponta.
- Geolocalização automática no fluxo de upload carece de opção e informação explícitas.
- Não foi concluída auditoria individual das 21 políticas de Storage observadas.
- Não foram confirmadas todas as configurações de backup, logging, suporte e acessos administrativos.
- Não existe evidência nesta auditoria de testes independentes de intrusão ou certificação aplicável.

O Anexo B só pode ser fechado depois de cada medida ser confirmada por evidência técnica e operacional.

### Anexo C — Subcontratantes ulteriores e transferências

| Fornecedor | Serviço potencialmente relevante | Estado de confirmação | Acção antes da assinatura |
|---|---|---|---|
| Supabase | Base de dados, autenticação, Storage, Edge Functions | Utilização técnica confirmada; DPA/termos aplicáveis à conta não confirmados | Confirmar entidade contratante, DPA aceite, subcontratantes, localizações e transferências |
| Vercel | Alojamento/deployment web | Plano Free indicado pelo operador; condições contratuais/DPA aplicável não confirmadas | Confirmar dados tratados, logs, localizações e condições contratuais do plano |
| Google | OAuth/Gmail/Drive/Calendar | Integrações existentes no código; utilização no piloto adiada e ligações observadas desligadas | Excluir do piloto até decisão e análise |
| Microsoft | OAuth/OneDrive | Integração existente no código; utilização no piloto adiada e ligação observada desligada | Excluir do piloto até decisão e análise |
| GitHub | OAuth/repositórios | Integração existente no código; utilização no piloto adiada e ligação observada desligada | Excluir do piloto até decisão e análise |
| Email transaccional, analytics, monitorização e suporte externo | Não confirmado | Não identificado como fluxo activo nesta passagem | Inventariar configurações externas antes de fechar a lista |

A região da base de dados não prova que todos os metadados, logs, suporte ou subprocessadores permaneçam no EEE. Não preencher localização ou mecanismo de transferência por inferência.

### Anexo D — Contactos e incidentes

- Contacto de privacidade do operador FKT: brandadministration@gmail.com (contacto institucional indicado pelo responsável; confirmar identidade jurídica do prestador antes da assinatura).
- Contacto do Responsável: [preencher].
- Canal de incidentes: [preencher e testar].
- Prazo operacional de comunicação pelo Subcontratante: [definir e validar].
- Contactos de emergência e escalonamento: [preencher].

### Anexo E — Conservação, exportação e eliminação

| Classe | Regra proposta | Estado |
|---|---|---|
| Pedidos de acesso ao piloto | Revisão para apagamento/anonimização 12 meses após o último contacto registado; a submissão inicia a contagem e cada contacto posterior registado reinicia o prazo | Prazo aprovado pelo operador; mecanismo de registo do último contacto e data de revisão implementado em código; eliminação não é automática e requer revisão; excepções legais e ciclo de backups ainda por fechar |
| Dados de conta | Enquanto a conta estiver activa e pelo período necessário para obrigações/defesa de direitos | Definir prazos por categoria |
| Dados operacionais de obra | Conforme instruções do cliente e contrato; não assumir prazo único | Decisão pendente |
| Fotografias e anexos | Associados aos registos; exportação/eliminação e versões a definir | Decisão pendente |
| Histórico e snapshots | Preservação limitada à finalidade de integridade/defesa; definir prazo e minimização | Decisão pendente |
| Backups | Ciclo real de retenção e expiração por confirmar | Não prometer prazo |
| Cache local e fila offline | Limpeza em logout, revogação, expiração e mudança de workspace por implementar/validar | Bloqueador para abertura de Field/offline |

## 6. Condições de bloqueio antes do piloto empresarial

- [ ] Identificar a entidade jurídica que presta o FKT e o seu contacto oficial de privacidade.
- [ ] Confirmar DPA e condições aplicáveis do Supabase e Vercel.
- [ ] Fechar inventário de subprocessadores e transferências.
- [ ] Definir política de retenção por classe, incluindo backups e histórico.
- [ ] Implementar e testar exportação e eliminação no termo do serviço.
- [ ] Auditar as políticas de Storage e acessos administrativos.
- [ ] Resolver e testar logout, revogação e limpeza de cache local.
- [ ] Tornar a geolocalização opcional e visível ao utilizador.
- [ ] Definir processo de incidentes e canal de contacto.
- [ ] Validar a minuta e os anexos com profissional jurídico/privacidade.

## 7. Referências normativas e orientação

- Regulamento (UE) 2016/679, em especial artigos 4.º, 5.º, 6.º, 9.º, 13.º, 24.º, 28.º, 29.º, 30.º, 32.º, 33.º e Capítulo V: https://eur-lex.europa.eu/eli/reg/2016/679/pt
- EDPB, Orientações 07/2020 sobre os conceitos de responsável pelo tratamento e subcontratante: https://www.edpb.europa.eu/public-consultations/guidelines-072020-on-the-concepts-of-controller-and-processor-in-the-gdpr_pt

## 8. Decisões ainda necessárias do operador FKT

1. Qual é a entidade jurídica que será parte no contrato e responsável pelo serviço?
2. O contacto institucional indicado para privacidade e incidentes é brandadministration@gmail.com. Confirmar que está operacional e que a identidade jurídica contratante fica correctamente identificada.
3. Qual o prazo de retenção por categoria e quem executa/revê a eliminação?
4. O piloto inclui fotografias com geolocalização? A proposta é desactivar por defeito e permitir activação consciente.
5. Qual o prazo interno de comunicação de incidentes que a equipa consegue realmente cumprir?
6. O piloto permite formulários configuráveis ou apenas formulários predefinidos e controlados?

---

**Regra de governação:** este documento é uma base de trabalho. Não deve ser publicado como prova de conformidade, apresentado como DPA aceite ou assinado enquanto os campos, fornecedores, medidas técnicas e prazos não forem confirmados.


## 9. Verificação documental dos fornecedores — 05/12/2026

Esta secção regista apenas os termos e informações públicas consultados e o estado técnico observado nas contas ligadas. Não prova, por si só, a identidade contratual do cliente, a aceitação de um contrato concreto, nem que todos os subprocessadores listados sejam usados no tratamento do FKT.

### 9.1 Supabase

**Estado técnico da conta:** organização rollbox no plano Free; projecto FKT activo, região eu-west-1.

**DPA público:** o DPA da Supabase declara que complementa e faz parte dos Termos de Serviço ou de outro acordo aplicável, com eficácia na data efectiva desse acordo. Define a Supabase como subcontratante do cliente e inclui dados pessoais presentes em dados de cliente, cópias de segurança, logs de sistema e registos de suporte. A página pública não permite, por si só, confirmar a entidade jurídica titular da conta ligada nem a data/condições concretas do acordo celebrado por essa conta.

**Localização e transferências:** a FAQ oficial de residência de dados confirma que a base de dados, Auth, Storage e backups principais ficam na região escolhida. Não garante que todos os dados permaneçam nessa região: dados de conta/configuração, suporte global, telemetria/logs e metadados podem ser tratados fora da região; os logs de utilização são armazenados em centros de dados na UE; o conteúdo de Storage pode ser servido por CDN global. A mesma FAQ identifica a Supabase Pte. Ltd. (Singapura) como principal entidade subcontratante e a Supabase, Inc. (EUA) para suporte e operações, com transferências reguladas pelas SCC incorporadas no DPA.

**Retenção:** após eliminação do projecto/conta, o DPA prevê eliminação dos dados abrangidos em 30 dias, com excepção de dados em backups e logs que podem seguir o calendário normal de retenção, até ao limite de 365 dias, e de conservação legal obrigatória. Este prazo pós-eliminação não é o prazo normal de retenção de cada fonte de logs. A FAQ remete os prazos específicos de logs/telemetria para confirmação junto da Supabase. O prazo efectivo por fonte continua pendente.

**Subprocessadores:** a lista pública consultada estava actualizada a 12/10/2026 e inclui fornecedores com funções e localizações diversas, incluindo AWS (alojamento), Cloudflare (alojamento/CDN), Postmark (comunicações), Sentry (monitorização de erros), GitHub (autenticação de contas autorizadas), Google (alojamento), entre outros. A lista é geral da Supabase; não demonstra que cada entidade esteja envolvida no projecto FKT. A lista deve ser revista e a subscrição de alterações considerada.

**Pendências da conta:** confirmar que a conta/organização Supabase está juridicamente em nome da Obtainssuccess, Lda.; guardar evidência do acordo/termos aplicáveis; confirmar o inventário de subprocessadores efectivamente relevantes e os prazos de logs aplicáveis.

### 9.2 Vercel

**Estado técnico da conta:** equipa rollbox no plano Hobby; o projecto FKT está associado a essa equipa. A consulta directa à equipa devolveu um único membro, com papel OWNER.

**DPA público e âmbito:** a versão pública do DPA da Vercel, actualizada em 17/03/2026 e eficaz desde 31/03/2026, declara expressamente que se aplica ao tratamento como subcontratante para clientes nos planos Pro e Enterprise. A conta FKT está no plano Hobby. Assim, não há evidência de que o DPA público da Vercel abranja a conta actual. Não declarar o DPA como aceite ou aplicável ao plano Hobby.

**Localização e subprocessadores:** o DPA público indica que as principais instalações de processamento da Vercel se encontram nos Estados Unidos e prevê tratamento em países onde a Vercel ou os seus subprocessadores operem. A lista de subprocessadores, funções e localizações é remetida para o Trust Center da Vercel. A lista e os termos específicos aplicáveis ao plano Hobby ainda têm de ser obtidos e avaliados.

**Logs:** a documentação oficial do plano Hobby indica uma hora de retenção de Runtime Logs; a conta consultada está nesse plano. A consulta operacional aos últimos 50 minutos não devolveu entradas de runtime, o que não prova ausência de outros registos. Esta retenção não deve ser confundida com logs de actividade, segurança, build ou deployment.

**Consequência:** a utilização da Vercel Hobby para alojar a aplicação que trata dados pessoais é uma pendência contratual material. Antes de aceitar dados pessoais de clientes empresariais, deve ser encontrada uma base contratual válida que cubra o tratamento pela Vercel (por exemplo, plano/contrato abrangido pelo DPA ou substituição por fornecedor com condições adequadas), sem assumir custos nem alterar o plano sem decisão expressa do responsável.

### 9.3 Fontes oficiais consultadas

- Supabase DPA: https://supabase.com/legal/customer-resources/data-processing-addendum
- Supabase Data Residency and Transfers FAQ: https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq
- Supabase Subprocessor List (actualizada em 12/10/2026): https://supabase.com/legal/customer-resources/subprocessor-list
- Vercel DPA: https://vercel.com/legal/dpa
- Vercel Hobby Plan: https://vercel.com/docs/plans/hobby

### 9.4 Estado

- [x] DPA público da Supabase identificado e âmbito geral lido.
- [x] FAQ de localização/transferências da Supabase consultada.
- [x] Lista pública de subprocessadores da Supabase consultada.
- [x] DPA público da Vercel consultado e restrição Pro/Enterprise identificada.
- [x] Plano Hobby da equipa Vercel confirmado.
- [ ] Identidade jurídica contratante e termos efectivamente aplicáveis à conta Supabase confirmados documentalmente.
- [ ] Inventário dos subprocessadores efectivos do projecto e respectivas localizações fechado.
- [ ] Prazo de retenção de logs Supabase confirmado por fonte/serviço.
- [ ] DPA/termos de tratamento adequados para a Vercel confirmados ou fornecedor substituto escolhido.
- [ ] Avaliação jurídica final dos papéis, transferências e medidas suplementares concluída.

Não publicar esta minuta nem apresentar esta secção como certificação de conformidade. A política pública não deve afirmar que todos os dados permanecem na região eu-west-1 ou que a Vercel está coberta por DPA enquanto estas pendências não forem resolvidas.


### 9.5 Restrição de utilização do plano Hobby

A documentação oficial e os Termos da Vercel estabelecem que o plano Hobby só pode ser usado para fins pessoais ou não comerciais. As Fair Use Guidelines dizem que a utilização comercial da plataforma exige Pro ou Enterprise e definem utilização comercial em função do propósito de ganho financeiro associado ao projecto.

O FKT é desenvolvido e explorado como plataforma empresarial pela Obtainssuccess, Lda., com intenção de disponibilização a clientes e futura exploração comercial. Esta finalidade é incompatível, em princípio, com a restrição de utilização pessoal/não comercial do Hobby. A qualificação final depende dos factos de utilização e dos termos aplicáveis, mas a conta actual não deve ser tratada como uma base de alojamento aprovada para o FKT comercial.

**Consequência:** além da questão do DPA, existe um risco contratual autónomo de utilização do plano Hobby fora do âmbito permitido. Antes de continuar a disponibilizar o FKT como produto/piloto empresarial, é necessário escolher um alojamento cujo plano permita uso comercial e que disponibilize condições de tratamento de dados adequadas. Não foi feita alteração de plano nem migração.

Fonte oficial:
- Termos Vercel, secção 4 (Hobby Plan): https://vercel.com/legal/terms
- Fair Use Guidelines — Commercial usage: https://vercel.com/docs/limits/fair-use-guidelines
- Hobby Plan: https://vercel.com/docs/plans/hobby


### 9.6 Alternativa técnica a avaliar — Cloudflare Pages Free

A configuração actual do FKT indica uma aplicação frontend estática Vite:
- comando de build: npm run build;
- saída: dist;
- configuração Vercel actual: fallback SPA para /index.html;
- as operações de dados são feitas no cliente Supabase e nas Edge Functions Supabase; não foi identificada uma Vercel Function na configuração vercel.json.

Cloudflare Pages documenta suporte para aplicações SPA e fallback automático para index.html quando não existe um asset correspondente nem um 404.html na raiz. O plano Free indica até 500 builds por mês, uma build concorrente, até 20.000 ficheiros e até 100 domínios personalizados; os pedidos a assets estáticos são gratuitos e ilimitados. Assim, a migração do frontend parece tecnicamente simples, mas exige teste de rotas, autenticação/redirect URLs, headers, domínios e callbacks antes de qualquer mudança de produção.

**DPA e contrato:** o Self-Serve Subscription Agreement da Cloudflare inclui os serviços prestados mediante conta, prevê serviços gratuitos e, na secção 6.1, incorpora o DPA quando o conteúdo do cliente contém dados pessoais de titulares europeus ou do Reino Unido. O DPA aplica-se quando Cloudflare trata esses dados como subcontratante. O acordo declara-se eficaz quando o cliente o aceita, usa/acede aos serviços ou manifesta aceitação. Isto torna Cloudflare Pages uma alternativa contratual a avaliar, mas não prova que a Obtainssuccess, Lda. tenha aceite o acordo, que a conta esteja em nome da entidade, nem que todos os termos específicos de Pages e subprocessadores sejam adequados ao FKT.

**Limites:** não foi criada conta Cloudflare, não foram ligados repositório/domínio, não foi feita migração nem teste de deployment. A lista de subprocessadores, localização, retenção de logs e condições específicas do produto devem ser confirmadas antes da escolha.

Fontes oficiais:
- Cloudflare Self-Serve Subscription Agreement: https://www.cloudflare.com/terms/
- Cloudflare DPA: https://www.cloudflare.com/cloudflare-customer-dpa/
- Cloudflare Pages limits: https://developers.cloudflare.com/pages/platform/limits/
- Cloudflare Pages SPA serving: https://developers.cloudflare.com/pages/configuration/serving-pages/

Estado: alternativa candidata, não aprovada nem implementada. Não substituir Vercel sem decisão expressa e validação funcional.


## Inventário transversal FKT — reconciliação técnica por módulo e integrações — 12/12/2026

**Natureza:** complemento técnico à matriz Works existente. Não constitui aprovação jurídica, inventário contratual completo nem prova de que todas as funcionalidades estão activas em produção. Distingue esquema confirmado na base oficial, código existente no repositório e utilização efectiva ainda por confirmar.

### 10.1 Módulos e categorias de dados

| Área | Dados/categorias identificados | Titulares possíveis | Evidência e limite |
|---|---|---|---|
| Core — conta, aprovação e administração | Email/identificador de conta, IDs de utilizador, estado de aprovação, actor/target, notas de decisão e eventos administrativos | Utilizadores e administradores | Tabelas de auditoria de aprovação/admin confirmadas no esquema de produção. Dados Auth e logs carecem de inventário integral por fonte. |
| Works | Identificação e contactos profissionais, obra/morada, papéis, acções, visitas, ocorrências, comentários, fotografias, coordenadas, documentos, formulários, histórico e snapshots | Utilizadores, trabalhadores, técnicos, representantes de clientes/fornecedores e pessoas fotografadas/mencionadas | Esquema, código e buckets de produção consultados. Fotografias podem conter latitude/longitude; remoção lógica não apaga o binário. |
| Inspect | Organizações, auditorias, convites/permissões, eventos de acesso, evidências e relatórios PDF | Utilizadores, trabalhadores, auditores e pessoas mencionadas nas evidências | Tabelas/eventos e buckets identificados; fluxos de upload validados em código. A activação e o ciclo de vida de relatórios/evidências em produção não estão integralmente demonstrados. |
| Perito | Participantes (nome, organização, email, telefone), propriedades/moradas, observações, medições, método/instrumento, análises, alterações justificadas, fotografias/PDF e checksum | Clientes, proprietários, técnicos/peritos e terceiros mencionados | Tabelas e bucket de evidências confirmados no esquema/Storage. Evidências registadas são desenhadas como imutáveis; retenção final por definir. |
| Lex | Processos, referências, tribunal, partes, NIF, contactos, mandatários, factos, actos, contexto, análise e documentos | Clientes, partes, mandatários, testemunhas e outros intervenientes | Tabelas jurídicas e bucket documental identificados. Pode existir informação confidencial ou sujeita a sigilo; papéis, base jurídica, acessos e eliminação exigem análise específica. |
| Vet | Dados de animais (nome, raça, nascimento, sexo, chip, LOP, fotografia, observações), proprietário/contactos e registos clínicos, veterinário, produto, custo e acompanhamento | Proprietários/contactos e, indirectamente, profissionais; os dados do animal não são por si dados pessoais, mas podem estar associados a uma pessoa | Tabelas `canil_animais` e `canil_registos_clinicos` confirmadas no esquema de produção. |
| Compliance | Perfil empresarial (denominação, nome comercial, país, NIF, morada, email, telefone), controlos, evidências e informação de conformidade | Empresários em nome individual, representantes, trabalhadores e contactos | Modelo e código identificados; não assumir que todos os registos/configurações estão preenchidos em produção sem consulta específica. |
| Ajuda e Suporte | Tickets, assunto, descrição, categoria/módulo, mensagens, autor, eventos de estado e anexos (nome, MIME, dimensão, caminho) | Utilizadores e pessoas mencionadas no pedido/anexo | Tabelas e bucket de suporte confirmados em produção. Metadados têm cascata para ticket, mas isso não elimina automaticamente o objecto Storage. |

**Nota de minimização:** os campos livres, fotografias, PDFs, anexos e snapshots podem conter dados pessoais, dados confidenciais ou categorias especiais não inferíveis do esquema. O produto não deve ser descrito como detectando ou bloqueando automaticamente esses conteúdos.

### 10.2 Integrações e fornecedores — estado observado no código

| Serviço/fornecedor | Evidência técnica no repositório | Estado factual / diligência em falta |
|---|---|---|
| Supabase | Cliente de aplicação, Auth, PostgreSQL, Storage e Edge Functions; projecto oficial identificado em documentação operacional | Utilização efectiva confirmada. Confirmar entidade contratante, aceitação/âmbito do DPA, subprocessadores aplicáveis, transferências, acessos e retenção por serviço. |
| Vercel | Projecto web ligado ao repositório e deployments consultados | Alojamento/deployment efectivamente utilizado. Plano Hobby anteriormente confirmado; compatibilidade com uso comercial e cobertura DPA permanecem pendentes. |
| Resend | Edge Function `core-workspace-invitations` chama `https://api.resend.com/emails` e lê `RESEND_API_KEY` / `INVITATIONS_FROM_EMAIL`; a função consta como `ACTIVE` na lista de Edge Functions da Supabase oficial | Código e função remota activa confirmados. Não foi inspeccionado o valor nem a presença dos segredos, nem confirmada entrega efectiva de emails, entidade contratante, DPA, subprocessadores, localização ou retenção. |
| Stripe | Edge Functions `create-module-checkout` e `stripe-webhook` constam como `ACTIVE` na lista de Edge Functions da Supabase oficial; código usa `STRIPE_SECRET_KEY`, preços e tabela de eventos/subscrições | Funções remotas activas e integração implementada confirmadas. Não foi inspeccionada a presença/configuração do segredo, nem confirmados checkouts/pagamentos reais, entidade contratante, DPA, subprocessadores ou transferências. |
| Google, Microsoft e GitHub | Funções remotas `oauth-init`, `oauth-callback`, `oauth-disconnect` e `save-oauth-credentials` constam como `ACTIVE`; `oauth-google` também consta como `ACTIVE`. Código prevê Gmail, Google Drive, Calendar, OneDrive e GitHub | Funções OAuth remotas activas confirmadas. Isto não prova que existam contas de terceiros ligadas, tokens válidos ou utilização efectiva. A decisão de produto mantém estas integrações fora do piloto até decisão expressa. |
| Cloudflare | Configuração de alojamento alternativo discutida em documentação | Alternativa candidata, não aprovada; não tratar como fornecedor actualmente utilizado com base nesta evidência. |
| Google Cloud Run | Referência a possível serviço futuro de antivirus | Não foi identificada evidência nesta passagem de utilização activa; não incluir como subprocessador actual. |
| Analytics, publicidade e monitorização externa | Pesquisas de código por Sentry e PostHog não encontraram integração de aplicação correspondente; Sentry surge apenas na lista geral de subprocessadores da Supabase | Não afirmar ausência absoluta de telemetria dos fornecedores. Confirmar configurações efectivas de cada conta e SDKs indirectos antes de fechar o inventário. |

### 10.3 Registo de decisões e verificações ainda necessárias

1. **Separar código, deployment e utilização real:** a consulta à lista de Edge Functions do projecto Supabase oficial confirmou como `ACTIVE` as funções `core-workspace-invitations`, `create-module-checkout`, `stripe-webhook`, `oauth-init`, `oauth-callback`, `oauth-disconnect`, `save-oauth-credentials` e `oauth-google`. O estado `ACTIVE` prova que a função está publicada na plataforma, não que os respectivos segredos estejam configurados, que chamadas tenham sido efectuadas, que emails/pagamentos tenham sido processados ou que existam contas OAuth ligadas. A presença de uma variável no código também não prova o seu valor ou configuração.
2. **Confirmar configuração sem revelar segredos:** verificar apenas presença/ausência e finalidade das variáveis de ambiente de Resend, Stripe e OAuth nas contas de produção; nunca copiar valores secretos para a issue ou documentação.
3. **Confirmar contratos por entidade:** para cada fornecedor efectivamente utilizado, identificar a entidade contratante, termos aceites, DPA aplicável ao plano, lista de subprocessadores, localizações e mecanismo de transferência.
4. **Mapear retenção por fonte:** contas/Auth, dados operacionais por módulo, evidências, relatórios, auditoria/snapshots, suporte/anexos, logs de cada fornecedor e backups. A regra de 12 meses aplicada em produção é exclusivamente para pedidos de acesso ao piloto.
5. **Fechar ciclos de eliminação:** Works mantém deliberadamente fotografias após remoção lógica; Perito preserva evidências registadas; Inspect, Lex e Suporte carecem de validação do ciclo completo de metadados e objectos Storage. Não criar purga transversal sem decisão por categoria.
6. **Validar papéis por finalidade:** a Obtainssuccess, Lda. pode ser responsável autónomo em tratamentos próprios e subcontratante em operações feitas por instrução do cliente. Não classificar globalmente a empresa num único papel.
7. **Revisão jurídica:** validar bases jurídicas, informação aos titulares, geolocalização, dados potencialmente confidenciais/sigilosos, direitos, retenção e anexos contratuais antes de qualquer piloto com dados pessoais reais.

**Conclusão:** o inventário técnico já ultrapassa o âmbito Works e identifica tratamentos relevantes em Core, Works, Inspect, Perito, Lex, Vet, Compliance e Suporte. Não fecha a avaliação de conformidade: continuam por confirmar a configuração e utilização real de integrações externas, contratos/DPA, subprocessadores, retenção de logs/backups, ciclo de vida documental e revisão jurídica. Mantém-se o bloqueio de abertura pública e de pilotos com dados pessoais reais até resolução destas pendências.


### 10.4 Verificação read-only de variáveis do projecto Vercel — 12/12/2026

Foi consultada a lista de variáveis do projecto Vercel `fkt-fact-knowledge-tool`, equipa `rollbox`, com desencriptação explicitamente desactivada.

A API devolveu apenas duas variáveis, ambas destinadas a `production`, `preview` e `development`:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Não foram devolvidas outras variáveis de ambiente do projecto, nem variáveis de produção ocultas (`hiddenProductionEnvCount: 0`). Os valores cifrados devolvidos pela API não foram descodificados, consultados nem reproduzidos.

**Conclusão limitada:** na configuração de variáveis Vercel consultada, não estão registadas variáveis próprias para Resend, Stripe ou credenciais OAuth. Isto não permite concluir que essas integrações estejam inactivas: os segredos podem estar configurados directamente como secrets da plataforma Supabase, ou as funções podem falhar quando chamadas.

**Limite de ferramenta:** a ligação Supabase disponível permite listar funções e consultar o projecto, mas não disponibiliza nesta sessão uma operação para enumerar os nomes dos secrets de Edge Functions sem ler valores. Por isso, não foi possível confirmar presença/ausência de `RESEND_API_KEY`, `STRIPE_SECRET_KEY` ou credenciais OAuth na configuração Supabase. Não foram solicitados nem expostos segredos.

**Estado:** Vercel — inventário de variáveis concluído (duas variáveis públicas de configuração Supabase); Supabase Edge Function secrets — pendente de verificação na consola/CLI com listagem apenas de nomes, sem revelar valores. A publicação das funções como `ACTIVE` continua a não provar chamadas bem-sucedidas nem utilização efectiva.


### 10.5 Campos de metadados dos logs de Edge Functions — verificação agregada — 12/12/2026

Consulta read-only ao fluxo unificado de logs Supabase:
- A consulta agregada devolveu 12 entradas em `function_edge_logs` na janela móvel predefinida de 24 horas.
- Foram consultados apenas os nomes dos campos e respectivas frequências, sem seleccionar valores de IP, URL, identificadores, cabeçalhos, tokens ou conteúdo de pedidos/respostas.

**Nomes de campos presentes:** IP de origem (`cf_connecting_ip`, `x_real_ip`), user-agent, host, URL/caminho/método, país/região/cidade/código postal/fuso horário, organização de rede, request ID, identificadores de execução/função/deployment, estado HTTP, metadados de autenticação (`auth_user`, subject, session ID, issuer, role, timestamps e prefixos de assinatura), cabeçalhos e metadados de resposta.

**Conclusão:** a telemetria de Edge Functions inclui categorias que podem identificar ou individualizar utilizadores/dispositivos e revelar contexto de acesso. Os nomes de campos não demonstram que todos os valores estejam preenchidos em cada evento, nem que os valores de tokens ou credenciais completos sejam registados. Não foram lidos valores individuais.

**Limites:** a amostra de 12 eventos não permite concluir volume ou retenção histórica. O prazo de retenção e os perfis de acesso aos logs continuam por confirmar. A consulta não identifica chamadas bem-sucedidas a Resend/Stripe/OAuth, porque não foi feita correlação por endpoint nem leitura de payloads.


### 10.6 Verificação das condições públicas Resend e Stripe — 12/12/2026

Consulta das páginas legais públicas dos fornecedores, sem acesso às contas comerciais nem aos contratos/termos aceites pela Obtainssuccess, Lda.

**Resend**
- O DPA público identifica a entidade contratante como Plus Five Five, Inc. e declara que o DPA é incorporado nos Termos de Serviço e se torna vinculativo com a aceitação desses Termos ou execução do DPA.
- O DPA público prevê SCC para transferências internacionais e autorização geral de subprocessadores, com lista pública sujeita a actualização.
- A página oficial de segurança indica que os dados armazenados ficam nos Estados Unidos; a região de envio de email não altera a localização do armazenamento.
- A mesma página indica retenção de dados de email e logs durante 30 dias nos planos Free, Pro e Scale.
- **Não confirmado:** existência/estado da conta Resend FKT, entidade titular, plano, aceitação dos Termos/DPA, região/domínio configurado, volumes, subprocessadores efectivamente envolvidos ou configuração de RESEND_API_KEY. A documentação pública não prova que o serviço esteja operacional no FKT.

Fontes públicas:
- https://resend.com/legal/dpa
- https://resend.com/security
- https://resend.com/legal/subprocessors

**Stripe**
- O DPA público, actualizado em 28/09/2026, declara que complementa e é incorporado no acordo aplicável entre a entidade Stripe indicada nesse acordo e o utilizador.
- O DPA distingue tratamentos em que Stripe actua como subcontratante dos tratamentos em que actua como responsável autónomo.
- A lista pública de subprocessadores consultada está actualizada em 09/12/2026 e identifica fornecedores, finalidades e países, incluindo prestadores fora do EEE.
- A documentação Stripe para a região EMEA aponta para Stripe Payments Europe Limited (Irlanda) como entidade contratante do DPA em muitos casos, mas a entidade efectiva depende do acordo e dos serviços/conta. Não atribuir essa entidade à conta FKT sem consultar o contrato da conta.
- **Não confirmado:** existência/estado de conta Stripe FKT, entidade contratante efectiva, aceitação/âmbito do acordo, produtos activos, subprocessadores relevantes para os produtos usados, transferências concretas ou configuração de STRIPE_SECRET_KEY. As funções Supabase publicadas não provam pagamentos nem processamento efectivo.

Fontes públicas:
- https://stripe.com/legal/dpa
- https://stripe.com/legal/service-providers
- https://stripe.com/legal/privacy-center
- https://stripe.com/legal/dta

**Conclusão contratual:** existem DPAs públicos para Resend e Stripe, mas isso não demonstra que a Obtainssuccess, Lda. tenha celebrado/aceitado os acordos aplicáveis, que seja titular das contas ou que as integrações estejam activas. Para fechar a diligência, é necessário verificar nas contas de fornecedor apenas: entidade legal e país da conta, plano/produtos activos, estado dos termos/DPA, região/configurações relevantes e lista de subprocessadores aplicável. Não recolher nem registar chaves API ou outros segredos.


### 10.7 Verificação directa dos planos e configuração das plataformas — 12/12/2026

Consultas read-only às contas ligadas, sem alterar planos, projectos, deployments ou configurações.

**Supabase**
- Organização `rollbox`: plano `free` (`tier_free`).
- Projecto `FKT - Facts Knowledge Tool`: estado `ACTIVE_HEALTHY`, região `eu-west-1`, PostgreSQL 17.6.1.063.
- O DPA público Supabase declara que complementa os Termos de Serviço e produz efeitos a partir da data efectiva do acordo. Prevê que Supabase actue como subcontratante e o cliente como responsável pelo tratamento (ou Supabase como sub-subcontratante quando aplicável), lista de subcontratantes autorizados e SCC para transferências aplicáveis. A aceitação dos Termos/âmbito contratual pela entidade Obtainssuccess não foi confirmada nesta consulta.
- A página pública de preços identifica limitações do Free, incluindo ausência de backups automáticos, sem suporte por email e retenção de logs inferior à dos planos pagos. A página de billing indica que a subscrição é por organização.
- **Não confirmado:** entidade legal titular da organização, termos efectivamente aceites, configuração de backups, retenção efectiva dos logs por fonte, subcontratantes aplicáveis a cada serviço e mecanismos de exportação/eliminação efectivamente disponíveis.

Fontes públicas:
- https://supabase.com/legal/customer-resources/data-processing-addendum
- https://supabase.com/docs/guides/platform/billing-on-supabase
- https://supabase.com/pricing
- https://supabase.com/terms

**Vercel**
- Equipa `rollbox`: plano `hobby`.
- Projecto `fkt-fact-knowledge-tool`: framework Vite; repositório GitHub `hubrollbox/fact-knowledge-tool`; sem domínio próprio listado. Os domínios devolvidos são subdomínios `vercel.app`.
- A configuração devolvida indica SSO protection activa para `all_except_custom_domains`; password protection desactivada. Não inferir que isto substitui autenticação da aplicação.
- O deployment mais recente devolvido está `READY`, mas o campo `target` veio nulo; não o classificar como deployment de produção sem confirmar o alvo/alias.
- Os Termos Vercel e as Fair Use Guidelines restringem o plano Hobby a uso pessoal/não comercial. As guidelines definem uso comercial de forma ampla, incluindo deployments usados para ganho financeiro de qualquer interveniente na produção do projecto. A finalidade comercial do FKT torna o plano Hobby incompatível com a utilização pretendida.
- **Conclusão:** a incompatibilidade contratual do plano Vercel Hobby está confirmada pela regra pública e pelo plano observado na equipa. Não foi feito upgrade nem alteração de fornecedor.

Fontes públicas:
- https://vercel.com/legal/terms
- https://vercel.com/docs/limits/fair-use-guidelines
- https://vercel.com/docs/plans/hobby

**Conclusão operacional:** Supabase Free está activo e não foi encontrada nas páginas públicas consultadas uma restrição equivalente à proibição comercial expressa da Vercel Hobby. Isto não equivale a uma avaliação de adequação para produção: backups automáticos, retenção de logs, suporte, entidade contratante e aceitação do DPA carecem de confirmação. A Vercel Hobby é um bloqueio contratual para o uso comercial planeado. Não foi feita qualquer alteração de plano.


### 10.8 Custo mínimo publicado para remover o bloqueio Vercel Hobby — 12/12/2026

A equipa Vercel `rollbox` tem actualmente um único membro confirmado com papel `OWNER`. A documentação oficial do plano Pro indica:
- plataforma Pro: USD 20/mês;
- inclui uma licença de membro com capacidade de deployment;
- inclui USD 20/mês de crédito de utilização;
- membros adicionais com permissões de deployment: USD 20/mês cada;
- utilização acima do crédito incluído pode gerar custos adicionais;
- preços excluem IVA e outros impostos aplicáveis.

Assim, com a composição actual de um único membro, o custo base publicado para passar de Hobby para Pro é USD 20/mês, acrescido dos impostos aplicáveis e de eventual utilização excedente. O crédito de USD 20 não deve ser interpretado como garantia de custo total limitado a USD 20: depende dos consumos facturáveis e das regras de billing.

Fontes oficiais:
- https://vercel.com/docs/plans/pro-plan
- https://vercel.com/pricing

**Não executado:** não foi iniciado período de teste, upgrade, alteração de billing, método de pagamento ou limite de despesa. Qualquer alteração exige decisão expressa do titular da conta.


## 10.9 Decisão de âmbito e reconciliação do estado actual — 12/12/2026

### Declaração do responsável sobre os dados existentes e o âmbito pretendido

O responsável pelo projecto declarou em 12/12/2026 que:
- os dados actualmente existentes no FKT são dados de teste;
- a primeira disponibilização pretendida deve abranger todos os módulos, e não apenas Works.

Esta é uma declaração do responsável, não uma verificação independente de cada registo, ficheiro, log, conta ou sistema externo. Não deve ser convertida numa afirmação de que a produção está vazia ou de que nunca foram tratados dados pessoais reais.

Para efeitos de preparação, o âmbito funcional a considerar é Core, Works, Inspect, Perito, Lex, Vet, Compliance e Ajuda/Suporte. A intenção de disponibilizar todos os módulos não significa que todos estejam validados para produção, nem autoriza a introdução de dados reais antes do fecho das condições desta issue.

### Reconciliação com a Política de Privacidade actualmente publicada no código

A leitura de `src/pages/Privacidade.tsx` em `main` confirma que a versão pública ainda:
- descreve de forma genérica os dados introduzidos nos módulos, sem identificar as categorias relevantes por módulo;
- descreve o formulário de acesso ao piloto Works e apresenta o consentimento como fundamento para analisar/contactar os interessados;
- deixa por determinar o fundamento jurídico da segurança e do funcionamento técnico;
- refere prestadores técnicos genericamente, sem identificar os fornecedores efectivamente contratados, as entidades jurídicas, os serviços utilizados ou as transferências aplicáveis;
- não explica de forma suficiente os papéis da Obtainssuccess e dos clientes empresariais quando estes introduzem dados de trabalhadores, clientes, fornecedores ou outros terceiros;
- não define regras de conservação por categoria para contas, dados operacionais, evidências, documentos, auditoria/snapshots, suporte, exportações, logs e backups.

A política não deve ser editada para simular que estas decisões estão resolvidas. A proposta de fundamento pré-contratual para pedidos iniciados pelo próprio interessado e a proposta de interesse legítimo para segurança continuam sujeitas a confirmação dos factos e validação jurídica. A caixa e o texto do formulário não devem ser alterados antes dessa decisão.

### Retenção e eliminação — limite de arquitectura que se mantém

A decisão D6 em `docs/architecture/fkt-compliance-f0-decisions-and-test-matrix.md` continua aplicável:
- não adoptar um prazo universal;
- definir finalidade, evento inicial, arquivo, eliminação/anonimização, excepções e prova de execução por categoria;
- não prometer eliminação imediata de backups;
- não disponibilizar no MVP inicial eliminação definitiva de evidências, snapshots ou eventos sem desenho e aprovação próprios.

A retenção automática de 12 meses dos pedidos de acesso ao piloto é uma regra específica já aplicada em produção. Não pode ser extrapolada para os restantes dados ou módulos.

Antes de qualquer piloto com dados pessoais reais, a matriz de retenção tem de cobrir explicitamente todos os módulos pretendidos e os respectivos objectos Storage. A remoção lógica de um registo não prova a eliminação do ficheiro binário, nem a eliminação de metadados prova a eliminação do objecto no fornecedor de armazenamento.

### Correcção de estado — logging de erros da aplicação

A versão actual de `src/lib/error-utils.ts` em `main` já regista apenas o código de erro validado e uma etiqueta fixa (`database_operation_failed`); não serializa o objecto de erro. A versão actual de `supabase/functions/oauth-callback/index.ts` também usa etiquetas fixas e metadados limitados, como fornecedor, estado HTTP ou tipo de erro, nos caminhos consultados.

Assim, a observação anterior sobre registo do objecto de erro completo em `formatDatabaseError` não descreve o código actualmente presente em `main` e deve ser tratada como evidência histórica, não como comportamento actual confirmado. Esta correcção de código não resolve a retenção, localização ou acesso aos logs geridos pelos fornecedores, nem prova que todos os pontos de logging do produto tenham sido revistos.

### Bloqueios técnicos e contratuais que permanecem

1. **Vercel Hobby:** a incompatibilidade com a utilização comercial pretendida está documentada. O responsável decidiu manter o plano e não autoriza upgrade, trial ou alteração de billing. A decisão de não alterar o plano é respeitada, mas não elimina a incompatibilidade contratual; a abertura comercial permanece bloqueada enquanto esta condição não for resolvida por decisão do titular.
2. **Supabase:** o projecto está na região eu-west-1 e a organização está no plano Free. Continuam por confirmar a entidade titular da organização, os termos/DPA efectivamente aceites, os subprocessadores aplicáveis, a retenção de logs e os procedimentos de backup/exportação compatíveis com o plano.
3. **Resend:** o responsável reportou que a configuração antiga associada ao domínio `keepla.pt` apresenta estado `Failed` e que desistiu dessa configuração. Não existe, nesta evidência, um remetente FKT validado nem prova de entrega dos emails de configuração. A titularidade da conta, aceitação do DPA e configuração contratual continuam por confirmar. Não reutilizar o domínio Keepla como remetente FKT.
4. **Stripe:** existe código de integração publicado, mas a existência da conta contratante FKT, entidade titular, aceitação do DPA/termos, produtos activos e utilização real não estão confirmadas. A presença de código não prova tratamento efectivo.
5. **OAuth:** as funções existem, mas as integrações Google/Microsoft/GitHub permanecem fora do piloto até decisão expressa; não as descrever como serviços operacionais disponíveis.
6. **Papéis e DPA empresarial:** a minuta existente continua por completar com instruções, categorias de dados, medidas, subprocessadores, transferências e regras de devolução/eliminação. A qualificação de responsável/subcontratante deve ser feita por finalidade e por módulo, não por uma declaração global.

### Próximas acções documentais e técnicas

- [ ] Completar a matriz de tratamento por módulo, associando cada categoria a finalidade, titulares, papel, base jurídica proposta, destinatários, localização, retenção e mecanismo de eliminação.
- [ ] Completar a matriz de Storage por bucket: objectos, metadados, operações de leitura/escrita/remoção, existência de purga e limitações.
- [ ] Confirmar por evidência de conta os titulares, termos/DPA e subprocessadores de Supabase, Vercel, Resend e Stripe, sem recolher segredos.
- [ ] Rever os logs por fonte e fornecedor, com retenção, perfis de acesso, categorias de campos e minimização.
- [ ] Definir e testar procedimentos de exercício de direitos e resposta a pedidos de titulares, incluindo exportação, rectificação, limitação e apagamento quando aplicável.
- [ ] Preparar proposta de fundamentos por finalidade e avaliação de interesse legítimo, para revisão por profissional qualificado.
- [ ] Só depois da validação jurídica, actualizar Política de Privacidade, formulário e DPA, e executar testes de aceitação da versão publicada.

**Estado:** o âmbito pretendido foi alargado documentalmente a todos os módulos e a declaração de dados de teste foi registada com a sua limitação probatória. A issue #473 mantém-se aberta. Não foram alterados dados, políticas RLS, funções, secrets, fornecedores, planos, formulários ou conteúdo jurídico público.


## 10.10 Matriz preliminar de conservação e eliminação — âmbito de todos os módulos

**Natureza desta matriz:** instrumento de decisão e implementação, não uma política de conservação aprovada. Os prazos permanecem por definir. Não foram inferidos prazos legais a partir do tipo de módulo. A matriz não autoriza eliminação automática de registos nem altera o comportamento actual da plataforma.

| Categoria / módulo | Dados e objectos abrangidos | Evento que deve iniciar a análise de conservação | Acção de ciclo de vida a especificar | Estado / limite conhecido |
|---|---|---|---|---|
| Core — conta e perfil | Identidade Auth, email, perfil, aprovação, aceitação de Termos, preferências e associação a workspace | Encerramento da conta, revogação de acesso ou fim da relação com o workspace | Distinguir dados de conta, prova de consentimento/aceitação, segurança e obrigações de conservação; definir exportação, anonimização e eliminação | Prazo e procedimento global não aprovados |
| Core — organização e workspace | Denominação, contactos, NIF, moradas, perfis profissionais, convites e associações | Encerramento do workspace, substituição de dados ou fim da relação contratual | Definir quem instrui a eliminação, como tratar convites pendentes e dados de terceiros, e que prova mínima deve permanecer | Prazo e papéis por finalidade por definir |
| Works | Obras, visitas, acções, ocorrências, comentários, medições, relatórios, documentos e fotografias | Conclusão/encerramento da obra, fim da finalidade documental ou término da relação com o cliente | Separar registos operacionais, documentos contratuais e prova técnica; definir arquivo, exportação, remoção lógica e purga binária | Fotografias em `obras-fotos` podem ficar no Storage após remoção lógica; não há purga física automática comprovada |
| Inspect | Estabelecimentos, planos HACCP, versões, perigos, controlos, parâmetros, tarefas, auditorias, não conformidades, evidências e relatórios PDF | Fecho da auditoria, substituição de versão, encerramento da não conformidade ou fim da relação | Definir ciclo de vida por registo, versão, evidência e relatório; preservar cadeia de auditoria quando necessário; documentar remoção e retenção dos objectos | Buckets `inspect-evidencias` e `inspect-relatorios` privados. Upload de evidências e geração/descarga de relatórios estão ACTIVE; não existe purga comprovada nem policy DELETE directa para evidências/relatórios registados |
| Perito | Casos, participantes, propriedades, observações, medições, fotografias, anexos e evidências com hash | Fecho do caso, emissão/entrega do relatório ou fim da finalidade pericial | Separar rascunhos/uploads órfãos de evidências registadas; definir arquivo, exportação, rectificação e destino de evidências | Evidências registadas são concebidas como imutáveis no MVP; policy DELETE só cobre certos objectos ainda não registados; não há retenção aprovada |
| Lex | Processos, partes, NIF, contactos, mandatários, factos, actos, documentos e conclusões | Encerramento/arquivo do processo, fim do mandato ou instrução do responsável pelo processo | Definir papéis do cliente e profissional, sigilo, arquivo, exportação e eliminação de documentos e metadados; tratar separadamente obrigações legais e deontológicas | Bucket `documentos` contém fluxos Lex e legados; cascata processo → metadados → objecto não comprovada |
| Vet | Animais, proprietários, contactos, identificadores, registos clínicos, produtos, veterinários, custos e acompanhamento | Fim do acompanhamento, transferência do animal ou encerramento da relação com o titular | Definir conservação dos registos clínicos e contactos por finalidade e requisitos aplicáveis; separar dados do animal dos dados pessoais do proprietário | Prazo, regras de transferência e eliminação por validar |
| Compliance | Perfis de organização, NIF, moradas, contactos, controlos, riscos, evidências, incidentes e documentos | Fim da avaliação, substituição da avaliação ou término da relação com a organização | Definir retenção por obrigação/controlo, versões e prova de execução; separar dados de representantes, trabalhadores e terceiros | Inventário de dados existe; prazos e papéis por finalidade por validar |
| Ajuda/Suporte | Tickets, descrições, mensagens, eventos, anexos, nomes de ficheiro e metadados | Resolução/fecho do ticket ou fim da necessidade de suporte | Definir período por tipo de pedido; separar texto do ticket e binários; estabelecer processo de remoção física e tratamento de anexos órfãos | FK elimina metadados em cascata quando ticket é eliminado, mas não prova eliminação do objecto Storage; não foi identificada policy DELETE do bucket |
| Auditoria e snapshots transversais | Eventos de actor, alterações, snapshots, versões, logs de acesso e prova de operações | Criação do evento e fim da necessidade de prova, defesa ou segurança | Definir retenção por tipo de evento, acesso restrito, imutabilidade quando necessária, expurgo/anonimização e prova da operação | Decisão D6 não permite eliminação indiscriminada no MVP; prazo não aprovado |
| Exportações e relatórios gerados | PDFs, exportações, ficheiros temporários, URLs assinadas e cópias descarregadas | Geração, expiração da finalidade, substituição ou revogação | Definir prazo de disponibilidade, expiração de links, limpeza de temporários e instruções ao destinatário para cópias descarregadas | O fluxo actual de relatórios Inspect não emite URL reutilizável; Perito emite URLs assinadas de 300 s. O ciclo de vida de exportações e cópias descarregadas continua por definir |
| Logs e telemetria | Logs de aplicação, Edge Functions, Postgres, fornecedor de email, hosting e serviços integrados | Geração do evento | Inventariar por fornecedor/fonte; definir campos, minimização, acessos, retenção, localização e procedimento de resposta a incidentes | Retenção e subprocessadores concretos não confirmados para todos os serviços |
| Backups e recuperação | Backups automáticos, snapshots, PITR e cópias de recuperação dos fornecedores | Criação, rotação e fim do ciclo de backup | Registar frequência, retenção, localização, controlo de acesso, restauração, expiração e limites de apagamento de dados em backup | Plano Supabase Free; retenção, disponibilidade de PITR e eliminação efectiva têm de ser confirmadas no plano/contrato. Não prometer apagamento imediato |
| Pedidos de acesso ao piloto | Registos de interesse/acesso ao piloto e metadados de contacto | Último contacto registado | Eliminação automática ao atingir 12 meses desde o último contacto, conforme migração aplicada | Regra específica implementada em produção com job diário; não se estende às outras categorias |

### Regras de implementação obrigatórias antes de aprovar qualquer prazo

Para cada linha e subcategoria, registar numa decisão aprovada:
1. finalidade concreta e base jurídica validada;
2. responsável pelo tratamento e, quando aplicável, instruções do cliente responsável;
3. titulares e campos efectivamente tratados;
4. evento inicial objectivo e regra para suspender o prazo por litígio, obrigação ou preservação legítima;
5. prazo aprovado e justificação, sem copiar automaticamente prazos de outro módulo;
6. destino no fim do prazo: apagar, anonimizar, devolver, arquivar ou restringir;
7. objectos e metadados abrangidos, incluindo Storage, exportações, réplicas e fornecedores;
8. comportamento de backups, logs e cópias fora do controlo directo da aplicação;
9. mecanismo de execução, permissões, registo de auditoria e prova de conclusão;
10. testes de que o apagamento não remove prova que deva ser preservada nem deixa ficheiros órfãos acessíveis.

### Decisões que não devem ser tomadas automaticamente

- Não usar os 12 meses dos pedidos piloto como prazo para contas, processos, evidências, tickets ou dados operacionais.
- Não definir prazos universais para todos os módulos.
- Não prometer que a remoção lógica elimina o binário.
- Não afirmar que a eliminação de metadados elimina ficheiros em Storage.
- Não prometer eliminação imediata de backups, logs ou cópias já descarregadas por utilizadores.
- Não permitir que um cliente apague unilateralmente registos que o profissional tenha obrigação legítima de conservar, sem definir primeiro os papéis e o processo de instrução.
- Não activar purgas automáticas de evidências, snapshots ou auditoria antes da decisão D6 e de testes de recuperação.

### Próximo entregável verificável

O inventário técnico de buckets, policies e consumidores foi actualizado na secção 10.11. O passo seguinte é transformar a evidência numa especificação de ciclo de vida por tabela/bucket, começando por `obras-fotos`, `inspect-evidencias`, `inspect-relatorios`, `fkt-support-attachments` e `documentos`. A especificação deve continuar sem DDL até existir decisão de produto, base jurídica, prazo e comportamento de backup aprovados.

**Estado:** inventário técnico read-only actualizado em 13/12/2026; nenhum prazo novo aprovado; nenhuma purga, alteração de Storage, DDL, RLS ou código executada.


## 10.11 Matriz técnica de ciclo de vida do Storage — estado observado

Esta matriz foi reconciliada com consulta read-only à Supabase oficial em 13/12/2026: catálogo `storage.buckets`, RLS/grants e policies de `storage.objects`, complementados pela revisão das Edge Functions activas. Todos os oito buckets listados estão privados. RLS está activa em `storage.objects` e `storage.buckets`; não existem policies em `storage.buckets`, e as policies de `storage.objects` observadas destinam-se a `authenticated`. A existência de grants SQL não contorna RLS. "Não identificada" significa que a consulta não encontrou a policy/rotina indicada; não prova inexistência de mecanismos administrativos externos.

| Bucket | Conteúdo conhecido | Limites/policies observados | Eliminação física / retenção | Trabalho necessário |
|---|---|---|---|---|
| `obras-fotos` | Fotografias de obra; metadados em `public.obras_fotos` (visita/ocorrência, path, captura, coordenadas e remoção lógica) | Privado; limite 20 MiB; JPEG/PNG/WebP. SELECT mantém a exigência de metadado associado, `removed_at IS NULL` e leitura autorizada. O código em `main` encaminha Escritório e Campo para `upload-works-photo`: quarentena `fkt-vault-quarantine`, gateway antimalware privado `/v1/scan` protegido por Cloudflare Access e promoção server-side após resultado limpo. INSERT directo de objectos e metadados foi retirado para utilizadores; resta apenas uma excepção de fixture SVG sintética fixa do Demo. A Edge Function ainda não foi publicada na Supabase oficial. | `works_remove_photo` marca remoção lógica e motivo, mas não remove `storage.objects`; rotina automática de purga não comprovada | Confirmar deployment e configuração do scanner na Supabase oficial; definir purga/retention para quarentena e objectos removidos, sem confundir remoção lógica com apagamento binário |
| `obras-documentos` | Documentos/versões; metadados em `public.obras_documentos` e `public.obras_documento_versoes` (`storage_path`) | Privado; limite 25 MiB e tipos PDF/Office/texto/imagens. Policies SELECT/INSERT ligadas a workspace, obra e módulo Works activo; DELETE apenas para objectos órfãos sem versão referenciada. Sem policy UPDATE observada. | A policy DELETE de órfãos não é uma rotina automática de purga nem define retenção; não foi comprovado ciclo de arquivo/purga de documentos referenciados | Mapear metadados, cascatas, downloads/URLs e testar remoção de objectos órfãos sem afectar versões referenciadas |
| `obras-acoes-anexos` | Anexos de acções; `public.obras_acoes_anexos` liga acção a `public.obras_documento_versoes`, onde fica o `storage_path` | Privado; limite 25 MiB e tipos PDF/Office/texto/imagens. SELECT directo exige versão/anexo associado, workspace legível e Works activo. Não há INSERT/UPDATE/DELETE directo; upload é feito pela Edge Function `upload-works-action-attachment` (ACTIVE v40, JWT obrigatório), que valida conta aprovada, Owner real/Administrador Global/Editor, Works activo e associação do anexo. | Não foi comprovada política de retenção ou purga. A função usa service role para upload e limpeza em falha; isso não equivale a rotina de retenção | Mapear metadados/cascatas e definir política de eliminação controlada, preservando anexos ligados a acções e versões |
| `inspect-evidencias` | Evidências de registos/auditorias; metadados em `public.inspect_record_evidence` e `public.inspect_audit_evidence` | Privado; limite 10 MiB; PDF/JPEG/PNG. SELECT continua ligado a metadados e autorização de domínio. O código em `main` encaminha uploads pela `upload-inspect-record-evidence` para `fkt-vault-quarantine`, gateway antimalware privado `/v1/scan` protegido por Cloudflare Access e promoção server-side após resultado limpo; os metadados Inspect só são criados na finalização. O deployment remoto ainda não foi efectuado. | Não há purga comprovada de evidência registada nem rotina de expurgo de quarentena/objectos removidos | Confirmar deployment e configuração do scanner na Supabase oficial; definir retenção/purga de quarentena e evidência registada, preservando a cadeia de auditoria |
| `inspect-relatorios` | Relatórios PDF imutáveis; `public.inspect_reports` liga bucket/path, SHA-256 e dimensão à submissão de auditoria | Privado; limite 20 MiB; apenas PDF. Não existe policy em `storage.objects`. Edge Functions `generate-inspect-audit-report` (ACTIVE v20) e `download-inspect-audit-report` (ACTIVE v11), ambas com JWT obrigatório, usam service role para upload/download. A descarga revalida conta aprovada e autorização da submissão, e confirma dimensão e SHA-256 antes de devolver o PDF. | Não foi comprovada rotina de purga nem retenção aprovada; o fluxo usa metadados em `inspect_reports` e não expõe acesso Storage directo | Validar retenção, preservação, revogação de acesso e tratamento de relatórios órfãos; manter o download condicionado à autorização actual e integridade |
| `fkt-perito-evidence` | Evidências de casos Perito; metadados em `public.perito_evidence` ligados a observação/workspace | Privado; limite 10 MiB; JPEG/PNG/WebP/PDF. O código em `main` encaminha uploads pela `upload-perito-evidence` para `fkt-vault-quarantine`, gateway antimalware privado `/v1/scan` protegido por Cloudflare Access e promoção server-side após resultado limpo; INSERT directo autenticado foi bloqueado. Leitura mantém a autorização de workspace e evidência registada. Deployment remoto ainda não efectuado. | Evidências registadas imutáveis no MVP; sem rotina de retenção/purga confirmada | Validar CI/E2E e deployment; definir retenção/purga e limpeza de quarentena |
| `documentos` | Documentos Lex e legados; metadados em `public.juridico_documentos` (`ficheiro_url`) e `public.documentos` (`storage_path`, `dossier_id`) | Privado, mas sem `file_size_limit` nem `allowed_mime_types` definidos no bucket. Dois percursos: pasta pessoal legada (2 segmentos, própria conta aprovada) e Lex (3 segmentos, workspace, módulo jurídico activo e processo associado). Ambos têm SELECT/INSERT/UPDATE/DELETE; Lex exige autorização de workspace/processo. O hook Lex não valida explicitamente tamanho/MIME; o input legado restringe extensões, mas não tamanho. O limite global de upload do projecto não foi verificado. | Cascata processo → metadados → objecto não comprovada; a policy Lex de DELETE exige processo ainda existente. Sem limites de tamanho/MIME ao nível do bucket; validação por fluxo tem de ser confirmada | Mapear tabelas/metadados e dependências; definir sequência de arquivo/eliminação, validar limites por upload e resolver órfãos sem enfraquecer isolamento |
| `fkt-support-attachments` | Anexos de tickets; metadados em `public.fkt_support_attachments`, ligados a `public.fkt_support_tickets` | Privado; limite 10 MiB; PDF/JPEG/PNG/WebP/texto. Upload no código encaminhado por `upload-support-attachment` para `fkt-vault-quarantine`; promoção e criação de metadados apenas após scanner devolver `clean`. Guarda SHA-256, motor/versão e versão de assinaturas. INSERT directo autenticado em Storage e metadados bloqueado. Leitura limitada ao uploader ou Administrador Global. Deployment remoto ainda não efectuado. | FK `ON DELETE CASCADE` elimina metadados, não o objecto Storage; não há fluxo de eliminação de ticket/anexo comprovado | Confirmar deployment e secrets do scanner; definir processo administrativo de retenção/purga com autorização restrita, auditoria e tratamento de falhas/órfãos |

### Condições técnicas comuns antes de qualquer purga

1. A operação deve começar por um inventário de objectos candidatos, com contagem e identificadores não sensíveis, sem descarregar conteúdos.
2. A elegibilidade deve ser validada contra metadados e relações de negócio, não apenas pela idade do objecto.
3. Objectos ligados a evidências, auditorias, processos, relatórios ou litígios devem respeitar a política de preservação aprovada.
4. A operação deve ser idempotente, limitada por lotes, auditável e recuperável sempre que tecnicamente possível.
5. O processo deve distinguir falha ao apagar binário de falha ao apagar metadados; não deve declarar sucesso parcial como eliminação concluída.
6. O acesso de execução deve ficar restrito a uma função de serviço controlada; não conceder permissões DELETE amplas a utilizadores finais.
7. Devem existir testes para objectos referenciados, órfãos, caminhos inválidos, concorrência, repetição, falhas do Storage e isolamento entre workspaces.
8. O comportamento de backups e réplicas deve ser documentado separadamente; purgar o objecto activo não prova a sua remoção imediata de backups.

**Sem execução:** não foi criada função de purga, cron, trigger, DDL, alteração de bucket nem remoção de objectos. As policies DELETE existentes limitam-se a percursos de utilizador legado/Lex e à limpeza de objectos órfãos Works/Perito; não constituem purga transversal nem definem retenção. A matriz continua sujeita a aprovação de finalidade, prazo, preservação e revisão jurídica.


## 10.12 Exercício de direitos dos titulares — revisão preliminar de capacidade

### Evidência técnica consultada

Foram feitas pesquisas dirigidas no código de `main` por identificadores e termos de fluxo central de pedidos de titulares, incluindo `DSAR`, `data subject request`, `privacy request`, `delete account`, `delete profile`, `auth.admin.deleteUser` e `export_user`. Essas pesquisas não identificaram um fluxo central com esses identificadores.

A pesquisa encontrou operações de remoção específicas de ficheiros em módulos (Works, Lex, Inspect, Perito e Ajuda/Suporte), mas operações pontuais de ficheiros não equivalem a um procedimento completo para receber, validar, encaminhar, responder e registar pedidos de titulares.

**Limitação:** a pesquisa por texto não prova a inexistência de toda a funcionalidade. Esta conclusão é apenas que não foi identificado, nas pesquisas dirigidas, um mecanismo central e demonstrável para pedidos de acesso, rectificação, apagamento, limitação, oposição e portabilidade.

### Procedimento mínimo a definir antes de dados reais

Até existir funcionalidade própria, deve ser aprovado um procedimento operacional documentado que inclua:
1. canal de recepção e responsável interno;
2. registo da data de recepção e categoria do pedido;
3. verificação proporcional da identidade e da legitimidade de quem pede, sem recolher documentos excessivos;
4. identificação do papel da Obtainssuccess e do cliente empresarial para o tratamento em causa;
5. pesquisa coordenada por utilizador, workspace, módulo, tabelas, Storage, exportações e fornecedores;
6. avaliação de dados de terceiros, segredo profissional, obrigações de conservação, litígios e direitos de outros titulares;
7. decisão fundamentada, resposta dentro do prazo legal aplicável e registo da resposta;
8. execução técnica com verificação de metadados e objectos binários, quando a decisão determine rectificação ou apagamento;
9. registo de limitações, recusas fundamentadas, extensões de prazo e prova de execução;
10. processo separado para pedidos que devam ser encaminhados pelo cliente responsável, quando a Obtainssuccess actue como subcontratante.

### Decisões pendentes

- Definir se o canal inicial será o contacto institucional já indicado pelo responsável ou um formulário dedicado; não alterar a página pública nesta fase.
- Nomear a pessoa/função que recebe e coordena os pedidos.
- Definir o procedimento de encaminhamento para clientes empresariais.
- Definir os prazos operacionais internos e o método de cálculo dos prazos legais, após validação jurídica.
- Decidir se o produto necessita de uma área de administração para registo e acompanhamento de pedidos, sem criar um novo módulo de suporte duplicado.

**Estado:** capacidade central de exercício de direitos não demonstrada pelas pesquisas dirigidas; procedimento operacional e validação jurídica pendentes. Não foi criado nem alterado qualquer fluxo de utilizador, página pública, tabela ou endpoint.


## 10.13 Especificação operacional transversal para pedidos de titulares

**Estado:** proposta técnica e operacional para validação interna e jurídica. Não constitui procedimento jurídico aprovado nem funcionalidade já disponível no produto. Não altera os direitos previstos no RGPD, não fixa prazos legais diferentes dos previstos na lei e não autoriza apagar dados enquanto a política D6 e as excepções de preservação não estiverem aprovadas.

### 10.13.1 Âmbito e classificação inicial

O procedimento deve abranger pedidos relativos a dados tratados no Core, Works, Inspect, Perito, Lex, Vet, Compliance e Ajuda/Suporte, bem como dados transversais de autenticação, workspace, auditoria, Storage, exportações, logs e fornecedores.

Cada pedido deve ser classificado por:
- titular que exerce o direito e identidade/legitimidade de quem o representa;
- direito invocado: acesso, rectificação, apagamento, limitação, oposição ou portabilidade, ou combinação;
- conta, workspace, módulos e períodos potencialmente abrangidos;
- finalidade concreta e papel da Obtainssuccess nessa finalidade;
- presença provável de dados de terceiros, dados sujeitos a sigilo ou registos que possam ter de ser preservados;
- necessidade de encaminhamento para o cliente empresarial responsável pelo tratamento.

Um pedido não deve ser recusado apenas por não usar a designação jurídica exacta do direito. Deve ser esclarecido quando o resultado pretendido não seja suficientemente compreensível.

### 10.13.2 Canal de recepção e registo

O canal institucional indicado para contacto com a Obtainssuccess, Lda. é `brandadministration@gmail.com`, incluindo a recepção inicial de pedidos de titulares. A indicação do endereço não significa, por si só, que exista uma pessoa ou função formal de coordenação/DPO designada; essa responsabilidade deve ser atribuída e documentada separadamente.

O registo interno mínimo de cada pedido deverá conter:
- identificador interno não significativo;
- data e hora de recepção e canal;
- contacto de resposta e método de comunicação preferido, quando fornecido;
- descrição original do pedido, preservada sem reformulação que altere o seu sentido;
- direito(s) e âmbito preliminar;
- entidade/função responsável pela triagem e estado actual;
- verificações efectuadas e motivo de qualquer pedido adicional de informação;
- decisões, encaminhamentos, resposta, datas e prova de execução.

O registo deve conter apenas os dados necessários à gestão e demonstração do pedido. Não deve guardar cópias integrais de documentos de identificação por defeito. O canal de recepção não deve ser confundido com o sistema de tickets de suporte: pedidos de direitos exigem classificação, controlo de acesso e tratamento próprios, ainda que no futuro possam reutilizar infraestrutura existente.

### 10.13.3 Verificação de identidade e legitimidade

A verificação deve ser proporcional ao risco e à sensibilidade dos dados pedidos:
1. confirmar se o pedido provém de um endereço ou sessão já associado à conta, quando isso seja suficiente;
2. quando existam dúvidas razoáveis, solicitar informação adicional estritamente necessária para confirmar a identidade ou a representação;
3. para representantes, confirmar a legitimidade e o âmbito dos poderes sem recolher mais informação do que a necessária;
4. não enviar dados pessoais, documentos ou ligações de exportação para um endereço novo sem validação adequada;
5. registar o método e o resultado da verificação, evitando guardar credenciais, palavras-passe, tokens ou cópias excessivas.

A verificação não deve criar obstáculos desproporcionados nem ser usada para atrasar um pedido legítimo. O procedimento concreto e os meios aceitáveis carecem de validação jurídica.

### 10.13.4 Determinação dos papéis e encaminhamento

A Obtainssuccess não deve assumir que é responsável pelo tratamento de todos os dados existentes no FKT, nem que é sempre subcontratante.

Para cada finalidade:
- **Tratamento próprio da plataforma** — quando a Obtainssuccess determina a finalidade, como gestão da própria conta comercial, segurança ou pedidos de acesso ao piloto, deve avaliar e responder na qualidade de responsável, se essa qualificação se confirmar.
- **Dados operacionais de workspace empresarial** — quando o cliente determina finalidade e meios essenciais, a Obtainssuccess deve encaminhar o pedido ao cliente responsável e prestar a assistência contratualmente devida, sem decidir autonomamente sobre a legitimidade da conservação ou eliminação desses dados.
- **Tratamento com papéis conjuntos ou ambíguos** — suspender a execução irreversível, documentar a finalidade e obter decisão jurídica/contratual antes de responder em nome de qualquer entidade.
- **Dados de terceiros incluídos em registos** — identificar o titular e os direitos potencialmente afectados; o pedido de um utilizador não confere automaticamente poder para apagar dados de outros titulares.

O encaminhamento ao cliente empresarial deve ser registado com data, destinatário funcional, âmbito transmitido e confirmação de recepção. A resposta ao titular deve deixar claro qual a entidade responsável pelo tratamento em causa, sem revelar dados de outros utilizadores ou workspaces.

### 10.13.5 Pesquisa e recolha de dados

A pesquisa deve ser executada por pessoal autorizado, com princípio do menor privilégio e isolamento por tenant. A identificação deve usar os identificadores internos necessários e confirmados, sem pesquisas indiscriminadas por nomes semelhantes.

A recolha deve considerar, conforme a finalidade:
- **Core/Auth:** perfil, email, estado de aprovação, aceitação de termos, convites, associações a workspaces e registos administrativos relevantes;
- **Works:** obras, acções, comentários, visitas, ocorrências, formulários, medições, fotografias, documentos, versões, relatórios, histórico e fila/cache offline quando tecnicamente acessível;
- **Inspect:** perfis, estabelecimentos, planos e versões, tarefas, recepções, lotes, auditorias, não conformidades, evidências e relatórios;
- **Perito:** casos, participantes, propriedades, observações, medições, evidências, anexos e respectivos hashes;
- **Lex:** processos, partes, mandatários, factos, actos, conclusões, versões e documentos, salvaguardando sigilo e direitos de terceiros;
- **Vet:** animais, contactos de proprietários, registos clínicos, produtos, custos e histórico;
- **Compliance:** perfis de organização, avaliações, controlos, riscos, incidentes, evidências e documentos;
- **Ajuda/Suporte:** tickets, mensagens, eventos, anexos e metadados;
- **Transversal:** tabelas de auditoria, snapshots, registos de aprovação, eventos de acesso, objectos nos oito buckets identificados, exportações, logs e dados tratados por fornecedores.

A lista é um roteiro de pesquisa, não uma afirmação de que cada categoria contém dados de cada titular. O resultado deve indicar fontes pesquisadas, fontes não acessíveis, critérios usados, intervalo temporal e limitações.

### 10.13.6 Preparação da resposta por direito

**Acesso**
- Reunir os dados pessoais relativos ao requerente e a informação legalmente devida sobre o tratamento.
- Organizar a resposta por finalidade, categoria, fonte, destinatário/fornecedor, localização quando conhecida e prazo ou critério de conservação quando aprovado.
- Separar dados do requerente de dados de terceiros e avaliar redacções necessárias.
- Não tratar exportações CSV parciais existentes como resposta completa sem reconciliação com tabelas, Storage, snapshots e fornecedores.
- Usar formato estruturado, comum e legível; confirmar identidade e canal seguro antes da entrega.

**Rectificação**
- Corrigir dados factuais inexactos nos sistemas de origem, identificando registos derivados, versões e destinatários que devam ser informados.
- Distinguir rectificação de uma opinião técnica, conclusão profissional ou registo histórico cuja alteração destrua a integridade probatória.
- Quando a correcção directa não seja adequada, acrescentar nota/adenda ligada ao registo original e preservar a trilha de auditoria, sujeita à decisão jurídica.
- Registar valor/campo corrigido, fonte da instrução, actor, data e sistemas sincronizados, sem duplicar dados desnecessários no log.

**Apagamento**
- Não executar uma eliminação global apenas com base no email ou no pedido inicial.
- Identificar finalidade, papel, obrigações de conservação, litígios, direitos de terceiros, sigilo profissional e decisão do cliente responsável.
- Distinguir conta, dados operacionais, metadados, binários Storage, snapshots, exportações, cache local, logs e backups.
- Aplicar apenas a decisão aprovada: apagar, anonimizar, restringir, devolver ou conservar com fundamento documentado.
- Confirmar separadamente a eliminação de metadados e de objectos Storage. Remoção lógica não prova eliminação binária; eliminação de metadados não prova eliminação do objecto.
- Registar falhas parciais e não declarar o pedido concluído enquanto os destinos abrangidos não forem verificados ou a limitação não for explicada.

**Limitação**
- Identificar os dados abrangidos e bloquear operações incompatíveis com a limitação, sem impedir conservação, segurança ou outras operações legalmente permitidas.
- Definir tecnicamente o estado de limitação por registo/finalidade e garantir que os utilizadores autorizados compreendem o seu efeito.
- Não presumir que a simples desactivação da conta limita todos os tratamentos.

**Oposição**
- Identificar a finalidade e o fundamento jurídico concretos, em especial quando seja invocado interesse legítimo.
- Suspender o tratamento contestado enquanto se avaliam os pressupostos legais, quando aplicável.
- Documentar a decisão e a eventual demonstração de motivos legítimos prevalecentes ou necessidade de defesa de direitos.
- Não aplicar uma recusa genérica a todos os módulos ou finalidades.

**Portabilidade**
- Confirmar que o pedido respeita a dados fornecidos pelo titular e a tratamento baseado em consentimento ou contrato, realizado por meios automatizados, nos termos legais.
- Não incluir automaticamente avaliações, inferências, dados de terceiros ou conteúdos profissionais de outros titulares.
- Produzir formato estruturado, de uso corrente e legível por máquina, quando o direito se aplique.
- Distinguir portabilidade de acesso: os âmbitos e pressupostos não são iguais.

### 10.13.7 Preservação, terceiros e dados profissionais

Antes de alterar ou eliminar registos, avaliar:
- direitos e liberdades de outros titulares;
- obrigações legais, contratuais, regulatórias ou deontológicas de conservação;
- segredo profissional e confidencialidade;
- litígios, reclamações, auditorias ou necessidade de defesa de direitos;
- integridade de evidências, versões, snapshots e cadeias de auditoria;
- instruções do cliente responsável e limites do contrato de subcontratação.

A preservação deve ser limitada ao que for necessário, com acesso restrito, fundamento e revisão documentados. Não deve ser usada como justificação genérica para conservar tudo indefinidamente. A decisão D6 continua a impedir a criação de prazos universais ou purgas automáticas sem política aprovada.

### 10.13.8 Execução técnica e controlo de qualidade

Quando exista decisão autorizada para executar uma operação:
1. criar plano de execução por sistema, tabela, workspace, bucket e fornecedor;
2. identificar dependências e relações de integridade antes de modificar dados;
3. validar o âmbito e a autorização por uma segunda pessoa quando o risco o justifique;
4. executar com credenciais e permissões mínimas, sem conceder poderes de serviço a utilizadores finais;
5. registar cada operação e o resultado, sem copiar desnecessariamente o conteúdo pessoal para o registo;
6. verificar os dados e objectos abrangidos, incluindo falhas, órfãos, réplicas e limites de backup;
7. manter a trilha de auditoria compatível com a decisão de rectificação/apagamento;
8. documentar o que não foi possível executar e porquê;
9. obter confirmação dos fornecedores quando a operação dependa deles;
10. comunicar ao titular o resultado, as limitações e os encaminhamentos aplicáveis.

Nenhum endpoint, tabela, job, policy DELETE, rotina de Storage ou mecanismo de exportação transversal fica aprovado por esta especificação. A implementação exige desenho técnico separado, testes de isolamento multi-tenant, testes de falhas e aprovação das regras de conservação.

### 10.13.9 Prazos, resposta e escalonamento

Os prazos legais devem ser calculados a partir da recepção do pedido nos termos do RGPD e da legislação aplicável, incluindo regras de extensão quando legalmente permitidas. Esta especificação não substitui esse cálculo nem cria um prazo contratual diferente.

A operação deve:
- registar imediatamente a data de recepção;
- encaminhar sem demora pedidos relativos a dados de clientes empresariais;
- escalar dúvidas sobre identidade, papéis, sigilo, conservação ou terceiros para a função responsável e aconselhamento jurídico;
- controlar a data limite legal e qualquer extensão fundamentada;
- conservar prova da resposta e da comunicação ao titular.

A pessoa/função responsável, suplente, níveis de escalonamento e tempos internos de serviço continuam por nomear/aprovar. Não declarar que existe actualmente um DPO ou responsável formal designado sem prova documental.

### 10.13.10 Evidência de conclusão e indicadores

O processo deve terminar com um registo de fecho contendo:
- pedido e âmbito confirmados;
- identidade/legitimidade verificada;
- papel da Obtainssuccess e papel do cliente determinados por finalidade;
- fontes pesquisadas e limitações;
- decisão por direito e fundamento;
- operações executadas, recusadas, limitadas ou encaminhadas;
- verificação de metadados e binários quando aplicável;
- comunicações enviadas e datas;
- responsável pelo fecho e evidência mínima de execução.

Indicadores operacionais úteis, sem expor conteúdo dos pedidos:
- pedidos recebidos por período e tipo;
- pedidos dentro/fora do prazo legal;
- pedidos encaminhados a clientes;
- pedidos com execução parcial ou dependências de fornecedor;
- falhas de pesquisa, exportação ou eliminação;
- pedidos reabertos e causas.

Os indicadores não devem incluir nomes, emails, conteúdo de pedidos ou dados pessoais em dashboards de acesso geral.

### 10.13.11 Condições para passar a implementação

Antes de desenvolver o fluxo no produto, devem estar aprovados:
1. canal institucional e pessoa/função responsável;
2. matriz de papéis por finalidade e módulo;
3. política D6 por categoria, incluindo backups e logs;
4. regras de preservação para Lex, Vet, Inspect, Perito, Works e dados de terceiros;
5. inventário final de tabelas, buckets, exportações e fornecedores efectivamente utilizados;
6. formato de exportação, autorização e isolamento multi-tenant;
7. sequência de eliminação de metadados e binários e tratamento de falhas;
8. contrato/DPA e processo de instruções dos clientes empresariais;
9. revisão jurídica do procedimento e dos textos destinados aos titulares;
10. plano de testes e evidência de aceitação.

**Conclusão:** fica especificado o processo transversal proposto, mas a capacidade operacional continua por implementar e validar. Não foram criadas páginas, formulários, tabelas, endpoints, jobs, policies, purgas ou alterações à Política de Privacidade/Termos. A issue #473 permanece aberta até resolução documental, contratual, técnica e jurídica dos blockers.


## 10.14 Verificação contratual actualizada — 15/12/2026

**Âmbito:** leitura das versões públicas actuais dos termos/DPA e consulta read-only das contas ligadas. Não foi aceite qualquer contrato, alterada qualquer conta ou efectuado qualquer upgrade/migração.

### Supabase — conta e termos

- Consulta directa à ligação Supabase: organização `rollbox`, ID `amqirpfyclzdhhvspggq`, plano `free`.
- Projecto oficial FKT: `gllrqrqonwuacjxbtgnp`, estado `ACTIVE_HEALTHY`, região `eu-west-1`.
- Os Termos de Serviço públicos identificam a Supabase Pte. Ltd. (Singapura) como contraparte e estabelecem que o acordo entra em vigor por aceitação ou utilização dos serviços.
- A secção 7(b) dos Termos incorpora o DPA público. O DPA identifica a Supabase como subcontratante do cliente e prevê tratamento de dados de cliente, incluindo cópias em backups, logs de sistema e registos de suporte.
- Os Termos atribuem ao cliente a responsabilidade pela configuração, segurança, utilização e backups dos dados. Incluem também restrições de utilização que devem ser analisadas face ao modelo FKT de plataforma disponibilizada a clientes: a secção 2(a) refere uso interno por utilizadores autorizados e a secção 2(c)(ii) restringe disponibilizar/vender acesso aos serviços Supabase a terceiros. Não se conclui que o modelo SaaS FKT viole os Termos; é necessária interpretação contratual específica da arquitectura e do uso efectivo.
- A consulta da organização/projecto não revela a identidade jurídica do titular da conta nem prova quem aceitou os Termos. O plano Free e a região são factos técnicos, não prova de titularidade ou de aceitação contratual.
- A retenção normal de logs por fonte continua por confirmar. O limite de até 365 dias previsto no DPA para certos logs após um evento de eliminação não é o prazo normal de retenção operacional.

Fontes oficiais consultadas em 15/12/2026:
- Supabase Terms of Service: https://supabase.com/terms
- Supabase DPA: https://supabase.com/legal/customer-resources/data-processing-addendum
- Supabase Data Residency and Transfers FAQ: https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq
- Supabase Subprocessor List: https://supabase.com/legal/customer-resources/subprocessor-list

### Vercel — bloqueio contratual mantido

- Consulta directa à ligação Vercel: equipa `rollbox`, plano `hobby`, projecto FKT ligado ao repositório `hubrollbox/fact-knowledge-tool`.
- Os Termos públicos actuais limitam o plano Hobby a uso pessoal ou não comercial.
- O FKT destina-se a exploração comercial. A incompatibilidade mantém-se como bloqueio material; não foi feito upgrade, trial, alteração de billing ou migração.
- O DPA público da Vercel continua a não ser evidência de cobertura contratual para a conta Hobby.

Fonte oficial:
- https://vercel.com/legal/terms

### Cloudflare Pages — alternativa contratual candidata, ainda não aprovada

- Os Termos Self-Serve actualmente publicados e consultados têm data de última actualização de 12/09/2025. Não contêm uma restrição geral de uso pessoal/não comercial equivalente à do Vercel Hobby.
- Os mesmos Termos proíbem processar ou recolher dados de cartões de pagamento em propriedades web que recebam Free Services. O FKT não deve recolher dados de cartão na página alojada; qualquer pagamento deve ocorrer no fluxo alojado pelo prestador de pagamentos, sem introduzir dados de cartão no domínio FKT.
- A secção 6.1 incorpora o DPA da Cloudflare quando o conteúdo inclui dados pessoais de titulares europeus ou do Reino Unido e a Cloudflare actua como subcontratante.
- O DPA público consultado é a versão 6.4, eficaz desde 03/04/2026. A sua aplicabilidade concreta depende da conta, do acordo principal aceite, do serviço e da função efectiva da Cloudflare.
- A documentação Pages consultada indica no plano Free até 500 builds por mês, uma build concorrente, até 20.000 ficheiros e limite de 25 MiB por ficheiro. As Pages Functions, se usadas, consomem quotas Workers; a configuração actual do FKT é frontend estático Vite e não foi identificada uma Vercel Function na configuração revista anteriormente.
- A Cloudflare distribui os assets estáticos pela sua rede global. A migração não garante alojamento exclusivamente no EEE; continuam necessárias avaliação de subprocessadores, transferências, logs, retenção e localização dos dados de tráfego.
- Os Termos atribuem à Cloudflare ampla possibilidade de tratamento técnico do conteúdo para prestar o serviço e excluem responsabilidade por Free Services. A ausência de preço não equivale a serviço com SLA ou suporte contratual.
- A versão dos Termos Cloudflare com eficácia anunciada para 15/01/2027 foi localizada, mas não é tratada como vigente em 15/12/2026. A avaliação usa os Termos Self-Serve publicados com última actualização de 12/09/2025 e o DPA v6.4 de 03/04/2026.
- Cloudflare Pages é, nesta data, alternativa técnica e contratual plausível para substituir o Vercel Hobby, mas não está aprovada. Não foi criada conta, ligado repositório, alterado DNS, migrado deployment ou aceite qualquer contrato.

Fontes oficiais:
- Cloudflare Self-Serve Subscription Agreement: https://www.cloudflare.com/terms/
- Cloudflare DPA v6.4: https://www.cloudflare.com/cloudflare-customer-dpa/
- Cloudflare Service-Specific Terms: https://www.cloudflare.com/service-specific-terms-application-services/
- Cloudflare Pages limits: https://developers.cloudflare.com/pages/platform/limits/

### Decisões e prova ainda necessárias

- [ ] O responsável confirma documentalmente se a conta Supabase está registada em nome da Obtainssuccess, Lda. ou em nome pessoal, e quem aceitou os Termos.
- [ ] Obter/guardar comprovativo de conta/contrato Supabase que identifique o cliente contratante, sem incluir credenciais ou segredos.
- [ ] Obter interpretação jurídica da restrição de uso dos Termos Supabase face à arquitectura SaaS FKT e aos utilizadores/clientes da plataforma.
- [ ] Confirmar por evidência da conta os subprocessadores e condições de retenção aplicáveis ao projecto Supabase.
- [ ] Decidir a resolução do bloqueio Vercel: migração para Cloudflare Pages após validação/aceitação contratual pela entidade, ou outro fornecedor/contrato comercialmente adequado. Não executar mudança sem autorização expressa.
- [ ] Se Cloudflare for escolhido, confirmar que a conta é criada/aceite pela pessoa com poderes para vincular a Obtainssuccess, Lda.; guardar versão e data dos Termos/DPA aceites e lista de subprocessadores aplicável.
- [ ] Testar build, rotas SPA, autenticação, callbacks, headers, domínios e rollback em ambiente não produtivo antes de alterar produção.
- [ ] Validar a restrição de dados de cartões no plano Free: o FKT não pode recolher nem processar dados de cartão no site alojado pela Cloudflare.
- [ ] Obter revisão jurídica dos Termos/DPA e das transferências antes de usar Cloudflare com dados pessoais reais.

**Estado:** nova diligência contratual documentada. Não foram alterados fornecedores, planos, billing, secrets, DNS, dados, políticas, Termos ou Política de Privacidade. A issue #473 permanece aberta.


### Lex — documentos de processo e quarentena antimalware (20/12/2026)

O fluxo de upload Lex foi alterado no repositório para receber documentos em `fkt-vault-quarantine`, analisar os bytes através do gateway antimalware privado `/v1/scan` protegido por Cloudflare Access partilhado e só promover documentos limpos para o bucket privado `documentos`. O registo de metadados em `juridico_documentos` ocorre após a análise limpa. O contexto técnico é guardado em `private.fkt_lex_document_uploads` e no Cofre Core. A migration e a Edge Function ainda não foram aplicadas/publicadas na Supabase oficial; esta descrição documenta o desenho implementado no código, não prova operação em produção.


### 10.15 Resend — reconciliação após confirmação do fluxo de convites — 21/12/2026

**Factos do FKT confirmados no repositório/produção:**
- A Edge Function `core-workspace-invitations` integra a chamada à API `https://api.resend.com/emails`.
- A função consta como `ACTIVE` na Supabase oficial e a aplicação utiliza o fluxo para envio de convites de acesso a workspaces.
- A Política de Privacidade foi actualizada na `main` no commit `d1d5305074c35731b8166774a41aa029c13c6b52` para identificar a Resend, as categorias de dados transmitidas e o tratamento/armazenamento nos EUA.
- Não foram consultados valores de secrets, nem enviados convites de teste nesta diligência.

**Condições públicas actuais da Resend (documentação consultada em 21/12/2026):**
- O DPA público, actualizado em 31/12/2025, identifica Plus Five Five, Inc. como entidade prestadora e prevê que o DPA se torne vinculativo com a aceitação dos Termos de Serviço aplicáveis ou execução do DPA.
- A FAQ oficial de RGPD declara que o DPA do artigo 28.º está em vigor para todas as contas após o registo, pré-assinado pela Resend e disponível na área Documents da conta. A cópia executada específica da conta FKT não foi obtida.
- O DPA prevê SCC da UE para transferências internacionais. A Resend declara que o armazenamento de dados de clientes, conteúdo de mensagens e logs ocorre nos EUA; a região de envio escolhida não altera a localização do armazenamento.
- A documentação pública indica retenção de email e logs durante 30 dias nos planos Free, Pro e Scale. O DPA prevê eliminação dos dados de cliente no prazo de 90 dias após cessação da conta. São regras distintas e não devem ser confundidas.
- A Resend publica uma lista de subprocessadores e prevê aviso prévio de alterações nos termos do DPA. A lista geral não demonstra quais os subprocessadores efectivamente envolvidos na conta/fluxo FKT.

**Ainda não confirmado por evidência da conta FKT:**
- entidade titular/contratante, país e dados legais da conta;
- plano e produtos activos;
- cópia executada do DPA e versão/aceitação dos Termos;
- domínio/remetente efectivamente configurado e região de envio;
- lista de subprocessadores aplicável ao fluxo e eventuais opções/configurações de tracking;
- retenção efectiva visível na conta e estado dos registos de entrega;
- presença/configuração do secret `RESEND_API_KEY` sem revelar o seu valor.

**Conclusão:** a documentação pública da Resend fornece um enquadramento contratual padrão com SCC, mas não prova a aceitação concreta pela Obtainssuccess, Lda. nem resolve a diligência da conta. A utilização da Resend no fluxo de convites está confirmada; a titularidade e a prova contratual específica continuam pendentes. Não foi alterado qualquer plano, configuração, secret ou fornecedor.

Fontes oficiais:
- https://resend.com/legal/dpa/
- https://resend.com/security/gdpr/
- https://resend.com/security
- https://resend.com/legal/subprocessors


## 10.16 Reconciliação de remoção e retenção — Finanças, Suporte e Jurídico (28/12/2026)

Esta actualização complementa a matriz read-only de 13/12/2026 com leitura das migrations e funções presentes na `main`. Não representa nova consulta à base remota nem confirma que todas as migrations estejam aplicadas.

| Área | Remoção identificada no código | Consequência e limite |
|---|---|---|
| Finanças — `fkt-finance-documents` | Policy `fkt_finance_documents_cleanup`: membro com capacidade `manage_documents` pode apagar objectos sem linha em `public.finance_documents`. As referências aos movimentos/itens usam `ON DELETE CASCADE`. | A cascata pode remover metadados e deixar o objecto Storage órfão; a policy permite limpeza posterior, mas não executa purga automática. Documentos ainda referenciados não são apagáveis por esta policy. |
| Suporte — `fkt-support-attachments` | A tabela de anexos referencia tickets com `ON DELETE CASCADE`. A migration consultada define SELECT e INSERT em Storage, mas não policy DELETE nem função dedicada de remoção. | Apagar o ticket pode remover metadados sem apagar os bytes. Não foi identificado mecanismo de purga, prazo de retenção ou remoção coordenada. |
| Jurídico (Lex) — `documentos` | Policies `juridico_documentos_delete` e `fkt_lex_documents_workspace_delete` permitem apagar metadados e objectos, respectivamente, com escrita no workspace, módulo Jurídico activo e processo existente. | As policies não provam que a interface execute uma sequência coordenada entre metadados Lex, versões no Cofre e objectos Storage. Não definem prazo de retenção nem purga automática. Os dossiers pessoais legados são um percurso distinto. |

Os fluxos de carregamento Finanças, Suporte e Lex tentam limpar a quarentena após promoção ou bloqueio. Essa limpeza faz parte do pedido de carregamento e não substitui reconciliação periódica de objectos abandonados; uma falha pode deixar objectos órfãos.

**Não confirmado:** aplicação remota das migrations mais recentes, testes autenticados de remoção/cascata, isolamento entre workspaces, rotina de purga, prazos aprovados e comportamento de backups. Não foi criado DDL nem executada qualquer eliminação.

**Decisão necessária antes de implementar purga:** aprovar finalidade, prazos por categoria, excepções de preservação legal/contratual, tratamento de backups e responsável autorizado. Não converter esta análise técnica numa regra universal de retenção.

# FKT — Visão do Produto

## 1. Propósito

O FKT (Fact Knowledge Tool) é uma plataforma modular de gestão operacional para profissionais, equipas e PME. Permite organizar clientes, entidades, projetos, assuntos, tarefas, informação e evidências, compreender o fundamento das decisões e acompanhar o trabalho delas resultante. O FKT Core é um produto funcional autónomo e gratuito, dentro das regras de acesso em vigor, e é simultaneamente a base comum dos módulos especializados.

A proposta central é ligar quatro elementos que muitas vezes ficam separados: **contexto, evidência, decisão e ação**.

O FKT não é um produto fechado num único setor. O Core resolve necessidades transversais de gestão operacional por si só; os módulos aplicam as capacidades comuns a atividades profissionais distintas.

## 2. O problema que resolve

Documentos, mensagens, fotografias, folhas de cálculo e registos operacionais encontram-se frequentemente dispersos. Quando não estão relacionados, torna-se difícil:

- reconstruir o que aconteceu e em que contexto;
- identificar a origem da informação;
- perceber que evidência suporta uma análise ou decisão;
- acompanhar responsáveis, prazos e ações;
- consultar o histórico de um assunto sem procurar em várias ferramentas.

O objetivo do FKT não é apenas guardar ficheiros. É preservar as relações entre a informação e o trabalho realizado.

## 3. Como funcionará a plataforma

### 3.1. FKT Core

O FKT Core tem duas funções complementares:

1. **Produto funcional autónomo:** permite gerir a actividade operacional de profissionais, equipas e PME sem contratar um módulo especializado, dentro das regras de acesso em vigor.
2. **Base comum da plataforma:** fornece aos módulos identidade, espaços de trabalho, membros, permissões, entidades, assuntos, tarefas, agenda, documentos, evidências, pesquisa, auditoria e outros serviços transversais.

As capacidades organizam-se em áreas: plataforma e acesso; entidades e contactos; projetos, assuntos e processos; tarefas e agenda; documentos e evidências; comunicação e coordenação; relatórios e gestão; pesquisa e conhecimento; segurança e continuidade. O catálogo funcional do Core identifica o estado conhecido de cada capacidade. A sua inclusão nesta visão indica direção de produto, não prova de implementação.

O Core não impõe um modelo de dados único a todos os setores. É responsável pelas primitivas e serviços comuns; cada módulo é responsável pela semântica do seu domínio — tipos, campos, estados, validações e regras profissionais. Uma obra, auditoria HACCP, processo jurídico, vistoria, registo veterinário ou tratamento de dados pessoais continua a pertencer ao módulo correspondente. O Core não deve duplicar funcionalidades especializadas.

### 3.2. Espaço de trabalho e módulos

Uma conta de utilizador pode participar em vários espaços de trabalho. Cada espaço define o seu próprio contexto de organização, propriedade, colaboração, dados, módulos activos e permissões. O utilizador pode ter papéis diferentes em espaços diferentes e alternar entre eles; a selecção do espaço activo não concede, por si só, qualquer autorização.

Os dados e documentos de cada espaço devem permanecer isolados. A pertença a um espaço não concede acesso automático a outro, e convites ou acessos externos devem limitar-se aos recursos e operações expressamente autorizados. Um fiscal, consultor ou outro profissional independente pode, por exemplo, participar nos espaços de diferentes clientes com a mesma conta, sem misturar os respectivos dados.

A subscrição e os módulos contratados pertencem ao espaço de trabalho, não a cada utilizador convidado. Assim, um membro convidado utiliza os módulos que estejam activos no espaço e para os quais tenha permissões, sem ter de contratar individualmente esses módulos. Cada espaço pode reunir vários módulos activos. O Core agrega a visão transversal do espaço seleccionado, enquanto cada módulo mantém as suas estruturas, páginas, regras e processos próprios.

A activação de módulos e a gestão global da plataforma pertencem à Administração Global FKT. A administração de cada espaço limita-se aos membros, permissões e operações desse espaço. A possibilidade de uma conta participar em vários espaços é a direcção funcional pretendida; a cobertura técnica actual de gestão multi-workspace tem de ser validada antes de ser anunciada como capacidade integralmente disponível.

### 3.3. Percurso de trabalho comum

O percurso transversal que o produto procura suportar é:

1. **Organizar:** identificar o assunto e o respetivo contexto.
2. **Registar:** documentar acontecimentos, dados e informação relevante.
3. **Associar evidência:** ligar documentos, fotografias, medições e fontes aos registos.
4. **Analisar:** relacionar os elementos disponíveis e explicitar limitações.
5. **Decidir:** registar a decisão, o seu autor e os fundamentos.
6. **Acompanhar:** atribuir ações, responsáveis e prazos.
7. **Consultar:** recuperar o histórico e produzir informação de acompanhamento ou relatório.

Nem todos os módulos utilizam todas as etapas da mesma forma. A sequência e os conceitos concretos são definidos por cada domínio.

### 3.4. Organização flexível do trabalho no Core

O Core deve permitir relacionar, sem impor uma hierarquia rígida, quatro conceitos comuns:

- **Entidades e contactos:** pessoas e organizações com quem o espaço trabalha;
- **Projetos:** iniciativas ou conjuntos de trabalho com um objetivo identificável;
- **Assuntos/processos:** matérias concretas que exigem registo, acompanhamento ou decisão, podendo existir dentro ou fora de um projeto;
- **Tarefas:** ações atribuídas ou acompanhadas, que podem estar ligadas a uma entidade, projeto ou assunto.

Uma entidade pode estar ligada a vários projetos; um projeto pode envolver várias entidades e assuntos; um assunto pode existir sem projeto; e uma tarefa pode ser associada directamente ao contexto relevante. Documentos e evidências podem relacionar-se com mais do que um elemento, respeitando sempre as permissões. Os módulos continuam a definir os seus próprios objetos especializados e não devem ser forçados a caber nesta estrutura genérica.

## 4. Módulos

### FKT Works — fiscalização e acompanhamento de obras

Destina-se a fiscais de obra independentes e pequenas equipas técnicas. Organiza a informação da obra e liga o trabalho no terreno ao acompanhamento no escritório.

O âmbito do produto inclui obras e intervenientes, visitas, Diário de Obra, ocorrências, fotografias e documentos, análise, decisões, ações, orçamentos, medições, execução reportada e relatórios.

É essencial distinguir execução reportada pelo Empreiteiro, medição física e decisão do Fiscal. Estes registos não equivalem a faturação, certificação ou pagamento. O Works não pretende substituir um ERP nem o planeamento global da empreitada.

### FKT Inspect — segurança alimentar

Destina-se a estabelecimentos e profissionais que organizam e acompanham procedimentos de segurança alimentar.

O âmbito do produto inclui planos HACCP e respetivas versões, etapas, perigos, medidas de controlo, monitorização, higienização, receção de mercadorias, lotes, rastreabilidade, desvios, ações corretivas, auditorias e evidências.

Os limites e frequências dependem do estabelecimento, da avaliação de perigos e das fontes aplicáveis. O sistema apoia o registo e o acompanhamento; não substitui a avaliação de um profissional competente nem atua como entidade certificadora ou autoridade inspetiva.

### FKT Compliance — organização da conformidade

Destina-se inicialmente a micro e pequenas empresas portuguesas que precisam de organizar o trabalho de privacidade e proteção de dados.

O âmbito inicial centra-se no RGPD e na Lei n.º 58/2019. A cadeia funcional liga fontes normativas, obrigações, requisitos, controlos, evidências, avaliações humanas, lacunas, decisões, ações e verificações.

A aplicabilidade de um requisito e a avaliação da conformidade são decisões humanas, fundamentadas e rastreáveis. A ausência de evidência não significa conformidade. O módulo não promete certificação, garantia de cumprimento ou aconselhamento jurídico automático.

### FKT Perito — vistorias técnicas imobiliárias

Destina-se a profissionais independentes e pequenas empresas que realizam vistorias e inspeções técnicas a imóveis.

O fluxo central é:

**processo → imóvel → vistoria → observação → evidência → análise → conclusão/recomendação → relatório.**

O produto deve distinguir factos observados, evidências, hipóteses ainda não confirmadas, análise técnica, conclusões e recomendações. Uma hipótese não pode ser apresentada como facto nem uma sugestão automática como conclusão profissional.

### FKT Lex — organização de processos jurídicos

Destina-se a profissionais que precisam de estruturar informação de processos jurídicos. Organiza factos, intervenientes, documentos, fontes, prazos e relações entre elementos do processo.

A análise FIRAC apoia a estruturação do raciocínio — factos, questão, regra, aplicação e conclusão — mantendo visíveis as fontes e os fundamentos utilizados. Não substitui a decisão nem a responsabilidade do profissional jurídico e não constitui aconselhamento jurídico automático.

### FKT Vet — informação e operações veterinárias

Destina-se a profissionais e organizações que precisam de organizar informação de animais e acompanhar os respetivos registos e operações.

O módulo deve manter o histórico associado a cada animal e permitir organizar a informação relevante para o contexto de utilização. Os atos clínicos e as decisões médico-veterinárias permanecem sob responsabilidade dos profissionais competentes.

## 5. Experiência de utilização

A experiência deve ser coerente entre módulos sem apagar as diferenças entre eles.

- A entrada na plataforma deve conduzir o utilizador ao espaço de trabalho activo e ao Painel Hoje do Core, com acesso directo aos módulos activos e autorizados.
- A conta deve permitir alternar entre os espaços de trabalho a que o utilizador pertence, sem misturar dados ou permissões.
- A navegação deve apresentar apenas as operações permitidas ao perfil e ao contexto.
- A recolha de informação no terreno deve ser simples e adequada a dispositivos móveis, quando o módulo o exigir.
- Os formulários devem usar os conceitos próprios de cada domínio e evitar campos genéricos sem significado.
- O utilizador deve conseguir perceber o estado de um registo, quem é responsável e o que falta fazer.
- Os relatórios e exportações devem preservar contexto, autoria, fontes e limitações relevantes.

## 6. Administração, segurança e confiança

A plataforma distingue a administração global FKT da administração de cada espaço de trabalho.

A autorização deve ser aplicada no servidor e na base de dados, não apenas através de elementos escondidos na interface. O acesso a registos, documentos e evidências deve respeitar o espaço de trabalho, o módulo e o papel do utilizador.

O produto deve privilegiar:

- isolamento entre espaços de trabalho;
- permissões mínimas e explícitas;
- armazenamento privado de documentos e evidências;
- histórico de alterações e decisões relevantes;
- identificação de autoria e datas;
- proteção e minimização de dados pessoais;
- validação humana em decisões profissionais ou legais.

A inteligência artificial, quando exista, será apoio opcional à pesquisa, organização ou preparação de informação. Não deverá decidir autonomamente sobre conformidade, diagnóstico, responsabilidade ou conclusões profissionais.

## 7. Público e posicionamento

O FKT Core dirige-se a profissionais, equipas e PME que precisam de gerir clientes, projetos, assuntos, tarefas, documentos, prazos e informação operacional num único espaço de trabalho. Os módulos especializados dirigem-se a actividades em que a evidência, a fundamentação e a responsabilidade profissional são determinantes; o público varia por módulo.

O FKT posiciona-se como uma plataforma de gestão operacional e rastreabilidade: um Core utilizável por si e módulos especializados que o aprofundam. Não é um repositório genérico de ficheiros, um ERP contabilístico ou fiscal, nem um sistema que obriga todos os setores a trabalhar da mesma forma.

A sua utilidade deverá resultar da combinação de um Core coerente, módulos adequados a problemas concretos e relações claras entre registos, fontes, decisões e ações.

## 8. Limites do produto

O FKT organiza informação e apoia processos. Não substitui:

- a competência ou responsabilidade dos profissionais;
- aconselhamento jurídico, médico ou veterinário;
- autoridades inspetivas ou entidades certificadoras;
- a contabilidade e os sistemas de faturação certificada ou de pagamento; a emissão de documentos fiscais, quando disponibilizada, depende de integração com fornecedor certificado;
- prestadores qualificados de serviços de confiança, como assinatura eletrónica qualificada ou selo temporal;
- a validação das fontes, dos dados e das decisões por quem tem competência para o fazer.

A descrição funcional deste documento define a direção do produto. Não deve ser interpretada como prova de implementação, validação operacional ou disponibilidade comercial de cada funcionalidade.

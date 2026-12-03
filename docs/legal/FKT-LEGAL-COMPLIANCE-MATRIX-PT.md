# FKT — Matriz jurídica e de conformidade por módulo (Portugal)

**Versão:** 0.1 — 3 de dezembro de 2026  
**Estado:** matriz de trabalho para desenho do produto; carece de validação jurídica especializada antes de ser usada como parecer, garantia comercial ou declaração pública de conformidade.

## 1. Regras de leitura

Esta matriz distingue:

- **Obrigação legal do cliente/profissional:** a lei impõe o dever ao operador, entidade ou profissional.
- **Obrigação legal do FKT:** o próprio fornecedor fica abrangido pela norma no tratamento ou serviço que presta.
- **Requisito funcional de apoio:** o FKT deve permitir registar, controlar ou demonstrar o cumprimento, sem substituir o responsável legal.
- **Condicional:** depende da atividade, dimensão, tipo de dados, operação ou enquadramento concreto.
- **Voluntário/contratual:** não é obrigação geral por lei, mas pode ser exigido por contrato, concurso, cliente ou esquema de certificação.

**Princípio de produto:** uma obrigação do cliente não se transforma automaticamente numa obrigação de certificação do software. O FKT deve facilitar o cumprimento, preservar evidências e evitar induzir o utilizador em erro sobre quem responde legalmente.

## 2. Requisitos transversais — FKT Core

### 2.1 RGPD e Lei n.º 58/2019

O RGPD e a Lei n.º 58/2019 aplicam-se ao FKT sempre que este trate dados pessoais. O papel do FKT deve ser determinado por operação:

- **Subcontratante:** quando trata dados inseridos pelo cliente por instruções deste e para as finalidades do cliente. Exige contrato nos termos do artigo 28.º do RGPD.
- **Responsável pelo tratamento:** quando determina finalidades e meios de tratamentos próprios, por exemplo, gestão de contas, segurança da plataforma, faturação e contactos comerciais.
- **Responsabilidade conjunta:** só quando os factos concretos justificarem a determinação conjunta de finalidades e meios; não presumir.

Obrigações e consequências para o produto:

| Norma | Regra | Consequência para o FKT |
|---|---|---|
| RGPD, arts. 5.º e 6.º | Princípios e licitude do tratamento | Finalidade, minimização, fundamento jurídico e transparência por tratamento |
| RGPD, arts. 13.º e 14.º | Informação aos titulares | Apoiar informação e identificação dos responsáveis |
| RGPD, arts. 15.º–22.º | Direitos dos titulares, sujeitos aos limites legais | Exportação, retificação, restrição e eliminação controlada; não prometer apagamento incompatível com deveres de conservação |
| RGPD, art. 28.º | Contrato responsável/subcontratante | DPA, instruções, confidencialidade, subcontratantes ulteriores, assistência e devolução/eliminação |
| RGPD, art. 30.º | Registo das atividades de tratamento | Estrutura de registo; a exceção para organizações com menos de 250 trabalhadores não se aplica quando o tratamento não é ocasional, envolve risco ou inclui dados dos arts. 9.º/10.º |
| RGPD, art. 32.º | Segurança adequada ao risco | Controlo de acessos, isolamento por workspace, cifragem adequada, disponibilidade, recuperação e testes |
| RGPD, arts. 33.º–34.º | Notificação de violações de dados pessoais | Processo para detetar, avaliar, documentar e apoiar notificações; o responsável notifica a autoridade, em regra, até 72 horas quando aplicável; o subcontratante informa o responsável sem demora injustificada |
| RGPD, art. 35.º | AIPD/DPIA quando o tratamento for suscetível de elevado risco | Avaliação prévia quando os critérios legais se verificam; não exigir DPIA a todos os clientes |
| RGPD, art. 37.º | Designação de EPD/DPO em situações previstas | Campo e contactos apenas quando aplicável; não impor DPO a todos |
| Lei n.º 58/2019, art. 10.º | Confidencialidade das pessoas que intervêm no tratamento | Compromissos de confidencialidade e controlo de acessos para pessoal e prestadores |

**Registo de tratamentos:** não declarar que todas as microempresas estão sempre obrigadas a manter um registo do artigo 30.º. A exceção legal para menos de 250 trabalhadores tem condições cumulativas de enquadramento e é frequentemente inaplicável a tratamentos regulares ou de risco.

**DPIA:** não é uma obrigação automática de todos os módulos. A decisão depende da natureza, âmbito, contexto e finalidades do tratamento, dos critérios do artigo 35.º e das listas/ orientações da CNPD.

**Dados sensíveis:** não classificar automaticamente todos os dados de processos judiciais, imóveis ou registos veterinários como categorias especiais do artigo 9.º. A classificação depende do conteúdo concreto; dados relativos a condenações e infrações têm regime próprio no artigo 10.º.

### 2.2 NIS2 — Decreto-Lei n.º 125/2025

O Decreto-Lei n.º 125/2025 transpõe a Diretiva NIS2. O seu âmbito depende do tipo de entidade/serviço, dimensão, estabelecimento e critérios de qualificação previstos nos artigos 3.º a 8.º e anexos.

- Os prestadores de serviços de computação em nuvem constam do setor de infraestruturas digitais do anexo I.
- A lei define serviço de computação em nuvem por referência ao acesso remoto, a pedido, a recursos de computação partilháveis, moduláveis e adaptáveis.
- A regra geral para entidades privadas dos anexos I/II considera a dimensão de média empresa ou superior, sem prejuízo das exceções legais para entidades críticas, prestadores únicos e outros casos do artigo 3.º.
- Uma entidade abrangida pode ter de gerir riscos, incidentes, continuidade e segurança da cadeia de abastecimento.
- O simples facto de o FKT ser fornecedor de um cliente abrangido **não torna automaticamente o FKT uma entidade essencial/importante nem transfere para o FKT todas as obrigações NIS2 do cliente**. O cliente pode, porém, exigir controlos e evidências ao fornecedor por força da sua própria gestão de risco e do contrato.

**Decisão:** avaliar juridicamente se a entidade que comercializa o FKT se enquadra na definição legal de prestador de serviços de computação em nuvem e nos critérios de dimensão/territorialidade. Não anunciar «conformidade NIS2» sem essa análise.

### 2.3 Certificação de software de faturação — AT

O Decreto-Lei n.º 28/2019, em especial o artigo 4.º, e a Portaria n.º 363/2010, com as alterações aplicáveis, regulam a utilização e certificação de programas de faturação.

- Quando o FKT emitir faturas ou outros documentos fiscalmente relevantes através de programa informático, deve ser analisada a obrigação de certificação prévia pela AT.
- O artigo 4.º do Decreto-Lei n.º 28/2019 estabelece critérios alternativos, esclarecidos pela AT: volume de negócios superior a €50.000, utilização de programa informático de faturação ou obrigação/opção por contabilidade organizada. A situação concreta do sujeito passivo e o meio de emissão têm de ser verificados.
- O conceito de documento fiscalmente relevante pode abranger, além de faturas, documentos retificativos, recibos, documentos de transporte e outros documentos suscetíveis de serem apresentados ao cliente para conferência.
- O ATCUD e o código QR têm regras próprias. Não são, por si só, sinónimo de certificação; o QR é exigido nos documentos emitidos por programas certificados nos termos esclarecidos pela AT.

**Decisão de produto:** não desenvolver emissão fiscal própria no MVP. Usar integração com fornecedor de faturação certificado, ou manter a funcionalidade fora do FKT. Um orçamento comercial não é automaticamente uma fatura, mas a sua classificação depende do conteúdo e função do documento; validar antes de o tratar como documento fiscalmente irrelevante.

### 2.4 Normas ISO

| Norma | Natureza | Decisão |
|---|---|---|
| ISO/IEC 27001:2022 | Norma de sistema de gestão de segurança da informação; certificação é opção da organização | Objetivo de maturidade transversal, não pré-requisito legal geral |
| ISO/IEC 27701:2025 | Sistema de gestão da informação de privacidade; edição 2025 autónoma e certificável | Possível etapa posterior; não prova, por si só, conformidade integral com o RGPD |
| ISO 22000:2018 | Sistema de gestão de segurança alimentar; certificação voluntária | Referência para clientes do Inspect, não certificação do software |

A certificação só passa a ser exigível quando uma norma legal específica ou um contrato/concurso a imponha ao caso concreto.

## 3. Matriz por módulo

| Módulo | Obrigação principal do cliente/profissional | O que o FKT deve apoiar | O que não deve prometer |
|---|---|---|---|
| Works | Livro de obra e deveres técnicos no âmbito do RJUE, quando aplicáveis | Registos, autoria, datas, anexos, histórico e exportação | Que o diário FKT substitui o livro de obra oficial ou a PEPU |
| Lex | Sigilo profissional, RGPD e deveres processuais/deontológicos | Confidencialidade, segregação, permissões, histórico e gestão documental | Que todos os dados judiciais são categoria especial ou que ISO é legalmente obrigatória |
| Vet | Prescrição via PEMV; identificação/registo SIAC para cães, gatos e furões | Registo clínico e de tutores, identificadores, referências e evidências | Que o FKT substitui PEMV/SIAC ou que a integração é obrigatória para o software |
| Inspect | Procedimentos de higiene e HACCP aplicáveis ao operador alimentar | Plano, perigos, PCC quando aplicável, limites, monitorização, correções, verificação e registos | Que o FKT certifica HACCP ou substitui controlos oficiais |
| Perito | Regras da Lei n.º 153/2015 quando o serviço é prestado a entidades do sistema financeiro | Credenciais, seguro, independência, metodologia e relatório | Que todos os avaliadores imobiliários precisam de registo CMVM |
| Compliance | Obrigações RGPD e outras aplicáveis a cada cliente | Matriz de obrigações, riscos, controlos, evidências e revisão | Que a utilização do módulo equivale a certificação ou garante conformidade |

## 4. FKT Works — fiscalização de obras

### Enquadramento

O artigo 97.º do RJUE (Decreto-Lei n.º 555/99, na redação em vigor) determina que os factos relevantes relativos à execução de obras licenciadas, objeto de comunicação prévia ou isentas de controlo nos termos legais indicados sejam registados pelo diretor de obra no livro de obra. O livro deve ser conservado no local para consulta municipal. O artigo 97.º também esclarece que o livro não é elemento instrutório do pedido/comunicação nem deve ser remetido à câmara municipal no final da obra.

A Portaria n.º 1268/2008, na redação das Portarias n.os 71-C/2024 e 336/2026/1, especifica o modelo e registos. A redação de 2026 prevê registo periódico mensal do estado de execução pelo diretor de obra e, quando exista, pelo diretor de fiscalização. O dono da obra deve assegurar a conservação e integridade do livro durante a obra e por 10 anos após a conclusão.

A Portaria n.º 71-C/2024 prevê o livro de obra digital na Plataforma Eletrónica dos Procedimentos Urbanísticos (PEPU), com substituição do papel nas condições e a partir da disponibilização legalmente prevista.

### Implicações FKT

1. Manter a distinção entre **diário de fiscalização FKT**, registo de ocorrências, relatório de visita e **livro de obra**.
2. Não apresentar o diário FKT como substituto do livro de obra previsto no RJUE.
3. Guardar autoria, qualidade profissional, data, hora, contexto, anexos e histórico de alterações nos registos do FKT.
4. Se houver integração PEPU, exigir interface oficial documentada, autorização e validação jurídica/técnica; não presumir que existe API pública.
5. Não emitir documentos fiscais sem certificação AT aplicável.

## 5. FKT Lex — jurídico

### Enquadramento

O artigo 92.º do Estatuto da Ordem dos Advogados (Lei n.º 145/2015, na redação em vigor) estabelece o segredo profissional e abrange factos conhecidos no exercício da profissão, incluindo a extensão legal a colaboradores e outras pessoas que intervenham. A Lei n.º 58/2019, artigo 10.º, estabelece deveres de sigilo e confidencialidade para pessoas que intervenham em operações de tratamento.

O RGPD aplica-se aos dados pessoais tratados nos processos. A existência de dados de saúde, vida privada ou condenações/infrações deve ser analisada caso a caso; não se presume que todo o processo judicial contenha dados das categorias dos artigos 9.º ou 10.º.

### Implicações FKT

1. Permissões por workspace, processo e função; princípio do menor privilégio.
2. Registo de consulta, alteração, exportação e partilha de documentos.
3. Proteção de anexos, pesquisa e pré-visualizações; evitar exposição em logs, notificações ou suporte.
4. Exportação e eliminação sujeitas a instruções do cliente e a deveres legais de conservação.
5. Não exigir ISO 27001/27701 por lei geral nem anunciar certificação sem certificado válido.

## 6. FKT Vet — veterinário

### PEMV e medicamentos veterinários

A DGAV indica que, em Portugal, a emissão da receita médico-veterinária é efetuada através da Plataforma de Prescrição Eletrónica Médico-Veterinária (PEMV), em vigor desde 31 de janeiro de 2022. O Regulamento (UE) 2019/6, em especial o artigo 105.º, define requisitos da receita, incluindo identificação do animal/grupo, titular, médico veterinário, medicamento, forma, dose, quantidade, posologia e advertências aplicáveis. A DGAV admite receita manual em situações excecionais, com posterior preenchimento digital na PEMV.

**Implicação:** a obrigação respeita ao processo de prescrição e ao médico veterinário. Não foi demonstrada uma API pública ou autorização de integração do FKT. Até existir confirmação oficial, o FKT deve guardar referências e evidências, não afirmar que emite receitas válidas ou substitui a PEMV.

### SIAC

O Decreto-Lei n.º 82/2019 criou o SIAC para identificação de animais de companhia. A DGAV indica que cães, gatos e furões estão sujeitos a marcação por transponder e registo; o registo é da responsabilidade do médico veterinário, com regras e prazos específicos.

**Implicação:** o FKT pode guardar número de microchip, DIAC, titular e referência/estado de registo, mas não deve tratar a sua base de dados como substituta do SIAC. A integração depende de acesso autorizado e interface oficial.

## 7. FKT Inspect — segurança alimentar

O artigo 5.º do Regulamento (CE) n.º 852/2004 exige aos operadores das empresas do setor alimentar a criação, aplicação e manutenção de procedimentos permanentes baseados nos princípios HACCP. O n.º 2 enumera os sete princípios. O n.º 3 circunscreve a aplicação do n.º 1 às fases posteriores à produção primária e operações conexas do anexo I. O n.º 4 exige prova perante a autoridade, documentos atualizados e conservação adequada dos registos.

A flexibilidade depende da natureza e dimensão da empresa e do processo. As boas práticas de higiene podem, em determinados contextos, cumprir a função de controlo sem exigir PCC artificiais. O sistema HACCP não substitui os controlos oficiais.

### Implicações FKT

1. Permitir análise de perigos adaptada ao processo e ao estabelecimento.
2. Não forçar PCC quando a avaliação fundamentada conclui que não são aplicáveis.
3. Registar limites, monitorização, desvios, medidas corretivas, verificação e documentação de suporte.
4. Permitir revisão do plano quando há alterações a produtos, processos ou etapas.
5. Identificar claramente o operador como responsável pela segurança alimentar.
6. Não anunciar «certificação HACCP FKT». ISO 22000 é uma norma de sistema de gestão cuja certificação é voluntária, salvo exigência contratual/setorial específica.

## 8. FKT Perito — avaliações imobiliárias

A Lei n.º 153/2015 regula o acesso e exercício da atividade de perito avaliador de imóveis que presta serviços a entidades do sistema financeiro nacional (área bancária, mobiliária, seguradora/resseguradora e fundos de pensões). Para esse âmbito, exige registo na CMVM e seguro de responsabilidade civil profissional, com condições e capitais mínimos definidos na lei e regulamentação. O relatório deve cumprir o conteúdo e estrutura do anexo à lei.

### Implicações FKT

1. Não bloquear todos os utilizadores do módulo por falta de registo CMVM.
2. Configurar o tipo de avaliação e a entidade destinatária.
3. Quando o âmbito da Lei n.º 153/2015 se aplicar, registar número/estado do registo CMVM, seguro, seguradora, validade e evidência.
4. Apoiar declaração de independência/conflitos de interesse e os elementos do relatório legalmente exigidos.
5. EVS e outras normas profissionais devem ser tratadas como referenciais voluntários ou contratuais, salvo regra específica aplicável ao trabalho.

## 9. FKT Compliance — limites do produto

O módulo deve estruturar obrigações, riscos, controlos, responsáveis, evidências, não conformidades e revisões. Não certifica o cliente nem substitui aconselhamento jurídico, o EPD/DPO, auditoria independente ou autoridade competente.

**Limite F0 já aprovado:** a primeira fatia não inclui gestão de incidentes, pedidos de titulares, AIPD/DPIA nem portal multi-cliente. Esta limitação de produto não elimina as obrigações legais dos clientes. Até essas capacidades existirem e serem validadas, o FKT Compliance não deve ser anunciado como solução completa de RGPD.

## 10. Certificações e alegações comerciais

- Não afirmar que o FKT é «certificado RGPD»: o RGPD prevê mecanismos de certificação, mas não existe certificação genérica automática por implementar funcionalidades.
- ISO/IEC 27001 e ISO/IEC 27701 são opções de sistema de gestão; a certificação é uma decisão organizacional, salvo exigência contratual ou setorial concreta.
- ISO 22000 é uma certificação voluntária do sistema de gestão de segurança alimentar do operador, não do software Inspect.
- Não usar «conforme NIS2», «HACCP certificado», «PEMV integrado», «SIAC integrado» ou «livro de obra oficial» sem prova documental, autorização e testes aplicáveis.

## 11. Portas de implementação

1. Confirmar a entidade jurídica que comercializa o FKT e avaliar formalmente o âmbito NIS2.
2. Fechar o mapa de tratamentos FKT (responsável/subcontratante por operação), DPA, subcontratantes e transferências internacionais.
3. Validar o inventário de dados e a necessidade de DPIA por módulo/cliente; não criar uma DPIA universal.
4. Confirmar o modelo de faturação externa certificada e impedir emissão fiscal própria no MVP.
5. Manter Works diário e livro de obra legal como objetos distintos até existir integração PEPU documentada.
6. Confirmar com DGAV as condições de acesso técnico à PEMV e SIAC antes de desenvolver integrações.
7. Validar os modelos de relatórios Perito com a Lei n.º 153/2015 apenas nos casos abrangidos.
8. Validar templates e regras HACCP com técnico competente em segurança alimentar antes de os apresentar como modelo de conformidade.
9. Associar cada requisito a fonte, artigo, versão, data de revisão, responsável, funcionalidade, evidência e teste.
10. Exigir revisão jurídica/profissional antes de publicar conteúdos legais ou declarar conformidade.

## 12. Fontes oficiais e normativas

1. [Regulamento (UE) 2016/679 — RGPD (EUR-Lex)](https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=pt)
2. [Lei n.º 58/2019 (Diário da República)](https://diariodarepublica.pt/dr/detalhe/lei/58-2019-123815982)
3. [Decreto-Lei n.º 125/2025 — regime jurídico da cibersegurança (Diário da República)](https://diariodarepublica.pt/dr/detalhe/decreto-lei/125-2025-962603401)
4. [Decreto-Lei n.º 28/2019 — faturação e conservação de documentos (versão consolidada)](https://diariodarepublica.pt/dr/legislacao-consolidada/decreto-lei/2019-119662485)
5. [AT — Certificação de Software de Faturação](https://info.portaldasfinancas.gov.pt/pt/apoio_ao_contribuinte/Negocios/Faturacao/Regras_mecanismos_comunicacao/Certificacao_programas/Certificacao_software_faturacao/Paginas/default.aspx)
6. [AT — FAQ sobre critérios alternativos de certificação (DL n.º 28/2019)](https://info.portaldasfinancas.gov.pt/pt/apoio_ao_contribuinte/Negocios/Faturacao/Regras_de_faturacao/Documents/FAQ_DL28_2019_2019_10_01.pdf)\n7. [AT — FAQ sobre âmbito de aplicação do ATCUD](https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/questoes_frequentes/Pages/faqs-00594.aspx)
8. [RJUE — artigo 97.º, versão consolidada (Diário da República)](https://diariodarepublica.pt/dr/legislacao-consolidada/decreto-lei/1999-34567875-1130364875)
9. [Portaria n.º 1268/2008 — versão consolidada até 13-08-2026](https://diariodarepublica.pt/dr/legislacao-consolidada/portaria/2008-853890687)
10. [Portaria n.º 71-C/2024](https://diariodarepublica.pt/dr/detalhe/portaria/71-c-2024-853867973)
11. [Portaria n.º 336/2026/1](https://diariodarepublica.pt/dr/detalhe/portaria/336-2026-1156670558)
12. [DGAV — Receita Médico-Veterinária / PEMV](https://www.dgav.pt/medicamentos/conteudo/medicamentos-veterinarios/utilizacao-receita-medico-veterinaria-utilizacao-de-am-em-animais-aue/receita-medico-veterinaria/)
13. [Regulamento (UE) 2019/6 — medicamentos veterinários (EUR-Lex)](https://eur-lex.europa.eu/eli/reg/2019/6/oj?locale=pt)
14. [DGAV — SIAC, cães, gatos e furões](https://www.dgav.pt/animais/conteudo/animais-de-companhia/identificacao-registo-e-movimentacao-animal/caes-e-gatos/)
15. [DGAV — orientações HACCP / Regulamento 852/2004](https://www.dgav.pt/alimentos/conteudo/generos-alimenticios/iniciar-uma-empresa-alimentar/licenciamento/generos-alimenticios-de-origem-nao-animal/estabelecimentos-haccp-analise-dos-perigos-e-controlo-dos-pontos-criticos/)
16. [Regulamento (CE) n.º 852/2004 (EUR-Lex)](https://eur-lex.europa.eu/legal-content/PT/TXT/?uri=celex%3A32004R0852R%2801%29)
17. [Lei n.º 153/2015 — peritos avaliadores (Diário da República)](https://diariodarepublica.pt/dr/detalhe/lei/153-2015-70280712)
18. [Lei n.º 145/2015 — Estatuto da Ordem dos Advogados (Diário da República)](https://diariodarepublica.pt/dr/detalhe/lei/145-2015-70236273)
19. [Portaria n.º 124/2018 — seguro dos peritos avaliadores (Diário da República)](https://diariodarepublica.pt/dr/detalhe/portaria/124-2018-115226939)\n20. [ISO/IEC 27001:2022](https://www.iso.org/standard/27001)
21. [ISO/IEC 27701:2025](https://www.iso.org/standard/27701)
22. [ISO 22000:2018](https://www.iso.org/standard/22000)

---

**Nota de manutenção:** esta matriz deve ser revista sempre que uma fonte legal seja alterada, quando o FKT passe a emitir documentos fiscais ou quando seja confirmada uma integração com uma plataforma pública. A data da última revisão jurídica deve ser registada por requisito, não apenas no cabeçalho do documento.

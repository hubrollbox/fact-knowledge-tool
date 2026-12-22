# FKT Conformidade — FAQ de preparação

**Estado:** rascunho editorial interno. Não publicado no Centro de Conhecimento e não destinado a utilizadores finais.  
**Produto:** FKT Conformidade.  
**Âmbito de preparação:** RGPD (Regulamento (UE) 2016/679) e Lei n.º 58/2019, com foco inicial em PME portuguesas.  
**Estado do módulo:** implementação parcial na `main`: perfil organizacional e registo de actividades de tratamento com histórico e exportação CSV. A migração necessária não está confirmada como aplicada à Supabase remota. O catálogo normativo, controlos, avaliações, acções e evidências não estão demonstrados como fluxos completos; o módulo não está disponível para utilização geral nem autorizado para piloto com dados reais.

> Este documento descreve a intenção e os limites do produto. Não é aconselhamento jurídico, não interpreta situações concretas e não declara que uma organização cumpre a legislação.

## Perguntas e respostas propostas

### O que é o FKT Conformidade?

É o módulo do FKT destinado a apoiar a organização de informação relacionada com privacidade e protecção de dados. A implementação presente na `main` cobre, de forma parcial, o perfil organizacional e o registo de actividades de tratamento, com histórico de revisões e exportação CSV. O âmbito de produto é mais amplo, mas requisitos, controlos, evidências, avaliações e acções não devem ser apresentados como fluxos disponíveis enquanto não forem implementados e validados.

### A que organizações se destina?

O público inicial definido no Product Brief são micro, pequenas e médias empresas em Portugal e profissionais independentes de privacidade que apoiem uma organização de cada vez. Este público é uma hipótese de produto a validar; não significa que o módulo já esteja disponível ou que seja adequado a todas as organizações.

### Que legislação está no âmbito inicial?

A preparação inicial está limitada ao Regulamento (UE) 2016/679 (RGPD) e à Lei n.º 58/2019. NIS2, DORA, AI Act, ISO 27001, ISO 9001 e ESG não fazem parte do âmbito operacional inicial definido.

### O FKT Conformidade garante que a organização cumpre o RGPD?

Não. O FKT Conformidade não certifica, não emite selos de conformidade e não garante o cumprimento da lei. Pretende apoiar a organização e os profissionais responsáveis a estruturar informação, evidências, avaliações, decisões e acções. A responsabilidade pela avaliação e pelas decisões permanece nas pessoas e na organização.

### O módulo substitui um advogado, consultor de privacidade ou Encarregado de Protecção de Dados?

Não. O produto não foi definido como substituto de aconselhamento jurídico ou de profissionais com responsabilidades em matéria de protecção de dados. A interpretação e aplicação da lei a cada situação exigem apreciação competente.

### O sistema decide automaticamente se uma obrigação se aplica à organização?

Não. A aplicabilidade deve ser confirmada por pessoa autorizada, com fundamento e data registados. O sistema não deve presumir que todas as obrigações se aplicam a todas as organizações nem converter automaticamente uma excepção legal numa decisão.

### O que pretende organizar sobre as actividades de tratamento?

O âmbito previsto inclui um inventário de tratamentos e suporte ao registo das actividades de tratamento referido no artigo 30.º do RGPD. A estrutura proposta contempla, entre outros elementos, finalidades, categorias de titulares e dados, destinatários, transferências, prazos de conservação e medidas de segurança. A adequação e suficiência de cada registo têm de ser avaliadas no contexto da organização; preencher campos não prova, por si só, cumprimento do artigo 30.º.

### Qual é a diferença entre obrigação, controlo e evidência?

No modelo proposto, são elementos distintos:
- **Obrigação/requisito:** referência normativa ou requisito operacional que foi identificado.
- **Controlo:** prática ou medida definida pela organização para responder ao requisito.
- **Evidência:** documento, registo ou outra informação que suporta a avaliação do controlo.
- **Avaliação:** apreciação humana do estado, com fundamento, autoria e data.
- **Acção:** medida de acompanhamento definida para tratar uma lacuna ou necessidade identificada.

Uma evidência isolada não demonstra automaticamente que um requisito está cumprido.

### Que estados de avaliação estão previstos?

O Product Brief propõe os estados «por avaliar», «aplicável», «não aplicável» (com fundamento), «conforme», «parcialmente conforme», «não conforme» e «não verificado». São estados previstos para o desenho do produto, não funcionalidades actualmente disponíveis. «Não verificado» não deve ser confundido com «conforme».

### O módulo trata incidentes, pedidos dos titulares e avaliações de impacto?

Estes temas estão identificados no Product Brief como fase posterior ao núcleo inicial: gestão de incidentes de dados pessoais, pedidos dos titulares e avaliações de impacto sobre a protecção de dados (AIPD). Não devem ser anunciados como funcionalidades disponíveis no MVP inicial.

### O FKT Conformidade acompanha automaticamente alterações à legislação?

Não. A monitorização legislativa automática e a interpretação legal autónoma estão expressamente fora do âmbito inicial. O conteúdo normativo deverá identificar a fonte oficial, a versão temporal e o estado de validação, e ser revisto por profissional qualificado antes de integrar a biblioteca normativa do produto.

### A inteligência artificial pode declarar uma organização conforme ou decidir se deve notificar um incidente?

Não. A IA poderá, se vier a ser implementada, apoiar tarefas como resumir, classificar ou sugerir relações. Não deve decidir a aplicabilidade, a conformidade, a notificação ou a licitude.

### O FKT Conformidade já está disponível?

Não. Encontra-se em preparação documental e técnica. Não existe autorização para activação de utilizadores finais nem confirmação de um MVP funcional publicado. A presença de documentação ou de código futuro não equivale a disponibilidade.

## Fontes oficiais de referência

As fontes abaixo são pontos de partida para revisão. Antes de qualquer conteúdo normativo ser incorporado no produto, é necessário confirmar a versão aplicável, vigência, alterações e orientações relevantes.

- [Regulamento (UE) 2016/679 — RGPD, EUR-Lex](https://eur-lex.europa.eu/eli/reg/2016/679/oj)
- [Lei n.º 58/2019, Diário da República](https://diariodarepublica.pt/dr/detalhe/lei/58-2019-123815982)
- [Comissão Nacional de Protecção de Dados (CNPD)](https://www.cnpd.pt/)
- [European Data Protection Board (EDPB)](https://www.edpb.europa.eu/)

## Condições para eventual publicação

Antes de publicar qualquer resposta no Centro de Conhecimento:

1. Confirmar que o estado do produto continua correcto.
2. Rever o conteúdo jurídico com profissional qualificado e validar as fontes oficiais e respectivas versões.
3. Distinguir claramente legislação, orientação de autoridade, interpretação profissional e política interna.
4. Não transformar respostas de âmbito do produto em aconselhamento jurídico para casos concretos.
5. Só publicar instruções operacionais depois de os fluxos correspondentes estarem implementados, publicados e testados com os perfis e permissões relevantes.
6. Obter validação do Administrador Global antes da publicação.


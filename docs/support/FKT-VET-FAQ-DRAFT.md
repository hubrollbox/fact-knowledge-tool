# FKT Vet — FAQ de preparação

**Estado:** rascunho interno. Não publicar as novas respostas operacionais antes de a alteração estar integrada, publicada e validada com uma sessão autenticada.

## Alterações em preparação

O código desta alteração permite:
- editar um registo clínico existente;
- indicar o estado do acompanhamento como pendente, concluído ou cancelado;
- guardar a data em que o acompanhamento foi concluído;
- preservar a data prevista original quando o acompanhamento passa a concluído;
- apresentar na agenda e no dashboard os cuidados vencidos e os próximos 30 dias, excluindo os acompanhamentos concluídos ou cancelados.

Isto ainda não comprova disponibilidade na aplicação publicada.

## Perguntas e respostas propostas

### Como edito um registo clínico?
Na ficha do animal, abra «Historial clínico» e utilize o botão de edição do registo. Pode corrigir o tipo, descrição, datas, produto, veterinário e custo. A edição exige permissão de escrita.

### Como assinalo um acompanhamento como concluído?
Na edição do registo clínico, altere «Estado do acompanhamento» para «Concluído» e indique a data de conclusão. A data prevista originalmente fica preservada para consulta; o acompanhamento deixa de aparecer na lista de pendentes.

### Onde vejo cuidados vencidos?
O dashboard e a «Agenda diária» apresentam uma secção de cuidados vencidos. A data prevista é comparada com a data local do dispositivo. A aplicação não determina quais os cuidados clinicamente necessários.

### Onde vejo os próximos cuidados?
O dashboard apresenta cuidados pendentes vencidos ou previstos nos próximos 30 dias. A agenda distingue os vencidos dos próximos e destaca os previstos para os sete dias seguintes.

### Posso cancelar um acompanhamento?
Sim. Na edição do registo, seleccione «Cancelado». O registo continua no historial, mas deixa de aparecer nos alertas de acompanhamento pendente.

## Limitações ainda existentes

- Anexos documentais privados associados a registos clínicos ainda não estão implementados.
- Não existem filtros do historial por tipo e período.
- Não existe um registo estruturado de peso ou outras medições.
- O fuso horário do workspace ainda não está configurado/validado; a data usada nos alertas é a data local do dispositivo.
- Não há validação E2E autenticada em desktop e telemóvel.

Não apresentar estas limitações como funcionalidades disponíveis.

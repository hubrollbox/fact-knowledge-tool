# FAQ FKT Core — propostas de actualização

**Data:** 02-01-2027  
**Estado:** rascunho editorial; não publicado.  
**Critério:** respostas baseadas nos percursos implementados na `main`. A publicação exige validação na versão disponibilizada e aprovação do Administrador Global.

## Tarefas e projectos

### Posso associar uma tarefa a mais do que um projecto?

Sim. A associação é opcional: uma tarefa pode ficar sem projecto ou ser associada a um ou vários projectos. Um projecto também pode reunir várias tarefas.

Ao criar uma tarefa, seleccione os projectos no campo «Projectos associados (opcional)». Para alterar uma tarefa existente, escolha «Associar projectos», ajuste a selecção e guarde as associações. Esta relação não substitui a associação da tarefa a um assunto.

O resumo de projectos no painel Hoje apresenta as tarefas associadas por estado: por concluir, atrasadas e concluídas.

## FKT Escritório

### A aplicação FKT Escritório abre o site público?

Não. A aplicação desktop abre directamente no ecrã de início de sessão. As páginas institucionais, informação comercial e conteúdos públicos continuam disponíveis no site FKT.

## Acesso e condições comerciais

### Qual é a diferença entre «FKT Portal» e «Entrar na Plataforma FKT»?

A página de acesso apresenta as duas opções. O FKT Portal destina-se a pessoas externas convidadas por uma organização; a Plataforma FKT destina-se aos utilizadores que trabalham directamente nessa organização. Ambas usam a mesma identidade e autenticação FKT, mas encaminham para contextos diferentes. A escolha não concede permissões nem substitui a validação do convite, da membership e dos acessos no servidor.

### O FKT Core exige uma subscrição?

Não. O FKT Core é gratuito e não existe uma subscrição paga apenas para aceder à plataforma. Os módulos especializados são contratados individualmente, de acordo com os preços e condições apresentados antes de qualquer contratação. A regra de inactividade consta dos Termos e Condições.

### Como são calculados os preços dos módulos?

Os preços Solo e Pro aplicam-se a cada módulo. Existem descontos por acumulação de módulos e uma opção de pagamento anual; os descontos não são acumuláveis e aplica-se apenas o mais vantajoso. O FKT Frotas tem uma componente base acrescida de um valor por viatura, ainda por definir. Consulte a página «Preços» para os valores e condições em vigor. Não existe checkout nem cobrança automática disponível nesta versão.

## FKT Portal — acesso externo

### O que é o FKT Portal?

O FKT Portal é a experiência transversal de acesso externo do FKT. Existe um portal por organização e uma identidade externa comum. Não cria workspace nem membership interna; o acesso a recursos depende de concessões específicas dos módulos, validadas no servidor.

### Quem deve utilizar o FKT Portal?

O Portal destina-se a pessoas externas à organização que concede o acesso, como motoristas externos. Colaboradores/membros internos utilizam o FKT Escritório ou o FKT Campo com o seu perfil interno. A mesma identidade pode ser externa numa organização e interna noutra.

### Como aceito um convite?

A pessoa abre a ligação de utilização única, inicia sessão ou cria uma conta com o endereço convidado, confirma o email e aceita o convite. A aceitação cria a relação externa, mas não atribui automaticamente uma viatura ou acesso geral à organização.

### O que pode fazer um motorista no Portal?

Com uma concessão activa para uma afectação, pode consultar a viatura atribuída, comunicar ocorrências e acompanhar respostas, consultar tarefas publicadas e confirmar recepção, responder a checklists, consultar instruções e notificações. Não acede à frota geral, contratos, Tesouraria, dados económicos ou registos de outros motoristas.

### O motorista pode carregar fotografias ou documentos?

Ainda não. Fotografias/evidências e documentos do Cofre não estão disponíveis no Portal enquanto os controlos antimalware transversais não estiverem concluídos.

### O FKT Portal já está disponível para utilização geral?

Ainda não. O Portal está em preparação para disponibilização controlada. A implementação no repositório não significa que as migrations estejam aplicadas na Supabase oficial nem que o percurso tenha sido validado com contas reais. Não utilizar com dados reais até ser anunciada a sua disponibilização.

### Como é retirado o acesso?

O titular pode revogar a relação externa com motivo. A revogação invalida os acessos e concessões dessa organização; o histórico é preservado. Uma relação nova não recupera automaticamente concessões Fleet anteriores.

**Estado de publicação:** as respostas públicas estão preparadas na migration `20261230300000_fkt_portal_public_faq.sql`, com teste pgTAP correspondente. A migration ainda não foi aplicada à Supabase oficial. Não marcar as respostas como publicadas na base de dados nem actualizar `reviewed_at` antes da aplicação e validação efectiva.

## Condições de publicação

- Confirmar os percursos na versão efectivamente publicada.
- Confirmar a redacção e os nomes dos controlos na interface.
- Só depois inserir/publicar as respostas na base de FAQ através da área de Administração Global.
- Não marcar como revista nem preencher `reviewed_at` antes dessa validação.

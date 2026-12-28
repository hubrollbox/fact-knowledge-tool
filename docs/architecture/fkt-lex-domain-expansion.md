# FKT Lex — expansão do domínio jurídico

**Decisão de produto:** 28/12/2026  
**Estado:** proposta de domínio para orientar implementação; não altera o esquema nem prova capacidades funcionais.

## 1. Objectivo

Evoluir o FKT Lex de uma experiência centrada em processos judiciais para uma plataforma de gestão de conhecimento e evidência jurídica que sirva empresas/departamentos jurídicos, consultores e profissionais de advocacia.

O princípio central é a rastreabilidade:

`Entidade → Dossier → Factos/Obrigações → Evidências → Análise → Fundamentação → Decisão/Acção`

O FKT Lex não pretende ser um ERP jurídico completo. Deve organizar informação, relações e prova de trabalho, reutilizando serviços transversais do FKT Core.

## 2. Unidade central: dossier jurídico

O conceito de produto é **dossier jurídico**, não apenas processo judicial.

Tipos de dossier a suportar progressivamente:
- Processo judicial ou administrativo.
- Contrato e ciclo de vida contratual.
- Parecer ou consulta jurídica.
- Investigação interna ou averiguação.
- Due diligence.
- Matéria de conformidade/regulatória.
- Outro assunto jurídico configurável.

A tabela existente `juridico_processos` é a âncora actual e deve manter compatibilidade. Não renomear a tabela nem fazer migração estrutural apenas para alterar nomenclatura. A generalização do campo `tipo`, dos metadados e dos fluxos deve ser desenhada com constraints, validação e migração explícitas.

Os campos específicos de processo judicial (por exemplo, tribunal e número de processo) devem continuar opcionais e só ser apresentados quando aplicáveis ao tipo de dossier.

## 3. Entidades e relações

### 3.1 Identidade transversal

- `core_entities` é o cadastro transversal existente para pessoas e organizações no workspace.
- `juridico_clientes` é uma extensão jurídica existente, também por workspace, com dados de relacionamento jurídico.
- Avaliar a ligação de `juridico_clientes` a `core_entities` por FK composta (`id`, `workspace_id`) e definir quais campos são identidade canónica e quais são atributos específicos da relação jurídica.
- Não criar um segundo cadastro independente de pessoas/organizações.
- `juridico_partes` continua a representar a participação concreta e o papel de uma entidade em cada dossier.
- Uma entidade pode estar associada a vários dossiers e assumir papéis diferentes em cada um.

A pesquisa de potenciais conflitos continua limitada ao workspace e é um sinal para revisão humana. Não há pesquisa entre workspaces nem decisão automática de conflito.

### 3.2 Dossier e coordenação Core

- O dossier jurídico mantém as suas próprias relações de domínio e evidência.
- `core_subjects` pode representar a coordenação transversal de um assunto e ligar-se a entidades, projectos e tarefas.
- `core_subjects` não substitui `juridico_processos`; a eventual relação dossier ↔ assunto Core deve ser explícita, opcional e com integridade de workspace.
- `core_projects` só deve ser usado quando existir um projecto de trabalho real; não transformar todos os dossiers em projectos.

### 3.3 Conhecimento e evidência

Manter como entidades jurídicas próprias:
- Factos, com estado de validação e proveniência.
- Questões jurídicas.
- Fontes/regras, com jurisdição, versão, data e origem.
- Aplicações/raciocínios por questão.
- Conclusões versionadas e sujeitas a revisão humana.
- Documentos e evidências, ligados a factos, questões e actos.
- Actos, diligências e prazos, com origem e confirmação humana.

Não misturar factos, alegações, inferências, argumentos, fontes e conclusões.

### 3.4 Contratos e obrigações

Capacidade futura a modelar:
- Contrato e contraparte(s).
- Tipo, referência, estado e datas relevantes.
- Versões e documentos contratuais.
- Cláusulas/obrigações relevantes, responsável e evidência de cumprimento.
- Renovações, avisos prévios, alterações e eventos.
- Relações com dossiers, entidades, tarefas e movimentos financeiros.

O contrato não é apenas um ficheiro no Cofre. O ficheiro é evidência; o contrato estruturado é o registo de obrigações, partes, vigência e alterações.

### 3.5 Honorários, tempo e despesas

- Reutilizar `finance_items`, `finance_transactions`, contas e alocações para os movimentos financeiros autorizados.
- A Tesouraria Core não equivale, por si só, a gestão de honorários, avenças, tempos de trabalho ou emissão de facturas.
- Eventual gestão de honorários deve manter tarifários, registo de tempo, regras de avença e despesas como dados operacionais do domínio, ligados à Tesouraria por referências tipadas.
- Não criar um ledger paralelo nem anunciar facturação certificada/contabilidade oficial.
- Não iniciar esta implementação antes de validar o modelo de dados, as permissões e o enquadramento fiscal aplicável.

## 4. Serviços Core a reutilizar

| Serviço | Regra de integração |
|---|---|
| Identidade e workspaces | Reutilizar; nunca criar identidade paralela |
| `core_entities` | Cadastro mestre de pessoas/organizações |
| Cofre | Destino transversal pretendido para documentos; integração Lex ainda por desenhar |
| Tarefas e alertas | Reutilizar; relacionar com o dossier sem duplicar tarefas |
| Auditoria | Reutilizar o mecanismo Core quando cobre a necessidade; complementar apenas com eventos jurídicos de domínio |
| Tesouraria | Reutilizar para movimentos e liquidações; não confundir com gestão de honorários |
| `core_subjects` | Coordenação transversal opcional, sem substituir dossier |

## 5. Auditoria e proveniência

O histórico de actividade funcional do Core, usado para inactividade da conta, não é um trilho de auditoria de alterações de negócio.

Já existem trilhos específicos para actos processuais e conclusões. Para factos, questões, fontes e aplicações, o estado actual não demonstra um histórico de alterações equivalente.

Antes de implementar auditoria adicional, definir um contrato único:
- Evento append-only.
- Workspace, tipo de entidade e identificador do registo.
- Actor e timestamp do servidor.
- Operação e motivo quando aplicável.
- Valores anteriores/novos ou snapshot com minimização de dados.
- Retenção e controlo de acesso.
- Testes de imutabilidade, isolamento e permissões.

Evitar criar tabelas de eventos independentes por entidade se um mecanismo comum, seguro e tipado puder cobrir os casos sem perder semântica.

## 6. Segurança, privacidade e validação

- Isolamento por workspace com RLS e constraints compostas.
- Autorização no servidor/BD; ocultar elementos na interface não é controlo de acesso.
- Storage privado e acesso autenticado; sem URLs públicas permanentes.
- Minimização de dados pessoais e segregação de informação sensível.
- Acesso externo/portal só com modelo explícito de concessão, expiração e revogação.
- IA pode apoiar extracção, classificação e síntese, mas não validar factos, fontes, prazos ou conclusões.
- Cálculo de prazos legais só após regras versionadas, fontes oficiais, calendários, testes de casos-limite e validação jurídica especializada.

## 7. Sequência de implementação

1. Reconciliar a experiência funcional actual e os gates de acesso.
2. Definir o contrato de dossier generalizado e a taxonomia de tipos.
3. Definir a ligação entre `core_entities`, `juridico_clientes` e `juridico_partes`.
4. Definir a relação opcional com `core_subjects`.
5. Consolidar a auditoria de domínio.
6. Só depois abrir implementação de contratos/obrigações e de gestão de honorários/tempo.
7. Avaliar IA, fontes jurídicas, Word/Outlook, portal e CITIUS por casos de uso, viabilidade e custo.

## 8. Fora do âmbito desta decisão

- Não alterar agora o esquema Supabase nem aplicar migrações remotas.
- Não renomear tabelas existentes apenas por terminologia.
- Não substituir o dossier jurídico por `core_subjects`.
- Não duplicar cadastro de entidades, Cofre, tarefas, auditoria ou Tesouraria.
- Não implementar um ERP jurídico, facturação certificada ou aconselhamento jurídico automático.
- Não contratar serviços pagos nem activar integrações externas sem análise e autorização.

## 9. Estado

Esta nota formaliza a direcção de domínio para a issue #1123. As propostas de relação e expansão são decisões de desenho a validar antes de qualquer migração. Não representam funcionalidades já implementadas.

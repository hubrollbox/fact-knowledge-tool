# FKT Lex — definição de produto e âmbito do MVP

**Finalidade:** consolidar o âmbito funcional do FKT Lex e estabelecer limites claros para produto, documentação e suporte.  
**Público:** empresas e departamentos jurídicos, consultores e profissionais que trabalham com informação/evidência jurídica, advogados e sociedades de advogados.  
**Estado editorial:** âmbito do MVP definido; elegível para activação de piloto por workspace, com aprovação do Administrador Global. A disponibilidade de cada percurso depende de validação funcional autenticada.

## 1. Posicionamento

O FKT Lex é uma plataforma de gestão de conhecimento e evidência jurídica. Organiza dossiers jurídicos e relaciona entidades, intervenientes, factos, documentos/evidências, fontes, questões, diligências, análises e decisões.

O produto não é um ERP jurídico tradicional nem se limita à gestão administrativa de escritórios. Serve contextos de advocacia, departamentos jurídicos empresariais, consultoria e outras actividades que exijam organização e fundamentação de informação jurídica.

A cadeia de trabalho é:

**dossier → intervenientes/clientes → factos e evidências → questão jurídica → fontes/normas → aplicação → conclusão → diligências e relatório.**

O Lex é um instrumento de organização e apoio à análise. Não substitui o profissional habilitado nem toma decisões jurídicas autónomas.

## 1.1 Direcção de produto aprovada — 28/12/2026

O âmbito estratégico futuro abrange, além de processos judiciais, outros assuntos jurídicos que necessitem de organização e rastreabilidade, por exemplo contratos, pareceres, consultas, investigações internas, due diligence e matérias de conformidade.

Esta ampliação é uma direcção de produto, não uma declaração de que esses fluxos já estão implementados. O MVP funcional continua sujeito aos pontos enumerados na secção 2 e aos respectivos critérios de validação.

A unidade conceptual passa a ser o **dossier jurídico**. A tabela actual `juridico_processos` mantém-se como estrutura existente e compatível; não será renomeada nem alterada apenas por razões terminológicas. A generalização do tipo de dossier e dos respectivos metadados exige desenho e migração próprios, após reconciliação do modelo.

Princípios de integração:
- Reutilizar `core_entities` como cadastro transversal de pessoas e organizações, avaliando a ligação à extensão jurídica `juridico_clientes`; não manter dois registos mestres independentes.
- `juridico_partes` continua a representar o papel concreto de uma entidade num dossier.
- `core_subjects` pode apoiar coordenação transversal, mas não substitui o dossier jurídico nem a sua evidência.
- Reutilizar tarefas, permissões, auditoria, Cofre e Tesouraria Core quando a integração estiver tecnicamente demonstrada; não duplicar serviços.
- A actual implementação documental Lex usa metadados jurídicos e armazenamento privado próprio. A eventual migração/integração com o Cofre exige desenho de compatibilidade e não pode presumir que já existe.

## 2. Âmbito do MVP

1. **Dossier de processo:** identificação, assunto, intervenientes, estado e histórico.
2. **Factos relacionados:** registo de factos com origem e data e associação ao processo e aos documentos/evidências relevantes (issue #69).
3. **Análise FIRAC por questão:** Factos, Issue (questão), Rule (regra), Application (aplicação) e Conclusion (conclusão), mantendo explícitos os elementos considerados.
4. **Prazos e diligências:** registo de datas pelo utilizador, alertas de proximidade/atraso e integração das pendências elegíveis no Painel Hoje do Core. Os alertas usam a data registada; não são um motor de cálculo de prazos legais.
5. **Documentos privados:** documentos associados ao dossier, armazenamento privado e acesso através de ligações assinadas, sujeito às permissões aplicáveis.
6. **Clientes e verificação de conflitos (issue #231):** cadastro reutilizável por workspace, associação às partes processuais e pesquisa de potenciais correspondências no mesmo workspace. A pesquisa deve registar o termo, autor, data e resultado mínimo necessário para auditoria.
7. **Cronologia:** apresentação cronológica de factos e diligências relevantes, com possibilidade de consulta e exportação no contexto do dossier.
8. **Relatório do dossier:** relatório de trabalho imprimível/guardável em PDF, reunindo análise FIRAC e cronologia.

## 3. Regras para clientes e verificação de conflitos

- O cadastro é limitado ao workspace; não existe CRM transversal.
- Os registos de clientes não devem substituir as partes processuais. A parte representa a participação concreta no processo e pode, quando aplicável, referenciar um cliente reutilizável.
- A pesquisa limita-se aos registos acessíveis no próprio workspace.
- Correspondências exactas ou potenciais são sinais para análise humana, não decisões automáticas de conflito.
- Não existe pesquisa externa, cruzamento entre workspaces ou decisão automática sobre aceitação de mandato.
- A auditoria da pesquisa deve minimizar dados pessoais e respeitar o controlo de acesso por workspace.
- A tabela legada de clientes de outras áreas não deve ser reutilizada sem confirmação do modelo, das relações e das políticas RLS.

## 4. FIRAC, conclusões e histórico

A análise é organizada por questão jurídica. A estrutura FIRAC não valida a qualidade ou actualidade das fontes e não determina automaticamente a interpretação aplicável.

As conclusões seguem o modelo de versões e histórico definido pelo módulo: alterações substantivas devem preservar a versão anterior e produzir uma nova versão, sem sobrescrita silenciosa. O histórico de transições e os snapshots de contexto são conceitos distintos. Não anunciar snapshots históricos como disponíveis sem confirmar a migração correspondente na base de dados e validar o percurso na aplicação publicada.

## 5. Prazos: limites obrigatórios

- O utilizador é responsável por introduzir e confirmar a data relevante.
- Os alertas representam proximidade ou atraso face à data registada.
- O sistema não calcula automaticamente prazos processuais nem interpreta regras de contagem, suspensões, interrupções, feriados ou férias judiciais.
- A integração no Painel Hoje não substitui a consulta do processo e do calendário aplicável.
- O suporte não deve confirmar que um prazo legal está correcto.

## 6. Segurança e privacidade

- Isolamento por workspace e aplicação de RLS no servidor.
- Documentos em armazenamento privado; não usar URLs públicas permanentes.
- Ligações assinadas são temporárias e não devem ser tratadas como autorização para redistribuição.
- Minimização de dados pessoais no cadastro e no registo de pesquisas.
- A pesquisa de conflitos não deve expor dados de outro workspace.
- Não introduzir nomes, NIF, documentos ou informação confidencial real em ambientes de teste sem autorização e fundamento adequados.

## 7. Fora do âmbito

- Aconselhamento jurídico automático ou geração de pareceres sem revisão humana.
- Pesquisa de conflitos em bases de dados externas ou entre workspaces.
- Decisão automática de existência de conflito ou aceitação/recusa de mandato.
- Cálculo ou validação automática de prazos legais.
- Assinatura electrónica qualificada, certificação de documentos ou submissão a tribunais.
- ERP jurídico, contabilidade oficial ou emissão de facturação certificada. Gestão de honorários, avenças, registo de tempo e despesas é expansão futura, a integrar com a Tesouraria Core, e não faz parte do MVP actual.
- Garantia de actualidade, validade ou aplicabilidade das fontes jurídicas.

## 8. Critérios de validação antes de disponibilizar

- Confirmar dossier, partes, factos, questões FIRAC, fontes, conclusões, diligências e cronologia com perfis autorizados.
- Confirmar que os documentos são privados e que ligações assinadas respeitam permissões e expiração.
- Testar cadastro e pesquisa de conflitos com correspondência exacta, parcial e sem correspondência.
- Confirmar registo de auditoria e ausência de fuga entre workspaces.
- Testar a integração de prazos no Painel Hoje sem duplicar tarefas.
- Confirmar relatório imprimível/PDF e conteúdo incluído.
- Validar a migração de clientes/conflitos na base de dados de teste e, separadamente, a sua aplicação controlada em produção.
- Executar typecheck, lint e testes completos; deployment READY não substitui estas verificações.
- Validar a experiência autenticada com pelo menos os perfis de leitura e escrita.

## 9. Estado e comunicação

A existência de código, migração, PR ou preview não significa que o módulo esteja disponível em produção. A comunicação pública deve distinguir:
- âmbito funcional definido;
- código integrado;
- migração aplicada;
- deployment publicado;
- percurso autenticado validado;
- módulo activado para o workspace.

O módulo pode ser activado por workspace para piloto controlado. A activação não dispensa validação autenticada dos percursos, perfis e permissões; não publicar instruções operacionais para funcionalidades ainda não validadas.

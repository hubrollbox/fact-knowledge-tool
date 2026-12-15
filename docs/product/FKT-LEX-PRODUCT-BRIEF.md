# FKT Lex — definição de produto e âmbito do MVP

**Finalidade:** consolidar o âmbito funcional do FKT Lex e estabelecer limites claros para produto, documentação e suporte.  
**Público:** advogados, juristas e profissionais que organizam processos e análise jurídica.  
**Estado editorial:** âmbito do MVP definido; elegível para activação de piloto por workspace, com aprovação do Administrador Global. A disponibilidade de cada percurso depende de validação funcional autenticada.

## 1. Posicionamento

O FKT Lex organiza dossiers jurídicos e mantém relacionadas as partes, os factos, os documentos, as fontes, as questões, as diligências e as conclusões.

A cadeia de trabalho é:

**dossier → intervenientes/clientes → factos e evidências → questão jurídica → fontes/normas → aplicação → conclusão → diligências e relatório.**

O Lex é um instrumento de organização e apoio à análise. Não substitui o profissional habilitado nem toma decisões jurídicas autónomas.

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
- CRM comercial completo, facturação ou gestão financeira de clientes.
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

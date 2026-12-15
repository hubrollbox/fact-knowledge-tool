# FKT Lex — rascunho editorial para Ajuda e Suporte

**Estado:** conteúdo editorial para Ajuda e Suporte. O acesso ao módulo é solicitado por workspace e depende de aprovação do Administrador Global. Não publicar instruções operacionais para percursos ainda não validados.

## O que é o FKT Lex?

O FKT Lex organiza dossiers jurídicos, intervenientes, factos, documentos, fontes, questões, prazos e diligências. Apoia a estruturação da análise e a preparação de relatórios de trabalho. Não substitui aconselhamento jurídico nem a responsabilidade do profissional habilitado.

## O que é FIRAC?

FIRAC organiza a análise em Factos, Issue (questão), Rule (regra), Application (aplicação) e Conclusion (conclusão). É uma estrutura de trabalho; não valida automaticamente fontes, interpretações ou conclusões.

## O Lex permite manter um cadastro reutilizável de clientes?

O âmbito do MVP inclui um cadastro reutilizável limitado ao workspace e a possibilidade de associar um cliente à parte correspondente num processo. O cadastro não é um CRM geral e não é partilhado entre workspaces.

## Como funciona a verificação de conflitos?

A pesquisa procura potenciais correspondências nos registos do próprio workspace e mantém um registo de auditoria da consulta. Os resultados destinam-se a apreciação humana. Uma correspondência não prova, por si só, a existência de conflito; a ausência de correspondência também não garante que não exista conflito.

## A pesquisa consulta bases externas ou outros workspaces?

Não. O âmbito definido limita a pesquisa aos dados do workspace. Não existe pesquisa externa nem cruzamento de dados entre workspaces.

## Os factos podem ser associados a documentos?

O modelo funcional relaciona factos com a respectiva origem, data e documentos/evidências relevantes. A associação deve preservar o contexto do processo e as permissões de acesso.

## Os documentos do dossier são públicos?

Não. O âmbito contempla armazenamento privado e acesso temporário por ligações assinadas. O acesso continua sujeito às permissões do workspace. Não partilhe ligações nem documentos com pessoas não autorizadas.

## O Lex calcula prazos processuais?

Não. O utilizador regista e confirma as datas. Os alertas indicam proximidade ou atraso relativamente à data introduzida; não calculam prazos legais, suspensões, interrupções, feriados ou férias judiciais. Confirme sempre o prazo nas fontes oficiais e com o profissional responsável.

## O que aparece na cronologia?

O âmbito funcional reúne factos e diligências do dossier numa sequência temporal. A cronologia é uma vista de organização e não substitui o histórico completo nem os documentos originais.

## Posso exportar o dossier?

O âmbito do MVP inclui um relatório de trabalho imprimível/guardável em PDF, com análise FIRAC e cronologia. Não equivale a documento certificado nem a assinatura electrónica.

## O FKT Lex presta aconselhamento jurídico?

Não. O módulo organiza informação e apoia a estruturação da análise. A interpretação, as decisões, a verificação de prazos e a responsabilidade profissional permanecem no utilizador habilitado.

## O FKT Lex já está disponível?

O FKT Lex pode ser solicitado para activação por workspace. O pedido é analisado pelo Administrador Global; só após aprovação o módulo fica acessível nesse workspace. A activação de piloto não significa que todos os percursos tenham validação ponta a ponta.

---

## Notas internas de publicação

- Não publicar as respostas como guia operacional enquanto o PR do cadastro/conflitos não estiver integrado e os percursos não forem validados.
- Confirmar a aplicação da migração na base de dados alvo antes de activar ou anunciar o cadastro de clientes.
- Manter o módulo no selector de suporte apenas com o estado de disponibilidade aprovado para o produto.
- Não actualizar `reviewed_at` sem revisão funcional real.
- Não publicar exemplos com nomes, NIF, números de processo ou documentos reais.
- Rever em conjunto a página pública do módulo, o manual, a FAQ da Base de Conhecimento e o selector de pedidos de suporte.

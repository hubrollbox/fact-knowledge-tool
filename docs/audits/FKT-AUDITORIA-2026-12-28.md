# Auditoria FKT — site público, produto e repositório

**Data:** 28-12-2026  
**Repositório:** `hubrollbox/fact-knowledge-tool`  
**Branch de referência:** `main`  
**Commit de referência:** `85714ce1cb2e66a8409ee026b53dcf1ca09eaad2`  
**Âmbito:** leitura do código e documentação do repositório, leitura de estado da Supabase de produção, consulta de estado das Edge Functions e comparação das páginas públicas do domínio Vercel.

## 1. Resumo executivo

O problema público mais urgente não é apenas a qualidade do texto: **o domínio público está a servir informação materialmente desactualizada em relação ao código e à documentação existentes na branch `main`.**

Foram confirmadas divergências entre a página inicial, a página Aplicações, a página Preços e os estados canónicos dos módulos. Os documentos públicos de Termos, Privacidade e Licença também não correspondem às versões mais recentes presentes no repositório.

A base técnica é extensa, mas a existência de código, migrações e Edge Functions não prova, por si só, que todos os percursos estejam disponíveis e validados em produção. O FKT Cofre é o exemplo mais claro: listagem de metadados confirmada; cobertura de carregamento, análise antimalware, descarga segura e integração transversal ainda incompleta.

**Não foi feita qualquer alteração em produção.** Este documento e a correcção do README foram preparados numa branch de auditoria.

## 2. Site público — divergências confirmadas

URL analisado: https://v0-fact-knowledge-tool.vercel.app/

### 2.1 Página inicial

A página inicial apresenta estados coerentes com os estados canónicos do código:
- Obras — Em preparação;
- Inspecção — Em preparação;
- Vistoria — Em preparação;
- Jurídico — Informação;
- Veterinária — Em preparação;
- Conformidade — Em preparação;
- Frotas — Piloto controlado.

### 2.2 Página Aplicações

A página pública `/aplicacoes` diverge da página inicial e da fonte canónica:
- Obras surge como Piloto controlado, mas o código define Em preparação;
- Jurídico surge como Piloto controlado, mas o código define Informação;
- Frotas surge como Em preparação, mas o código define Piloto controlado.

Esta página deve deixar de manter estados escritos manualmente e consumir a mesma fonte canónica usada pela página inicial e pelo catálogo.

### 2.3 Página Preços

A página pública `/precos` apresenta:
- Solo, Pro e Enterprise como «A comunicar»;
- limites de utilizadores e armazenamento por definir;
- afirmação de que os preços gerais ainda estão por definir.

Isto contradiz o documento normativo `docs/product/FKT-MODELO-COMERCIAL.md` e o código de `src/pages/PrecosUtilizacao.tsx`, que apresentam os preços base aprovados:
- Solo: 19 €/mês ou 190 €/ano;
- Pro: 59 €/mês ou 590 €/ano;
- Enterprise: desde 199 €/mês ou 1 990 €/ano.

Os preços não incluem IVA e o anual corresponde a 10 mensalidades. O Core é gratuito. Os preços dos módulos, armazenamento adicional e outros complementos continuam por definir. O Programa Fundador está definido quanto ao benefício, mas as regras operacionais e contratuais de elegibilidade ainda carecem de formalização. Não existe checkout ou cobrança automática actualmente disponibilizada.

A versão pública da página Preços tem de ser actualizada a partir da decisão comercial aprovada, sem inventar preços de add-ons nem sugerir que já existe checkout.

### 2.4 Documentos legais públicos

Comparação directa entre o domínio público e os ficheiros da branch `main`:

| Documento | Publicado no domínio | Código em main |
|---|---|---|
| Termos | 2026-12-25-v4 | 2026-12-28-v5 |
| Privacidade | Última revisão 25-12-2026 | Última revisão 28-12-2026 |
| Licença | Última revisão 22-12-2026 | Última revisão 28-12-2026 |

A divergência é material. A publicação deve acompanhar as versões mais recentes, mas a Política de Privacidade deve ainda ser validada contra os prestadores, subprocessadores, fluxos reais, retenção e transferências internacionais efectivamente contratados. A revisão editorial não substitui validação jurídica.

### 2.5 Página Segurança

A página publicada evita prometer segurança absoluta e distingue medidas implementadas de capacidades ainda não comprovadas. Deve ser revista em conjunto com a configuração efectiva do scanner, Cloudflare e os percursos documentais, mas não foi identificada nesta consulta uma divergência textual tão directa como nas páginas Preços, Aplicações e documentos legais.

## 3. Produto e disponibilidade

Os estados públicos são definidos em `src/data/modulos.ts` e apresentados através de `src/data/estadoPublicoModulo.ts`. A página Aplicações tem de consumir esses estados em vez de manter um catálogo paralelo.

Estados canónicos identificados:
- Obras — em preparação;
- Inspecção — em preparação;
- Vistoria — em preparação;
- Jurídico — informação; não anunciado como acesso operacional nem candidatura a piloto;
- Veterinária — em preparação;
- Conformidade — em preparação;
- Frotas — piloto controlado.

A existência de páginas detalhadas ou funcionalidades descritas não equivale a disponibilidade operacional. O FKT Campo tem uma build Android de teste, não uma versão de produção; a validação ponta a ponta de autenticação, workspace, permissões, rede e evidências continua pendente. O FKT Escritório é a aplicação web.

## 4. FKT Core e Cofre

O FKT Core inclui Tesouraria e o serviço documental transversal. O README e a documentação de arquitectura identificam expressamente que:
- a listagem de documentos está funcional;
- os fluxos de carregamento, análise antimalware, leitura/descarga e integração transversal não estão todos concluídos;
- não existe verificação antimalware universal de todos os ficheiros;
- os percursos com scanner dependem de gateway e credenciais externas;
- os testes E2E com ficheiros limpos, infectados e falhas continuam pendentes.

Não anunciar o Cofre como armazenamento com análise antimalware universal ou como serviço documental totalmente integrado.

## 5. Infraestrutura e segurança — leitura de produção

Consulta de leitura ao projecto Supabase associado ao FKT:
- 240 tabelas públicas;
- 240/240 com Row Level Security activada;
- 35 Edge Functions listadas;
- 432 migrações aplicadas;
- nenhum aviso crítico devolvido pela consulta de issues críticas;
- avisos de segurança/performance continuam presentes.

A presença de RLS em todas as tabelas é positiva, mas não comprova que as políticas estejam correctas em todos os casos. Mantêm-se revisões necessárias:
- protecção contra palavras-passe comprometidas desactivada;
- permissões de execução de funções `SECURITY DEFINER`, incluindo revisão de exposição a `anon`;
- políticas RLS com avisos de desempenho;
- verificação do backup e, sobretudo, execução de um restauro de teste;
- revisão individual dos endpoints de Edge Functions com `verify_jwt=false`, confirmando autenticação dentro da função, autorização por recurso e controlo de abuso.

A configuração de scanner/Cloudflare não foi comprovada como operacional ponta a ponta. Existem funções que chamam `scanWithAntimalware`; sem configuração do gateway, alguns percursos respondem 503. A existência de ClamAV e código de gateway no repositório não comprova deployment e ligação operacional.

## 6. Repositório e histórico de deployment

O repositório principal é `hubrollbox/fact-knowledge-tool`. O README continha uma afirmação desactualizada de que os preços gerais, limites e condições comerciais ainda não estavam definidos. Essa afirmação contradizia o documento comercial normativo e o código da página Preços.

Nesta branch, o README foi corrigido para distinguir:
- preços base aprovados;
- Core gratuito;
- preços de módulos e add-ons ainda por definir;
- Programa Fundador com regras operacionais ainda por formalizar;
- ausência de checkout/cobrança automática.

A consulta Vercel identificou o projecto `fkt-fact-knowledge-tool`, ligado ao repositório. A deployment de produção devolvida estava no commit `128e1fcf3c0b9cf870ca920fa95ea9ce1b97bdf7`, enquanto a branch `main` estava no commit `85714ce1cb2e66a8409ee026b53dcf1ca09eaad2`. A página pública consultada continua a apresentar conteúdo antigo. É necessário reconciliar o alias público e a deployment que o serve antes de qualquer promoção ou nova publicação.

O repositório `future-keepsake-delivery` é um produto distinto (Keepla), não deve ser confundido com o FKT.

## 7. Plano de correcção prioritário

### P0 — Conteúdo público errado
1. Corrigir a página `/aplicacoes` para usar os estados canónicos dos módulos.
2. Actualizar a deployment/alias público para servir o código revisto, confirmando antes o destino exacto.
3. Publicar a página Preços com os preços base aprovados e limites aprovados.
4. Publicar Termos v5, Privacidade 28-12 e Licença 28-12 depois de reconciliação de deployment.
5. Revalidar todas as páginas públicas após publicação, não apenas a página inicial.

### P1 — Segurança e confiança
1. Rever funções `SECURITY DEFINER` e privilégios `anon`/ `authenticated`.
2. Rever todas as Edge Functions com `verify_jwt=false`.
3. Activar e validar protecção contra palavras-passe comprometidas, se suportada pelo plano/configuração.
4. Concluir integração Cloudflare Access + scanner e testes fail-closed.
5. Executar backup e restauro de teste documentado.

### P2 — Produto
1. Validar o Core por percursos autenticados e por papel.
2. Fechar os gates documentais do Cofre.
3. Validar os módulos antes de alterar os seus estados públicos.
4. Validar o APK Android e os percursos móveis antes de anunciar disponibilidade.

## 8. Critérios de fecho

A auditoria só pode ser considerada fechada quando:
- as páginas públicas reflectirem a mesma fonte de verdade;
- preços, limites e estados forem iguais no site, README e documentação comercial;
- Termos, Privacidade e Licença publicados corresponderem às versões aprovadas no repositório;
- a deployment pública for identificada e validada por URL;
- os testes de segurança e produto tiverem evidência reproduzível;
- as promessas públicas forem limitadas ao que está efectivamente implementado e validado.

## 9. Alterações realizadas nesta branch

- README alinhado com os preços base aprovados e com o estado real do modelo comercial.
- Nenhuma alteração na branch `main`.
- Nenhuma alteração na Supabase, Cloudflare ou Vercel produção.
- Nenhum ficheiro legal foi alterado nesta etapa.

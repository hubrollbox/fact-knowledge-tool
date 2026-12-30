# Auditoria FKT — site público, produto e repositório

**Data:** 28-12-2026  
**Repositório:** `hubrollbox/fact-knowledge-tool`  
**Branch de referência:** `main`  
**Commit de referência:** `85714ce1cb2e66a8409ee026b53dcf1ca09eaad2`  
**Método:** leitura do código/documentação, consulta de leitura à Supabase e Vercel, e verificação do HTML servido pelo alias público.

## 1. Resumo executivo

O site público não está tão desactualizado como uma primeira extracção textual sugeriu. A comparação directa do HTML servido por Vercel confirmou que:
- a página Preços já apresenta os valores base aprovados;
- Termos, Privacidade e Licença já apresentam as datas de revisão de 28-12-2026;
- o catálogo público apresenta os estados actuais dos módulos.

A extracção textual externa devolveu conteúdo antigo para algumas páginas; essa leitura foi contrariada pela resposta HTML directa do domínio e não deve ser usada como prova de desactualização.

Foram, no entanto, confirmadas duas tarefas concretas:
1. os metadados SEO iniciais de `/modulos` e `/precos` em `src/entry-server.tsx` estavam desactualizados face aos títulos e conteúdo actuais;
2. o README dizia que os preços gerais ainda estavam por definir, embora o documento comercial normativo e a página pública já apresentassem os preços base aprovados.

A branch desta auditoria corrige o README e os metadados SEO, actualiza o teste de prerender e regista os resultados. Não houve alterações em produção.

## 2. Site público — validação directa

Domínio: https://v0-fact-knowledge-tool.vercel.app/

### 2.1 Catálogo e estados dos módulos

O HTML servido em `/modulos` foi comparado com `src/data/modulos.ts` e com a apresentação em `ModuloEstadoPublico`.

| Módulo | Estado no HTML público | Estado no código |
|---|---|---|
| FKT Obras | Em preparação | preparing |
| FKT Inspeção | Em preparação | preparing |
| FKT Vistoria | Em preparação | preparing |
| FKT Jurídico | Informação | information |
| FKT Veterinária | Em preparação | preparing |
| FKT Conformidade | Em preparação | preparing |
| FKT Frotas | Piloto controlado | controlled-pilot |

Os estados coincidem. Não se deve alterar o estado de nenhum módulo apenas com base em documentação histórica ou em extracções de texto não confirmadas pelo HTML servido.

### 2.2 Preços

A página pública `/precos` foi consultada directamente no HTML entregue pelo Vercel. O conteúdo apresenta:
- FKT Core gratuito;
- Solo: 19 €/mês e 190 €/ano;
- Pro: 59 €/mês e 590 €/ano;
- Enterprise: desde 199 €/mês e desde 1 990 €/ano;
- preços sem IVA; anual equivalente a 10 mensalidades;
- módulos especializados contratados separadamente;
- preço de armazenamento adicional ainda por definir;
- Google e iCloud como integrações previstas, em desenvolvimento e ainda indisponíveis.

Estes elementos correspondem ao documento normativo `docs/product/FKT-MODELO-COMERCIAL.md` e ao código de `src/pages/PrecosUtilizacao.tsx`.

O documento comercial também esclarece que o Programa Fundador está definido quanto ao benefício, mas as regras operacionais e contratuais de elegibilidade ainda carecem de formalização. Não existe actualmente checkout ou cobrança automática na plataforma.

### 2.3 Termos, Privacidade e Licença

O HTML servido pelo domínio público confirma:
- Termos: versão `2026-12-28-v5`, última revisão de 28-12-2026;
- Privacidade: última revisão de 28-12-2026;
- Licença: última revisão de 28-12-2026.

As datas públicas coincidem com os ficheiros presentes no repositório. A Política de Privacidade continua a exigir manutenção do inventário real de prestadores, subprocessadores, transferências, retenção e contratos. A revisão editorial não substitui validação jurídica nem prova que os contratos dos fornecedores estejam concluídos.

### 2.4 Metadados SEO

A resposta HTML pública usa o mapa inicial de metadados de `src/entry-server.tsx`. Foram encontrados títulos/descrições genéricos ou desactualizados:
- `/modulos`: o título inicial não correspondia ao título definido pela página React;
- `/precos`: o título e a descrição iniciais não reflectiam os preços aprovados.

A branch desta auditoria actualiza os metadados iniciais e o teste `scripts/verify-public-prerender.mjs` para detectar regressões.

## 3. Modelo comercial e README

O documento normativo é `docs/product/FKT-MODELO-COMERCIAL.md`. Os preços base estão aprovados:
- Solo: 19 €/mês ou 190 €/ano;
- Pro: 59 €/mês ou 590 €/ano;
- Enterprise: desde 199 €/mês ou 1 990 €/ano.

Os preços não incluem IVA e o anual corresponde ao pagamento de 10 mensalidades. O Core é gratuito. Os preços dos módulos, armazenamento adicional e outros complementos continuam por definir.

O README continha a afirmação incorrecta de que os preços gerais, limites e condições comerciais ainda não estavam definidos. Essa frase foi corrigida nesta branch para distinguir os preços base aprovados dos preços de add-ons ainda pendentes.

## 4. Produto e disponibilidade

Os estados públicos são definidos em `src/data/modulos.ts` e apresentados através de `src/data/estadoPublicoModulo.ts`.

A descrição de funcionalidades ou a existência de páginas de módulo não equivale a disponibilidade operacional. O FKT Jurídico está em estado informativo e qualquer avaliação interna por convite não representa acesso operacional público. O FKT Frotas está em piloto controlado, sujeito a activação e validação por workspace; não deve ser descrito como disponibilidade pública irrestrita.

O FKT Campo tem uma build Android de teste, não uma versão de produção. A validação ponta a ponta de autenticação, workspace, permissões, rede e evidências continua pendente. O FKT Escritório é a aplicação web.

## 5. FKT Core e Cofre

O FKT Core inclui Tesouraria e o serviço documental transversal. A documentação de arquitectura identifica que:
- a listagem de documentos está funcional;
- os fluxos de carregamento, análise antimalware, leitura/descarga e integração transversal não estão todos concluídos;
- não existe verificação antimalware universal de todos os ficheiros;
- alguns percursos dependem de gateway e credenciais externas;
- os testes E2E com ficheiros limpos, infectados e falhas continuam pendentes.

Não anunciar o Cofre como armazenamento com análise antimalware universal ou como serviço documental totalmente integrado.

## 6. Infraestrutura e segurança — leitura de produção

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
- verificação do backup e execução de um restauro de teste;
- revisão individual dos endpoints de Edge Functions com `verify_jwt=false`, confirmando autenticação dentro da função, autorização por recurso e controlo de abuso.

A configuração de scanner/Cloudflare não foi comprovada como operacional ponta a ponta. Existem funções que chamam `scanWithAntimalware`; sem configuração do gateway, alguns percursos respondem 503. A existência de ClamAV e código de gateway no repositório não comprova deployment e ligação operacional.

## 7. Repositório e Vercel

O repositório principal é `hubrollbox/fact-knowledge-tool`. O projecto Vercel `fkt-fact-knowledge-tool` está ligado a este repositório e o alias público `v0-fact-knowledge-tool.vercel.app` aponta para a deployment de produção identificada.

A deployment consultada foi criada a partir do commit `128e1fcf3c0b9cf870ca920fa95ea9ce1b97bdf7`. Os ficheiros centrais de preços, termos, privacidade, licença e estados dos módulos nessa referência têm os mesmos blobs que os ficheiros actuais consultados em `main`; o HTML público confirmou o conteúdo actual. Não há fundamento para promover outra deployment apenas com base na extracção textual antiga.

O repositório `future-keepsake-delivery` é um produto distinto (Keepla), não deve ser confundido com o FKT.

## 8. Plano de correcção prioritário

### P0 — Conteúdo e comunicação
1. Manter a fonte única dos estados públicos em `src/data/modulos.ts`.
2. Manter preços base sincronizados entre site, README e documento comercial.
3. Corrigir e testar metadados SEO de todas as páginas públicas.
4. Revalidar o HTML servido após cada publicação, não apenas a extracção de texto.

### P1 — Segurança e confiança
1. Rever funções `SECURITY DEFINER` e privilégios `anon`/`authenticated`.
2. Rever todas as Edge Functions com `verify_jwt=false`.
3. Activar e validar protecção contra palavras-passe comprometidas, se suportada pelo plano/configuração.
4. Concluir integração Cloudflare Access + scanner e testes fail-closed.
5. Executar backup e restauro de teste documentado.

### P2 — Produto
1. Validar o Core por percursos autenticados e por papel.
2. Fechar os gates documentais do Cofre.
3. Validar os módulos antes de alterar os seus estados públicos.
4. Validar o APK Android e os percursos móveis antes de anunciar disponibilidade.

## 9. Alterações nesta branch

- README alinhado com os preços base aprovados e com o estado real do modelo comercial.
- Metadados SEO iniciais de `/modulos` e `/precos` corrigidos.
- Teste de prerender actualizado para validar os novos títulos.
- Nenhuma alteração na branch `main`.
- Nenhuma alteração na Supabase, Cloudflare ou Vercel produção.
- Nenhum ficheiro legal foi alterado nesta etapa.


## 12. Dependências — alerta da build Vercel

A instalação de dependências na tentativa de pré-visualização terminou com o resumo do npm audit: **26 vulnerabilidades (1 low, 8 moderate, 13 high, 4 critical)**. Este resumo não identifica por si só se as vulnerabilidades são exploráveis na aplicação, directas ou transitivas, nem quais são alcançáveis em produção. É necessário obter o relatório completo `npm audit --json`, associar cada finding ao pacote/caminho/versão e avaliar correcções compatíveis. Não executar `npm audit fix --force` sem análise de breaking changes e testes.

## 13. Estado da pré-visualização

A deployment preview foi criada e chegou a iniciar a instalação de dependências. A integração automática da Vercel também publicou no PR uma falha por limite diário de deployments (mais de 100 no plano actual). A instalação chegou a concluir na tentativa criada manualmente, mas não há confirmação de build final READY nem de testes executados. O estado deve permanecer **não validado** até haver uma preview pronta e os testes passarem.


## 14. Endpoint público de contacto — controlo de abuso por validar

A Edge Function `fkt-public-contact` está publicada com `verify_jwt=false`, o que é coerente com um formulário público. O código valida a origem CORS, usa honeypot e valida os campos, mas não contém um mecanismo explícito de rate limiting, CAPTCHA/Turnstile ou limite robusto de corpo quando `Content-Length` não é enviado. A validação CORS não impede chamadas directas feitas fora de um browser. Isto não prova abuso nem exposição de dados; cria, porém, um risco de spam e consumo indevido do serviço de email. Confirmar se existe rate limiting/WAF a montante e, se não existir, implementar protecção adequada antes de divulgar amplamente o formulário. A página `src/pages/Contacto.tsx` invoca `supabase.functions.invoke('fkt-public-contact', ...)`, pelo que o browser chama o endpoint de Edge Functions da Supabase, não o Worker Cloudflare do site. Assim, regras WAF/rate limiting aplicadas apenas à zona do domínio público ou ao Worker do site não protegem automaticamente o hostname `*.supabase.co`. Só contar com essa camada se existir um hostname personalizado/proxy comprovadamente no percurso da chamada. Esta ligação directa foi confirmada no código; a existência de protecção externa no endpoint Supabase continua por verificar.

## 15. CI, testes e preview — estado actualizado

Na branch foram iniciadas execuções de `CI` e `Supabase Database Tests` para os commits mais recentes; ambas terminaram com conclusão `failure`. O GitHub devolveu os jobs sem passos e sem logs acessíveis nesta consulta (runner_id 0), pelo que não é possível atribuir a falha ao código nem afirmar que os testes chegaram a executar. A verificação fica pendente.

A consulta ao histórico Vercel identificou uma preview `READY` para `559c5c7` (mensagem `fix(db): align terms acceptance functions with v5`), além das previews anteriores `26e7aee` e `cd9619b`. A comparação Git confirma que o head actual `3e876f5` está cinco commits à frente de `559c5c7`; logo, a preview READY mais recente continua a não validar o head exacto da PR. O limite diário de deployments foi reportado pela integração automática da Vercel. O preview READY de um commit anterior não valida as alterações posteriores.

A build manual de `cd9619b` concluiu Vite com 3 703 módulos transformados. O resumo de npm audit durante a instalação reportou 26 vulnerabilidades (1 low, 8 moderate, 13 high, 4 critical). O script `verify:public-prerender`, o typecheck, lint e a suite Vitest não têm execução bem-sucedida comprovada nesta branch.


## 16. Ordem de publicação da correcção dos Termos

A alteração de `CURRENT_TERMS_VERSION` para v5 e a migração de produção têm de ser publicadas de forma coordenada. A preview READY identificada para o commit `26e7aee` já usa a constante v5, mas a base Supabase de produção continua com as funções de aceitação em v3. **Não usar essa preview para registos ou testes autenticados contra a base de produção**: até a migração ser aplicada, a combinação pode rejeitar novos registos/aceitações v5 e manter o gate de acesso inconsistente.

A sequência segura é: executar a migração e os testes numa base de desenvolvimento/staging; aprovar o resultado; coordenar a aplicação da migração e a publicação do frontend v5; validar registo, aceitação explícita, reentrada e utilizadores existentes; só então fechar a alteração. A migração não foi aplicada à produção.


## 17. Verificação adicional — percurso real do formulário e retries CI

A leitura de `src/pages/Contacto.tsx` confirmou que o formulário chama `supabase.functions.invoke('fkt-public-contact', ...)` directamente. Esta evidência restringe o alcance de uma eventual regra WAF configurada apenas no domínio do site: não se deve assumir que protege o endpoint Supabase. A configuração externa desse endpoint não foi confirmada.

Os dois workflows do commit `3e876f5` foram novamente executados por retry. Ambos voltaram a terminar em `failure` quase imediatamente; os jobs surgiram sem passos (`steps: null`) e a obtenção dos logs devolveu `404 BlobNotFound`. A causa continua indeterminada e não há evidência de que os testes tenham chegado a executar. Não classificar esta situação como falha funcional do código nem como aprovação dos testes.

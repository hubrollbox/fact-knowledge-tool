# Cloudflare scanner gateway — isolated spike

Este directório contém o protótipo do runtime Cloudflare Worker para o gateway antimalware. A Edge Function de anexos de acções Works já tem um cliente de código alinhado com este contrato, mas a ligação remota ainda não está activa nem validada.

## Objectivo e fronteira

- Aceitar exclusivamente `POST /v1/scan`, sem parâmetros de query.
- Validar criptograficamente o `Cf-Access-Jwt-Assertion` através do JWKS de Cloudflare Access: RS256, `kid`, issuer, audience, expiração e not-before.
- Encaminhar para um único serviço scanner configurado; o pedido não escolhe o destino.
- Encaminhar apenas os cabeçalhos de metadados permitidos.
- Transmitir o corpo em streaming, com limite de 25 MiB e timeout de 60 segundos.
- Falhar de forma fechada perante autenticação inválida, scanner indisponível, timeout, erro de stream ou resposta inválida.
- Nunca inferir o estado `clean`.

## Contrato de resposta

O Worker exige os campos `request_id`, `status`, `sha256`, `size_bytes`, `detected_type`, `engine`, `engine_version` e `signature_version`.

Compara `request_id`, SHA-256 e tamanho com os valores esperados recebidos no pedido. Qualquer divergência ou metadado obrigatório em falta resulta em erro; não é encaminhada como `clean`. Os estados reconhecidos são `clean`, `infected`, `unsupported` e `error`.

## Testes automatizados

`worker.test.ts` usa chaves RSA efémeras, JWKS simulado e respostas do scanner simuladas. Abrange validação JWT, destino fixo, allowlist de cabeçalhos, integridade da resposta, preservação dos metadados e falhas fechadas.

Validação do commit `59c7cab778f520b891ff9cc68d4c13da690ca728`:
- CI #5389: sucesso — build/prerender, typecheck, lint e testes da aplicação.
- Supabase Database Tests #5126: sucesso integral, incluindo pgTAP, Finance e Works.

Estes resultados não provam a integração com serviços remotos.

## Configuração prevista para um teste remoto isolado

- `ACCESS_TEAM_DOMAIN`: origem HTTPS exacta da equipa Cloudflare Access.
- `ACCESS_AUD`: AUD tag da aplicação Access.
- `SCANNER_ORIGIN`: origem HTTPS exacta do serviço Cloud Run privado.
- `SCANNER`: binding `federated_credentials` para Google Cloud, com provider WIF, service account dedicada e `target_url` fixo à origem do scanner.

A aplicação Access deverá exigir Service Auth ao chamador. Os endereços `workers.dev` e URLs de preview também terão de ficar protegidos por política equivalente ou desactivados. O Worker valida o JWT independentemente dessa configuração.

### Integração do chamador Supabase

A Edge Function `upload-works-action-attachment` usa o contrato Cloudflare Access deste Worker. Configurar no ambiente de secrets da Edge Function, sem colocar valores no repositório:

- `FKT_SCANNER_GATEWAY_URL`: origem HTTPS do Worker, sem caminho, query ou fragmento.
- `FKT_SCANNER_ACCESS_CLIENT_ID`: Client ID de um Access Service Token dedicado.
- `FKT_SCANNER_ACCESS_CLIENT_SECRET`: Client Secret do mesmo Service Token.

A aplicação Access que protege o hostname do Worker tem de incluir uma política **Service Auth** que permita esse Service Token. A chamada envia os dois cabeçalhos oficiais `CF-Access-Client-Id` e `CF-Access-Client-Secret`; o Access acrescenta o JWT que o Worker valida em `Cf-Access-Jwt-Assertion`. Não usar uma política Allow como substituto da política Service Auth.

O código da Edge Function falha fechado se faltar qualquer uma das três variáveis. A integração no repositório não configura secrets, não cria a política Access e não implanta o Worker nem a Edge Function.

## Estado real e limitações

- O Worker de teste `fkt-scanner-test-bridge` **não está implantado**. A listagem actual da conta Cloudflare mostra apenas o Worker `fact-knowledge-tool`; não foi alterado.
- O código da Edge Function Works está agora alinhado com o contrato de autenticação Cloudflare Access e envia o conteúdo sem criar uma segunda cópia no helper. Esta alteração de código não demonstra que o Service Token esteja configurado no Supabase nem que o Worker esteja implantado.
- Foi criado um provider WIF de teste e uma policy de workload identity para uma service account dedicada no projecto Google Cloud de teste.
- Existe um serviço Cloud Run de teste com imagem de exemplo e autenticação obrigatória. A aplicação efectiva de `roles/run.invoker` não foi confirmada.
- Não existe um scanner ClamAV operacional ligado ao serviço.
- Não foi demonstrada uma invocação real Cloudflare → WIF/IAM → Cloud Run.
- O JWKS é consultado em cada pedido nesta versão; qualquer cache/rotação exige decisão e teste próprios.
- O limite de 25 MiB é um valor inicial proposto, ainda não validado contra todos os percursos de upload FKT.

## Segurança e âmbito

Os recursos Google Cloud referidos são exclusivos de teste. Não foram alterados recursos de produção, o Worker principal, os buckets/policies Supabase ou os fluxos de upload FKT. A PR #1072 mantém-se em draft e não deve ser integrada enquanto a autenticação e a invocação remotas não forem demonstradas.

**Este protótipo não constitui protecção antimalware activa para a plataforma.**
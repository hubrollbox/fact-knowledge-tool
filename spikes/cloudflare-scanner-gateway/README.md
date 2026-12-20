# Cloudflare scanner gateway — isolated spike

Este directório contém um protótipo isolado do runtime Cloudflare Worker para o gateway antimalware. Não está ligado aos uploads, ao Cofre ou a qualquer fluxo da aplicação FKT.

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

## Estado real e limitações

- O Worker de teste `fkt-scanner-test-bridge` **não está implantado**. A listagem actual da conta Cloudflare mostra apenas o Worker `fact-knowledge-tool`; não foi alterado.
- Foi criado um provider WIF de teste e uma policy de workload identity para uma service account dedicada no projecto Google Cloud de teste.
- Existe um serviço Cloud Run de teste com imagem de exemplo e autenticação obrigatória. A aplicação efectiva de `roles/run.invoker` não foi confirmada.
- Não existe um scanner ClamAV operacional ligado ao serviço.
- Não foi demonstrada uma invocação real Cloudflare → WIF/IAM → Cloud Run.
- O JWKS é consultado em cada pedido nesta versão; qualquer cache/rotação exige decisão e teste próprios.
- O limite de 25 MiB é um valor inicial proposto, ainda não validado contra todos os percursos de upload FKT.

## Segurança e âmbito

Os recursos Google Cloud referidos são exclusivos de teste. Não foram alterados recursos de produção, o Worker principal, os buckets/policies Supabase ou os fluxos de upload FKT. A PR #1072 foi integrada em `main` (merge commit `72de909b8e43e3d570e946b3ec2877ad9e7bbd9c`). Esta integração de código não representa deployment nem prova a autenticação/invocação remotas. O Worker continua isolado e sem ligação aos uploads FKT. Os recursos Google Cloud descritos acima são apenas de teste; a atribuição efectiva de `roles/run.invoker` não está confirmada.

**Este protótipo não constitui protecção antimalware activa para a plataforma.**
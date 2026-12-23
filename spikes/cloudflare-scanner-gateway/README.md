# Cloudflare scanner gateway — implementação isolada

Este directório contém o código do Worker que protege a ligação entre as Edge Functions Supabase e o serviço ClamAV privado. Continua isolado: não está implantado nem ligado aos uploads FKT. A configuração de recursos externos fica suspensa até o código estar concluído e o responsável do projecto autorizar essa fase.

## Percurso previsto

1. A Edge Function envia o ficheiro e os metadados para o endpoint do Worker, usando Cloudflare Access Service Auth.
2. Cloudflare Access valida o Service Token e acrescenta `Cf-Access-Jwt-Assertion`.
3. O Worker valida localmente a assinatura RS256 do JWT, `kid`, issuer, audience, `iat`, `nbf` e `exp`, consultando o JWKS oficial da equipa.
4. O Worker transmite o corpo em streaming para o serviço Cloud Run privado através do binding `SCANNER` de federated credentials Google Cloud.
5. O binding obtém um ID token de curta duração para o `target_url` Cloud Run configurado e envia-o em `X-Serverless-Authorization`. A chave de service account e o token não entram no código do Worker.
6. O serviço Go valida tamanho e SHA-256 e transmite blocos limitados ao daemon ClamAV. Apenas uma resposta válida e íntegra pode devolver `clean`.

O binding `SCANNER` usa a interface `fetch()` de uma federated credential, não um Service Binding entre Workers. O destino é limitado a um hostname HTTPS `*.run.app`; o URL usado no código tem de corresponder exactamente ao `target_url` definido no binding.

## Contrato do Worker

Variáveis não secretas:
- `ACCESS_TEAM_DOMAIN`: origem HTTPS exacta da equipa Cloudflare Access.
- `ACCESS_AUD`: AUD tag da aplicação Access.
- `SCANNER_ORIGIN`: origem HTTPS exacta do serviço Cloud Run, sem path, porta, query ou fragmento.

Binding:
- `SCANNER`: federated credential Google Cloud com provider WIF, service account dedicada e `target_url` igual a `SCANNER_ORIGIN`.

O endpoint aceita exclusivamente `POST /v1/scan`, sem query string. Encaminha apenas os cabeçalhos necessários, limita o corpo a 25 MiB e aplica timeout de 60 segundos. Rejeita autenticação inválida, destino fora de Cloud Run, metadados inválidos, divergências de tamanho/hash, scanner indisponível e respostas inválidas.

## Testes automatizados

`worker.test.ts` usa chaves RSA efémeras, JWKS simulado e respostas do scanner simuladas. Abrange:
- ausência de Access JWT;
- issuer, audience, algoritmo, tempos de emissão/validade e chave JWKS inválidos;
- destino fora de `*.run.app`;
- allowlist de cabeçalhos e destino fixo;
- resultados infectados/não suportados;
- respostas inválidas, divergências de hash/tamanho e limites do pedido.

Os testes correm no Vitest do repositório. Não substituem um teste no runtime Cloudflare nem uma invocação real do Cloud Run.

## Configuração futura — sem execução nesta fase

Quando o código estiver concluído e houver autorização expressa:
- usar Cloudflare CLI (`cf`), conforme a orientação actual do projecto; não introduzir Wrangler nem criar `wrangler.jsonc`;
- configurar a aplicação Access com Service Auth e restringir todos os endpoints públicos/preview;
- configurar WIF com condição de identidade limitada ao Worker dedicado;
- conceder à service account apenas `roles/run.invoker` no serviço ClamAV;
- criar o binding federado `SCANNER` com `target_url` fixo;
- configurar os secrets de Service Token nas Edge Functions;
- validar o percurso real e o comportamento fail-closed antes de desbloquear qualquer leitura ou upload.

Não colocar credenciais, IDs de recursos, URLs de serviço reais ou secrets neste repositório. Não criar recursos, secrets, deployments, policies ou alterações remotas nesta fase.

## Estado

- O código do Worker e os testes são locais ao repositório.
- Não há prova de um percurso Cloudflare → WIF → Cloud Run → ClamAV operacional.
- A configuração de recursos de teste eventualmente existente tem de ser inventariada e validada na fase de infraestrutura; este documento não assume que esteja activa nem autoriza a sua reutilização.
- O scanner Go e o Worker não estão ligados por uma validação E2E real.
- Os uploads FKT permanecem bloqueados para qualquer caminho que não tenha resultado antimalware válido.
- O limite de 25 MiB continua a ser um limite técnico inicial; a política final por tipo de ficheiro e a capacidade sob carga continuam por validar.

**Este código não constitui protecção antimalware activa para a plataforma.**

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

## Requisitos exactos da federação Google Cloud — documentação oficial consultada em 28/12/2026

A integração Cloudflare `federated_credentials` para Google Cloud está documentada como beta. Para invocar um Cloud Run privado, o binding tem obrigatoriamente de declarar:
- `provider: "gcp"`;
- o nome completo do Workload Identity Provider, usando o número do projecto Google;
- `service_account`: conta de serviço dedicada;
- `target_url`: URL de origem exacto do serviço Cloud Run, sem caminho, porta, parâmetros ou fragmento.

O Worker tem de estar implantado para se obter o seu identificador. O fornecedor WIF deve validar o emissor `https://oidc.cloudflare.com/accounts/<ACCOUNT_ID>/federated`, mapear `google.subject=assertion.sub` e restringir a condição ao sujeito exacto `worker:<WORKER_ID>` e a `assertion.execution == 'deployed'`. Na conta Google, a identidade federada recebe `roles/iam.workloadIdentityUser` apenas na conta de serviço dedicada; essa conta recebe `roles/run.invoker` apenas no serviço ClamAV. O binding com `target_url` envia o ID token em `X-Serverless-Authorization`, não em `Authorization`.

**Estado remoto observado nesta revisão:** a conta Cloudflare lista apenas o Worker `fact-knowledge-tool`. A leitura das definições desse Worker devolveu `bindings: []`. Não existe evidência de um Worker scanner dedicado, nem de binding federado configurado. Por isso, não reutilizar nem alterar o Worker principal do FKT para servir de scanner; o Worker dedicado terá de ser criado e identificado numa fase de implantação autorizada. A configuração WIF previamente referida para `worker:fkt-scanner-test-bridge` não demonstra que exista um Worker com essa identidade.

A documentação oficial consultada:
- https://developers.cloudflare.com/workers/configuration/federated-credentials/google-cloud/
- https://developers.cloudflare.com/workers/configuration/federated-credentials/

Esta documentação confirma o contrato de configuração, não o estado efectivo das políticas Google Cloud nem a disponibilidade da funcionalidade na conta FKT. A beta, a identidade exacta do Worker, o URL real do serviço e as permissões têm de ser confirmados antes de qualquer implantação.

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

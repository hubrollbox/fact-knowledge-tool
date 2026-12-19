# Cloudflare scanner gateway — isolated spike

This directory contains a contract prototype only. It is not deployed and is not wired into the FKT upload or document flows.

## Intended boundary

- Accept only `POST /v1/scan`.
- Require a Cloudflare Access JWT assertion.
- Delegate signature, issuer, audience and expiry verification to an explicit verifier.
- Forward to one configured scanner URL; callers cannot select the destination.
- Stream the request body and enforce the byte limit while reading it (the Content-Length check is only an early rejection).
- Forward only the small allowlist of scanner metadata headers.
- Accept only the scanner result states `clean`, `infected`, `unsupported` or `error`.
- Apply a configurable forwarding timeout (60 seconds by default in this spike).
- Return an error for unavailable scanners, timeouts or malformed responses. Never infer `clean`.

## Important limitations

1. The Access JWT verifier is injected. This prototype does **not** implement or prove cryptographic JWKS validation. A deployment must validate signature, issuer, audience and expiry against the correct Cloudflare Access JWKS and must not trust the header merely because it exists.
2. The scanner URL is supplied as trusted configuration. Production configuration must be fixed to the one private Cloud Run service and must not be derived from request data.
3. The tests are contract tests with mocked authentication and scanner responses. They cannot prove Cloudflare Access, Federated Credentials, Google IAM or private Cloud Run integration.
4. The prototype does not write logs. Production observability must use opaque request IDs and status/error codes only; never log file bytes, filenames, tokens or personal data.
5. The 25 MiB limit is a proposed starting ceiling from issue #570, not yet validated against all FKT upload paths.

## Not authorised / not done

No Worker, Access application, service token, Google Cloud resource, WIF pool/provider, service account, Cloud Run service, secret, deployment, Supabase migration or production configuration has been created or changed.

## Local verification still required

Run the repository's existing Vitest suite against `src/lib/security/cloudflareScannerGateway.test.ts`, then typecheck. No result is claimed until those commands have actually run. Even passing local tests would not validate real Cloudflare-to-Cloud Run authentication.


## Worker runtime spike — 19/12/2026

`worker.ts` is an isolated Cloudflare Worker entrypoint. It is not connected to FKT uploads and has not been deployed.

### Implemented in source

- Accepts only `POST /v1/scan`; rejects other paths/methods and query strings.
- Verifies `Cf-Access-Jwt-Assertion` itself using the Access JWKS endpoint, matching `kid`, RS256 signature, exact issuer, configured audience, expiry and not-before.
- Uses the Access team domain and audience as configuration; never trusts claims before signature verification.
- Fixes the downstream path to `/v1/scan`; callers cannot supply a destination.
- Forwards only content type and opaque scanner metadata headers; does not forward Authorization or the Access assertion.
- Uses a 25 MiB streamed byte ceiling and 60-second scanner timeout.
- Calls a typed `SCANNER` binding. The intended deployment binding must use Cloudflare `federated_credentials` for Google Cloud with `service_account` and `target_url` fixed to the private Cloud Run service origin. The binding itself restricts outbound requests to that configured origin.
- Validates the scanner response and fails closed on malformed responses, HTTP errors, timeouts and stream errors. It preserves `infected`, `unsupported` and `error` outcomes.

### Required runtime configuration (not created)

- `ACCESS_TEAM_DOMAIN`: exact HTTPS Cloudflare Access team origin, e.g. `https://<team>.cloudflareaccess.com`.
- `ACCESS_AUD`: Access application's AUD tag.
- `SCANNER_ORIGIN`: exact HTTPS origin of the private Cloud Run service.
- `SCANNER`: federated credential binding configured with provider `gcp`, the dedicated WIF provider, dedicated service account and `target_url` equal to `SCANNER_ORIGIN`.

The Access application must enforce Service Auth for the calling Edge Function. Protect `workers.dev` and preview hostnames with equivalent Access policy or disable public bypasses. The Worker still verifies the JWT cryptographically as defence in depth.

### Verification and limitations

- `worker.test.ts` exercises valid signed JWT verification against a mocked JWKS, rejection without a token, fixed destination/header allowlist, preservation of infected/unsupported results and fail-closed malformed scanner responses.
- Tests use generated ephemeral RSA keys and mocked scanner responses; they do not prove Access policy configuration, live JWKS rotation, the Cloudflare federated binding, Google WIF/IAM or Cloud Run.
- JWKS is fetched on each request in this first spike to avoid stale key caching. This is safe but may add latency; caching/rotation behavior requires a separate measured decision before production.
- No Worker configuration, Access application, token, secret, WIF pool/provider, service account, Cloud Run service, deployment, Supabase migration or production setting was created or changed.


### Scanner response integrity contract

The Worker now requires the caller's expected SHA-256, byte size and opaque request ID. It rejects a scanner response unless all three values match, and requires the complete result metadata: detected MIME type, engine name, engine version and signature version. Those metadata fields are preserved in the response to the FKT consumer. Missing metadata or any request-ID/hash/size mismatch returns an error; a mismatched result is never forwarded as `clean`.

The tests cover valid metadata preservation, missing metadata, missing expected digest/size, and request-ID/hash/size mismatches. These remain mocked contract tests and do not prove a live ClamAV service or real Cloudflare/Google integration.

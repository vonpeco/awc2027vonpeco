# Cloudflare D1 setup for encrypted AWC workspace sync

The application encrypts the complete workspace in the browser with AES-GCM. The Worker receives only an opaque record containing a random IV and ciphertext. The AES encryption key is part of the user's sync code and is never sent to Cloudflare. The Worker stores a separate derived HMAC verifier to authorize writes without exposing the decryption key.

## One-time Cloudflare configuration

1. In Cloudflare D1, use the dedicated staging database `awc2027-workspaces-staging`.
2. Apply `migrations/0001_create_awc_workspaces.sql` to that database. The initial staging setup and synthetic API round-trip have been completed.
3. Open the dedicated `awc2027-sync-staging` Worker → Settings → Bindings. Do not add this binding or deploy this code to the production `mal-awc2027` Worker.
4. Add a D1 database binding:
   - Variable name: `AWC_DB`
   - D1 database: `awc2027-workspaces-staging`.
5. Save the Worker settings.
6. Deploy `cloudflare/worker-staging.js` to the staging Worker only. Its public endpoint is `https://awc2027-sync-staging.madcapsoru.workers.dev`.

CORS is restricted to the canonical application origin `https://vonpeco.github.io`. Requests from other origins do not receive an `Access-Control-Allow-Origin` header. Deploy the latest `cloudflare/worker-staging.js` after any CORS policy change.

The MAL read-only service remains separate at `https://mal-awc2027.madcapsoru.workers.dev` and continues to use `MAL_CLIENT_ID`. The AWC app must use the separate `cloudWorkerUrl` constant for `/api/workspace`; never send cloud requests to the MAL Worker.

## API contract

- `GET /api/workspace?id=<32-hex-id>` returns the current version and encrypted record.
- `PUT /api/workspace?id=<32-hex-id>` accepts `baseVersion`, `iv`, `ciphertext`, and `updatedAt`.
- Writes use optimistic version checks. A stale `baseVersion` returns HTTP 409 with the current version and record.
- D1 stores records persistently; no automatic expiry is applied.

## Security and operational notes

- The sync code contains a random 128-bit workspace identifier and a random 256-bit AES key.
- The AES encryption key is never sent to the Worker. A separate derived HMAC verifier authorizes updates; it cannot decrypt the stored workspace. Losing the code means the remote ciphertext cannot be decrypted.
- Anyone with the complete sync code can decrypt and replace that workspace. Treat it like a password.
- The Worker cannot merge or inspect workspace contents; conflict resolution is performed in the browser.
- D1 conditional inserts and updates provide atomic version checks, so simultaneous writes cannot silently overwrite one another. D1 limits an individual row value to 2 MB; the Worker therefore caps the encrypted base64 payload below that limit. Test concurrent writes and conflict handling in a staging database before production.
- The current development branch points cloud sync to the isolated staging Worker. Production cloud sync requires a separate production Worker/database, a deliberate endpoint change, fresh staging verification, and explicit release approval. Never merge or deploy staging configuration to production without that approval.


## Public challenge publication (staging only)

The read-only public gallery uses the same dedicated staging Worker and D1 database, but stores a separate, intentionally public snapshot. It never exposes the encrypted workspace record, MAL credentials, sync code, or administrative controls.

1. Apply `migrations/0002_create_awc_publications.sql` to `awc2027-workspaces-staging` after migration 0001.
2. Deploy the latest `cloudflare/worker-staging.js` to `awc2027-sync-staging` only.
3. In the app, first synchronize the encrypted workspace so the Worker has its authorization verifier.
4. In Settings → Página pública, choose a URL slug and explicitly publish. The browser sends only a sanitized snapshot and signs the request with the existing workspace authorization key.
5. The public page is available at `/share/<slug>` and supports GET-only visitor access. Updates require a new explicit publish action.

The public snapshot is stored separately from the encrypted workspace. Do not deploy this Worker or migration to production without explicit release approval.

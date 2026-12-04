# Cloudflare production setup — VonPeco Challenges

Production cloud sync and public challenge publication use a dedicated Worker and D1 database, separate from the staging environment.

## Create the production D1 database

1. In Cloudflare, open **Workers & Pages → D1 SQL Database**.
2. Create a database named `vonpeco-challenges-workspaces`.
3. Open its SQL console and apply, in order:
   - `migrations/0001_create_awc_workspaces.sql`
   - `migrations/0002_create_awc_publications.sql`

Both migrations are safe to apply to a new, empty database. Do not reuse `awc2027-workspaces-staging`.

## Create the production Worker

1. Create a Worker named `vonpeco-challenges-sync`.
2. Replace its starter code with the complete contents of `cloudflare/worker-production.js`.
3. Open **Settings → Bindings → Add → D1 database**.
4. Set variable name to `AWC_DB` and select `vonpeco-challenges-workspaces`.
5. Save and deploy.

The production endpoint is `https://vonpeco-challenges-sync.madcapsoru.workers.dev`.

## Security and separation

- Production CORS allows only `https://vonpeco.github.io`.
- The preview app and localhost continue using the isolated staging Worker.
- The MAL read-only proxy remains separate at `https://mal-awc2027.madcapsoru.workers.dev`.
- Workspace data is encrypted in the browser with AES-GCM. The Worker stores ciphertext and a separate HMAC verifier; it cannot decrypt the workspace.
- The public collection stores only the explicitly published, sanitized snapshot. Publishing is a separate user action.
- Never bind the production Worker to the staging D1 database or deploy this source over the MAL Worker.

## Smoke checks before publishing the frontend

After deploying, open these URLs:

- `https://vonpeco-challenges-sync.madcapsoru.workers.dev/api/workspace?id=00000000000000000000000000000000` should return HTTP 200 with version 0 and no record.
- `https://vonpeco-challenges-sync.madcapsoru.workers.dev/api/publication?slug=not-published` should return HTTP 404 with a JSON error.

A browser request from the final GitHub Pages origin should include `Access-Control-Allow-Origin: https://vonpeco.github.io`. Requests from preview origins must not receive that CORS header.

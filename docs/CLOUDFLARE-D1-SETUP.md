# Cloudflare D1 setup for encrypted AWC workspace sync

The application encrypts the complete workspace in the browser with AES-GCM. The Worker receives only an opaque record containing a random IV and ciphertext. The AES encryption key is part of the user's sync code and is never sent to Cloudflare. The Worker stores a separate derived HMAC verifier to authorize writes without exposing the decryption key.

## One-time Cloudflare configuration

1. In Cloudflare, open D1 and create a database, for example `awc2027-workspaces`.
2. Apply `migrations/0001_create_awc_workspaces.sql` to that database.
3. Open the deployed `mal-awc2027` Worker → Settings → Bindings.
4. Add a D1 database binding:
   - Variable name: `AWC_DB`
   - D1 database: `awc2027-workspaces`.
5. Save the Worker settings.
6. Deploy the updated `worker.js` from the release branch only after the user approves publication.

The existing `MAL_CLIENT_ID` secret remains required for the MAL read-only endpoints. The encrypted workspace endpoint does not require or receive the MAL token.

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
- Configure the D1 binding and deploy only after explicit release approval.

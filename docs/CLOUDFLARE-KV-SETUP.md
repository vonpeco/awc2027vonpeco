# Cloudflare KV setup for encrypted AWC workspace sync

The application encrypts the complete workspace in the browser with AES-GCM. The Worker receives only an opaque record containing a random IV and ciphertext. The private key is part of the user's sync code and is never sent to Cloudflare.

## One-time Cloudflare configuration

1. In Cloudflare, open Workers & Pages → KV and create a namespace, for example `AWC_WORKSPACES`.
2. Open the deployed `mal-awc2027` Worker → Settings → Bindings.
3. Add a KV namespace binding:
   - Variable name: `AWC_WORKSPACES`
   - KV namespace: the namespace created above.
4. Save the Worker settings.
5. Deploy the updated `worker.js` from the release branch only after the user approves publication.

The existing `MAL_CLIENT_ID` secret remains required for the MAL read-only endpoints. The encrypted workspace endpoint does not require or receive the MAL token.

## API contract

- `GET /api/workspace?id=<32-hex-id>` returns the current version and encrypted record.
- `PUT /api/workspace?id=<32-hex-id>` accepts `baseVersion`, `iv`, `ciphertext`, and `updatedAt`.
- Writes use optimistic version checks. A stale `baseVersion` returns HTTP 409 with the current version and record.
- KV records expire after one year without an update.

## Security and operational notes

- The sync code contains a random 128-bit workspace identifier and a random 256-bit AES key.
- The encryption key is never sent to the Worker. Losing the code means the remote ciphertext cannot be decrypted.
- Anyone with the complete sync code can decrypt and replace that workspace. Treat it like a password.
- The Worker cannot merge or inspect workspace contents; conflict resolution is performed in the browser.
- KV is eventually consistent. Test cross-device read-after-write behavior and conflict handling in a staging namespace before production.
- Configure KV binding and deploy only after explicit release approval.

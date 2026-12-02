# AWC 2027 — Release readiness

This document tracks the release gate. The feature branch is not production.

## Implemented in the development branch

- React + TypeScript application foundation and responsive dark UI.
- Read-only MyAnimeList list sync through the existing Cloudflare Worker. The proxy explicitly forwards GET only; POST, PUT, PATCH and DELETE are rejected before any request reaches MAL. Local date overrides never write back to MAL. See [the MAL read-only security policy](MAL-READ-ONLY-POLICY.md).
- Local persistence for missions, categories, templates, cached MAL entries, activity history, date overrides and command profiles.
- Manual anime assignment, duplicate-assignment confirmation, MAL ID lookup and assignment history.
- Automatic, manual and mixed validations; mixed validations require both the automatic check and manual confirmation.
- Nested AND/OR rule groups and reusable rule templates.
- Official challenge-pack import with protected official categories and restorable mission snapshots; imported packages are structurally validated and checked against personal ID collisions before changes are applied.
- JSON backups with structural validation and backwards compatibility for older backups.
- Emergency recovery preserves the first raw local-storage copy, allows exact export, validates before restoration, requires explicit confirmation and retains the original recovery key.
- Editable start/finish dates while preserving the first imported MAL values.
- Stats dashboard, persistent activity feed and filters.
- Mission search by title, description, anime title or MAL ID; category/status filters and cards/list view.
- Hybrid global/profile-specific quick commands, favorites, command import/export, duplication, editing and copy-text actions.
- Floating quick-access menu with touch gesture support.
- PWA manifest, app icon and scoped network-first offline shell caching with app-owned cache cleanup.
- Linked rule templates are checked for drift: editing one linked rule detaches that instance instead of silently leaving it linked to stale shared content.

## Release blockers / work still required

- Confirm the final official AWC 2027 categories and missions; import only a verified official pack.
- Implement and test authenticated MAL OAuth if private-list access is required. Current list integration is read-only and uses the public username endpoint.
- Cloudflare staging is configured: D1 database `awc2027-workspaces-staging`, binding `AWC_DB`, and isolated Worker `awc2027-sync-staging`. The synthetic API test verified create/read/update/stale-version conflict and the test record was deleted. The corrected staging Worker was redeployed; a browser GET from the canonical GitHub Pages origin returned HTTP 200 with an empty workspace. Automated Worker tests now exercise the staging Worker directly: encrypted create/read, HMAC rejection and authenticated update, stale-version conflicts, DELETE rejection, and CORS allowlisting. The canonical GitHub Pages origin also returned HTTP 200 in a browser smoke test. Real app-to-Worker cross-device behavior is still pending.
- Automated CI suite contains 88 tests covering Worker versioning/HMAC authorization, AES-GCM encryption, sync-code handling, safe cloud-sync decisions (fast-forward, explicit conflicts and missing remote copies), complete backup export/restore round-trips, cross-collection workspace integrity (assignment IDs, validation references, categories, profiles and MAL cache uniqueness), strict ISO calendar date validation, numeric rule-input validation, official challenge-pack structure and collision checks, rule evaluation (including mixed and date rules), recovery metadata, PWA assets, service-worker cache scope/refresh/fallback behavior, linked-template drift detection independent of object key order, linked-template edit detection and D1 migration SQL.
- Playwright browser E2E suite (29/29 scenarios passed against the production-built Vite preview, including clean-device cloud restore/decryption, encrypted uploads, explicit conflict resolution, and separation of the staging cloud endpoint from the read-only MAL endpoint) run against the production-built Vite preview in CI: dashboard/navigation, local persistence after reload, backup export/import, malformed-storage recovery export, 390px and 320px mobile layouts, command bundle export/import, mission search/status filters, local date override persistence, safe linked-rule detachment, linked-template propagation to every linked mission, offline service-worker app-shell fallback, and mobile quick-access profiles/favorites. The latest additions cover malformed-backup preservation, missing-MAL-data pending state, MAL pagination, official-category protection, keyboard/responsive smoke checks, and Worker CORS/invalid-payload rejection. MAL mutation requests are explicitly guarded.
- Remaining manual checks are device- and environment-dependent: install the PWA on a real phone, verify real MAL/Worker behavior without writes, test Cloudflare D1 multi-device sync/conflicts through the AWC application, and verify accessibility with keyboard and screen reader.
- Perform manual browser QA on desktop and mobile, including install/offline behavior and touch interactions; automated Chromium coverage does not replace device-level checks.
- Verify the Cloudflare Worker configuration and production endpoints without exposing secrets.
- Verify GitHub Pages base path, PWA scope and service-worker cache behavior in a real deployment preview.
- Review accessibility, keyboard navigation, error handling and responsive layouts on real devices.
- Run a clean production build and confirm all GitHub Actions checks pass for the final release commit.

The complete manual verification plan is in [END-TO-END-QA.md](END-TO-END-QA.md).

## Publishing safeguards

- Work continues on `feature/react-foundation`.
- Keep the pull request in draft until release blockers are resolved.
- Do not merge to `main`, deploy GitHub Pages, or update the live Worker without the user's explicit approval.

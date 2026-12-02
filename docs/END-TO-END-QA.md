# AWC 2027 — End-to-end QA checklist

Run this checklist against a staging/preview deployment before merging or publishing.

## Automated browser checks
- [x] Chromium E2E: dashboard and section navigation.
- [x] Chromium E2E: local workspace persistence after reload.
- [x] Chromium E2E: backup export contains the saved categories and missions.
- [x] Chromium E2E: malformed local storage is preserved and the raw recovery copy can be exported.
- [x] Chromium E2E: dashboard/navigation, local persistence, backup export/import, malformed-storage recovery and mobile width.
- [x] Chromium E2E: command bundle export/import round-trip and mission text/status filtering.
- [x] Chromium E2E: no non-GET request is sent to a MAL API route.

## MAL integration
- [x] Playwright: paginate the MAL list response and verify entries from every page appear in the anime picker.
- [ ] Open the app against the real MAL Worker and confirm all live list pages load.
- [x] Playwright: cached MAL entries remain visible when the Worker/network is unavailable.
- [x] Confirm list refresh updates MAL fields without overwriting locally edited dates.
- [x] Search by anime title and MAL ID.
- [x] Playwright: look up an anime by MAL ID outside the personal list and confirm it is added only to the local workspace.
- [x] Playwright: reuse an anime across missions only after explicit confirmation; verify assignment and removal history.
- [x] Confirm assignment history records assign and remove actions.

## Mission and rule behavior
- [x] Playwright: create, edit and delete custom categories and missions.
- [x] Playwright: verify imported official categories cannot be renamed or deleted and official missions cannot be deleted.
- [x] Playwright: official missions can be edited and restored from their original snapshots.
- [x] Playwright: build a nested AND/OR rule using title and MAL ID fields; verify the nested OR evaluates independently.
- [x] Test every remaining supported field/operator combination.
- [x] Unit-test MAL ID numeric input validation and nonnegative score/episode thresholds.
- [x] Unit-test missing MAL data remains pending rather than incorrectly failing.
- [x] Playwright: remove an anime from the refreshed MAL response and verify its automatic requirement becomes pending.
- [x] Playwright: manual validation, optional comments, statistics totals and activity filters.
- [x] Playwright: edit MAL start/finish dates, reload, confirm local overrides persist and no write request is sent to MAL.
- [x] Playwright: edit one linked rule and confirm it detaches without changing the source rule.
- [x] Playwright: update a linked template and confirm the new rule propagates to every linked mission.
- [x] Playwright: copy/link a rule template, update it and verify every linked mission receives the update.
- [x] Unit-test linked-template drift detection when editing a linked rule, missing-template handling, copy isolation and key-order-independent comparisons.
- [x] Playwright: an individually edited linked rule detaches without changing other missions.

## Data portability and statistics
- [x] Export a backup, clear the workspace, restore the backup and compare categories, missions, assignments, history, dates, templates, profiles and commands.
- [x] Playwright: reject an invalid backup without replacing the existing workspace.
- [x] Unit-test malformed and incomplete backups, including duplicate IDs, missing category/template/profile references and invalid date keys.
- [x] Playwright: reject a malformed backup with a dangling category reference and confirm the current workspace remains unchanged.
- [x] Confirm a rejected backup leaves the current workspace unchanged and a valid backup restores all supported fields.
- [x] Simulate malformed local storage; the original value is preserved, a first-write-only `.recovery` copy is retained when possible and autosave stays paused.
- [x] Export the raw recovery copy without parsing or normalizing it; verify export does not write to either storage key.
- [x] Validate recovery data before restore; malformed JSON and invalid workspaces are rejected.
- [x] Restore only after explicit confirmation; retain the original `.recovery` copy unchanged.
- [ ] Verify the recovery flow in a real browser with quota/security exceptions.
- [x] Unit-test official pack schema, category/mission references, rule fields, duplicate IDs and collisions with personal content.
- [x] Unit-test workspace integrity: duplicate/invalid anime assignments, dangling validation results, missing categories, duplicate MAL cache entries, invalid calendar dates and active-profile references.
- [x] Unit-test strict ISO calendar date validation, including leap days and impossible dates.
- [x] Playwright: import a schema-valid synthetic official pack; verify personal content is preserved, official categories/missions are protected and mission snapshots can be restored.
- [ ] Import the final verified official AWC 2027 pack and verify custom content is preserved.
- [x] Playwright: filter mission activity by date, type and mission.
- [x] Unit-test unique vs total assignments, completed/in-progress/unassigned missions, requirement status totals, needs-review handling and activity filters.
- [x] Playwright: verify dashboard statistics totals and activity filters against the created workspace.

## Commands and mobile
- [x] Validate command bundle format, supported actions/scopes, duplicate IDs, profile references and navigation destinations before import.
- [x] Playwright: create, edit, duplicate, favorite, delete, export and import quick commands.
- [x] Playwright: verify global and profile-specific commands appear only in their intended profiles.
- [x] Playwright: execute copy-text, backup and navigation commands and verify no MAL writes.
- [x] Playwright: simulate a version-0 cloud endpoint and verify the UI uploads only AES-GCM ciphertext and an initial HMAC verifier.
- [x] Playwright: simulate a newer remote version with local edits; verify the conflict UI requires an explicit choice and signs the local upload.
- [ ] Test the cloud-sync command and real cross-device conflicts through the AWC application against the configured D1 staging environment.
- [x] Playwright: create a command profile, favorite a command, open mobile quick access at 320px and verify no horizontal overflow.
- [ ] Test the floating favorites bar, quick menu and touch gestures on a real phone.
- [x] Playwright: check horizontal overflow at 320px, 768px and desktop widths, keyboard focus progression and visible focus-ring contrast.
- [x] Playwright: verify section select controls and the quick-access profile selector expose accessible names.
- [ ] Manual: verify screen-reader announcements and touch navigation on a real device.

## Offline and encrypted multi-device sync
- [x] Unit-test service-worker network-first refresh, offline cache fallback, app-path scoping, API exclusion and app-owned cache cleanup.
- [ ] Install the PWA and open it offline after a successful first visit.
- [x] Playwright: verify the production-built service worker serves the cached app shell after network loss.
- [x] Playwright: verify local missions and cached MAL entries remain usable offline.
- [x] Confirm local missions and cached MAL entries remain accessible offline.
- [x] Create the staging D1 database, apply the SQL migration and bind it as AWC_DB to the dedicated staging Worker.
- [x] Manually exercise the staging API with synthetic data: initial create, GET, authenticated update, stale-version 409 and final GET; delete the synthetic row and verify COUNT(*) = 0.
- [x] Redeploy the staging Worker with the CORS allowlist correction; the canonical GitHub Pages origin returned HTTP 200 in a browser.
- [x] Directly test the staging Worker: encrypted create/read, HMAC rejection, authenticated update, stale-version 409, DELETE rejection and CORS allowlisting.
- [ ] Create a sync code on device A and sync the workspace.
- [ ] Enter the same code on a clean device B; confirm the remote workspace restores.
- [ ] Change data on device A and sync; reopen device B and confirm the update is detected.
- [ ] Make independent changes on both devices; confirm a version conflict is shown.
- [ ] Confirm an unchanged device automatically restores a newer remote version without prompting.
- [ ] Confirm a device with local edits still requires an explicit conflict choice when the remote version is newer.
- [ ] Confirm a previously synchronized workspace does not silently recreate a missing remote copy.
- [ ] Test both conflict choices: use cloud version and keep this device.
- [ ] Enter a wrong sync secret; confirm decryption or HMAC authorization fails without overwriting the remote workspace.
- [x] Unit-test rejected malformed/oversized workspace writes and missing initial authorization; verify no remote record is created.
- [x] Unit-test CORS preflight exposes only GET/PUT/OPTIONS and the canonical application origin.
- [x] Unit-test invalid MAL usernames, unknown proxy routes and missing Worker secrets fail without upstream requests.
- [x] Confirm the Worker never returns the HMAC verifier or receives the AES decryption key.

## Release gate
- [ ] All CI checks pass on the final commit.
- [ ] No production Worker or main changes are made before explicit approval.
- [ ] User approves merging the draft PR and publishing GitHub Pages.

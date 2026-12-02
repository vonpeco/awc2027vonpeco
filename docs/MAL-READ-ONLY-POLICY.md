# MyAnimeList read-only security policy

## Non-negotiable rule

The AWC 2027 application treats MyAnimeList (MAL) as a read-only source. It may retrieve the user's public anime list and anime metadata, but it must never create, update, score, re-status, delete, or otherwise mutate MAL entries.

## Technical enforcement

- The Cloudflare Worker exposes only read endpoints for MAL: `GET /api/animelist`, `GET /api/anime/:id` and `GET /api/search`.
- The Worker explicitly sends upstream requests using `method: "GET"`.
- Any non-GET request to a MAL proxy route is rejected with HTTP 405 before an upstream request is made.
- The only current `PUT` route is `/api/workspace`, which stores the user's separately encrypted AWC workspace in D1. It is not a MAL endpoint and does not receive a MAL access token.
- The frontend has no MAL OAuth access token and contains no MAL write endpoint or write operation.
- Assignments, mission state, comments, validation, and edited start/finish dates are local AWC data. Date overrides preserve the values originally read from MAL and never update the MAL account.

## Permission requirement for any future write capability

No future feature may write to MAL by default, in the background, during sync, on app opening, or as a side effect of editing an AWC mission. If write support is ever proposed, it must remain disabled unless the user explicitly approves the exact operation, target anime, and values immediately before sending it. The UI must show the proposed changes and require a separate confirmation for each write action. No blanket or remembered permission may silently authorize future writes.

## Regression tests

The Worker test suite verifies that MAL reads are forwarded as GET and that POST, PUT, PATCH, and DELETE requests to all MAL proxy routes return 405 without reaching MyAnimeList.

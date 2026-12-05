# MAL metadata used by challenge rules

The MAL proxy requests anime metadata for the user's list and for individual anime lookups/searches.

Requested fields include:
- Identity and artwork: ID, title, main picture
- Release: start/end dates, start season, broadcast
- Format and production: media type, status, studios, source material
- Content: genres, episode count, average episode duration, rating classification
- MAL metrics: mean score, rank, popularity, member/scoring counts, NSFW category
- Alternative titles, including English title

The rule engine maps MAL's `media_type` field to the format condition and reads release year from `start_date` (falling back to `start_season.year`). Genre and studio conditions support list matching. Additional conditions can evaluate English title, airing status, content rating, NSFW category, MAL rank, number of scoring users, and average episode duration (normalized to minutes).

Missing values remain pending/unknown. The application does not infer a missing format, year, genre, or studio.

This change updates source code only. It does not deploy or alter any running Cloudflare Worker. The deployment target and staging verification must be confirmed separately before rollout.


## Importing challenge criteria safely

The criteria-pack foundation stores a challenge's source text separately from its editable criteria. Pasted text is preserved verbatim in `originalText`; each non-empty line becomes an editable criterion with its source wording retained in `sourceText`.

Imported criteria default to **manual validation**. They are not assigned automatic MAL rules based on guessed interpretations. A criterion can later be configured as automatic or mixed only when an explicit rule is supplied. The record supports difficulty applicability, grouping, anime assignments, notes, evidence references, and progress status.

When an updated source is imported, matching criterion IDs or unchanged source wording retain progress, notes, anime assignments, and evidence. If wording changes while the number and order of lines remain stable, progress is matched by position. Criteria no longer present in the new import are marked retired and kept in the pack rather than silently deleted. This provides a safe basis for updating a challenge without losing history.

This is reusable data/import infrastructure with a review-before-save screen in the 90's Decade workspace. It does not seed the 52 official prompts automatically. The exact official wording must be supplied before those prompts are populated.


Criteria packs are included in local workspace persistence, encrypted cloud workspace snapshots, and JSON backup export/restore. Backup validation checks that every pack belongs to an existing challenge and that criterion IDs, difficulty values, validation modes, progress states, anime IDs, and evidence references have valid shapes. Older backups without criteria packs remain importable.

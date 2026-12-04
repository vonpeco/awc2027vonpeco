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

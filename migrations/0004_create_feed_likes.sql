CREATE TABLE IF NOT EXISTS feed_likes (
 slug TEXT NOT NULL REFERENCES awc_publications(slug),
 post_id TEXT NOT NULL,
 visitor TEXT NOT NULL,
 PRIMARY KEY (slug, post_id, visitor)
);

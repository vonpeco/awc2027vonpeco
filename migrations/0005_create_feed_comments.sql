CREATE TABLE IF NOT EXISTS feed_comments (id TEXT PRIMARY KEY, slug TEXT NOT NULL REFERENCES awc_publications(slug), post_id TEXT NOT NULL, name TEXT NOT NULL CHECK(length(name)<=60), body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 1000), created_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','archived')));
CREATE INDEX IF NOT EXISTS feed_comments_post ON feed_comments(slug,post_id,status,created_at);
CREATE INDEX IF NOT EXISTS feed_comments_recent ON feed_comments(slug,created_at);
CREATE TABLE IF NOT EXISTS feed_comment_settings (slug TEXT NOT NULL REFERENCES awc_publications(slug), post_id TEXT NOT NULL, accepting INTEGER NOT NULL DEFAULT 0 CHECK(accepting IN (0,1)), PRIMARY KEY(slug,post_id));

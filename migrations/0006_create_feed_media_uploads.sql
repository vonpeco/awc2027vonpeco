CREATE TABLE IF NOT EXISTS feed_media_uploads (
  workspace_id TEXT NOT NULL,
  nonce TEXT NOT NULL,
  attempted_at INTEGER NOT NULL,
  PRIMARY KEY (workspace_id, nonce)
);

CREATE INDEX IF NOT EXISTS feed_media_uploads_by_time
  ON feed_media_uploads (workspace_id, attempted_at);

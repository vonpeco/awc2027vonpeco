CREATE TABLE IF NOT EXISTS awc_publications (
  slug TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL UNIQUE,
  updated_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES awc_workspaces(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_awc_publications_updated_at
  ON awc_publications(updated_at);

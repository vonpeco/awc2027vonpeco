CREATE TABLE IF NOT EXISTS awc_workspaces (
  id TEXT PRIMARY KEY NOT NULL,
  version INTEGER NOT NULL CHECK (version >= 1),
  updated_at TEXT NOT NULL,
  iv TEXT NOT NULL,
  ciphertext TEXT NOT NULL,
  auth_key TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_awc_workspaces_updated_at
  ON awc_workspaces(updated_at);

CREATE TABLE IF NOT EXISTS ask_questions (
 id TEXT PRIMARY KEY,
 slug TEXT NOT NULL REFERENCES awc_publications(slug),
 question TEXT NOT NULL CHECK(length(question) BETWEEN 1 AND 1000),
 answer TEXT CHECK(answer IS NULL OR length(answer) BETWEEN 1 AND 4000),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','answered','archived')),
 created_at TEXT NOT NULL,
 answered_at TEXT
);
CREATE INDEX IF NOT EXISTS ask_questions_inbox ON ask_questions(slug,status,created_at);
CREATE TABLE IF NOT EXISTS ask_settings (
 slug TEXT PRIMARY KEY REFERENCES awc_publications(slug),
 accepting INTEGER NOT NULL DEFAULT 0 CHECK(accepting IN (0,1))
);

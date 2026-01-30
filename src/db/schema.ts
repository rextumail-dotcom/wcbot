export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  current_mode TEXT NOT NULL DEFAULT 'idle',
  active_project_id TEXT,
  gemini_conversation_id TEXT,
  claude_session_id TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ideas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  content TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'text',
  audio_message_id TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'drafting',
  plan_document TEXT,
  test_criteria TEXT,
  expected_results TEXT,
  source_ideas TEXT,
  gemini_messages TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS dev_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id TEXT NOT NULL REFERENCES plans(id),
  session_id TEXT NOT NULL REFERENCES sessions(id),
  entry_type TEXT NOT NULL,
  content TEXT NOT NULL,
  direction TEXT NOT NULL DEFAULT 'outbound',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS test_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id TEXT NOT NULL REFERENCES plans(id),
  session_id TEXT NOT NULL REFERENCES sessions(id),
  run_number INTEGER NOT NULL DEFAULT 1,
  test_name TEXT NOT NULL,
  expected_result TEXT,
  actual_result TEXT,
  passed INTEGER NOT NULL DEFAULT 0,
  error_output TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
`;

import { getDb } from './index.js';
import type { SessionRow } from './types.js';

export function getSession(id: string): SessionRow | undefined {
  return getDb().prepare('SELECT * FROM sessions WHERE id = ?').get(id) as SessionRow | undefined;
}

export function getOrCreateSession(id: string): SessionRow {
  const existing = getSession(id);
  if (existing) return existing;

  getDb().prepare(
    `INSERT INTO sessions (id, current_mode) VALUES (?, 'idle')`
  ).run(id);

  return getSession(id)!;
}

export function updateSessionMode(id: string, mode: string): void {
  getDb().prepare(
    `UPDATE sessions SET current_mode = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(mode, id);
}

export function updateSessionProject(id: string, projectId: string | null): void {
  getDb().prepare(
    `UPDATE sessions SET active_project_id = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(projectId, id);
}

export function updateSessionGemini(id: string, conversationId: string | null): void {
  getDb().prepare(
    `UPDATE sessions SET gemini_conversation_id = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(conversationId, id);
}

export function updateSessionClaude(id: string, sessionId: string | null): void {
  getDb().prepare(
    `UPDATE sessions SET claude_session_id = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(sessionId, id);
}

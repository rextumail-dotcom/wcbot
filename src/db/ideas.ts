import { getDb } from './index.js';
import type { IdeaRow } from './types.js';

export function createIdea(params: {
  sessionId: string;
  content: string;
  sourceType?: string;
  audioMessageId?: string;
}): IdeaRow {
  const { sessionId, content, sourceType = 'text', audioMessageId = null } = params;

  const result = getDb().prepare(
    `INSERT INTO ideas (session_id, content, source_type, audio_message_id) VALUES (?, ?, ?, ?)`
  ).run(sessionId, content, sourceType, audioMessageId);

  return getDb().prepare('SELECT * FROM ideas WHERE id = ?').get(result.lastInsertRowid) as IdeaRow;
}

export function getIdeasBySession(sessionId: string): IdeaRow[] {
  return getDb().prepare(
    'SELECT * FROM ideas WHERE session_id = ? ORDER BY created_at ASC'
  ).all(sessionId) as IdeaRow[];
}

export function getIdeaById(id: number): IdeaRow | undefined {
  return getDb().prepare('SELECT * FROM ideas WHERE id = ?').get(id) as IdeaRow | undefined;
}

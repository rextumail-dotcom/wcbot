import { getDb } from './index.js';
import type { DevLogRow } from './types.js';

export type EntryType = 'claude_output' | 'user_input' | 'auto_reply' | 'error';
export type Direction = 'inbound' | 'outbound' | 'system';

export function createDevLog(params: {
  planId: string;
  sessionId: string;
  entryType: EntryType;
  content: string;
  direction?: Direction;
}): DevLogRow {
  const { planId, sessionId, entryType, content, direction = 'outbound' } = params;

  const result = getDb().prepare(
    `INSERT INTO dev_logs (plan_id, session_id, entry_type, content, direction) VALUES (?, ?, ?, ?, ?)`
  ).run(planId, sessionId, entryType, content, direction);

  return getDb().prepare('SELECT * FROM dev_logs WHERE id = ?').get(result.lastInsertRowid) as DevLogRow;
}

export function getDevLogsByPlan(planId: string): DevLogRow[] {
  return getDb().prepare(
    'SELECT * FROM dev_logs WHERE plan_id = ? ORDER BY created_at ASC'
  ).all(planId) as DevLogRow[];
}

export function getRecentDevLogs(planId: string, limit: number = 20): DevLogRow[] {
  return getDb().prepare(
    'SELECT * FROM dev_logs WHERE plan_id = ? ORDER BY created_at DESC LIMIT ?'
  ).all(planId, limit) as DevLogRow[];
}

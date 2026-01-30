import { getDb } from './index.js';
import type { PlanRow } from './types.js';

export function createPlan(params: {
  id: string;
  sessionId: string;
  title: string;
  sourceIdeas?: number[];
}): PlanRow {
  const { id, sessionId, title, sourceIdeas } = params;

  getDb().prepare(
    `INSERT INTO plans (id, session_id, title, source_ideas) VALUES (?, ?, ?, ?)`
  ).run(id, sessionId, title, sourceIdeas ? JSON.stringify(sourceIdeas) : null);

  return getDb().prepare('SELECT * FROM plans WHERE id = ?').get(id) as PlanRow;
}

export function updatePlanStatus(id: string, status: string): void {
  getDb().prepare(
    `UPDATE plans SET status = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(status, id);
}

export function updatePlanDocument(id: string, document: string): void {
  getDb().prepare(
    `UPDATE plans SET plan_document = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(document, id);
}

export function updatePlanTestCriteria(id: string, testCriteria: unknown, expectedResults: unknown): void {
  getDb().prepare(
    `UPDATE plans SET test_criteria = ?, expected_results = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(JSON.stringify(testCriteria), JSON.stringify(expectedResults), id);
}

export function updatePlanGeminiMessages(id: string, messages: unknown): void {
  getDb().prepare(
    `UPDATE plans SET gemini_messages = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(JSON.stringify(messages), id);
}

export function finalizePlan(id: string, document: string, testCriteria: unknown, expectedResults: unknown): void {
  getDb().prepare(
    `UPDATE plans SET status = 'finalized', plan_document = ?, test_criteria = ?, expected_results = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(document, JSON.stringify(testCriteria), JSON.stringify(expectedResults), id);
}

export function getPlanById(id: string): PlanRow | undefined {
  return getDb().prepare('SELECT * FROM plans WHERE id = ?').get(id) as PlanRow | undefined;
}

export function getPlansBySession(sessionId: string): PlanRow[] {
  return getDb().prepare(
    'SELECT * FROM plans WHERE session_id = ? ORDER BY created_at DESC'
  ).all(sessionId) as PlanRow[];
}

export function getActivePlan(sessionId: string): PlanRow | undefined {
  return getDb().prepare(
    `SELECT p.* FROM plans p JOIN sessions s ON s.active_project_id = p.id WHERE s.id = ?`
  ).get(sessionId) as PlanRow | undefined;
}

export function getFinalizedPlans(sessionId: string): PlanRow[] {
  return getDb().prepare(
    `SELECT * FROM plans WHERE session_id = ? AND status IN ('finalized', 'in_progress') ORDER BY created_at DESC`
  ).all(sessionId) as PlanRow[];
}

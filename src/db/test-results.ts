import { getDb } from './index.js';
import type { TestResultRow } from './types.js';

export function createTestResult(params: {
  planId: string;
  sessionId: string;
  runNumber: number;
  testName: string;
  expectedResult?: string;
  actualResult?: string;
  passed: boolean;
  errorOutput?: string;
}): TestResultRow {
  const { planId, sessionId, runNumber, testName, expectedResult, actualResult, passed, errorOutput } = params;

  const result = getDb().prepare(
    `INSERT INTO test_results (plan_id, session_id, run_number, test_name, expected_result, actual_result, passed, error_output)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(planId, sessionId, runNumber, testName, expectedResult ?? null, actualResult ?? null, passed ? 1 : 0, errorOutput ?? null);

  return getDb().prepare('SELECT * FROM test_results WHERE id = ?').get(result.lastInsertRowid) as TestResultRow;
}

export function getTestResultsByRun(planId: string, runNumber: number): TestResultRow[] {
  return getDb().prepare(
    'SELECT * FROM test_results WHERE plan_id = ? AND run_number = ? ORDER BY id ASC'
  ).all(planId, runNumber) as TestResultRow[];
}

export function getLatestRunNumber(planId: string): number {
  const row = getDb().prepare(
    'SELECT MAX(run_number) as max_run FROM test_results WHERE plan_id = ?'
  ).get(planId) as { max_run: number | null } | undefined;
  return row?.max_run ?? 0;
}

export function getTestResultsByPlan(planId: string): TestResultRow[] {
  return getDb().prepare(
    'SELECT * FROM test_results WHERE plan_id = ? ORDER BY run_number ASC, id ASC'
  ).all(planId) as TestResultRow[];
}

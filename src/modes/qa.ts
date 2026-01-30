import path from 'node:path';
import type { ModeDispatchParams } from './types.js';
import { getSession, updateSessionMode } from '../db/sessions.js';
import { getActivePlan, updatePlanStatus } from '../db/plans.js';
import { createTestResult, getLatestRunNumber } from '../db/test-results.js';
import { runClaude } from '../claude/subprocess.js';
import { sendText, showLoadingAnimation } from '../line/send.js';
import { createLogger } from '../logger.js';

const log = createLogger('modes/qa');

export async function handleStartQa(params: ModeDispatchParams): Promise<void> {
  const { userId, replyToken, config } = params;

  const plan = getActivePlan(userId);
  if (!plan) {
    await sendText(userId, '沒有進行中的專案。', replyToken);
    return;
  }

  const projectDir = path.join(config.projectsDir, plan.id);
  const runNumber = getLatestRunNumber(plan.id) + 1;

  await showLoadingAnimation(userId);

  // Ask Claude to run the tests
  const testCriteria = plan.test_criteria ? JSON.parse(plan.test_criteria) : [];
  const prompt = `Please run all tests for this project and report the results. The test criteria are:\n\n${
    Array.isArray(testCriteria) ? testCriteria.map((t: string, i: number) => `${i + 1}. ${t}`).join('\n') : 'Run all available tests'
  }\n\nRun the tests and report each test result as PASS or FAIL with details.`;

  try {
    const result = await runClaude({
      prompt,
      projectDir,
      sessionId: getSession(userId)?.claude_session_id ?? undefined,
      timeoutMs: config.claude.timeoutMs,
      model: config.claude.model,
    });

    // Parse test results from Claude's output
    const { allPassed, results } = parseTestResults(result.output, testCriteria);

    // Store test results
    for (const tr of results) {
      createTestResult({
        planId: plan.id,
        sessionId: userId,
        runNumber,
        testName: tr.name,
        expectedResult: tr.expected,
        actualResult: tr.actual,
        passed: tr.passed,
        errorOutput: tr.error,
      });
    }

    if (allPassed) {
      // All tests pass → idle
      updatePlanStatus(plan.id, 'completed');
      updateSessionMode(userId, 'idle');
      await sendText(userId, `所有測試通過！（第 ${runNumber} 次執行）\n\n專案已完成。`, replyToken);
      return;
    }

    // Tests failed
    const failedTests = results.filter((r) => !r.passed);
    const maxRetries = config.qa.maxRetries;

    if (runNumber >= maxRetries) {
      updateSessionMode(userId, 'idle');
      await sendText(
        userId,
        `測試失敗且已達重試上限 (${maxRetries} 次)。\n\n失敗測試：\n${failedTests.map((t) => `- ${t.name}: ${t.error ?? 'FAIL'}`).join('\n')}`,
        replyToken,
      );
      return;
    }

    // Auto-transition back to dev mode for fix
    updateSessionMode(userId, 'dev');
    await sendText(
      userId,
      `測試失敗（第 ${runNumber}/${maxRetries} 次）。自動回到開發模式修復...\n\n失敗測試：\n${failedTests.map((t) => `- ${t.name}: ${t.error ?? 'FAIL'}`).join('\n')}`,
      replyToken,
    );

    // Auto-send fix request to Claude
    const fixPrompt = `The following tests failed. Please fix the code:\n\n${failedTests.map((t) => `Test: ${t.name}\nError: ${t.error ?? 'Failed'}\n`).join('\n')}`;

    const fixResult = await runClaude({
      prompt: fixPrompt,
      projectDir,
      sessionId: getSession(userId)?.claude_session_id ?? undefined,
      timeoutMs: config.claude.timeoutMs,
      model: config.claude.model,
    });

    await sendText(userId, `修復完成：\n\n${fixResult.output.slice(0, 4000)}`);
  } catch (err) {
    log.error('QA execution failed', { error: String(err) });
    await sendText(userId, `測試執行失敗：${String(err)}`, replyToken);
  }
}

interface TestResultParsed {
  name: string;
  passed: boolean;
  expected?: string;
  actual?: string;
  error?: string;
}

function parseTestResults(
  output: string,
  criteria: string[],
): { allPassed: boolean; results: TestResultParsed[] } {
  const results: TestResultParsed[] = [];

  // Try to extract pass/fail from output
  const passPattern = /(?:PASS|✓|✅|passed)\s*[:\-]?\s*(.+)/gi;
  const failPattern = /(?:FAIL|✗|❌|failed)\s*[:\-]?\s*(.+)/gi;

  let match;
  while ((match = passPattern.exec(output)) !== null) {
    results.push({
      name: match[1]!.trim().slice(0, 200),
      passed: true,
    });
  }

  while ((match = failPattern.exec(output)) !== null) {
    results.push({
      name: match[1]!.trim().slice(0, 200),
      passed: false,
      error: match[1]!.trim().slice(0, 500),
    });
  }

  // If no specific results parsed, treat whole output as a single test
  if (results.length === 0) {
    const passed = /all\s+tests?\s+pass/i.test(output) ||
      (/pass/i.test(output) && !/fail/i.test(output));

    results.push({
      name: 'Overall test run',
      passed,
      actual: output.slice(0, 500),
      error: passed ? undefined : output.slice(0, 500),
    });
  }

  const allPassed = results.every((r) => r.passed);
  return { allPassed, results };
}

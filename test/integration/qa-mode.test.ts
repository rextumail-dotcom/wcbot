import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getOrCreateSession, updateSessionProject } from '../../src/db/sessions.js';
import { createPlan, finalizePlan, getPlanById } from '../../src/db/plans.js';
import { getTestResultsByPlan } from '../../src/db/test-results.js';
import type { WcbotConfig } from '../../src/config/types.js';

vi.mock('../../src/line/send.js', () => ({
  sendText: vi.fn().mockResolvedValue(undefined),
  showLoadingAnimation: vi.fn().mockResolvedValue(undefined),
  initLineClient: vi.fn(),
}));

vi.mock('../../src/claude/subprocess.js', () => ({
  runClaude: vi.fn().mockResolvedValue({
    sessionId: 'claude-session-1',
    output: 'All tests passed!\n\nPASS: Unit test 1\nPASS: Unit test 2',
    isQuestion: false,
    exitCode: 0,
  }),
}));

const mockConfig: WcbotConfig = {
  port: 3000,
  line: { channelAccessToken: 'token', channelSecret: 'secret' },
  deepgram: { apiKey: '', model: 'nova-3' },
  gemini: { apiKey: '', model: 'gemini-2.0-flash' },
  claude: { apiKey: 'test-key', model: 'claude-sonnet-4-20250514', timeoutMs: 300000 },
  database: { path: ':memory:' },
  qa: { maxRetries: 5 },
  projectsDir: '/tmp/test-projects',
};

describe('QA Mode', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getOrCreateSession('U_TEST');
  });

  it('runs tests and records results when all pass', async () => {
    createPlan({ id: 'plan-qa-1', sessionId: 'U_TEST', title: 'QA Test Plan' });
    finalizePlan('plan-qa-1', '# QA Plan', ['Test case 1', 'Test case 2'], ['Pass', 'Pass']);
    updateSessionProject('U_TEST', 'plan-qa-1');

    const { handleStartQa } = await import('../../src/modes/qa.js');
    const { sendText } = await import('../../src/line/send.js');

    await handleStartQa({
      userId: 'U_TEST',
      replyToken: 'reply123',
      text: '',
      messageType: 'text',
      config: mockConfig,
    });

    const results = getTestResultsByPlan('plan-qa-1');
    expect(results.length).toBeGreaterThan(0);

    // All tests should pass
    const allPassed = results.every((r) => r.passed === 1);
    expect(allPassed).toBe(true);

    // Plan should be marked as completed
    const plan = getPlanById('plan-qa-1');
    expect(plan!.status).toBe('completed');
  });
});

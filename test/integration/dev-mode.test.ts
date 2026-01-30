import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getOrCreateSession, updateSessionProject } from '../../src/db/sessions.js';
import { createPlan, finalizePlan } from '../../src/db/plans.js';
import { getDevLogsByPlan } from '../../src/db/dev-logs.js';
import type { WcbotConfig } from '../../src/config/types.js';

vi.mock('../../src/line/send.js', () => ({
  sendText: vi.fn().mockResolvedValue(undefined),
  showLoadingAnimation: vi.fn().mockResolvedValue(undefined),
  initLineClient: vi.fn(),
}));

vi.mock('../../src/claude/subprocess.js', () => ({
  runClaude: vi.fn().mockResolvedValue({
    sessionId: 'claude-session-1',
    output: 'I have created the project structure.',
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

describe('Dev Mode', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getOrCreateSession('U_TEST');
  });

  it('starts development with a finalized plan', async () => {
    const plan = createPlan({ id: 'plan-1', sessionId: 'U_TEST', title: 'Test Plan' });
    finalizePlan('plan-1', '# Test Plan\n\nBuild a thing', ['test 1'], ['result 1']);
    updateSessionProject('U_TEST', 'plan-1');

    const { handleStartDev } = await import('../../src/modes/dev.js');
    const { sendText } = await import('../../src/line/send.js');

    await handleStartDev({
      userId: 'U_TEST',
      replyToken: 'reply123',
      text: '',
      messageType: 'text',
      config: mockConfig,
    });

    expect(sendText).toHaveBeenCalled();
    const logs = getDevLogsByPlan('plan-1');
    expect(logs.length).toBeGreaterThanOrEqual(1);
    expect(logs[0]!.entry_type).toBe('claude_output');
  });

  it('sends user messages to Claude', async () => {
    const plan = createPlan({ id: 'plan-2', sessionId: 'U_TEST', title: 'Test Plan 2' });
    finalizePlan('plan-2', '# Test Plan 2', ['test 1'], ['result 1']);
    updateSessionProject('U_TEST', 'plan-2');

    const { handleDevMessage } = await import('../../src/modes/dev.js');

    await handleDevMessage({
      userId: 'U_TEST',
      replyToken: 'reply123',
      text: 'Please add error handling',
      messageType: 'text',
      config: mockConfig,
    });

    const logs = getDevLogsByPlan('plan-2');
    const userLogs = logs.filter((l) => l.entry_type === 'user_input');
    expect(userLogs).toHaveLength(1);
    expect(userLogs[0]!.content).toBe('Please add error handling');
  });
});

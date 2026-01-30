import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getOrCreateSession } from '../../src/db/sessions.js';
import { createIdea, getIdeasBySession } from '../../src/db/ideas.js';
import { getPlansBySession } from '../../src/db/plans.js';
import type { WcbotConfig } from '../../src/config/types.js';

vi.mock('../../src/line/send.js', () => ({
  sendText: vi.fn().mockResolvedValue(undefined),
  showLoadingAnimation: vi.fn().mockResolvedValue(undefined),
  initLineClient: vi.fn(),
}));

vi.mock('../../src/ai/gemini.js', () => ({
  callGemini: vi.fn().mockResolvedValue('QUESTION: What framework do you prefer?'),
}));

const mockConfig: WcbotConfig = {
  port: 3000,
  line: { channelAccessToken: 'token', channelSecret: 'secret' },
  deepgram: { apiKey: '', model: 'nova-3' },
  gemini: { apiKey: 'test-gemini-key', model: 'gemini-2.0-flash' },
  claude: { apiKey: '', model: 'claude-sonnet-4-20250514', timeoutMs: 300000 },
  database: { path: ':memory:' },
  qa: { maxRetries: 5 },
  projectsDir: '/tmp/projects',
};

describe('Plan Mode', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getOrCreateSession('U_TEST');
  });

  it('requires ideas before starting plan', async () => {
    const { handleStartPlan } = await import('../../src/modes/plan.js');
    const { sendText } = await import('../../src/line/send.js');

    await handleStartPlan({
      userId: 'U_TEST',
      replyToken: 'reply123',
      text: '',
      messageType: 'text',
      config: mockConfig,
    });

    expect(sendText).toHaveBeenCalledWith(
      'U_TEST',
      '沒有已記錄的想法。請先使用 /new 記錄想法。',
      'reply123',
    );
  });

  it('creates a plan when ideas exist', async () => {
    createIdea({ sessionId: 'U_TEST', content: 'Build a REST API' });
    createIdea({ sessionId: 'U_TEST', content: 'Use TypeScript' });

    const { handleStartPlan } = await import('../../src/modes/plan.js');

    await handleStartPlan({
      userId: 'U_TEST',
      replyToken: 'reply123',
      text: '',
      messageType: 'text',
      config: mockConfig,
    });

    const plans = getPlansBySession('U_TEST');
    expect(plans.length).toBeGreaterThanOrEqual(1);
  });
});

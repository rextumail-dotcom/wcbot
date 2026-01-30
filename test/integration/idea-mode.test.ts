import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getOrCreateSession } from '../../src/db/sessions.js';
import { getIdeasBySession } from '../../src/db/ideas.js';
import { handleIdeaMode } from '../../src/modes/idea.js';
import type { ModeDispatchParams } from '../../src/modes/types.js';
import type { WcbotConfig } from '../../src/config/types.js';

// Mock LINE send module
vi.mock('../../src/line/send.js', () => ({
  sendText: vi.fn().mockResolvedValue(undefined),
  showLoadingAnimation: vi.fn().mockResolvedValue(undefined),
  initLineClient: vi.fn(),
}));

const mockConfig: WcbotConfig = {
  port: 3000,
  line: { channelAccessToken: 'token', channelSecret: 'secret' },
  deepgram: { apiKey: '', model: 'nova-3' },
  gemini: { apiKey: '', model: 'gemini-2.0-flash' },
  claude: { apiKey: '', model: 'claude-sonnet-4-20250514', timeoutMs: 300000 },
  database: { path: ':memory:' },
  qa: { maxRetries: 5 },
  projectsDir: '/tmp/projects',
};

describe('Idea Mode', () => {
  beforeEach(() => {
    getOrCreateSession('U_TEST');
  });

  it('records a text idea', async () => {
    const params: ModeDispatchParams = {
      userId: 'U_TEST',
      replyToken: 'reply123',
      text: 'Build a chat app',
      messageType: 'text',
      config: mockConfig,
    };

    await handleIdeaMode(params);

    const ideas = getIdeasBySession('U_TEST');
    expect(ideas).toHaveLength(1);
    expect(ideas[0]!.content).toBe('Build a chat app');
    expect(ideas[0]!.source_type).toBe('text');
  });

  it('records multiple ideas', async () => {
    const base: ModeDispatchParams = {
      userId: 'U_TEST',
      messageType: 'text',
      config: mockConfig,
      text: '',
    };

    await handleIdeaMode({ ...base, text: 'Idea 1' });
    await handleIdeaMode({ ...base, text: 'Idea 2' });
    await handleIdeaMode({ ...base, text: 'Idea 3' });

    const ideas = getIdeasBySession('U_TEST');
    expect(ideas).toHaveLength(3);
  });

  it('rejects empty input', async () => {
    const { sendText } = await import('../../src/line/send.js');

    await handleIdeaMode({
      userId: 'U_TEST',
      text: '   ',
      messageType: 'text',
      config: mockConfig,
    });

    const ideas = getIdeasBySession('U_TEST');
    expect(ideas).toHaveLength(0);
    expect(sendText).toHaveBeenCalledWith('U_TEST', '請輸入想法內容。', undefined);
  });
});

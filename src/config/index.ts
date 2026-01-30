import { validateEnv, getEnv, getEnvInt } from './env.js';
import type { WcbotConfig } from './types.js';

let cachedConfig: WcbotConfig | null = null;

export function loadConfig(): WcbotConfig {
  if (cachedConfig) return cachedConfig;

  validateEnv();

  cachedConfig = {
    port: getEnvInt('PORT', 3000),
    line: {
      channelAccessToken: getEnv('LINE_CHANNEL_ACCESS_TOKEN'),
      channelSecret: getEnv('LINE_CHANNEL_SECRET'),
    },
    deepgram: {
      apiKey: getEnv('DEEPGRAM_API_KEY'),
      model: getEnv('DEEPGRAM_MODEL', 'nova-3'),
    },
    gemini: {
      apiKey: getEnv('GEMINI_API_KEY'),
      model: getEnv('GEMINI_MODEL', 'gemini-2.0-flash'),
    },
    claude: {
      apiKey: getEnv('ANTHROPIC_API_KEY'),
      model: getEnv('CLAUDE_MODEL', 'claude-sonnet-4-20250514'),
      timeoutMs: getEnvInt('CLAUDE_TIMEOUT_MS', 300_000),
    },
    database: {
      path: getEnv('DATABASE_PATH', './data/wcbot.db'),
    },
    qa: {
      maxRetries: getEnvInt('MAX_QA_RETRIES', 5),
    },
    projectsDir: getEnv('PROJECTS_DIR', '/projects'),
  };

  return cachedConfig;
}

export function resetConfig(): void {
  cachedConfig = null;
}

export type { WcbotConfig } from './types.js';
export { DEFAULT_AUTO_REPLY_PATTERNS } from './auto-reply-patterns.js';
export type { AutoReplyPattern } from './auto-reply-patterns.js';

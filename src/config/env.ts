const REQUIRED_VARS = [
  'LINE_CHANNEL_ACCESS_TOKEN',
  'LINE_CHANNEL_SECRET',
] as const;

const OPTIONAL_VARS = [
  'PORT',
  'DEEPGRAM_API_KEY',
  'GEMINI_API_KEY',
  'GEMINI_MODEL',
  'ANTHROPIC_API_KEY',
  'CLAUDE_MODEL',
  'CLAUDE_TIMEOUT_MS',
  'DATABASE_PATH',
  'MAX_QA_RETRIES',
  'PROJECTS_DIR',
] as const;

export function validateEnv(): void {
  const missing: string[] = [];
  for (const key of REQUIRED_VARS) {
    if (!process.env[key]) {
      missing.push(key);
    }
  }
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

export function getEnv(key: string, defaultValue?: string): string {
  return process.env[key] ?? defaultValue ?? '';
}

export function getEnvInt(key: string, defaultValue: number): number {
  const val = process.env[key];
  if (!val) return defaultValue;
  const parsed = parseInt(val, 10);
  return isNaN(parsed) ? defaultValue : parsed;
}

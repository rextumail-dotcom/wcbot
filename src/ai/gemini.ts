import type { GeminiMessage, GeminiConfig } from './types.js';
import { createLogger } from '../logger.js';
import { retryWithBackoff } from '../utils/retry.js';

const log = createLogger('ai/gemini');

interface GeminiApiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

export async function callGemini(params: {
  config: GeminiConfig;
  systemPrompt: string;
  messages: GeminiMessage[];
}): Promise<string> {
  const { config, systemPrompt, messages } = params;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${config.model}:generateContent?key=${config.apiKey}`;

  const body = {
    system_instruction: {
      parts: [{ text: systemPrompt }],
    },
    contents: messages.map((msg) => ({
      role: msg.role,
      parts: msg.parts,
    })),
  };

  const response = await retryWithBackoff(async () => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(`Gemini API error (HTTP ${res.status}): ${detail}`);
    }

    return res;
  });

  const payload = await response.json() as GeminiApiResponse;
  const text = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

  if (!text) {
    throw new Error('Gemini response missing text content');
  }

  log.info('Gemini response received', { length: text.length });
  return text;
}

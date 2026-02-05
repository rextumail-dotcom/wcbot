import Anthropic from '@anthropic-ai/sdk';
import type { ClaudeResult } from './types.js';
import { createLogger } from '../logger.js';

const log = createLogger('claude/api');

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!client) {
    client = new Anthropic();
  }
  return client;
}

export interface ApiRunParams {
  prompt: string;
  model?: string;
  maxTokens?: number;
  systemPrompt?: string;
}

export async function runClaudeApi(params: ApiRunParams): Promise<ClaudeResult> {
  const { prompt, model = 'claude-sonnet-4-20250514', maxTokens = 4096, systemPrompt } = params;

  log.info('Calling Anthropic API', { model, promptLength: prompt.length });

  const startTime = Date.now();

  try {
    const anthropic = getClient();

    const response = await anthropic.messages.create({
      model,
      max_tokens: maxTokens,
      system: systemPrompt || 'You are a helpful assistant. Respond concisely.',
      messages: [
        { role: 'user', content: prompt }
      ],
    });

    const elapsed = Date.now() - startTime;

    // Extract text from response
    let output = '';
    for (const block of response.content) {
      if (block.type === 'text') {
        output += block.text;
      }
    }

    log.info('API response received', { elapsed, outputLength: output.length });

    return {
      sessionId: response.id,
      output,
      isQuestion: false,
      exitCode: 0,
    };
  } catch (err) {
    const elapsed = Date.now() - startTime;
    log.error('API call failed', { elapsed, error: String(err) });
    throw new Error(`Anthropic API failed: ${String(err)}`);
  }
}

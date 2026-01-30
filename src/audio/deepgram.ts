import type { TranscriptionRequest, TranscriptionResult } from './types.js';
import { createLogger } from '../logger.js';

const log = createLogger('audio/deepgram');

const DEFAULT_BASE_URL = 'https://api.deepgram.com/v1';
const DEFAULT_MODEL = 'nova-3';

export async function transcribeWithDeepgram(params: TranscriptionRequest): Promise<TranscriptionResult> {
  const model = params.model ?? DEFAULT_MODEL;
  const url = new URL(`${DEFAULT_BASE_URL}/listen`);
  url.searchParams.set('model', model);
  if (params.language) {
    url.searchParams.set('language', params.language);
  }

  const response = await fetch(url.toString(), {
    method: 'POST',
    headers: {
      'Authorization': `Token ${params.apiKey}`,
      'Content-Type': params.mime ?? 'application/octet-stream',
    },
    body: new Uint8Array(params.buffer),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Deepgram transcription failed (HTTP ${response.status}): ${detail}`);
  }

  const payload = await response.json() as {
    results?: {
      channels?: Array<{
        alternatives?: Array<{
          transcript?: string;
        }>;
      }>;
    };
  };

  const transcript = payload.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim();
  if (!transcript) {
    throw new Error('Deepgram response missing transcript');
  }

  log.info('Transcription complete', { model, length: transcript.length });

  return { text: transcript, model };
}

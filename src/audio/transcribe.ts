import fs from 'node:fs';
import { downloadLineMedia } from '../line/download.js';
import { transcribeWithDeepgram } from './deepgram.js';
import type { TranscriptionResult } from './types.js';
import { createLogger } from '../logger.js';

const log = createLogger('audio/transcribe');

export async function transcribeAudioMessage(params: {
  messageId: string;
  channelAccessToken: string;
  deepgramApiKey: string;
  language?: string;
}): Promise<TranscriptionResult> {
  const { messageId, channelAccessToken, deepgramApiKey, language } = params;

  // Download audio from LINE
  const downloaded = await downloadLineMedia(messageId, channelAccessToken);

  try {
    // Read file into buffer
    const buffer = await fs.promises.readFile(downloaded.path);

    // Transcribe with Deepgram
    const result = await transcribeWithDeepgram({
      buffer,
      mime: downloaded.contentType,
      language,
      apiKey: deepgramApiKey,
    });

    log.info('Audio transcribed', { messageId, text: result.text.slice(0, 50) });
    return result;
  } finally {
    // Clean up temp file
    await fs.promises.unlink(downloaded.path).catch(() => {});
  }
}

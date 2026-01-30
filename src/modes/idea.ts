import type { ModeDispatchParams } from './types.js';
import { createIdea } from '../db/ideas.js';
import { transcribeAudioMessage } from '../audio/transcribe.js';
import { sendText } from '../line/send.js';
import { createLogger } from '../logger.js';

const log = createLogger('modes/idea');

export async function handleIdeaMode(params: ModeDispatchParams): Promise<void> {
  const { userId, replyToken, text, messageType, audioMessageId, config } = params;

  let content = text;
  let sourceType = 'text';

  if (messageType === 'audio' && audioMessageId) {
    if (!config.deepgram.apiKey) {
      await sendText(userId, '語音轉錄功能未設定。請使用文字輸入。', replyToken);
      return;
    }

    try {
      const result = await transcribeAudioMessage({
        messageId: audioMessageId,
        channelAccessToken: config.line.channelAccessToken,
        deepgramApiKey: config.deepgram.apiKey,
      });
      content = result.text;
      sourceType = 'voice';
    } catch (err) {
      log.error('Transcription failed', { error: String(err) });
      await sendText(userId, '語音轉錄失敗，請再試一次或使用文字輸入。', replyToken);
      return;
    }
  }

  if (!content.trim()) {
    await sendText(userId, '請輸入想法內容。', replyToken);
    return;
  }

  createIdea({
    sessionId: userId,
    content: content.trim(),
    sourceType,
    audioMessageId: audioMessageId,
  });

  const preview = content.trim().slice(0, 100);
  await sendText(userId, `已記錄：${preview}${content.length > 100 ? '...' : ''}`, replyToken);
}

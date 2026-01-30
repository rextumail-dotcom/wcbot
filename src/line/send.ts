import { messagingApi } from '@line/bot-sdk';
import { createLogger } from '../logger.js';
import { truncateText } from '../utils/truncate.js';

const log = createLogger('line/send');

let client: messagingApi.MessagingApiClient | null = null;

export function initLineClient(channelAccessToken: string): void {
  client = new messagingApi.MessagingApiClient({ channelAccessToken });
}

function getClient(): messagingApi.MessagingApiClient {
  if (!client) throw new Error('LINE client not initialized. Call initLineClient() first.');
  return client;
}

export async function replyText(replyToken: string, text: string): Promise<void> {
  const truncated = truncateText(text);
  try {
    await getClient().replyMessage({
      replyToken,
      messages: [{ type: 'text', text: truncated }],
    });
  } catch (err) {
    log.error('Failed to reply', { error: String(err) });
    throw err;
  }
}

export async function pushText(to: string, text: string): Promise<void> {
  const truncated = truncateText(text);
  try {
    await getClient().pushMessage({
      to,
      messages: [{ type: 'text', text: truncated }],
    });
  } catch (err) {
    log.error('Failed to push message', { to, error: String(err) });
    throw err;
  }
}

export async function sendText(to: string, text: string, replyToken?: string): Promise<void> {
  if (replyToken) {
    await replyText(replyToken, text);
  } else {
    await pushText(to, text);
  }
}

export async function showLoadingAnimation(chatId: string, seconds: number = 10): Promise<void> {
  try {
    await getClient().showLoadingAnimation({
      chatId,
      loadingSeconds: seconds,
    });
  } catch {
    // Loading animation is best-effort
  }
}

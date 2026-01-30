import type { LineWebhookBody, LineWebhookEvent } from './types.js';
import { parseCommand } from './commands.js';
import { createLogger } from '../logger.js';
import { dispatchMode } from '../modes/index.js';
import type { WcbotConfig } from '../config/types.js';

const log = createLogger('line/handlers');

export interface HandlerContext {
  config: WcbotConfig;
}

export function createEventHandler(ctx: HandlerContext) {
  return async (body: LineWebhookBody): Promise<void> => {
    for (const event of body.events) {
      try {
        await handleEvent(event, ctx);
      } catch (err) {
        log.error('Event handling failed', { eventType: event.type, error: String(err) });
      }
    }
  };
}

async function handleEvent(event: LineWebhookEvent, ctx: HandlerContext): Promise<void> {
  switch (event.type) {
    case 'message':
      await handleMessage(event, ctx);
      break;
    case 'follow':
      log.info('User followed', { userId: event.source.userId });
      break;
    case 'unfollow':
      log.info('User unfollowed', { userId: event.source.userId });
      break;
    default:
      log.debug('Unhandled event type', { type: event.type });
  }
}

async function handleMessage(event: LineWebhookEvent, ctx: HandlerContext): Promise<void> {
  const userId = event.source.userId;
  if (!userId) {
    log.warn('Message event without userId');
    return;
  }

  const message = event.message;
  if (!message) return;

  switch (message.type) {
    case 'text': {
      const text = message.text ?? '';
      const parsed = parseCommand(text);

      await dispatchMode({
        userId,
        replyToken: event.replyToken,
        text,
        command: parsed ?? undefined,
        messageType: 'text',
        config: ctx.config,
      });
      break;
    }
    case 'audio': {
      await dispatchMode({
        userId,
        replyToken: event.replyToken,
        text: '',
        messageType: 'audio',
        audioMessageId: message.id,
        config: ctx.config,
      });
      break;
    }
    default:
      log.debug('Unhandled message type', { type: message.type });
  }
}

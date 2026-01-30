import type { Request, Response, NextFunction } from 'express';
import { validateLineSignature } from './signature.js';
import { createLogger } from '../logger.js';
import type { LineWebhookBody } from './types.js';

const log = createLogger('line/webhook');

export interface WebhookOptions {
  channelSecret: string;
  onEvents: (body: LineWebhookBody) => Promise<void>;
}

function readRawBody(req: Request): string | null {
  const raw = (req as { rawBody?: string | Buffer }).rawBody ??
    (typeof req.body === 'string' || Buffer.isBuffer(req.body) ? req.body : null);
  if (!raw) return null;
  return Buffer.isBuffer(raw) ? raw.toString('utf-8') : raw;
}

function parseBody(req: Request, rawBody: string): LineWebhookBody | null {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as LineWebhookBody;
  }
  try {
    return JSON.parse(rawBody) as LineWebhookBody;
  } catch {
    return null;
  }
}

export function createWebhookMiddleware(options: WebhookOptions) {
  const { channelSecret, onEvents } = options;

  return async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    try {
      const signature = req.headers['x-line-signature'];
      if (!signature || typeof signature !== 'string') {
        res.status(400).json({ error: 'Missing X-Line-Signature header' });
        return;
      }

      const rawBody = readRawBody(req);
      if (!rawBody) {
        res.status(400).json({ error: 'Missing request body' });
        return;
      }

      if (!validateLineSignature(rawBody, signature, channelSecret)) {
        log.warn('Webhook signature validation failed');
        res.status(401).json({ error: 'Invalid signature' });
        return;
      }

      const body = parseBody(req, rawBody);
      if (!body) {
        res.status(400).json({ error: 'Invalid webhook payload' });
        return;
      }

      // Respond immediately to avoid LINE platform timeout
      res.status(200).json({ status: 'ok' });

      // Process events asynchronously
      if (body.events && body.events.length > 0) {
        log.info(`Received ${body.events.length} webhook events`);
        await onEvents(body).catch((err) => {
          log.error('Webhook handler failed', { error: String(err) });
        });
      }
    } catch (err) {
      log.error('Webhook error', { error: String(err) });
      if (!res.headersSent) {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };
}

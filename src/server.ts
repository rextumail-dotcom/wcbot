import express from 'express';
import bodyParser from 'body-parser';
import { createWebhookMiddleware } from './line/webhook.js';
import { createEventHandler } from './line/handlers.js';
import type { WcbotConfig } from './config/types.js';
import { createLogger } from './logger.js';

const log = createLogger('server');

export function createApp(config: WcbotConfig): express.Express {
  const app = express();

  // Capture raw body for signature verification
  app.use(
    bodyParser.json({
      verify: (req, _res, buf) => {
        (req as { rawBody?: Buffer }).rawBody = buf;
      },
    }),
  );

  // Health check
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // LINE Webhook
  const eventHandler = createEventHandler({ config });
  const webhookMiddleware = createWebhookMiddleware({
    channelSecret: config.line.channelSecret,
    onEvents: eventHandler,
  });

  app.post('/webhook', webhookMiddleware);

  // Error handler
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    log.error('Unhandled error', { error: err.message });
    if (!res.headersSent) {
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return app;
}

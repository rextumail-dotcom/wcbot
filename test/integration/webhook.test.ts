import { describe, it, expect, vi } from 'vitest';
import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { createWebhookMiddleware } from '../../src/line/webhook.js';

function sign(body: string, secret: string): string {
  return crypto.createHmac('SHA256', secret).update(body).digest('base64');
}

const SECRET = 'test-secret';

function createMockReqRes(body: object, headers: Record<string, string> = {}) {
  const bodyStr = JSON.stringify(body);
  const buf = Buffer.from(bodyStr);

  const req = {
    headers: {
      'content-type': 'application/json',
      ...headers,
    },
    body,
    rawBody: buf,
  } as unknown as Request;

  let resolvePromise: (val: { status: number; data: unknown }) => void;
  const promise = new Promise<{ status: number; data: unknown }>((r) => { resolvePromise = r; });

  const res = {
    statusCode: 200,
    headersSent: false,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(data: unknown) {
      this.headersSent = true;
      resolvePromise!({ status: this.statusCode, data });
      return this;
    },
  } as unknown as Response;

  return { req, res, promise };
}

describe('Webhook Integration', () => {
  it('rejects missing signature', async () => {
    const onEvents = vi.fn().mockResolvedValue(undefined);
    const middleware = createWebhookMiddleware({ channelSecret: SECRET, onEvents });

    const { req, res, promise } = createMockReqRes({ events: [] }, {});
    middleware(req, res, (() => {}) as NextFunction);

    const result = await promise;
    expect(result.status).toBe(400);
    expect(onEvents).not.toHaveBeenCalled();
  });

  it('rejects invalid signature', async () => {
    const onEvents = vi.fn().mockResolvedValue(undefined);
    const middleware = createWebhookMiddleware({ channelSecret: SECRET, onEvents });

    const { req, res, promise } = createMockReqRes({ events: [] }, {
      'x-line-signature': 'invalid-signature',
    });
    middleware(req, res, (() => {}) as NextFunction);

    const result = await promise;
    expect(result.status).toBe(401);
    expect(onEvents).not.toHaveBeenCalled();
  });

  it('accepts valid signature and processes events', async () => {
    const onEvents = vi.fn().mockResolvedValue(undefined);
    const middleware = createWebhookMiddleware({ channelSecret: SECRET, onEvents });

    const payload = { events: [{ type: 'message', source: { type: 'user', userId: 'U123' } }] };
    const bodyStr = JSON.stringify(payload);
    const signature = sign(bodyStr, SECRET);

    const { req, res, promise } = createMockReqRes(payload, {
      'x-line-signature': signature,
    });
    middleware(req, res, (() => {}) as NextFunction);

    const result = await promise;
    expect(result.status).toBe(200);

    // Wait for async handler
    await new Promise((r) => setTimeout(r, 50));
    expect(onEvents).toHaveBeenCalledTimes(1);
    expect(onEvents).toHaveBeenCalledWith(payload);
  });

  it('returns 200 even with empty events', async () => {
    const onEvents = vi.fn().mockResolvedValue(undefined);
    const middleware = createWebhookMiddleware({ channelSecret: SECRET, onEvents });

    const payload = { events: [] };
    const bodyStr = JSON.stringify(payload);
    const signature = sign(bodyStr, SECRET);

    const { req, res, promise } = createMockReqRes(payload, {
      'x-line-signature': signature,
    });
    middleware(req, res, (() => {}) as NextFunction);

    const result = await promise;
    expect(result.status).toBe(200);
    expect(onEvents).not.toHaveBeenCalled();
  });
});

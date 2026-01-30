import { describe, it, expect, vi } from 'vitest';
import { transcribeWithDeepgram } from '../../src/audio/deepgram.js';

describe('Deepgram Transcription', () => {
  it('sends correct request and parses response', async () => {
    const mockResponse = {
      ok: true,
      status: 200,
      json: async () => ({
        results: {
          channels: [{
            alternatives: [{
              transcript: 'Hello world',
            }],
          }],
        },
      }),
    };

    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue(mockResponse) as typeof fetch;

    try {
      const result = await transcribeWithDeepgram({
        buffer: Buffer.from('fake audio'),
        mime: 'audio/mp4',
        apiKey: 'test-key',
      });

      expect(result.text).toBe('Hello world');
      expect(result.model).toBe('nova-3');

      const fetchCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0]!;
      expect(fetchCall[0]).toContain('api.deepgram.com');
      expect(fetchCall[0]).toContain('model=nova-3');
      expect(fetchCall[1].headers.Authorization).toBe('Token test-key');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('throws on HTTP error', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => 'Unauthorized',
    }) as typeof fetch;

    try {
      await expect(
        transcribeWithDeepgram({
          buffer: Buffer.from('fake audio'),
          apiKey: 'bad-key',
        }),
      ).rejects.toThrow('Deepgram transcription failed');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('throws on empty transcript', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ results: { channels: [{ alternatives: [{ transcript: '' }] }] } }),
    }) as typeof fetch;

    try {
      await expect(
        transcribeWithDeepgram({
          buffer: Buffer.from('fake audio'),
          apiKey: 'test-key',
        }),
      ).rejects.toThrow('missing transcript');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

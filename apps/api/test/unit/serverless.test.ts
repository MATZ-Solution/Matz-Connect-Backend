import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import {
  createServerlessHandler,
  leaveBodyToExpress,
  type NodeHandler,
} from '../../src/core/http/serverless.js';

const ok: NodeHandler = (_req, res) => {
  res.setHeader('Content-Type', 'text/plain');
  res.end('ok');
};

describe('createServerlessHandler', () => {
  it('builds the app once, however many requests arrive while it starts', async () => {
    const createApp = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return ok;
    });
    const handler = createServerlessHandler(createApp, () => undefined);

    const responses = await Promise.all(
      [1, 2, 3].map(() => request(createServer(handler)).get('/')),
    );

    expect(responses.map((response) => response.text)).toEqual(['ok', 'ok', 'ok']);
    expect(createApp).toHaveBeenCalledTimes(1);
  });

  it('answers 503 with a problem document that does not reveal the cause, and logs the cause', async () => {
    const cause = new Error('connect ECONNREFUSED mongodb+srv://user:secret@cluster');
    const onStartFailure = vi.fn();
    const handler = createServerlessHandler(() => Promise.reject(cause), onStartFailure);

    const response = await request(createServer(handler)).get('/');

    expect(response.status).toBe(503);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.headers['retry-after']).toBe('5');
    expect(response.body).toMatchObject({ status: 503, code: 'INTERNAL_ERROR' });
    expect(response.text).not.toContain('secret');
    expect(onStartFailure).toHaveBeenCalledWith(cause);
  });

  it('tries again on the next request after a failed start', async () => {
    const createApp = vi
      .fn<() => Promise<NodeHandler>>()
      .mockRejectedValueOnce(new Error('database unreachable'))
      .mockResolvedValue(ok);
    const handler = createServerlessHandler(createApp, () => undefined);

    const first = await request(createServer(handler)).get('/');
    const second = await request(createServer(handler)).get('/');

    expect([first.status, second.status]).toEqual([503, 200]);
    expect(createApp).toHaveBeenCalledTimes(2);
  });
});

describe('leaveBodyToExpress', () => {
  /** Like Vercel's helper: reading `req.body` parses the stream, and assigning replaces it. */
  function withVercelBodyHelper(handler: NodeHandler): NodeHandler {
    return (req: IncomingMessage, res: ServerResponse) => {
      Object.defineProperty(req, 'body', {
        configurable: true,
        enumerable: true,
        get() {
          throw new Error('the lazy body parser ran and would have emptied the stream');
        },
        set(value: unknown) {
          Object.defineProperty(req, 'body', {
            value,
            writable: true,
            enumerable: true,
            configurable: true,
          });
        },
      });
      handler(req, res);
    };
  }

  const echoBody: NodeHandler = (req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => res.end(Buffer.concat(chunks)));
  };

  it('keeps the request body readable by whatever reads the stream next', async () => {
    const handler = withVercelBodyHelper(leaveBodyToExpress(echoBody));

    const response = await request(createServer(handler)).post('/').send({ email: 'a@b.test' });

    expect(response.status).toBe(200);
    expect(JSON.parse(response.text)).toEqual({ email: 'a@b.test' });
  });
});

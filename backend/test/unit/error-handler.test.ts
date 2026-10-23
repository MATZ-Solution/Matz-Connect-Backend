import express from 'express';
import { pino } from 'pino';
import { pinoHttp } from 'pino-http';
import request from 'supertest';
import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { createErrorHandler } from '../../src/middleware/error-handler.js';

function appThatThrows(error: unknown) {
  const app = express();
  app.use(pinoHttp({ logger: pino({ level: 'silent' }), genReqId: () => 'req-123' }));
  app.get('/boom', () => {
    throw error;
  });
  app.use(createErrorHandler());
  return app;
}

describe('unexpected errors (ERR12)', () => {
  it('returns a generic message with a reference id and no internal details', async () => {
    const response = await request(
      appThatThrows(new Error('connection string mongodb://secret')),
    ).get('/boom');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      type: 'urn:matz-daily-log:problem:internal-error',
      title: 'Internal Server Error',
      status: 500,
      code: 'INTERNAL_ERROR',
      detail: 'Something went wrong. Reference: req-123.',
      referenceId: 'req-123',
    });
    expect(response.text).not.toContain('secret');
  });

  it('handles values thrown that are not Error objects', async () => {
    const response = await request(appThatThrows('just a string')).get('/boom');
    expect(response.status).toBe(500);
    expect(response.body.code).toBe('INTERNAL_ERROR');
  });
});

describe('a failure after a download has started (D19 exports)', () => {
  it('ends the connection instead of trying to send a second response', async () => {
    const app = express();
    app.use(pinoHttp({ logger: pino({ level: 'silent' }), genReqId: () => 'req-456' }));
    app.get('/export', (_req, res, next) => {
      res.setHeader('Content-Type', 'text/csv');
      res.write('Employee\r\n');
      next(new Error('database went away'));
    });
    app.use(createErrorHandler());

    // The client sees the download break, which is the honest outcome once bytes were sent.
    await expect(request(app).get('/export')).rejects.toThrow();
  });

  it('logs the failure and ends the connection itself, without throwing', () => {
    const destroy = vi.fn();
    const logError = vi.fn();
    const res = { headersSent: true, destroy } as unknown as Response;
    const req = { id: 'req-789', log: { error: logError, warn: vi.fn() } } as unknown as Request;

    expect(() =>
      createErrorHandler()(new Error('database went away'), req, res, vi.fn()),
    ).not.toThrow();
    expect(destroy).toHaveBeenCalledOnce();
    expect(logError).toHaveBeenCalledOnce();
  });
});

import express from 'express';
import { pino } from 'pino';
import { pinoHttp } from 'pino-http';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createErrorHandler } from '../../src/core/http/error-handler.js';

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

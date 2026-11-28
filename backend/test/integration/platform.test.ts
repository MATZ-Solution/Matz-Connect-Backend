import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { api, signInAs } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

const WEB_DIST_FIXTURE = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../fixtures/web-dist',
);

useTestDatabase();

let t: TestApp;
beforeEach(() => {
  t = buildTestApp();
});

describe('health check (NFR17)', () => {
  it('reports that the API and database are up', async () => {
    const response = await request(t.app).get(api('/health'));
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', database: 'up' });
  });
});

describe('error format (CI03, Section 18)', () => {
  it('answers an unknown API route with a 404 problem document', async () => {
    const response = await request(t.app).get(api('/no-such-route'));

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.body).toMatchObject({
      type: 'urn:matz-daily-log:problem:not-found',
      title: 'Not Found',
      status: 404,
      code: 'NOT_FOUND',
    });
  });

  it('answers malformed JSON with a validation error, not a crash', async () => {
    const response = await request(t.app)
      .post(api('/auth/login'))
      .set('Content-Type', 'application/json')
      .send('{"email": ');

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });

  it('refuses an oversized request body', async () => {
    const response = await request(t.app)
      .post(api('/auth/login'))
      .send({ email: 'a@matz.test', password: 'x'.repeat(200_000) });

    expect(response.status).toBe(413);
    expect(response.body.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('lists every invalid field with a message (ERR01)', async () => {
    const { headers } = await signInAs(t, 'admin');

    const response = await request(t.app)
      .post(api('/employees'))
      .set(headers)
      .send({ name: '', email: 'nope', role: 'boss' });

    expect(response.status).toBe(400);
    const fields = (response.body.errors as { field: string }[]).map((error) => error.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'role', 'status']));
  });
});

describe('HTTP security (D23, NFR08)', () => {
  it('sets standard security headers and hides the framework', async () => {
    const response = await request(t.app).get(api('/health'));

    expect(response.headers['strict-transport-security']).toMatch(/max-age=\d+/);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).toContain("default-src 'self'");
    expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(response.headers['referrer-policy']).toBe('no-referrer');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('keeps API replies out of every cache, including error replies', async () => {
    const ok = await request(t.app).get(api('/health'));
    const refused = await request(t.app).get(api('/employees'));

    expect(ok.headers['cache-control']).toBe('no-store');
    expect(refused.status).toBe(401);
    expect(refused.headers['cache-control']).toBe('no-store');
  });

  it("accepts cross-origin requests only from the app's own address", async () => {
    const allowed = await request(t.app).get(api('/health')).set('Origin', t.config.app.origin);
    const other = await request(t.app).get(api('/health')).set('Origin', 'https://evil.example');

    expect(allowed.headers['access-control-allow-origin']).toBe(t.config.app.origin);
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('tags every response with a request id for tracing (NFR17)', async () => {
    const response = await request(t.app).get(api('/health'));
    expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('redirects plain HTTP to HTTPS when enforcement is on, except the health check (CI01)', async () => {
    const secured = buildTestApp({
      ENFORCE_HTTPS: 'true',
      TRUST_PROXY: '1',
      APP_ORIGIN: 'https://dailylog.matz.example',
    });

    const page = await request(secured.app)
      .get('/login?next=%2Fhome')
      .set('X-Forwarded-Proto', 'http');
    const spoofedHost = await request(secured.app)
      .get('/login')
      .set('Host', 'evil.example')
      .set('X-Forwarded-Proto', 'http');
    const health = await request(secured.app).get(api('/health')).set('X-Forwarded-Proto', 'http');

    expect(page.status).toBe(301);
    expect(page.headers.location).toBe('https://dailylog.matz.example/login?next=%2Fhome');
    // The redirect target comes from configuration, never from the request's Host header.
    expect(spoofedHost.headers.location).toBe('https://dailylog.matz.example/login');
    expect(health.status).toBe(200);
  });
});

describe('serving the web app', () => {
  it('serves the single-page app for browser routes but keeps unknown API routes as JSON 404s', async () => {
    const withWeb = buildTestApp({ WEB_DIST_DIR: WEB_DIST_FIXTURE });

    const page = await request(withWeb.app).get('/admin/employees');
    const missingApi = await request(withWeb.app).get(api('/nothing-here'));

    expect(page.status).toBe(200);
    expect(page.text).toContain('MATZ Daily Log test page');
    expect(missingApi.status).toBe(404);
    expect(missingApi.body.code).toBe('NOT_FOUND');
  });
});

describe('the Android app proves it belongs to the site (DEC-034)', () => {
  it('serves /.well-known/assetlinks.json as JSON, not as the single-page app', async () => {
    const withWeb = buildTestApp({ WEB_DIST_DIR: WEB_DIST_FIXTURE });

    const response = await request(withWeb.app).get('/.well-known/assetlinks.json');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body[0].target.namespace).toBe('android_app');
  });
});

describe('a script from an earlier release (DEC-044)', () => {
  it('is answered "not found", never the home page, so the page knows to reload', async () => {
    const withWeb = buildTestApp({ WEB_DIST_DIR: WEB_DIST_FIXTURE });

    const response = await request(withWeb.app).get('/assets/HistoryPage-old.js');

    expect(response.status).toBe(404);
    expect(response.text ?? '').not.toContain('MATZ Daily Log test page');
  });
});

describe('compressed web app files (NFR02)', () => {
  const ORIGINAL = readFileSync(path.join(WEB_DIST_FIXTURE, 'assets/app-test.js'), 'utf8');

  /** The body as bytes. Supertest decodes br and gzip itself, failing if they are not valid. */
  const raw = (
    response: request.Response,
    callback: (error: Error | null, body: Buffer) => void,
  ) => {
    const chunks: Buffer[] = [];
    response.on('data', (chunk: Buffer) => chunks.push(chunk));
    response.on('end', () => callback(null, Buffer.concat(chunks)));
  };
  const fetchAsset = (assetPath: string, acceptEncoding?: string) => {
    const app = buildTestApp({ WEB_DIST_DIR: WEB_DIST_FIXTURE }).app;
    const call = request(app).get(assetPath).buffer(true).parse(raw);
    return acceptEncoding === undefined ? call : call.set('Accept-Encoding', acceptEncoding);
  };

  it('sends the Brotli copy to browsers that accept it, cached for good', async () => {
    const response = await fetchAsset('/assets/app-test.js', 'gzip, deflate, br');

    expect(response.status).toBe(200);
    expect(response.headers['content-encoding']).toBe('br');
    expect(response.headers['content-type']).toMatch(/javascript/);
    expect(response.headers.vary).toMatch(/Accept-Encoding/);
    expect(response.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect((response.body as Buffer).toString('utf8')).toBe(ORIGINAL);
  });

  it('falls back to gzip, then to the plain file', async () => {
    const gzip = await fetchAsset('/assets/app-test.js', 'gzip');
    const plain = await fetchAsset('/assets/app-test.js', 'identity');

    expect(gzip.headers['content-encoding']).toBe('gzip');
    expect((gzip.body as Buffer).toString('utf8')).toBe(ORIGINAL);
    expect(plain.headers['content-encoding']).toBeUndefined();
    expect((plain.body as Buffer).toString('utf8')).toBe(ORIGINAL);
  });

  it('serves a file without compressed copies as it is', async () => {
    const response = await fetchAsset('/assets/plain-test.css', 'br');

    expect(response.status).toBe(200);
    expect(response.headers['content-encoding']).toBeUndefined();
    expect((response.body as Buffer).toString('utf8')).toContain('margin: 0;');
  });

  it('only ever serves compressed copies of files that are in the build', async () => {
    const response = await fetchAsset('/assets/..%2F..%2F..%2Fpackage.json', 'br');

    expect(response.headers['content-encoding']).toBeUndefined();
    expect((response.body as Buffer).toString('utf8')).not.toContain('"name"');
  });

  it('never hands out source maps, which would publish the original source (SR-03)', async () => {
    const response = await fetchAsset('/assets/app-test.js.map');

    expect(response.status).toBe(404);
    expect((response.body as Buffer).toString('utf8')).not.toContain('sourcesContent');
    expect((response.body as Buffer).toString('utf8')).not.toContain('test page');
  });
});

describe('GET /settings', () => {
  it('gives signed-in users the company timezone (D05)', async () => {
    const { headers } = await signInAs(t, 'employee');
    const response = await request(t.app).get(api('/settings')).set(headers);
    expect(response.body).toEqual({ data: { companyTimezone: 'Asia/Karachi' } });
  });
});

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const PUBLIC_DIR = resolve(__dirname, '../../public');
const read = (file: string) => readFileSync(resolve(PUBLIC_DIR, file), 'utf8');

interface Manifest {
  name: string;
  start_url: string;
  display: string;
  icons: { src: string; sizes: string }[];
}

describe('installable app (DEC-033)', () => {
  const manifest = JSON.parse(read('manifest.webmanifest')) as Manifest;

  it('opens the app as a standalone window from its home page', () => {
    expect(manifest.name).toBe('MATZ Daily Log');
    expect(manifest.start_url).toBe('/');
    expect(manifest.display).toBe('standalone');
  });

  it('has the 192 and 512 pixel icons browsers need, and the files exist', () => {
    const sizes = manifest.icons.map((icon) => icon.sizes);
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
    for (const icon of manifest.icons) {
      expect(existsSync(resolve(PUBLIC_DIR, icon.src.replace(/^\//, ''))), icon.src).toBe(true);
    }
  });

  it('is linked from the page', () => {
    expect(readFileSync(resolve(PUBLIC_DIR, '../index.html'), 'utf8')).toContain(
      'rel="manifest" href="/manifest.webmanifest"',
    );
  });

  it('has a service worker that stores nothing, so no private data stays on the device', () => {
    const worker = read('sw.js');
    expect(worker).toContain("addEventListener('fetch'");
    expect(worker).not.toMatch(/caches\.|cache\.|Cache\b|localStorage|indexedDB/);
  });

  it('has an Android app listed in assetlinks.json that matches the app settings (DEC-034)', () => {
    const links = JSON.parse(read('.well-known/assetlinks.json')) as {
      target: { namespace: string; package_name: string; sha256_cert_fingerprints: string[] };
    }[];
    const twa = JSON.parse(
      readFileSync(resolve(PUBLIC_DIR, '../../android/twa-manifest.json'), 'utf8'),
    ) as { packageId: string; host: string; startUrl: string };

    expect(links[0]?.target.namespace).toBe('android_app');
    expect(links[0]?.target.package_name).toBe(twa.packageId);
    for (const fingerprint of links[0]?.target.sha256_cert_fingerprints ?? []) {
      expect(fingerprint).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
    }
    expect(twa.startUrl).toBe(manifest.start_url);
  });

  it('serves the Android app file the Get the app button links to (DEC-035)', () => {
    const file = resolve(PUBLIC_DIR, 'downloads/matz-daily-log.apk');
    expect(existsSync(file)).toBe(true);
    // An .apk is a zip file, which always starts with "PK".
    expect(readFileSync(file).subarray(0, 2).toString('latin1')).toBe('PK');
  });
});

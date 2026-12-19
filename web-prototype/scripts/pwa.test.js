import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { installHintFor, isAndroidApp } from '../src/pwa/pwa.js';

const root = new URL('../', import.meta.url);

test('manifest icons exist and include a maskable one', () => {
  const m = JSON.parse(readFileSync(new URL('public/manifest.webmanifest', root), 'utf8'));
  assert.equal(m.start_url, './');
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  for (const icon of m.icons) assert.ok(existsSync(new URL('public/' + icon.src, root)), icon.src);
});

test('index.html links the manifest and apple icon', () => {
  const html = readFileSync(new URL('index.html', root), 'utf8');
  assert.match(html, /rel="manifest" href="\.\/manifest\.webmanifest"/);
  assert.match(html, /apple-touch-icon/);
  assert.match(html, /id="btn-install-app"/);
});

test('install hint matches the phone', () => {
  assert.match(installHintFor('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'), /分享/);
  assert.match(installHintFor('Mozilla/5.0 (Linux; Android 15; Pixel 7)'), /選單/);
});

test('service worker template has both build placeholders', () => {
  const sw = readFileSync(new URL('src/pwa/sw.template.js', root), 'utf8');
  assert.ok(sw.includes("'__VERSION__'") && sw.includes('= __PRECACHE__;'));
});

test('Android app is recognised from its user agent mark', () => {
  assert.equal(isAndroidApp('Mozilla/5.0 (Linux; Android 15; Pixel 7; wv) Chrome/131.0 Mobile Safari/537.36 SMFAndroidApp/1.0.3'), true);
  assert.equal(isAndroidApp('Mozilla/5.0 (Linux; Android 15; Pixel 7) Chrome/131.0 Mobile Safari/537.36'), false);
});

test('Android app wrapper serves the bundled build', () => {
  const java = readFileSync(new URL('../android/app/src/main/java/io/github/bkhotey4/scootermayhem/MainActivity.java', root), 'utf8');
  assert.match(java, /UA_MARK = "SMFAndroidApp\/"/);
  const gradle = readFileSync(new URL('../android/app/build.gradle', root), 'utf8');
  assert.match(gradle, /web-prototype\/dist/);
});

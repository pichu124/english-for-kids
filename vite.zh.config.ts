import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { SW_RANGED } from './build/sw-ranged.ts';

/**
 * The Chinese app for adults (zh/), built into dist/zh after Bix English. Every path is relative,
 * so it runs at <domain>/zh/ and would run the same at the root of its own domain.
 */
const PUBLIC = 'zh/public';
const publicFiles = (d = PUBLIC): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? publicFiles(p) : [relative(PUBLIC, p).split('\\').join('/')];
  });

/**
 * Emits sw.js: the app opens offline after the first visit. Recordings are kept when first fetched (opening a lesson
 * fetches all of its own; the settings page can fetch every one), in a store that survives new versions of the app:
 * their addresses carry a hash of the sound (…mp3?v=…), so a new recording is a new address.
 */
function serviceWorker(): Plugin {
  return {
    name: 'zh-service-worker',
    apply: 'build',
    generateBundle(_o, bundle) {
      const files = ['./', ...Object.keys(bundle).filter((f) => f !== 'index.html'), ...publicFiles().filter((f) => !f.endsWith('.mp3'))];
      const hash = createHash('sha256');
      for (const [name, c] of Object.entries(bundle)) hash.update(name).update(c.type === 'chunk' ? c.code : c.source);
      for (const f of publicFiles()) hash.update(f).update(readFileSync(join(PUBLIC, f)));
      const source = SW.replace('__VERSION__', hash.digest('hex').slice(0, 10)).replace('__FILES__', JSON.stringify(files));
      new Function(source); // a worker that does not parse never installs: stop the build instead
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

// (a template literal: no backslashes inside)
const SW = `/* Generated at build time. */
const CACHE = 'tiengtrung-__VERSION__';
const FILES = __FILES__;
const AUDIO = 'tiengtrung-audio';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('tiengtrung-') && k !== CACHE && k !== AUDIO).map((k) => caches.delete(k)))).then(tidy).catch(() => undefined).then(() => self.clients.claim()));
});

/** Forget recordings the app no longer uses. */
async function tidy() {
  const m = await (await (await caches.open(CACHE)).match(new URL('./audio/manifest.json', self.location.href).href)).json();
  const used = new Set(Object.values(m.lines).map((f) => new URL('./audio/' + f, self.location.href).href));
  const c = await caches.open(AUDIO);
  await Promise.all((await c.keys()).filter((r) => !used.has(r.url)).map((r) => c.delete(r)));
}
/** A recording: from the store, else whole from the network and into the store. */
async function audio(req) {
  const c = await caches.open(AUDIO);
  const hit = await c.match(req.url);
  if (hit) return ranged(req, hit);
  const res = await fetch(req.url);
  if (res.status !== 200) return res;
  await c.put(req.url, res.clone()).catch(() => undefined);
  return ranged(req, res);
}
${SW_RANGED}
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.url.includes('.mp3')) return e.respondWith(audio(req));
  const home = new URL('./', self.location.href), at = new URL(req.url).pathname;
  const key = req.mode === 'navigate' && (at === home.pathname || at === home.pathname + 'index.html') ? home.href : req.url;
  e.respondWith(caches.open(CACHE).then((c) => c.match(key, { ignoreVary: true })).then((hit) => (hit ? ranged(req, hit) : fetch(req))));
});
`;

export default defineConfig({
  root: 'zh',
  base: './',
  publicDir: 'public',
  build: { target: 'es2021', outDir: '../dist/zh', emptyOutDir: true },
  plugins: [serviceWorker()],
});

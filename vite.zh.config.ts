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

/** Emits sw.js: the app opens and plays offline after the first visit (recordings included: they are few). */
function serviceWorker(): Plugin {
  return {
    name: 'zh-service-worker',
    apply: 'build',
    generateBundle(_o, bundle) {
      const files = ['./', ...Object.keys(bundle).filter((f) => f !== 'index.html'), ...publicFiles()];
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
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('tiengtrung-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

${SW_RANGED}
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const key = req.mode === 'navigate' ? new URL('./', self.location.href).href : req.url;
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

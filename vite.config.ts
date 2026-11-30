import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** List files in /public (they are copied to dist as-is). */
function publicFiles(dir = 'public'): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.push('/' + relative('public', p).split('\\').join('/'));
    }
  };
  walk(dir);
  return out;
}

/**
 * Emits /sw.js that precaches every built file, so the app works offline after
 * the first visit. The cache name changes whenever any file changes.
 */
function serviceWorker(): Plugin {
  return {
    name: 'efk-service-worker',
    apply: 'build',
    generateBundle(_opts, bundle) {
      // voice recordings (thousands of small mp3) are not precached: they go to their own cache,
      // fetched in the background and kept across app updates (see AUDIO in the worker)
      const files = ['/', ...Object.keys(bundle).map((f) => '/' + f), ...publicFiles().filter((f) => !/^\/audio\/.+\.(mp3|m4a|ogg)$/.test(f))].filter((f) => f !== '/index.html');
      let manifest = '';
      try {
        manifest = readFileSync('public/audio/manifest.json', 'utf8');
      } catch {
        /* no recordings */
      }
      const audioVersion = createHash('sha256').update(manifest).digest('hex').slice(0, 10);
      const hash = createHash('sha256');
      for (const [name, chunk] of Object.entries(bundle)) {
        hash.update(name);
        hash.update(chunk.type === 'chunk' ? chunk.code : typeof chunk.source === 'string' ? chunk.source : Buffer.from(chunk.source));
      }
      const version = hash.digest('hex').slice(0, 10);
      const source = SW_TEMPLATE.replace('__VERSION__', version).replace('__AUDIO__', audioVersion).replace('__FILES__', JSON.stringify(files, null, 2));
      // a service worker that does not parse never installs (no offline, no updates): stop the build instead
      // (the template is a template literal, so a backslash written in it is silently dropped)
      new Function(source);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

const SW_TEMPLATE = `/* Generated at build time — do not edit. */
const CACHE = 'efk-__VERSION__';
// voice recordings: their own cache, named after the recordings manifest (a new voice → a new cache)
const AUDIO = 'efk-audio-__AUDIO__';
const PRECACHE = __FILES__;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('efk-') && k !== CACHE && k !== AUDIO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has('probe')) return; // "are we online?" checks go to the network, never cached

  // Voice recordings: from their cache, else the network (and keep a copy)
  if (url.pathname.startsWith('/audio/') && /[.](mp3|m4a|ogg)$/.test(url.pathname)) {
    event.respondWith(
      caches.open(AUDIO).then((c) =>
        c.match(req, { ignoreVary: true }).then(
          (hit) =>
            hit ||
            fetch(req).then((res) => {
              if (res.ok && res.type === 'basic') c.put(req, res.clone());
              return res;
            }),
        ),
      ),
    );
    return;
  }

  // App shell: serve the cached page instantly (works offline).
  if (req.mode === 'navigate') {
    event.respondWith(caches.match('/', { ignoreVary: true }).then((hit) => hit || fetch(req)));
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreVary: true, ignoreSearch: false }).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
`;

// Cho phép mở qua đường hầm Cloudflare (cloudflared) khi thử trên tablet thật.
// Vite chặn mọi tên miền lạ; chỉ mở thêm đúng các tên *.trycloudflare.com.
const TUNNEL_HOSTS = ['.trycloudflare.com'];

/**
 * Emits /catalog.json: the public list of units (no child data), so casa-mamnon can
 * link to a unit (`/?unit=<id>`) or suggest one matching the week's topic and words.
 */
function catalog(): Plugin {
  const readDir = (dir: string) =>
    readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));
  return {
    name: 'efk-catalog',
    apply: 'build',
    generateBundle() {
      const text = new Map<string, string>();
      for (const b of readDir('content/words')) for (const w of b.words ?? []) text.set(w.id, w.text);
      const units = readDir('content/units')
        .map((u) => ({
          id: u.id,
          level: u.level,
          topic: u.topic,
          title: u.title,
          titleVi: u.titleVi ?? u.title,
          icon: u.icon,
          casa: u.casa ?? null,
          words: (u.words ?? []).map((r: string | { id: string }) => text.get(typeof r === 'string' ? r : r.id) ?? ''),
          path: `/?unit=${encodeURIComponent(u.id)}`,
        }))
        .sort((a, b) => String(a.level).localeCompare(b.level) || String(a.id).localeCompare(b.id));
      this.emitFile({
        type: 'asset',
        fileName: 'catalog.json',
        source: JSON.stringify({ app: 'Bix English', version: gitVersion(), formatVersion: 2, units }, null, 2),
      });
    },
  };
}

/** Short git commit of this build, shown in the parent area ("which version is on the tablet?"). */
function gitVersion(): string {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'dev';
  }
}

export default defineConfig({
  build: { target: 'es2021' },
  define: { __APP_VERSION__: JSON.stringify(gitVersion()) },
  server: { allowedHosts: TUNNEL_HOSTS },
  preview: { allowedHosts: TUNNEL_HOSTS },
  plugins: [catalog(), serviceWorker()],
});

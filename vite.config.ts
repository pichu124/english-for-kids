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
      // (of /audio only the list of recordings; anything else there — mp3, temp files — stays out)
      const files = ['/', ...Object.keys(bundle).map((f) => '/' + f), ...publicFiles().filter((f) => !f.startsWith('/audio/') || f === '/audio/manifest.json')].filter((f) => f !== '/index.html');
      const hash = createHash('sha256');
      for (const [name, chunk] of Object.entries(bundle)) {
        hash.update(name);
        hash.update(chunk.type === 'chunk' ? chunk.code : typeof chunk.source === 'string' ? chunk.source : Buffer.from(chunk.source));
      }
      const version = hash.digest('hex').slice(0, 10);
      const source = SW_TEMPLATE.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files, null, 2));
      // a service worker that does not parse never installs (no offline, no updates): stop the build instead
      // (the template is a template literal, so a backslash written in it is silently dropped)
      new Function(source);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

const SW_TEMPLATE = `/* Generated at build time — do not edit. */
const CACHE = 'efk-__VERSION__';
// Voice recordings: one cache kept across app updates. Each file is addressed with its content
// version (file.mp3?v=…, from /audio/manifest.json), so a re-recorded line is fetched again and only
// the recordings no longer in the manifest are removed — never the whole voice.
const AUDIO = 'efk-audio';
const PRECACHE = __FILES__;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()),
  );
});

/** Remove recordings the new manifest no longer lists. */
async function pruneAudio() {
  const res = await caches.match('/audio/manifest.json', { ignoreVary: true });
  if (!res) return;
  const lines = (await res.json()).lines || {};
  const keep = new Set(Object.values(lines).map((f) => '/audio/' + f));
  const c = await caches.open(AUDIO);
  for (const r of await c.keys()) {
    const u = new URL(r.url);
    if (!keep.has(u.pathname + u.search)) await c.delete(r);
  }
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('efk-') && k !== CACHE && k !== AUDIO).map((k) => caches.delete(k))))
      .then(() => pruneAudio().catch(() => undefined))
      .then(() => self.clients.claim()),
  );
});

/** The part of a recording an audio element asks for ("Range: bytes=…"), from the whole file. */
async function ranged(req, res) {
  const range = req.headers.get('range');
  if (!range) return res;
  const buf = await res.arrayBuffer();
  const size = buf.byteLength;
  const m = /bytes=([0-9]*)-([0-9]*)/.exec(range);
  let start = m && m[1] ? Number(m[1]) : 0;
  let end = m && m[2] ? Number(m[2]) : size - 1;
  if (m && !m[1] && m[2]) {
    start = Math.max(0, size - Number(m[2]));
    end = size - 1;
  }
  end = Math.min(end, size - 1);
  if (start > end) return new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: { 'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range': 'bytes ' + start + '-' + end + '/' + size, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' },
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has('probe')) return; // "are we online?" checks go to the network, never cached

  // Voice recordings: from their cache, else the whole file from the network (and keep a copy).
  // Audio elements ask for parts of the file (206); the cache keeps whole files and cuts the part asked.
  if (url.pathname.startsWith('/audio/') && /[.](mp3|m4a|ogg)$/.test(url.pathname)) {
    const key = url.pathname + url.search;
    event.respondWith(
      caches.open(AUDIO).then(async (c) => {
        let res = await c.match(key, { ignoreVary: true });
        if (!res) {
          res = await fetch(key, { credentials: 'same-origin' });
          if (res.status === 200 && res.type === 'basic') await c.put(key, res.clone()).catch(() => undefined);
        }
        return res.status === 200 ? ranged(req, res) : res;
      }).catch(() => fetch(req)),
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

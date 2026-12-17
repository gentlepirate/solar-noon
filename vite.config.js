import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 离线可用的静态文件（放在 public/ 下，不经 Vite 处理）：manifest 与各尺寸图标
const SW_STATIC = [
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-192.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
];

/**
 * 构建时生成 sw.js（Service Worker）：预缓存全部构建产物 + 上面的静态文件，
 * 缓存名带内容哈希，站点一更新旧缓存自动清掉。只影响生产构建，dev 不注册。
 */
function serviceWorker() {
  return {
    name: 'solar-noon-sw',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle).filter(
        (f) => f !== 'index.html' && f !== 'sw.js' && !f.endsWith('.map'),
      );
      const precache = ['./', ...SW_STATIC.map((f) => `./${f}`), ...assets.map((f) => `./${f}`)];

      const hash = createHash('sha256');
      for (const f of assets) {
        const item = bundle[f];
        hash.update(f);
        hash.update(item.type === 'asset' ? item.source : item.code);
      }
      if (bundle['index.html']) hash.update(bundle['index.html'].source);
      const publicDir = path.resolve(import.meta.dirname, 'public');
      for (const f of SW_STATIC) hash.update(readFileSync(path.join(publicDir, f)));
      const version = hash.digest('hex').slice(0, 12);

      const source = `/* 自动生成：vite.config.js 的 serviceWorker 插件。请勿手改。 */
const VERSION = '${version}';
const PRECACHE = ${JSON.stringify(precache)};
const CACHE = 'solar-noon-' + VERSION;

const INDEX_URL = new URL('./', self.location).href;
const abs = (p) => new URL(p, self.location).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((p) => new Request(abs(p), { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('solar-noon-') && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // 跨域请求（IP 定位等）不拦截，走网络
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    // 页面导航：联网优先（拿到最新页面），断网时回退到缓存的首页
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(INDEX_URL, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(INDEX_URL, { ignoreSearch: true }).then((cached) => cached || Response.error()),
        ),
    );
    return;
  }

  // 静态资源：缓存优先（文件名带哈希，缓存即最新）；未命中时联网并顺手缓存
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    }),
  );
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

// base 用相对路径：构建产物放任意路径下都能跑
export default defineConfig({
  base: './',
  plugins: [react(), serviceWorker()],
  server: { host: true, port: 5173 },
});

/**
 * Service Worker（手写静态预缓存，零构建）
 * - install：预缓存全部运行时资源（ASSETS 与仓库文件一一对应，改动需同步 bump CACHE 版本号）
 * - fetch：同源 GET 一律 cache-first；未命中走网络并回填；导航请求离线时回退 index.html
 * 部署在 GitHub Pages 子路径（/Little-Dino/），所有路径均为相对 sw.js 解析。
 */
const CACHE = 'travel-dino-v10';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/main.css',
  './css/scenes.css',
  './js/main.js',
  './js/core/engine.js',
  './js/core/graph.js',
  './js/core/mapgen.js',
  './js/core/quiz.js',
  './js/core/rng.js',
  './js/core/trip.js',
  './js/core/world.js',
  './js/save/store.js',
  './js/ui/composer.js',
  './js/ui/bubble.js',
  './js/ui/sfx.js',
  './js/ui/welcome.js',
  './js/ui/scene.js',
  './js/ui/widgets.js',
  './js/ui/dino.js',
  './js/ui/env.js',
  './js/ui/scenes/album.js',
  './js/ui/scenes/collection.js',
  './js/ui/scenes/home.js',
  './js/ui/scenes/luggage.js',
  './js/ui/scenes/school.js',
  './js/ui/scenes/shop.js',
  './js/ui/scenes/yard.js',
  './data/items.json',
  './data/quiz/g1.json',
  './data/quiz/g2.json',
  './data/quiz/g3.json',
  './data/quiz/g4.json',
  './data/quiz/g5.json',
  './data/quiz/g6.json',
  './data/worlds/w1_jurassic.json',
  './data/worlds/w2_block.json',
  './data/worlds/w3_history.json',
  './data/worlds/w4_space.json',
  './data/worlds/w5_micro.json',
  './data/worlds/w6_shanhai.json',
  './data/worlds/w7_journey.json',
  './data/worlds/w8_geography.json',
  './data/worlds/w9_lab.json',
  './data/worlds/w10_penglai.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => {
          if (req.mode === 'navigate') return caches.match('./index.html');
          return Response.error();
        });
    }),
  );
});

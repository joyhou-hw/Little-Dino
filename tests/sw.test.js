/**
 * Service Worker 单测（Node vm 沙箱模拟 ServiceWorkerGlobalScope）
 * 背景：沙盒浏览器非 secure context 无法真实注册 SW，install 失败又是静默的，
 * 故用自动化测试锁死三件事：
 *  1. 预缓存清单与仓库文件严格一致（任一 typo 会让离线功能整体静默失效）
 *  2. fetch 三段策略：命中缓存 cache-first / 未命中回网络并回填 / 离线导航回退 index.html
 *  3. activate 清理旧版本缓存
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'http://localhost:8173';

/** 加载 sw.js：返回 { listeners, cachesMock, fetchLog, putLog } */
function loadSW({ networkFail = false } = {}) {
  const src = readFileSync(resolve(ROOT, 'sw.js'), 'utf8');
  const listeners = {};
  const storage = new Map(); // 绝对 URL -> response
  const putLog = [];
  const deletedCaches = [];
  const cache = {
    async addAll(urls) {
      for (const u of urls) storage.set(new URL(u, `${ORIGIN}/`).href, `hit:${u}`);
    },
    async put(req, res) {
      putLog.push(req instanceof Object ? req.url || String(req) : String(req));
      return Promise.resolve(res);
    },
    async match(reqOrUrl) {
      const href = typeof reqOrUrl === 'string'
        ? new URL(reqOrUrl, `${ORIGIN}/`).href
        : reqOrUrl.url;
      return storage.get(href);
    },
  };
  const cachesMock = {
    open: async () => cache,
    match: (req) => cache.match(req),
    keys: async () => ['fake-old-a', 'fake-old-b'],
    delete: async (name) => {
      deletedCaches.push(name);
      return true;
    },
  };
  const fetchLog = [];
  const fetchMock = async (req) => {
    fetchLog.push(req.url ?? String(req));
    if (networkFail) throw new TypeError('Failed to fetch');
    return { ok: true, clone: () => ({ body: 'net-copy' }) };
  };
  const swSelf = {
    location: { origin: ORIGIN },
    skipWaiting: () => Promise.resolve(),
    clients: { claim: () => Promise.resolve() },
    addEventListener: (type, fn) => {
      listeners[type] = fn;
    },
  };
  const ctx = vm.createContext({ self: swSelf, caches: cachesMock, fetch: fetchMock, Response, URL });
  vm.runInContext(src, ctx);
  return { listeners, storage, putLog, deletedCaches, fetchLog };
}

function makeEvent(req) {
  const ev = { request: req, respondWithResult: undefined };
  ev.respondWith = (p) => {
    ev.respondWithResult = p;
  };
  return ev;
}

function makeWaitUntilEvent() {
  const ev = { promise: null };
  ev.waitUntil = (p) => {
    ev.promise = p;
  };
  return ev;
}

const req = (path, { method = 'GET', mode = undefined } = {}) => ({
  method, mode,
  url: new URL(path, `${ORIGIN}/`).href,
});

describe('sw 预缓存清单', () => {
  it('ASSETS 中每个相对路径都真实存在于仓库（防清单漂移）', async () => {
    const { listeners, storage } = loadSW();
    const ev = makeWaitUntilEvent();
    listeners.install(ev);
    await ev.promise;
    expect(storage.size).toBeGreaterThanOrEqual(30);
    const src = readFileSync(resolve(ROOT, 'sw.js'), 'utf8');
    const assets = [...src.matchAll(/'\.\/[^']*'/g)].map((m) => m[0].slice(1, -1));
    for (const rel of assets) {
      expect(existsSync(resolve(ROOT, rel.replace(/^\.\//, ''))), `missing: ${rel}`).toBe(true);
    }
    expect(assets).toContain('./');
    expect(assets).toContain('./index.html');
    expect(assets).toContain('./js/main.js');
    expect(assets).toContain('./js/ui/composer.js');
    expect(assets).toContain('./data/items.json');
    expect(assets).toContain('./data/worlds/w10_penglai.json');
    expect(assets).toContain('./icons/icon-512.png');
    expect(assets).toContain('./manifest.webmanifest');
  });

  it('activate 只删除非当前版本的旧缓存', async () => {
    const { listeners, deletedCaches } = loadSW();
    const ev = makeWaitUntilEvent();
    listeners.activate(ev);
    await ev.promise;
    expect(deletedCaches).toEqual(['fake-old-a', 'fake-old-b']);
  });
});

describe('sw fetch 策略', () => {
  it('命中缓存：直接返回缓存，不发起网络请求', async () => {
    const { listeners, fetchLog } = loadSW();
    const iEv = makeWaitUntilEvent();
    listeners.install(iEv);
    await iEv.promise;
    const ev = makeEvent(req('index.html'));
    listeners.fetch(ev);
    const res = await ev.respondWithResult;
    expect(res).toBe('hit:./index.html');
    expect(fetchLog).toEqual([]);
  });

  it('未命中：走网络并回填缓存', async () => {
    const { listeners, fetchLog, putLog } = loadSW();
    const iEv = makeWaitUntilEvent();
    listeners.install(iEv);
    await iEv.promise;
    const ev = makeEvent(req('some-runtime-resource.png'));
    listeners.fetch(ev);
    const res = await ev.respondWithResult;
    expect(res.ok).toBe(true);
    expect(fetchLog).toEqual([`${ORIGIN}/some-runtime-resource.png`]);
    await new Promise((r) => setTimeout(r, 0));
    expect(putLog).toEqual([`${ORIGIN}/some-runtime-resource.png`]);
  });

  it('离线导航：缓存未命中且网络失败时回退到预缓存的 index.html', async () => {
    const { listeners } = loadSW({ networkFail: true });
    const iEv = makeWaitUntilEvent();
    listeners.install(iEv);
    await iEv.promise;
    const ev = makeEvent(req('nonexistent-page', { mode: 'navigate' }));
    listeners.fetch(ev);
    const res = await ev.respondWithResult;
    expect(res).toBe('hit:./index.html');
  });

  it('离线非导航请求：网络失败时返回错误响应', async () => {
    const { listeners } = loadSW({ networkFail: true });
    const iEv = makeWaitUntilEvent();
    listeners.install(iEv);
    await iEv.promise;
    const ev = makeEvent(req('missing.json'));
    listeners.fetch(ev);
    const res = await ev.respondWithResult;
    expect(res).toBeInstanceOf(Response);
    expect(res.type).toBe('error');
  });

  it('非 GET 请求与跨域请求不经过 SW', () => {
    const { listeners } = loadSW();
    const evPost = makeEvent(req('index.html', { method: 'POST' }));
    listeners.fetch(evPost);
    expect(evPost.respondWithResult).toBeUndefined();
    const evCross = makeEvent({ method: 'GET', url: 'https://evil.example.com/x' });
    listeners.fetch(evCross);
    expect(evCross.respondWithResult).toBeUndefined();
  });
});

describe('manifest 图标一致性', () => {
  it('manifest 引用的图标文件真实存在', async () => {
    const manifest = JSON.parse(readFileSync(resolve(ROOT, 'manifest.webmanifest'), 'utf8'));
    expect(manifest.name).toBe('旅行小恐龙');
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
    for (const icon of manifest.icons) {
      expect(existsSync(resolve(ROOT, icon.src.replace(/^\.\//, ''))), `missing: ${icon.src}`).toBe(true);
    }
  });
});

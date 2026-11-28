import { describe, it, expect, beforeEach } from 'vitest';
import { useStorage, load, save, migrate, exportCode, importCode } from '../js/save/store.js';
import { initState, SCHEMA_VER } from '../js/core/engine.js';
import { mulberry32 } from '../js/core/rng.js';

function memStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear(),
    dump: () => m,
  };
}

let storage;
beforeEach(() => {
  storage = memStorage();
  useStorage(storage);
});

const T0 = Date.UTC(2026, 10, 26, 8, 0, 0);

function freshState() {
  return initState(T0, mulberry32(42));
}

describe('save / load', () => {
  it('save → load 幂等（save→load→save 内容一致）', () => {
    const s = freshState();
    save(s);
    const once = load();
    expect(once).toEqual(s);
    save(once);
    expect(load()).toEqual(s);
  });

  it('损坏 JSON 容错：返回 null（上层重建新档）', () => {
    storage.setItem('travel-dino-save', '{broken json!!');
    expect(load()).toBeNull();
  });

  it('主键损坏时回退快照（双键轮换）', () => {
    const s = freshState();
    save(s);                 // 写主键（此时无历史主键，快照为空）
    const s2 = freshState();
    s2.purse = 77;
    save(s2);                // 旧主键轮换进快照，主键换成 s2
    storage.setItem('travel-dino-save', '###corrupted###');
    const recovered = load();
    expect(recovered).toEqual(s); // 快照是上一份完整存档
  });

  it('非对象数据容错', () => {
    storage.setItem('travel-dino-save', '"just a string"');
    expect(load()).toBeNull();
  });
});

describe('migrate 版本迁移', () => {
  it('v0 → 当前（链式）：补 ver、clovers 数字数组包对象、补默认字段', () => {
    const v0 = {
      saveId: 'sd-old',
      lastSeen: 12345,
      clovers: [111, 222, 333],
      purse: 9,
    };
    const m = migrate(v0);
    expect(m.ver).toBe(SCHEMA_VER);
    expect(m.saveId).toBe('sd-old');
    expect(m.purse).toBe(9);
    expect(m.clovers).toHaveLength(20);
    expect(m.clovers[0]).toEqual({ readyAt: 111 });
    expect(m.clovers[3]).toEqual({ readyAt: 0 });
    expect(m.pit).toEqual({ lastDigDay: null });
    expect(m.trip).toBeNull();
    expect(m.souvenirs).toEqual({});
    expect(m.mail).toBeNull();
  });

  it('v1 → v2：补 souvenirs / mail，保留 v1 字段', () => {
    const v1 = {
      ver: 1,
      saveId: 'sd-v1',
      lastSeen: 5,
      longGone: false,
      clovers: Array(20).fill({ readyAt: 0 }),
      purse: 3,
      fossils: 2,
      pit: { lastDigDay: '2026-11-1' },
      trip: null,
      inventory: { 'bento-plain': 1 },
      luggage: null,
      album: { 'w1-fern-field-look': { n: 2, firstAt: 99 } },
      stamps: [],
      tripsDone: 4,
    };
    const m = migrate(v1);
    expect(m.ver).toBe(SCHEMA_VER);
    expect(m.souvenirs).toEqual({});
    expect(m.mail).toBeNull();
    expect(m.unlocked).toEqual([]);
    expect(m.saveId).toBe('sd-v1');
    expect(m.album).toEqual({ 'w1-fern-field-look': { n: 2, firstAt: 99 } });
    expect(m.tripsDone).toBe(4);
    expect(m.inventory).toEqual({ 'bento-plain': 1 });
  });

  it('当前版本直通（不改动）', () => {
    const s = freshState();
    expect(migrate(s)).toEqual(s);
  });

  it('未来版本拒绝加载', () => {
    expect(() => migrate({ ver: SCHEMA_VER + 5 })).toThrow();
    storage.setItem('travel-dino-save', JSON.stringify({ ver: SCHEMA_VER + 5 }));
    expect(load()).toBeNull();
  });

  it('null/undefined 容错', () => {
    expect(() => migrate(null)).toThrow();
    expect(() => migrate(undefined)).toThrow();
  });
});

describe('Base64 存档码', () => {
  it('导出 → 导入往返一致（含中文 unicode）', () => {
    const s = freshState();
    s.saveId = '存档测试-é中文';
    const code = exportCode(s);
    expect(code.startsWith('TD1.')).toBe(true);
    expect(importCode(code)).toEqual(s);
  });

  it('非法输入返回 null', () => {
    expect(importCode('')).toBeNull();
    expect(importCode('XXXX.not-a-code')).toBeNull();
    expect(importCode('TD1.@@@非法base64@@@')).toBeNull();
  });

  it('存档码内损坏 JSON 返回 null', () => {
    const bad = 'TD1.' + Buffer.from('{"ver":1,"clovers":"broken', 'utf8').toString('base64');
    expect(importCode(bad)).toBeNull();
  });

  it('导入旧版本码自动迁移', () => {
    const v0 = { saveId: 'sd-old', lastSeen: 1, clovers: [] };
    const bad = 'TD1.' + Buffer.from(JSON.stringify(v0), 'utf8').toString('base64');
    const m = importCode(bad);
    expect(m.ver).toBe(SCHEMA_VER);
    expect(m.clovers).toHaveLength(20);
  });

  it('导入 v1 存档码自动迁移到最新版本', () => {
    const v1 = {
      ver: 1, saveId: 'sd-v1c', lastSeen: 8, clovers: [{ readyAt: 1 }],
      purse: 0, pit: { lastDigDay: null }, trip: null, album: {}, stamps: [], tripsDone: 0,
    };
    const code = 'TD1.' + Buffer.from(JSON.stringify(v1), 'utf8').toString('base64');
    const m = importCode(code);
    expect(m.ver).toBe(SCHEMA_VER);
    expect(m.souvenirs).toEqual({});
    expect(m.mail).toBeNull();
    expect(m.unlocked).toEqual([]);
  });
});

describe('M4 v3 → v4 迁移（知识卡 / 妖怪伙伴 / 线性进度）', () => {
  const v3 = {
    ver: 3, saveId: 'sd-v3', lastSeen: 6, longGone: false,
    clovers: Array(20).fill({ readyAt: 0 }),
    purse: 5, fossils: 3, pit: { lastDigDay: null },
    trip: null, inventory: { 'bento-plain': 1 }, luggage: null,
    album: {}, souvenirs: { 'fern-frond': 2 }, stamps: ['w1'],
    mail: null, unlocked: ['w2'], tripsDone: 2,
  };

  it('v3 升 v4：补 knowledge/companion/progress，保留既有字段', () => {
    const m = migrate(v3);
    expect(m.ver).toBe(SCHEMA_VER);
    expect(m.knowledge).toEqual([]);
    expect(m.companion).toBeNull();
    expect(m.progress).toEqual({});
    expect(m.unlocked).toEqual(['w2']);
    expect(m.souvenirs).toEqual({ 'fern-frond': 2 });
    expect(m.stamps).toEqual(['w1']);
    expect(m.tripsDone).toBe(2);
  });

  it('v4 存档升级：直通原字段 + 补默认苹果树 + M7 学堂', () => {
    const v4 = { ...v3, ver: 4, knowledge: ['k-x'], companion: { id: 'fox-nine', name: '九尾狐' }, progress: { w7: 5 } };
    const m = migrate(v4);
    expect(m.ver).toBe(SCHEMA_VER);
    expect(m.knowledge).toEqual(['k-x']);
    expect(m.companion).toEqual({ id: 'fox-nine', name: '九尾狐' });
    expect(m.progress).toEqual({ w7: 5 });
    expect(m.tree).toEqual({ readyAt: 0 });
    expect(m.quiz.grade).toBe(3);
    expect(m.quiz.gems).toEqual({ shard: 0, sand: 0, core: 0 });
  });

  it('v5 存档升级 v6：补默认学堂（已有 quiz 字段则保留）', () => {
    const v5 = { ...v3, ver: 5, tree: { readyAt: 7 } };
    const fresh = migrate(v5);
    expect(fresh.ver).toBe(SCHEMA_VER);
    expect(fresh.quiz.stars).toBe(0);
    const kept = migrate({ ...v5, quiz: { grade: 5, stars: 8, gems: { shard: 1, sand: 0, core: 0 } } });
    expect(kept.quiz.grade).toBe(5);
    expect(kept.quiz.stars).toBe(8);
    expect(kept.quiz.sets).toEqual([]);
  });

  it('v4 存档已带合法 tree 时原样保留', () => {
    const v4 = { ...v3, ver: 4, tree: { readyAt: 12345 } };
    expect(migrate(v4).tree).toEqual({ readyAt: 12345 });
  });

  it('脏字段兜底：非数组 knowledge 清空、非对象 progress 重置', () => {
    const m = migrate({ ...v3, knowledge: 'oops', companion: 5, progress: 'bad' });
    expect(m.knowledge).toEqual([]);
    expect(m.companion).toBeNull();
    expect(m.progress).toEqual({});
  });
});

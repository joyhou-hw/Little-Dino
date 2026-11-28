import { describe, it, expect } from 'vitest';
import {
  initState, advance, harvestClover, digPit, dayKey, buyItem, unlockWorld, shakeTree, treeTotal,
  CAP_MS, EASTER_MS, CLOVER_SLOTS, GROW_MIN_MS, GROW_MAX_MS, SCHEMA_VER,
  TREE_MIN_MS, TREE_MAX_MS,
} from '../js/core/engine.js';
import { mulberry32 } from '../js/core/rng.js';

const T0 = Date.UTC(2026, 10, 26, 8, 0, 0); // 2026-11-26 08:00 UTC
const H = 3600_000;

function freshState() {
  return initState(T0, mulberry32(42));
}

describe('initState', () => {
  it('20 槽三叶草田 + ver=1', () => {
    const s = freshState();
    expect(s.clovers).toHaveLength(CLOVER_SLOTS);
    expect(s.ver).toBe(SCHEMA_VER);
    expect(s.lastSeen).toBe(T0);
  });
  it('开局有 6 株立即可收，其余 5min~4h 内成熟', () => {
    const s = freshState();
    const readyNow = s.clovers.filter((c) => c.readyAt <= T0);
    expect(readyNow.length).toBe(6);
    for (const c of s.clovers) {
      expect(c.readyAt).toBeLessThanOrEqual(T0 + GROW_MAX_MS);
      expect(c.readyAt).toBeGreaterThanOrEqual(T0 - GROW_MAX_MS);
    }
  });
});

describe('advance 时间快照（补算封顶）', () => {
  it('0h：无增量', () => {
    const s = freshState();
    const r = advance(s, T0);
    expect(r.rawDeltaMs).toBe(0);
    expect(r.deltaMs).toBe(0);
    expect(r.capped).toBe(false);
    expect(r.longGone).toBe(false);
  });

  it('1h：已到时间的草计入 readyCount', () => {
    const s = freshState();
    s.clovers.forEach((c, i) => { c.readyAt = i < 5 ? T0 + 30 * 60_000 : T0 + 3 * H; });
    const r = advance(s, T0 + H);
    expect(r.readyCount).toBe(5);
    expect(s.lastSeen).toBe(T0 + H);
  });

  it('24h：全部成熟（草按绝对时间判断，不吃封顶）', () => {
    const s = freshState();
    const r = advance(s, T0 + 24 * H);
    expect(r.readyCount).toBe(CLOVER_SLOTS);
    expect(r.capped).toBe(false);
  });

  it('25h：补算封顶为 24h', () => {
    const s = freshState();
    const r = advance(s, T0 + 25 * H);
    expect(r.deltaMs).toBe(CAP_MS);
    expect(r.capped).toBe(true);
    expect(s.lastSeen).toBe(T0 + 25 * H); // 现实时间仍推进
  });

  it('7d：封顶 + 彩蛋标记持久化', () => {
    const s = freshState();
    const r = advance(s, T0 + 8 * 24 * H);
    expect(8 * 24 * H).toBeGreaterThan(EASTER_MS);
    expect(r.capped).toBe(true);
    expect(r.longGone).toBe(true);
    expect(s.longGone).toBe(true);
    // 再次 advance 不再误报新增彩蛋
    const r2 = advance(s, T0 + 8 * 24 * H + 1000);
    expect(r2.longGone).toBe(false);
    expect(s.longGone).toBe(true);
  });

  it('时钟回拨（rawDelta 负值）按 0 处理', () => {
    const s = freshState();
    const r = advance(s, T0 - 2 * H);
    expect(r.rawDeltaMs).toBe(0);
    expect(r.deltaMs).toBe(0);
  });
});

describe('harvestClover', () => {
  it('未熟不可收', () => {
    const s = freshState();
    const i = s.clovers.findIndex((c) => c.readyAt > T0);
    expect(harvestClover(s, i, T0, mulberry32(1)).ok).toBe(false);
    expect(s.purse).toBe(0);
  });

  it('成熟可收：+1 货币，重生时间落在 5min~4h', () => {
    const s = freshState();
    const i = s.clovers.findIndex((c) => c.readyAt <= T0);
    const r = harvestClover(s, i, T0, mulberry32(2));
    expect(r.ok).toBe(true);
    expect(s.purse).toBe(1);
    const next = s.clovers[i].readyAt;
    expect(next).toBeGreaterThanOrEqual(T0 + GROW_MIN_MS);
    expect(next).toBeLessThanOrEqual(T0 + GROW_MAX_MS);
  });

  it('越界槽位安全返回', () => {
    const s = freshState();
    expect(harvestClover(s, 999, T0, mulberry32(1)).ok).toBe(false);
  });
});

describe('digPit 沙坑（每日一次）', () => {
  it('产出 0~3 枚化石碎片', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = freshState();
      const r = digPit(s, T0, mulberry32(seed));
      expect(r.ok).toBe(true);
      expect(r.got).toBeGreaterThanOrEqual(0);
      expect(r.got).toBeLessThanOrEqual(3);
      expect(s.fossils).toBe(r.got);
    }
  });

  it('同一天第二次不可挖；次日重置', () => {
    const s = freshState();
    const d1 = new Date(2026, 10, 26, 9, 0, 0).getTime();   // 11-26 早
    const d2 = new Date(2026, 10, 26, 22, 0, 0).getTime();  // 11-26 晚（同一天）
    const next = new Date(2026, 10, 27, 8, 0, 0).getTime(); // 11-27 早
    expect(digPit(s, d1, mulberry32(3)).ok).toBe(true);    // 当天
    expect(digPit(s, d2, mulberry32(3)).ok).toBe(false);   // 同日
    const r = digPit(s, next, mulberry32(4));              // 次日
    expect(r.ok).toBe(true);
    expect(r.got).toBeGreaterThanOrEqual(0);
  });
});

describe('dayKey', () => {
  it('同日同 key，跨日不同 key', () => {
    const a = new Date(2026, 10, 26, 1, 0, 0).getTime();
    const b = new Date(2026, 10, 26, 23, 0, 0).getTime();
    const c = new Date(2026, 10, 27, 0, 30, 0).getTime();
    expect(dayKey(a)).toBe(dayKey(b));
    expect(dayKey(a)).not.toBe(dayKey(c));
  });
});

/* ---------------- M3：initState v3 / 商店购买 / 世界解锁 ---------------- */

describe('initState v3', () => {
  it('unlocked 初始为空数组（付费世界默认锁死）', () => {
    const s = freshState();
    expect(s.unlocked).toEqual([]);
  });
});

describe('buyItem 商店购买（三叶草付账）', () => {
  const DB = {
    'bento-plain': { id: 'bento-plain', price: 100 },
    'compass-rusty': { id: 'compass-rusty', price: 300 },
  };

  it('poor：余额不足拒绝且不扣账', () => {
    const s = freshState();
    expect(buyItem(s, 'compass-rusty', DB)).toEqual({ ok: false, reason: 'poor' });
    expect(s.purse).toBe(0);
    expect(s.inventory['compass-rusty']).toBeUndefined();
  });

  it('成功购买：扣草币、入背包、可重复购买', () => {
    const s = freshState();
    s.purse = 500;
    const r = buyItem(s, 'compass-rusty', DB);
    expect(r).toEqual({ ok: true, purse: 200 });
    expect(s.inventory['compass-rusty']).toBe(1);
    s.purse += 100; // 200 + 100 = 300，刚好再买一件
    expect(buyItem(s, 'compass-rusty', DB).ok).toBe(true);
    expect(s.inventory['compass-rusty']).toBe(2);
    expect(s.purse).toBe(0);
  });

  it('no-item：商品不存在', () => {
    const s = freshState();
    s.purse = 9999;
    expect(buyItem(s, 'ghost', DB)).toEqual({ ok: false, reason: 'no-item' });
    expect(buyItem(s, 'ghost', undefined)).toEqual({ ok: false, reason: 'no-item' });
  });
});

describe('unlockWorld 世界解锁（化石碎片付账）', () => {
  const CTX = { worlds: [{ id: 'w1' }, { id: 'wx', unlockCost: 8 }, { id: 'wfree' }] };

  it('no-world：免费或不存在的世界不可购买', () => {
    const s = freshState();
    s.fossils = 99;
    expect(unlockWorld(s, 'w1', CTX).reason).toBe('no-world');
    expect(unlockWorld(s, 'wfree', CTX).reason).toBe('no-world');
    expect(unlockWorld(s, 'ghost', CTX).reason).toBe('no-world');
    expect(unlockWorld(s, 'wx', {}).reason).toBe('no-world'); // ctx 无世界
  });

  it('poor → ok → owned 全状态流转', () => {
    const s = freshState();
    expect(unlockWorld(s, 'wx', CTX).reason).toBe('poor');
    s.fossils = 8;
    const r = unlockWorld(s, 'wx', CTX);
    expect(r).toEqual({ ok: true, fossils: 0 });
    expect(s.unlocked).toEqual(['wx']);
    expect(unlockWorld(s, 'wx', CTX).reason).toBe('owned');
    expect(s.fossils).toBe(0);
  });

  it('缺省 unlocked 兜底为空数组（v2 老档兼容）', () => {
    const s = freshState();
    delete s.unlocked;
    s.fossils = 8;
    expect(unlockWorld(s, 'wx', CTX).ok).toBe(true);
    expect(s.unlocked).toEqual(['wx']);
  });

  it('M4 gate：印章之门拒绝购买（reason=gate，优先于 no-world）', () => {
    const GATED = {
      id: 'w-gate', name: '门后乡', unlockCost: 0, // 免费也进不去
      gate: { stamps: 3 },
    };
    const GCTX = { worlds: [{ id: 'w1' }, GATED], items: {} };
    const s = freshState();
    s.fossils = 99;
    expect(unlockWorld(s, 'w-gate', GCTX)).toEqual({ ok: false, reason: 'gate' });
    expect(s.fossils).toBe(99);   // 不扣费
    expect(s.unlocked).toEqual([]); // 不入列表
  });
});

describe('苹果树（M6：tree / shakeTree / treeTotal）', () => {
  it('initState 带苹果树，首茬 2~6h 内熟透', () => {
    const s = freshState();
    expect(s.tree).toBeDefined();
    expect(s.tree.readyAt).toBeGreaterThanOrEqual(T0 + TREE_MIN_MS);
    expect(s.tree.readyAt).toBeLessThanOrEqual(T0 + TREE_MAX_MS);
  });
  it('treeTotal 确定性且取值 2~5', () => {
    for (let i = 0; i < 50; i++) {
      const sid = `save-${i}`;
      const readyAt = T0 + i * 123_456;
      expect(treeTotal(sid, readyAt)).toBe(treeTotal(sid, readyAt)); // 同参同值
      expect(treeTotal(sid, readyAt)).toBeGreaterThanOrEqual(2);
      expect(treeTotal(sid, readyAt)).toBeLessThanOrEqual(5);
    }
  });
  it('未熟摇树：reason=raw，不进账、不重排下一茬', () => {
    const s = freshState();
    const purse0 = s.purse;
    const readyAt0 = s.tree.readyAt;
    const r = shakeTree(s, readyAt0 - 1, mulberry32(7));
    expect(r).toEqual({ ok: false, reason: 'raw', readyAt: readyAt0 });
    expect(s.purse).toBe(purse0);
    expect(s.tree.readyAt).toBe(readyAt0);
  });
  it('熟透摇树：purse += 整树个数，下一茬重排在 2~6h 后', () => {
    const s = freshState();
    s.purse = 10;
    const ripeAt = s.tree.readyAt;
    const expectTotal = treeTotal(s.saveId, ripeAt);
    const r = shakeTree(s, ripeAt, mulberry32(7));
    expect(r.ok).toBe(true);
    expect(r.got).toBe(expectTotal);
    expect(s.purse).toBe(10 + expectTotal);
    expect(r.purse).toBe(s.purse);
    expect(s.tree.readyAt).toBeGreaterThanOrEqual(ripeAt + TREE_MIN_MS);
    expect(s.tree.readyAt).toBeLessThanOrEqual(ripeAt + TREE_MAX_MS);
  });
});

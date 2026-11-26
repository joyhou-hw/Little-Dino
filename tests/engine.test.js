import { describe, it, expect } from 'vitest';
import {
  initState, advance, harvestClover, digPit, dayKey,
  CAP_MS, EASTER_MS, CLOVER_SLOTS, GROW_MIN_MS, GROW_MAX_MS, SCHEMA_VER,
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

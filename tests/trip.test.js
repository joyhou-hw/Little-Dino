/**
 * 旅行生成器单测（tests/trip.test.js）
 * 同种子重放 / 便当消耗与散步兜底 / 真实 W1 时长不变量 / 事件时间戳单调 / 体力休息。
 */
import { describe, it, expect } from 'vitest';
import { initState } from '../js/core/engine.js';
import { depart } from '../js/core/trip.js';
import { mulberry32 } from '../js/core/rng.js';
import w1 from '../data/worlds/w1_jurassic.json';
import itemsJson from '../data/items.json';

const H = 3600_000;
const T0 = new Date(2026, 10, 26, 8).getTime(); // 本地构造，避开时区坑

const itemsDb = {};
for (const it of itemsJson.items) itemsDb[it.id] = it;
const CTX = { worlds: [w1], items: itemsDb };

/** 固定 saveId + 装好便当的新档（starterKit：bento×3） */
function fresh(tripNo = 0) {
  const s = initState(T0, mulberry32(7), itemsJson.starterKit);
  s.saveId = 'sd-trip';
  s.tripsDone = tripNo;
  s.luggage = { bento: 'bento-plain' };
  return s;
}

describe('depart 出发', () => {
  it('带便当 → 世界旅行：消耗便当、路线合法、事件含首尾', () => {
    const s = fresh(0);
    const r = depart(s, T0, CTX);
    expect(r.ok).toBe(true);
    expect(s.inventory['bento-plain']).toBe(2); // starter 3 → 2
    expect(s.trip.walk).toBe(false);
    expect(s.trip.worldId).toBe('w1');
    expect(s.trip.route[0]).toBe('camp');
    expect(s.trip.events[0].type).toBe('depart');
    expect(s.trip.events.at(-1).type).toBe('return');
  });

  it('同 saveId+tripNo 重放恒定（预计算模型）', () => {
    const a = fresh(3);
    const b = fresh(3);
    const ra = depart(a, T0, CTX);
    const rb = depart(b, T0, CTX);
    expect(rb.trip).toEqual(ra.trip);
  });

  it('已在路上拒绝再出发', () => {
    const s = fresh(0);
    depart(s, T0, CTX);
    const r = depart(s, T0 + H, CTX);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('already-away');
  });

  it('无世界数据拒绝出发', () => {
    const s = fresh(0);
    const r = depart(s, T0, { worlds: [], items: itemsDb });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('no-world');
  });

  it('没带便当 → 附近散步：1~2h、至多 1 张明信片、路线 ≤2 节点', () => {
    for (let i = 0; i < 30; i++) {
      const s = fresh(i);
      delete s.inventory['bento-plain'];
      const r = depart(s, T0, CTX);
      expect(r.ok).toBe(true);
      expect(s.trip.walk).toBe(true);
      expect(s.trip.durationMs).toBeGreaterThanOrEqual(H);
      expect(s.trip.durationMs).toBeLessThanOrEqual(2 * H);
      expect(s.trip.postcards.length).toBeLessThanOrEqual(1);
      expect(s.trip.route.length).toBeLessThanOrEqual(2);
      expect(s.inventory['bento-plain']).toBeUndefined();
    }
  });
});

describe('真实 W1 不变量（50 种子）', () => {
  it('时长恒 ∈[6,24]h，事件时间戳严格递增，目的地必有明信片', () => {
    for (let i = 0; i < 50; i++) {
      const s = fresh(i);
      const r = depart(s, T0, CTX);
      expect(r.ok).toBe(true);
      const t = s.trip;
      expect(t.durationMs).toBeGreaterThanOrEqual(6 * H - 1);
      expect(t.durationMs).toBeLessThanOrEqual(24 * H);
      for (let k = 1; k < t.events.length; k++) {
        expect(t.events[k].at).toBeGreaterThan(t.events[k - 1].at);
      }
      expect(t.postcards.length).toBeGreaterThanOrEqual(1); // 目的地必有
      expect(t.returnAt).toBe(T0 + t.durationMs);
    }
  });

  it('路线相邻节点之间必有边；明信片 cardId 均可解析', () => {
    const edgeSet = new Set(
      w1.map.edges.flatMap((e) => [`${e.a}>${e.b}`, `${e.b}>${e.a}`]),
    );
    const nodeIds = new Set(w1.map.nodes.map((n) => n.id));
    for (let i = 0; i < 50; i++) {
      const s = fresh(i);
      depart(s, T0, CTX);
      const t = s.trip;
      for (let k = 1; k < t.route.length; k++) {
        expect(edgeSet.has(`${t.route[k - 1]}>${t.route[k]}`)).toBe(true);
      }
      t.route.forEach((id) => expect(nodeIds.has(id)).toBe(true));
      for (const c of t.postcards) {
        const seg = c.split('-');
        expect(seg[0]).toBe('w1');
        expect(nodeIds.has(seg.slice(1, -1).join('-'))).toBe(true);
        expect(['look', 'wave', 'sleep', 'soak']).toContain(seg.at(-1));
      }
    }
  });
});

describe('体力模型', () => {
  it('大消耗图：两段路必触发 rest 事件（恢复满值）', () => {
    const syn = {
      id: 'syn',
      name: '合成世界',
      title: '合',
      duration: { min: 6, max: 24, unit: 'h' },
      stamina: { terrainMul: 6 }, // 边消耗 12×1×6=72 > 120/2
      map: {
        gen: 'static',
        start: 's',
        nodes: [
          { id: 's', name: '起点', souvenirs: [], events: [] },
          { id: 'm', name: '中途', souvenirs: [], events: [] },
          { id: 'd', name: '终点', souvenirs: [], events: [] },
        ],
        edges: [
          { a: 's', b: 'm', terrain: 'plain', cost: 12 },
          { a: 'm', b: 'd', terrain: 'plain', cost: 12 },
        ],
      },
      souvenirs: {},
      weights: { base: 10 },
      stamp: 'syn-stamp',
    };
    const SYN_CTX = { worlds: [syn], items: itemsDb };
    let sawThreeLegs = false;
    for (let i = 0; i < 100; i++) {
      const s = fresh(i);
      const r = depart(s, T0, SYN_CTX);
      expect(r.ok).toBe(true);
      const t = s.trip;
      expect(t.durationMs).toBeLessThanOrEqual(24 * H);
      if (t.route.length === 3) {
        sawThreeLegs = true;
        expect(t.events.some((e) => e.type === 'rest')).toBe(true);
      }
    }
    expect(sawThreeLegs).toBe(true); // 100 种子里必然出现两段路的目的地
  });
});

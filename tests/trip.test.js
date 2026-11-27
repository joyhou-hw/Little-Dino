/**
 * 旅行生成器单测（tests/trip.test.js）
 * 同种子重放 / 便当消耗与散步兜底 / 真实 W1 时长不变量 / 事件时间戳单调 / 体力休息。
 */
import { describe, it, expect } from 'vitest';
import { initState } from '../js/core/engine.js';
import { depart, settleTrip } from '../js/core/trip.js';
import { expandGrid } from '../js/core/mapgen.js';
import { mulberry32, hashSeed } from '../js/core/rng.js';
import { parseCardId } from '../js/ui/composer.js';
import w1 from '../data/worlds/w1_jurassic.json';
import w2 from '../data/worlds/w2_block.json';
import w5 from '../data/worlds/w5_micro.json';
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

/* ---------------- M3 扩展：grid 世界 / 微观世界 / 昼夜 ---------------- */

const T_UTC = Date.UTC(2026, 10, 26, 12); // UTC 12:00 出发（dayPhase UTC 语义，避开时区）

describe('W2 方块世界（grid 程序化地图 + 昼夜）', () => {
  const CTX2 = { worlds: [w2], items: itemsDb };
  const tiles = new Map(w2.map.tiles.map((t) => [t.id, t]));

  function fresh2(i) {
    const s = fresh(i);
    s.unlocked = ['w2'];
    return s;
  }

  /** 复现该次旅行的展开图（mapgen 与主 rng 解耦 → 同 seed 同图） */
  function expandedMapOf(trip) {
    return expandGrid(w2.map, hashSeed(trip.seed + ':map:w2'));
  }

  it('50 种子：路线合法（grid 展开图边集）、时长 ∈[6,24]h、目的地必有明信片', () => {
    for (let i = 0; i < 50; i++) {
      const s = fresh2(i);
      const r = depart(s, T_UTC, CTX2);
      expect(r.ok).toBe(true);
      expect(s.trip.worldId).toBe('w2');
      expect(s.trip.route[0]).toBe('hub');
      expect(s.trip.durationMs).toBeGreaterThanOrEqual(6 * H - 1);
      expect(s.trip.durationMs).toBeLessThanOrEqual(24 * H);
      const map = expandedMapOf(s.trip);
      const edgeSet = new Set(map.edges.flatMap((e) => [`${e.a}>${e.b}`, `${e.b}>${e.a}`]));
      for (let k = 1; k < s.trip.route.length; k++) {
        expect(edgeSet.has(`${s.trip.route[k - 1]}>${s.trip.route[k]}`)).toBe(true);
      }
      expect(s.trip.postcards.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('明信片 cardId 落在瓦片池：nodeId 与 pose（夜拍剥 @night）均为瓦片声明', () => {
    for (let i = 0; i < 50; i++) {
      const s = fresh2(i);
      depart(s, T_UTC, CTX2);
      for (const c of s.trip.postcards) {
        const info = parseCardId(c);
        expect(info.worldId).toBe('w2');
        expect(tiles.has(info.nodeId)).toBe(true);
        expect(tiles.get(info.nodeId).poses).toContain(info.night ? `${info.pose}@night` : info.pose);
      }
    }
  });

  it('夜拍：多种子旅程中出现 @night 明信片（昼夜可感知闭环）', () => {
    const cards = new Set();
    for (let i = 0; i < 100; i++) {
      const s = fresh2(i);
      depart(s, T_UTC, CTX2);
      for (const c of s.trip.postcards) cards.add(c);
    }
    expect([...cards].some((c) => c.endsWith('@night'))).toBe(true);
  });
});

describe('W5 微观世界（短途世界 + features.timeScale=24 引擎开关）', () => {
  const CTX5 = { worlds: [w5], items: itemsDb };
  const edgeSet = new Set(w5.map.edges.flatMap((e) => [`${e.a}>${e.b}`, `${e.b}>${e.a}`]));
  const nodeIds = new Set(w5.map.nodes.map((n) => n.id));

  function fresh5(i) {
    const s = fresh(i);
    s.unlocked = ['w5'];
    return s;
  }

  it('50 种子：时长 ∈[1,6]h、路线合法（static 图）、便当照常消耗', () => {
    for (let i = 0; i < 50; i++) {
      const s = fresh5(i);
      const r = depart(s, T_UTC, CTX5);
      expect(r.ok).toBe(true);
      expect(s.trip.worldId).toBe('w5');
      expect(s.inventory['bento-plain']).toBe(2); // starter 3 → 2
      expect(s.trip.route[0]).toBe('home');
      expect(s.trip.durationMs).toBeGreaterThanOrEqual(1 * H);
      expect(s.trip.durationMs).toBeLessThanOrEqual(6 * H);
      for (let k = 1; k < s.trip.route.length; k++) {
        expect(edgeSet.has(`${s.trip.route[k - 1]}>${s.trip.route[k]}`)).toBe(true);
      }
      s.trip.route.forEach((id) => expect(nodeIds.has(id)).toBe(true));
    }
  });

  it('W5 关闭昼夜（features.dayNight=false）：明信片永不带 @night', () => {
    for (let i = 0; i < 50; i++) {
      const s = fresh5(i);
      depart(s, T_UTC, CTX5);
      for (const c of s.trip.postcards) expect(c.endsWith('@night')).toBe(false);
    }
  });
});

/* ---------------- M4 扩展：知识卡 / 伙伴 / 气候 / 线性进度 ---------------- */

/** 单边线性世界骨架（s→d，确定性路线：目的地唯一、无绕路候选） */
function linearWorld(extra = {}) {
  return {
    id: 'lw',
    name: '线性乡',
    title: '线',
    duration: { min: 6, max: 24, unit: 'h' },
    map: {
      gen: 'static',
      start: 's',
      nodes: [
        { id: 's', name: '起点', souvenirs: [], events: [] },
        { id: 'd', name: '终点', souvenirs: [], events: [], poses: ['look'] },
      ],
      edges: [{ a: 's', b: 'd', terrain: 'plain', cost: 10 }],
    },
    souvenirs: {},
    weights: { base: 10 },
    stamp: 'lw-stamp',
    ...extra,
  };
}

describe('M4 知识卡（features.knowledge + node.knowledge）', () => {
  const KN = linearWorld({
    features: { knowledge: true },
    map: {
      gen: 'static',
      start: 's',
      nodes: [
        { id: 's', name: '起点', souvenirs: [], events: [] },
        {
          id: 'd', name: '书塔', souvenirs: [], events: [], poses: ['look'],
          knowledge: { id: 'k-test', title: '测试小知识', text: '内容' },
        },
      ],
      edges: [{ a: 's', b: 'd', terrain: 'plain', cost: 10 }],
    },
  });
  const KN_CTX = { worlds: [KN], items: itemsDb };

  it('目的地拍照必附知识卡：trip 携带、mail 呈现、settle 入册', () => {
    const s = fresh(0);
    depart(s, T0, KN_CTX);
    expect(s.trip.postcards).toEqual(['lw-d-look']); // 目的地必有明信片
    expect(s.trip.knowledge).toEqual(['k-test']);
    settleTrip(s, T0 + 72 * H, KN_CTX);
    expect(s.knowledge).toEqual(['k-test']);
    expect(s.mail.knowledge).toEqual(['k-test']);
  });

  it('两次旅行去重：state.knowledge 不重复累计', () => {
    const s = fresh(0);
    depart(s, T0, KN_CTX);
    settleTrip(s, T0 + 72 * H, KN_CTX);
    s.tripsDone = 1;
    depart(s, T0 + 100 * H, KN_CTX);
    settleTrip(s, T0 + 172 * H, KN_CTX);
    expect(s.knowledge).toEqual(['k-test']);
  });

  it('无 knowledge 特性的世界：trip.knowledge 恒空', () => {
    const s = fresh(0);
    depart(s, T0, { worlds: [linearWorld()], items: itemsDb });
    expect(s.trip.knowledge).toEqual([]);
  });
});

describe('M4 妖怪伙伴（features.companions + 信物再同行）', () => {
  const CP = linearWorld({
    features: { companions: true },
    map: {
      gen: 'static',
      start: 's',
      nodes: [
        { id: 's', name: '起点', souvenirs: [], events: [] },
        {
          id: 'd', name: '白泽家', souvenirs: [], events: [], poses: ['look'],
          companion: { id: 'baize', name: '白泽' },
        },
      ],
      edges: [{ a: 's', b: 'd', terrain: 'plain', cost: 10 }],
    },
  });
  const CP_CTX = { worlds: [CP], items: itemsDb };

  it('到达伙伴节点：met 事件入列、trip.companion 换乘、settle 记入存档', () => {
    const s = fresh(0);
    depart(s, T0, CP_CTX);
    expect(s.trip.companion).toEqual({ id: 'baize', name: '白泽' });
    const met = s.trip.events.filter((e) => e.type === 'companion');
    expect(met).toHaveLength(1);
    expect(met[0].payload.met).toBe(true);
    settleTrip(s, T0 + 72 * H, CP_CTX);
    expect(s.companion).toEqual({ id: 'baize', name: '白泽' });
  });

  it('自由槽带信物：上次伙伴出发即同行，全程无 met 事件', () => {
    const s = fresh(1);
    s.companion = { id: 'baize', name: '白泽' };
    s.inventory['yaoguai-token'] = 1;
    s.luggage = { bento: 'bento-plain', free: 'yaoguai-token' };
    depart(s, T0, CP_CTX);
    expect(s.trip.companion).toEqual({ id: 'baize', name: '白泽' });
    const comps = s.trip.events.filter((e) => e.type === 'companion');
    expect(comps).toHaveLength(1);
    expect(comps[0].payload.aboard).toBe(true); // 出发 +5min 小剧场
    expect(comps[0].at).toBe(T0 + 5 * 60_000);
  });

  it('没带信物：记得伙伴也只当没看见，目的地重新相遇', () => {
    const s = fresh(2);
    s.companion = { id: 'baize', name: '白泽' };
    s.inventory['yaoguai-token'] = 1; // 有信物但没装进行李
    depart(s, T0, CP_CTX);
    expect(s.trip.events[0].type).toBe('depart'); // 无 aboard 开场
    expect(s.trip.events.some((e) => e.type === 'companion' && e.payload.met)).toBe(true);
  });
});

describe('M4 气候装备（edge.climate 无防护 ×1.6 + 风味事件）', () => {
  // cost=80：无防护需 80×1.6=128 > 体力上限 120（bento-plain +20）→ 必休息；穿连帽服 80 ≤ 120 → 不休
  const CL = linearWorld({
    map: {
      gen: 'static',
      start: 's',
      nodes: [
        { id: 's', name: '起点', souvenirs: [], events: [] },
        { id: 'd', name: '冰原', souvenirs: [], events: [], poses: ['look'] },
      ],
      edges: [{ a: 's', b: 'd', terrain: 'plain', cost: 80, climate: 'polar' }],
    },
  });
  const CL_CTX = { worlds: [CL], items: itemsDb };

  it('无防护：休息事件 + 寒风风味事件（CLIMATE_MSG.polar）', () => {
    const s = fresh(0);
    depart(s, T0, CL_CTX);
    expect(s.trip.events.some((e) => e.type === 'rest')).toBe(true);
    expect(s.trip.events.some((e) => e.type === 'flavor' && e.payload.text.includes('风雪'))).toBe(true);
  });

  it('穿极地连帽服：无休息无寒风，比光膀子快整整 3h（REST_MS）', () => {
    const bare = fresh(0);
    depart(bare, T0, CL_CTX);
    const suited = fresh(0);
    suited.inventory['gear-parka'] = 1;
    suited.luggage = { bento: 'bento-plain', protection: 'gear-parka' };
    depart(suited, T0, CL_CTX);
    expect(suited.trip.events.some((e) => e.type === 'rest')).toBe(false);
    expect(suited.trip.events.some((e) => e.type === 'flavor' && e.payload.text.includes('风雪'))).toBe(false);
    expect(bare.trip.events.some((e) => e.type === 'flavor' && e.payload.text.includes('风雪'))).toBe(true);
    // 同种子同路线：唯一差异 = 无防护多休 3h
    expect(bare.trip.durationMs - suited.trip.durationMs).toBe(3 * H);
  });
});

describe('M4 线性进度（progressTotal 封顶，走过几段路渡几难）', () => {
  const PG = linearWorld({ progressTotal: 3 });
  const PG_CTX = { worlds: [PG], items: itemsDb };

  it('每程 1 段 = 1 难：4 程后封顶 3，mail 携带进度', () => {
    const s = fresh(0);
    for (let i = 0; i < 4; i++) {
      s.tripsDone = i;
      depart(s, T0 + i * 100 * H, PG_CTX);
      settleTrip(s, T0 + i * 100 * H + 72 * H, PG_CTX);
    }
    expect(s.progress.lw).toBe(3); // 4 程封顶
    expect(s.mail.progress).toEqual({ done: 3, total: 3 });
    expect(s.tripsDone).toBe(4);
  });

  it('无 progressTotal 的世界：mail.progress 为 null，state.progress 不动', () => {
    const PLAIN_CTX = { worlds: [linearWorld()], items: itemsDb };
    const s = fresh(0);
    depart(s, T0, PLAIN_CTX);
    settleTrip(s, T0 + 72 * H, PLAIN_CTX);
    expect(s.mail.progress).toBeNull();
    expect(s.progress).toEqual({});
  });
});

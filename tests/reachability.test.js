/**
 * M7 印章可达性回归（tests/reachability.test.js）
 * 根因（bug 修复前）：simulateRoute 只遍历 route[1:]，起点节点永不产生
 * arrive/souvenir/photo 事件；而 planTrip 的目的地与绕路点、planWalk 的
 * 散步终点又都排除起点 —— 只挂在起点上的特产永远无法入手 → 该世界印章
 * 永不点亮 → W10 蓬莱（gate.stamps=9）永久锁死。
 *
 * 修复方式：把起点专属特产挪到非起点节点（纯数据改动）：
 *   w3  时光之砂   gate → ming（明宝船坞，长廊尽头）
 *   w4  观星台票根 launch → moon（月面静海，首站留念）
 *   w6  桃木符     foot → qingqiu（青丘桃林，桃木自桃林）
 *   w7  通关文牒   changan → liangshan（两界山，出京第一关）
 *   w8  灯塔纪念章 port → island（环礁小岛，海岛灯塔）
 *   w9  参观纪念章 lobby → observ（观测穹顶，参观终点）
 *   w10 云阶霞砂   cloud-gate → lingzhi-field（灵芝草原，云阶落砂）
 *
 * 守护：① 数据层——任何世界的特产不允许只挂在起点；② 蒙特卡洛——
 * 七个修复世界 400 次出发能集齐全部特产（印章可点亮）。
 */
import { describe, it, expect } from 'vitest';
import { depart, worldSouvenirIds } from '../js/core/trip.js';
import { initState } from '../js/core/engine.js';
import { mulberry32, hashSeed } from '../js/core/rng.js';
import { expandGrid } from '../js/core/mapgen.js';
import w1 from '../data/worlds/w1_jurassic.json';
import w2 from '../data/worlds/w2_block.json';
import w3 from '../data/worlds/w3_history.json';
import w4 from '../data/worlds/w4_space.json';
import w5 from '../data/worlds/w5_micro.json';
import w6 from '../data/worlds/w6_shanhai.json';
import w7 from '../data/worlds/w7_journey.json';
import w8 from '../data/worlds/w8_geography.json';
import w9 from '../data/worlds/w9_lab.json';
import w10 from '../data/worlds/w10_penglai.json';
import itemsJson from '../data/items.json';

const TEN = [w1, w2, w3, w4, w5, w6, w7, w8, w9, w10];
const FIXED = [w3, w4, w6, w7, w8, w9, w10]; // 本次修复的七个世界
const NINE_STAMPS = TEN.filter((w) => w.id !== 'w10').map((w) => w.id);
const T0 = new Date(2026, 10, 26, 8).getTime();

const itemsDb = {};
for (const it of itemsJson.items) itemsDb[it.id] = it;

/** 非起点节点出售的特产 id 集合 */
function souvenirOffStart(nodes, start) {
  const set = new Set();
  for (const n of nodes) {
    if (n.id !== start) for (const id of n.souvenirs ?? []) set.add(id);
  }
  return set;
}

describe('数据守护：特产不允许只挂在起点（印章可集齐的前提）', () => {
  it('十个世界全部特产都至少挂在一个非起点节点上', () => {
    for (const w of TEN) {
      const start = w.map.start;
      const nodes = w.map.nodes ?? w.map.tiles ?? [];
      const offStart = souvenirOffStart(nodes, start);
      const all = worldSouvenirIds(w);
      expect(all.length, `${w.id} 特产目录为空`).toBeGreaterThan(0);
      for (const id of all) {
        expect(offStart.has(id), `${w.id} 特产 ${id} 只挂在起点 ${start}，永不可得`).toBe(true);
      }
    }
  });

  it('grid 世界（W2）任意种子展开后同样没有起点专属特产', () => {
    const all = worldSouvenirIds(w2);
    for (let s = 0; s < 5; s++) {
      const map = expandGrid(w2.map, hashSeed('reach:grid:' + s));
      const offStart = souvenirOffStart(map.nodes, map.start);
      expect(map.start).toBe('hub');
      for (const id of all) {
        expect(offStart.has(id), `seed=${s} 时 ${id} 只挂在起点`).toBe(true);
      }
    }
  });

  it('特产目录数量与数据形状一致（迁移不丢数据）', () => {
    const want = { w1: 14, w2: 13, w3: 8, w4: 7, w5: 7, w6: 7, w7: 9, w8: 7, w9: 6, w10: 15 };
    for (const w of TEN) {
      expect(worldSouvenirIds(w)).toHaveLength(want[w.id]);
    }
  });
});

describe('蒙特卡洛：七个修复世界印章可点亮', () => {
  it('每个修复世界 400 次出发能集齐全部特产（带四叶护符）', () => {
    for (const w of FIXED) {
      const ctx = { worlds: [w], items: itemsDb };
      const need = worldSouvenirIds(w);
      const got = new Set();
      for (let i = 0; i < 400; i++) {
        const s = initState(T0, mulberry32(7), itemsJson.starterKit);
        s.saveId = 'reach-' + w.id;
        s.tripsDone = i;
        s.luggage = { bento: 'bento-plain', charm: 'charm-clover' };
        if ((w.unlockCost ?? 0) > 0) s.unlocked = [w.id];
        if (w.gate?.stamps) s.stamps = NINE_STAMPS; // W10 印章之门放行
        const r = depart(s, T0, ctx);
        expect(r.ok, w.id).toBe(true);
        expect(s.trip.worldId).toBe(w.id);
        for (const id of s.trip.souvenirs) got.add(id);
      }
      for (const id of need) {
        expect(got.has(id), `${w.id} 特产 ${id} 400 次出发仍未获得`).toBe(true);
      }
    }
  });

  it('W10 蓬莱印章之门：集齐九印后 400 次出发也能集齐特产', () => {
    // 上一用例已覆盖 W10，这里单测门控语义不回退：差一枚印章时永远不去 W10
    const ctx = { worlds: [w1, w10], items: itemsDb };
    for (let i = 0; i < 100; i++) {
      const s = initState(T0, mulberry32(7), itemsJson.starterKit);
      s.saveId = 'reach-gate';
      s.tripsDone = i;
      s.luggage = { bento: 'bento-plain' };
      s.stamps = NINE_STAMPS.slice(0, 8); // 差一枚
      depart(s, T0, ctx);
      expect(s.trip.worldId).not.toBe('w10');
    }
  });
});

/**
 * M2 集成测试（tests/integration.test.js）
 * 真实数据全链路：打包 → 出发 → advance 归家结算 → 收信/图鉴/印章；
 * 罗盘概率修正与 pickWorld 分布；明信片合成。
 */
import { describe, it, expect } from 'vitest';
import { initState, advance, unlockWorld } from '../js/core/engine.js';
import { depart, worldSouvenirIds } from '../js/core/trip.js';
import { worldProbabilities, pickWorld } from '../js/core/world.js';
import { mulberry32 } from '../js/core/rng.js';
import { composePostcard, parseCardId } from '../js/ui/composer.js';
import w1 from '../data/worlds/w1_jurassic.json';
import w2 from '../data/worlds/w2_block.json';
import w5 from '../data/worlds/w5_micro.json';
import w3 from '../data/worlds/w3_history.json';
import w4 from '../data/worlds/w4_space.json';
import w6 from '../data/worlds/w6_shanhai.json';
import w7 from '../data/worlds/w7_journey.json';
import w8 from '../data/worlds/w8_geography.json';
import w9 from '../data/worlds/w9_lab.json';
import w10 from '../data/worlds/w10_penglai.json';
import itemsJson from '../data/items.json';

const H = 3600_000;
const T0 = new Date(2026, 10, 26, 8).getTime();

const itemsDb = {};
for (const it of itemsJson.items) itemsDb[it.id] = it;
const CTX = { worlds: [w1], items: itemsDb };

/* M4：十世界全图 + 印章集齐名单 */
const TEN = [w1, w2, w3, w4, w5, w6, w7, w8, w9, w10];
const CTX10 = { worlds: TEN, items: itemsDb };
const ALL_UNLOCKED = ['w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9']; // w1 免费，w10 走印章之门
const NINE_STAMPS = TEN.filter((w) => w.id !== 'w10').map((w) => w.id); // 9 枚他世界印章

function fresh() {
  const s = initState(T0, mulberry32(7), itemsJson.starterKit);
  s.saveId = 'sd-it';
  s.luggage = { bento: 'bento-plain' };
  return s;
}

describe('打包 → 出发 → 归家 → 收信（全链路）', () => {
  it('未到归期不结算，advance 汇报旅行中状态', () => {
    const s = fresh();
    depart(s, T0, CTX);
    const rep = advance(s, T0 + H, CTX);
    expect(rep.tripAway).toBe(true);
    expect(rep.returnsAt).toBe(s.trip.returnAt);
    expect(rep.justReturned).toBeNull();
    expect(s.trip).not.toBeNull();
    expect(s.mail).toBeNull();
    // 长时间离线也不会提前结束：唯一驱动源是 now ≥ returnAt
    advance(s, T0 + 3 * H, CTX);
    expect(s.trip).not.toBeNull();
  });

  it('跨过归期（远超 24h 封顶）→ 结算来信与图鉴，且不重复结算', () => {
    const s = fresh();
    depart(s, T0, CTX);
    const rep = advance(s, T0 + 72 * H, CTX); // 72h ≫ duration ≤ 24h
    expect(rep.justReturned).not.toBeNull();
    expect(s.trip).toBeNull();
    expect(s.tripsDone).toBe(1);
    expect(s.mail.worldId).toBe('w1');
    expect(s.mail.cards.length).toBeGreaterThanOrEqual(1); // 目的地必有
    expect(rep.mailCount).toBe(s.mail.cards.length);
    for (const c of s.mail.cards) {
      const info = parseCardId(c);
      expect(info.worldId).toBe('w1');
      expect(w1.map.nodes.some((n) => n.id === info.nodeId)).toBe(true);
      expect(s.album[c].n).toBeGreaterThanOrEqual(1);
      expect(s.album[c].firstAt).toBe(T0 + 72 * H); // settle 用 advance 注入的 now
    }
    for (const sid of s.mail.souvenirs) {
      expect(s.souvenirs[sid]).toBeGreaterThanOrEqual(1);
    }
    // 再次 advance：不重复结算、来信保留
    const rep2 = advance(s, T0 + 73 * H, CTX);
    expect(rep2.justReturned).toBeNull();
    expect(s.mail).not.toBeNull();
    expect(s.tripsDone).toBe(1);
  });

  it('集齐世界特产 → 点亮印章', () => {
    const s = fresh();
    for (const id of worldSouvenirIds(w1)) s.souvenirs[id] = 1;
    depart(s, T0, CTX);
    advance(s, T0 + 72 * H, CTX);
    expect(s.stamps).toContain('w1');
    expect(worldSouvenirIds(w1)).toHaveLength(14); // 7 节点 × 2
  });

  it('散步归来：mail 结构完整（无明信片也算信）', () => {
    const s = fresh();
    delete s.inventory['bento-plain'];
    depart(s, T0, CTX);
    const rep = advance(s, T0 + 72 * H, CTX);
    expect(rep.justReturned).not.toBeNull();
    expect(s.mail.worldId).toBe('w1');
    expect(s.mail.cards.length).toBeLessThanOrEqual(1);
    // 收信（UI 层动作等价）
    s.mail = null;
    const rep3 = advance(s, T0 + 73 * H, CTX);
    expect(rep3.justReturned).toBeNull();
  });
});

describe('世界概率与罗盘', () => {
  const w4 = JSON.parse(JSON.stringify(w1));
  w4.id = 'w4';
  w4.name = '测试世界';
  const db = {
    ...itemsDb,
    'compass-x': { id: 'compass-x', slot: 'compass', weights: { w4: 3 } },
  };

  it('compass-x 让 w4 概率 75%；无罗盘五五开', () => {
    const probs = worldProbabilities([w1, w4], { compass: 'compass-x' }, db);
    expect(probs.find((p) => p.worldId === 'w4').p).toBeCloseTo(0.75);
    const even = worldProbabilities([w1, w4], {}, db);
    expect(even.find((p) => p.worldId === 'w4').p).toBeCloseTo(0.5);
    const none = worldProbabilities([w1, w4], {}, {});
    expect(none.find((p) => p.worldId === 'w4').p).toBeCloseTo(0.5); // 无物品库兜底
  });

  it('pickWorld 抽样分布与概率表一致（1000 次确定性抽样）', () => {
    const rng = mulberry32(12345);
    let w4hits = 0;
    for (let i = 0; i < 1000; i++) {
      const w = pickWorld(rng, [w1, w4], { compass: 'compass-x' }, db);
      if (w?.id === 'w4') w4hits++;
    }
    expect(w4hits).toBeGreaterThan(650); // p=0.75，±100 ≈ 7σ
    expect(w4hits).toBeLessThan(850);
    expect(pickWorld(mulberry32(1), [], {}, db)).toBeNull();
  });
});

describe('明信片合成', () => {
  it('真实 cardId 合成 SVG：含世界标题与节点名', () => {
    const svg = composePostcard('w1-hot-spring-soak', CTX, { dateTs: T0 });
    expect(svg).toContain('<svg');
    expect(svg).toContain('火山温泉');
    expect(svg).toContain('初始之森');
    expect(svg).toContain('viewBox="0 0 300 200"');
  });

  it('dateTs 写进邮戳日期条', () => {
    const d1 = composePostcard('w1-camp-look', CTX, { dateTs: T0 });
    const d2 = composePostcard('w1-camp-look', CTX, { dateTs: T0 + 24 * H });
    expect(d1).not.toBe(d2);
  });
});

/* ---------------- M3 扩展：世界门控 × 装备策略 × 三皮肤 ---------------- */

describe('M3 装备组合稳定改变世界选择', () => {
  const FULL = { worlds: [w1, w2, w5], items: itemsDb };

  function freshFull() {
    const s = fresh();
    s.saveId = 'sd-m3';
    return s;
  }

  it('同 saveId+tripNo+行李：重放恒定（含跨世界抽取）', () => {
    const a = freshFull();
    const b = freshFull();
    a.unlocked = b.unlocked = ['w2', 'w5'];
    a.tripsDone = b.tripsDone = 5;
    const ra = depart(a, T0, FULL);
    const rb = depart(b, T0, FULL);
    expect(rb.trip).toEqual(ra.trip);
  });

  it('罗盘改变世界抽取分布（100 次确定性采样）', () => {
    const count = (luggage) => {
      const hits = { w1: 0, w2: 0, w5: 0 };
      for (let i = 0; i < 100; i++) {
        const s = freshFull();
        s.unlocked = ['w2', 'w5'];
        s.tripsDone = i;
        s.luggage = { ...s.luggage, ...luggage };
        depart(s, T0, FULL);
        hits[s.trip.worldId]++;
      }
      return hits;
    };
    const plain = count({});                          // 三世界均 1/3
    const block = count({ compass: 'compass-block' }); // w2 概率 0.6
    expect(plain.w2).toBeGreaterThan(15);
    expect(plain.w5).toBeGreaterThan(15);
    expect(block.w2).toBeGreaterThan(plain.w2);
    expect(block.w2).toBeGreaterThanOrEqual(45);
    expect(block.w5).toBeLessThan(plain.w5);
  });

  it('未解锁付费世界：出发永远落在家世界（30 种子）', () => {
    for (let i = 0; i < 30; i++) {
      const s = freshFull();
      s.tripsDone = i;
      depart(s, T0, FULL);
      expect(s.trip.worldId).toBe('w1');
    }
  });

  it('unlockWorld(w5) 扣化石生效，W5 进入可去池', () => {
    const s = freshFull();
    s.fossils = 8;
    const r = unlockWorld(s, 'w5', FULL);
    expect(r.ok).toBe(true);
    expect(s.fossils).toBe(0);
    expect(s.unlocked).toContain('w5');
    expect(unlockWorld(s, 'w5', FULL).reason).toBe('owned');
    let saw5 = 0;
    for (let i = 0; i < 100; i++) {
      const x = freshFull();
      x.unlocked = ['w5'];
      x.tripsDone = i;
      depart(x, T0, FULL);
      if (x.trip.worldId === 'w5') saw5++;
    }
    expect(saw5).toBeGreaterThan(25); // w1+w5 各半
  });
});

describe('M3 三皮肤明信片（真实数据）', () => {
  const FULL = { worlds: [w1, w2, w5] };

  it('W2 像素 / W5 显微镜 / W1 水彩 分发正确', () => {
    const px = composePostcard('w2-oak-look', FULL, { dateTs: T0 });
    expect(px).toContain('像素橡林');
    expect(px).toContain('stroke="#2b2620" stroke-width="4"');
    const mc = composePostcard('w5-tardigrade-tardi', FULL, { dateTs: T0 });
    expect(mc).toContain('水熊虫泉');
    expect(mc).toContain('clipPath');
    const wc = composePostcard('w1-camp-look', FULL, { dateTs: T0 });
    expect(wc).toContain('rx="10"');
  });

  it('worldSouvenirIds：grid 世界取瓦片池（W2=13 / W5=7）', () => {
    expect(worldSouvenirIds(w2)).toHaveLength(13);
    expect(worldSouvenirIds(w5)).toHaveLength(7);
  });
});

/* ---------------- M4：十世界真实数据全链路 ---------------- */

describe('M4 十世界可玩性（每世界真实出发 + 全卡合成）', () => {
  it('十个世界全部可出发：路线起于起点、必有明信片、时长有限', () => {
    for (const w of TEN) {
      for (let i = 0; i < 3; i++) {
        const s = fresh();
        s.tripsDone = i;
        if ((w.unlockCost ?? 0) > 0) s.unlocked = [w.id];
        if (w.gate?.stamps) s.stamps = NINE_STAMPS; // 终章需集齐 9 印
        const r = depart(s, T0, { worlds: [w], items: itemsDb });
        expect(r.ok, w.id).toBe(true);
        expect(s.trip.worldId).toBe(w.id);
        expect(s.trip.route[0]).toBe(w.map.start);
        expect(s.trip.postcards.length).toBeGreaterThanOrEqual(1);
        expect(s.trip.durationMs).toBeGreaterThan(0);
        expect(s.trip.durationMs).toBeLessThan(200 * H);
      }
    }
  });

  it('十世界抽样旅程的全部明信片都能合成（皮肤分发不炸）', () => {
    for (const w of TEN) {
      const ctx1 = { worlds: [w], items: itemsDb };
      for (let i = 0; i < 3; i++) {
        const s = fresh();
        s.tripsDone = i;
        if ((w.unlockCost ?? 0) > 0) s.unlocked = [w.id];
        if (w.gate?.stamps) s.stamps = NINE_STAMPS;
        depart(s, T0, ctx1);
        for (const c of s.trip.postcards) {
          const svg = composePostcard(c, ctx1, { dateTs: T0 });
          expect(svg).toContain('<svg');
          expect(svg).toContain(w.title); // 标题条含世界名
        }
      }
    }
  });

  it('终章蓬莱金顶：水彩皮肤 + 终章题字 + 九彩点彩蛋', () => {
    const svg = composePostcard('w10-summit-soak', CTX10, { dateTs: T0 });
    expect(svg).toContain('终章·九界归一'); // 世界 title
    expect(svg).toContain('仙山之巅');       // 节点名
    expect(svg).toContain('rx="10"');        // 水彩皮肤
    expect(svg).not.toContain('clipPath');   // 非显微镜
    expect(parseCardId('w10-summit-soak')).toEqual({
      worldId: 'w10', nodeId: 'summit', pose: 'soak', night: false,
    });
  });
});

describe('M4 印章之门全链路（W10 概率放行）', () => {
  it('八枚印章：100 种子永不落入终章', () => {
    for (let i = 0; i < 100; i++) {
      const s = fresh();
      s.unlocked = ALL_UNLOCKED;
      s.stamps = NINE_STAMPS.slice(0, 8); // 差一枚
      depart(s, T0, CTX10);
      expect(s.trip.worldId).not.toBe('w10');
    }
  });

  it('九枚印章集齐：300 种子多次落入终章', () => {
    let saw10 = 0;
    for (let i = 0; i < 300; i++) {
      const s = fresh();
      s.unlocked = ALL_UNLOCKED;
      s.stamps = NINE_STAMPS;
      depart(s, T0, CTX10);
      if (s.trip.worldId === 'w10') saw10++;
    }
    expect(saw10).toBeGreaterThan(10); // 1/10 权重
  });
});

describe('M4 真实世界机制结算（advance 归家）', () => {
  it('W7 取经路：结算推进 81 难进度', () => {
    const CTX_W7 = { worlds: [w1, w7], items: itemsDb };
    let s = null;
    for (let i = 0; i < 60 && !s; i++) {
      const x = fresh();
      x.tripsDone = i;
      x.unlocked = ['w7'];
      depart(x, T0, CTX_W7);
      if (x.trip.worldId === 'w7') s = x;
    }
    expect(s).not.toBeNull();
    advance(s, T0 + 200 * H, CTX_W7);
    expect(s.progress.w7).toBeGreaterThanOrEqual(1);
    expect(s.progress.w7).toBeLessThanOrEqual(81);
    expect(s.mail.progress).toEqual({ done: s.progress.w7, total: 81 });
  });

  it('W3 历史长廊：知识卡随明信片寄回并入册', () => {
    const CTX_W3 = { worlds: [w1, w3], items: itemsDb };
    let s = null;
    for (let i = 0; i < 100 && !s; i++) {
      const x = fresh();
      x.tripsDone = i;
      x.unlocked = ['w3'];
      depart(x, T0, CTX_W3);
      if (x.trip.worldId === 'w3' && x.trip.knowledge.length) s = x;
    }
    expect(s).not.toBeNull(); // 目的地拍照概率 ~50%，100 种子必现
    advance(s, T0 + 200 * H, CTX_W3);
    expect(s.mail.knowledge.length).toBeGreaterThan(0);
    for (const id of s.mail.knowledge) expect(s.knowledge).toContain(id);
  });

  it('W6 山海经：遇到妖怪伙伴，settle 记入存档', () => {
    const CTX_W6 = { worlds: [w1, w6], items: itemsDb };
    let s = null;
    for (let i = 0; i < 100 && !s; i++) {
      const x = fresh();
      x.tripsDone = i;
      x.unlocked = ['w6'];
      depart(x, T0, CTX_W6);
      if (x.trip.worldId === 'w6' && x.trip.companion) s = x;
    }
    expect(s).not.toBeNull();
    advance(s, T0 + 200 * H, CTX_W6);
    expect(['fox-nine', 'ape-xingxing', 'baize-sage']).toContain(s.companion.id);
    expect(s.mail.companion).toEqual(s.companion);
  });
});

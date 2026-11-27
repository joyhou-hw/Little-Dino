/**
 * 程序化网格地图单测（tests/mapgen.test.js）
 * 同 seed 确定性 / 结构不变量（节点=格子数、边=2wh−w−h、start 钉中心格）/ 连通性。
 */
import { describe, it, expect } from 'vitest';
import { expandGrid } from '../js/core/mapgen.js';
import { buildAdj } from '../js/core/graph.js';
import { hashSeed } from '../js/core/rng.js';
import w2 from '../data/worlds/w2_block.json';

const SEED = hashSeed('test:map');
const { w, h } = w2.map.grid;

describe('expandGrid 结构不变量（真实 W2 spec）', () => {
  const g = expandGrid(w2.map, SEED);

  it('gen=grid、节点数=格子数、瓦片池完整铺放', () => {
    expect(g.gen).toBe('grid');
    expect(g.start).toBe('hub');
    expect(g.nodes).toHaveLength(w * h);
    expect(g.nodes.map((n) => n.id).sort()).toEqual(w2.map.tiles.map((t) => t.id).sort());
  });

  it('start 瓦片钉在网格中心格（行序即格序）', () => {
    const center = Math.floor(h / 2) * w + Math.floor(w / 2);
    expect(g.nodes[center].id).toBe('hub');
  });

  it('边数 = 2wh − w − h（右/下 4 邻接）', () => {
    expect(g.edges).toHaveLength(2 * w * h - w - h);
  });

  it('边两端必为相邻格（曼哈顿距离 1）', () => {
    const pos = {};
    g.nodes.forEach((n, i) => { pos[n.id] = [i % w, Math.floor(i / w)]; });
    for (const e of g.edges) {
      const [ax, ay] = pos[e.a];
      const [bx, by] = pos[e.b];
      expect(Math.abs(ax - bx) + Math.abs(ay - by)).toBe(1);
    }
  });

  it('边 cost 落在区间、terrain 合法', () => {
    const terrains = new Set(w2.map.terrains.map((t) => t.terrain));
    for (const e of g.edges) {
      expect(e.cost).toBeGreaterThanOrEqual(w2.map.edges.minCost);
      expect(e.cost).toBeLessThanOrEqual(w2.map.edges.maxCost);
      expect(terrains.has(e.terrain)).toBe(true);
    }
  });

  it('连通：从 start 可达全部节点', () => {
    const adj = buildAdj(g);
    const seen = new Set([g.start]);
    const queue = [g.start];
    while (queue.length) {
      const cur = queue.shift();
      for (const e of adj[cur] ?? []) {
        if (!seen.has(e.to)) { seen.add(e.to); queue.push(e.to); }
      }
    }
    expect(seen.size).toBe(g.nodes.length);
  });
});

describe('确定性', () => {
  it('同 seed → 完全同图', () => {
    expect(expandGrid(w2.map, SEED)).toEqual(expandGrid(w2.map, SEED));
  });

  it('不同 seed → 瓦片排布不同（洗牌生效）', () => {
    const a = expandGrid(w2.map, SEED).nodes.map((n) => n.id).join(',');
    let diff = 0;
    for (let s = 2; s <= 20; s++) {
      const b = expandGrid(w2.map, s).nodes.map((n) => n.id).join(',');
      if (b !== a) diff++;
    }
    expect(diff).toBeGreaterThan(0);
  });

  it('空瓦片池兜底 static 空图', () => {
    expect(expandGrid({ gen: 'grid', start: 'x', grid: { w: 2, h: 2 }, tiles: [] }, 1))
      .toEqual({ gen: 'static', start: 'x', nodes: [], edges: [] });
  });
});

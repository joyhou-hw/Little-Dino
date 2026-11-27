/**
 * 节点图单测（tests/graph.test.js）
 * 已知图最短路 / 不可达 / 双向邻接 / 悬空边容错 / 并列最短路稳定性。
 */
import { describe, it, expect } from 'vitest';
import { buildAdj, dijkstra } from '../js/core/graph.js';
import w1 from '../data/worlds/w1_jurassic.json';

const MAP = {
  start: 'a',
  nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'x' }],
  edges: [
    { a: 'a', b: 'b', terrain: 'plain', cost: 10 },
    { a: 'b', b: 'c', terrain: 'forest', cost: 5 },
    { a: 'a', b: 'c', terrain: 'plain', cost: 40 }, // 直连但更贵
    { a: 'c', b: 'd', terrain: 'rocky', cost: 7 },
  ], // x 无任何边 = 孤岛
};

describe('buildAdj', () => {
  it('无向边双向入表', () => {
    const adj = buildAdj(MAP);
    expect(adj.a.map((e) => e.to)).toContain('b');
    expect(adj.b.map((e) => e.to)).toContain('a');
    expect(adj.a).toHaveLength(2); // a-b 与 a-c
  });

  it('悬空边容错：未知端点的边跳过', () => {
    const m = {
      nodes: [{ id: 'p' }],
      edges: [{ a: 'p', b: 'ghost', terrain: 'plain', cost: 1 }],
    };
    const adj = buildAdj(m);
    expect(adj.p).toHaveLength(0);
    expect(adj.ghost).toBeUndefined();
  });
});

describe('dijkstra', () => {
  it('最短路绕开贵的直连（a→d 经 b、c）', () => {
    const r = dijkstra(MAP, 'a', 'd');
    expect(r.path).toEqual(['a', 'b', 'c', 'd']);
    expect(r.cost).toBe(22);
  });

  it('不可达返回 null', () => {
    expect(dijkstra(MAP, 'a', 'x')).toBeNull();
    expect(dijkstra(MAP, 'x', 'a')).toBeNull();
  });

  it('起点 = 终点：path 单点、cost 0', () => {
    const r = dijkstra(MAP, 'a', 'a');
    expect(r.path).toEqual(['a']);
    expect(r.cost).toBe(0);
  });

  it('并列最短路稳定（先松弛的直连边胜出）', () => {
    const tie = {
      nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      edges: [
        { a: 'a', b: 'b', terrain: 'plain', cost: 10 },
        { a: 'b', b: 'c', terrain: 'plain', cost: 5 },
        { a: 'a', b: 'c', terrain: 'plain', cost: 15 }, // 与 a→b→c 并列 15
      ],
    };
    const r = dijkstra(tie, 'a', 'c');
    expect(r.cost).toBe(15);
    expect(r.path).toEqual(['a', 'c']); // 确定性：不因运行顺序改变
    expect(dijkstra(tie, 'a', 'c')).toEqual(r);
  });

  it('真实 W1 图：camp → star-hill 最短路经 amber-forest、dino-valley', () => {
    const r = dijkstra(w1.map, 'camp', 'star-hill');
    expect(r.path).toEqual(['camp', 'amber-forest', 'dino-valley', 'star-hill']);
    expect(r.cost).toBe(55);
  });
});

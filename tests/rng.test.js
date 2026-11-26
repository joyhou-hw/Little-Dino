import { describe, it, expect } from 'vitest';
import { mulberry32, hashSeed, randInt, randRange, weightedPick } from '../js/core/rng.js';

describe('mulberry32', () => {
  it('同种子产生相同序列', () => {
    const a = mulberry32(12345), b = mulberry32(12345);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });

  it('不同种子序列不同', () => {
    const a = mulberry32(1), b = mulberry32(2);
    const seqA = [a(), a(), a()], seqB = [b(), b(), b()];
    expect(seqA).not.toEqual(seqB);
  });

  it('输出始终落在 [0, 1)', () => {
    const rng = mulberry32(999);
    for (let i = 0; i < 1000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('抽样分布合理（10 桶各占 ~10%）', () => {
    const rng = mulberry32(42);
    const N = 10000, buckets = new Array(10).fill(0);
    for (let i = 0; i < N; i++) buckets[Math.floor(rng() * 10)]++;
    for (const c of buckets) {
      expect(c / N).toBeGreaterThan(0.08);
      expect(c / N).toBeLessThan(0.12);
    }
  });
});

describe('hashSeed', () => {
  it('同字符串同种子', () => {
    expect(hashSeed('sd-abc:3')).toBe(hashSeed('sd-abc:3'));
  });
  it('不同字符串不同种子', () => {
    expect(hashSeed('a')).not.toBe(hashSeed('b'));
    expect(hashSeed('save:1')).not.toBe(hashSeed('save:2'));
  });
  it('结果是 32 位非负整数', () => {
    const s = hashSeed('xyz');
    expect(Number.isInteger(s)).toBe(true);
    expect(s).toBeGreaterThanOrEqual(0);
    expect(s).toBeLessThanOrEqual(0xffffffff);
  });
});

describe('工具函数', () => {
  it('randInt 含两端', () => {
    const rng = mulberry32(7);
    const seen = new Set();
    for (let i = 0; i < 200; i++) {
      const v = randInt(rng, 0, 3);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(3);
      seen.add(v);
    }
    expect(seen.has(0) && seen.has(3)).toBe(true);
  });

  it('randRange 落在区间内', () => {
    const rng = mulberry32(8);
    for (let i = 0; i < 100; i++) {
      const v = randRange(rng, 5, 10);
      expect(v).toBeGreaterThanOrEqual(5);
      expect(v).toBeLessThan(10);
    }
  });

  it('weightedPick 尊重权重', () => {
    const items = [{ k: 'a', weight: 90 }, { k: 'b', weight: 10 }];
    const rng = mulberry32(11);
    let a = 0;
    for (let i = 0; i < 1000; i++) if (weightedPick(rng, items).k === 'a') a++;
    expect(a / 1000).toBeGreaterThan(0.85);
    expect(a / 1000).toBeLessThan(0.95);
  });

  it('weightedPick 全零权重时返回首项（兜底）', () => {
    const items = [{ k: 'x', weight: 0 }, { k: 'y', weight: 0 }];
    expect(weightedPick(mulberry32(1), items)).toBe(items[0]);
  });
});

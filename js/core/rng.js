/**
 * 种子化随机数（core/rng.js）
 * - mulberry32：可重放的种子化 PRNG（旅行预计算 / 防刷新重抽 / 离线确定性）
 * - hashSeed：把字符串（saveId+tripNo 等）映射为 32 位种子
 * - 工具：randInt / randRange / weightedPick / chance
 */

/** mulberry32 种子化 PRNG，返回 () => [0,1) */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 字符串 → 32 位种子（cyrb53 变体，碰撞低且稳定） */
export function hashSeed(str) {
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 ^ h2) >>> 0;
}

/** [min, max] 闭区间整数 */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** [min, max) 浮点 */
export function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

/**
 * 加权抽取：items = [{...}], 取 item.weight 为权重（缺省 1）。
 * 返回被选中的 item（不修改数组）。
 */
export function weightedPick(rng, items) {
  let total = 0;
  for (const it of items) total += Math.max(0, it.weight ?? 1);
  if (total <= 0) return items[0];
  let roll = rng() * total;
  for (const it of items) {
    roll -= Math.max(0, it.weight ?? 1);
    if (roll < 0) return it;
  }
  return items[items.length - 1];
}

/** 概率判断：p ∈ [0,1] */
export function chance(rng, p) {
  return rng() < p;
}

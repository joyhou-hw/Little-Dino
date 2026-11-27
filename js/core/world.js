/**
 * 世界映射（core/world.js）
 * 出发时按 权重 = 世界基础权重 × 罗盘修正 抽取目的地世界。
 * M2 只有 W1（100%）；M3 起多世界时罗盘开始发挥作用。
 */
import { weightedPick } from './rng.js';

/** 罗盘对某世界的权重修正（未装备/无修正均按 1 计） */
export function compassMul(luggage, itemsDb, worldId) {
  const compass = luggage?.compass ? itemsDb[luggage.compass] : null;
  return compass?.weights?.[worldId] ?? 1;
}

/**
 * 世界概率表：[{ worldId, name, p }]（p 归一化，Σ=1）。
 * 用于打包页的概率条预览（无弹窗红线下的"策略可见"）。
 */
export function worldProbabilities(worlds, luggage, itemsDb) {
  if (!worlds?.length) return [];
  const entries = worlds.map((w) => ({
    worldId: w.id,
    name: w.name,
    weight: Math.max(0, (w.weights?.base ?? 10)) * compassMul(luggage, itemsDb, w.id),
  }));
  const total = entries.reduce((s, e) => s + e.weight, 0);
  if (total <= 0) return entries.map((e) => ({ ...e, p: 1 / entries.length }));
  return entries.map((e) => ({ worldId: e.worldId, name: e.name, p: e.weight / total }));
}

/** 抽取世界（weightedPick，依赖注入的种子化 rng） */
export function pickWorld(rng, worlds, luggage, itemsDb) {
  const probs = worldProbabilities(worlds, luggage, itemsDb);
  if (!probs.length) return null;
  const picked = weightedPick(rng, probs.map((e) => ({ ...e, weight: e.p })));
  return worlds.find((w) => w.id === picked.worldId) ?? null;
}

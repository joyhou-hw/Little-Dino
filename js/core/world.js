/**
 * 世界映射（core/world.js）
 * - 出发时按 权重 = 世界基础权重 × 罗盘修正 抽取目的地世界
 * - 世界门控：unlockCost > 0 的世界须在 state.unlocked 中才算可去（W1 恒解锁）
 * - 昼夜相位 dayPhase：世界自定义昼夜（UTC 语义，确定性优先，回放不依赖本地时区）
 * - 时间加速 worldTime：timeScale=24 → 现实 1h = 世界一整天（W5 微观）
 */
import { weightedPick } from './rng.js';

const HOUR = 3600_000;

/** 罗盘对某世界的权重修正（未装备/无修正均按 1 计） */
export function compassMul(luggage, itemsDb, worldId) {
  const compass = luggage?.compass ? itemsDb[luggage.compass] : null;
  return compass?.weights?.[worldId] ?? 1;
}

/**
 * 世界是否已解锁（三档门控）：
 * - 印章门控（world.gate.stamps）：集齐 N 枚其他世界印章（终章蓬莱，不可购买）
 * - 付费世界（unlockCost>0）：须在 state.unlocked 中
 * - 免费世界（unlockCost=0）：恒解锁（W1 恒解锁）
 */
export function isUnlocked(world, unlocked = [], stamps = []) {
  if (world?.gate?.stamps) {
    return (stamps ?? []).filter((id) => id !== world.id).length >= world.gate.stamps;
  }
  return (world?.unlockCost ?? 0) === 0 || unlocked.includes(world.id);
}

/** 可去世界池（已解锁过滤） */
export function availableWorlds(worlds, unlocked = [], stamps = []) {
  return (worlds ?? []).filter((w) => isUnlocked(w, unlocked, stamps));
}

/**
 * 世界概率表：[{ worldId, name, p }]（p 归一化，Σ=1）。
 * 只统计已解锁世界；用于打包页概率条与出发抽取（无弹窗红线下的"策略可见"）。
 */
export function worldProbabilities(worlds, luggage, itemsDb, unlocked = [], stamps = []) {
  const pool = availableWorlds(worlds, unlocked, stamps);
  if (!pool.length) return [];
  const entries = pool.map((w) => ({
    worldId: w.id,
    name: w.name,
    weight: Math.max(0, (w.weights?.base ?? 10)) * compassMul(luggage, itemsDb, w.id),
  }));
  const total = entries.reduce((s, e) => s + e.weight, 0);
  if (total <= 0) return entries.map((e) => ({ ...e, p: 1 / entries.length }));
  return entries.map((e) => ({ ...e, p: e.weight / total }));
}

/** 抽取世界（weightedPick，依赖注入的种子化 rng；已解锁过滤） */
export function pickWorld(rng, worlds, luggage, itemsDb, unlocked = [], stamps = []) {
  const probs = worldProbabilities(worlds, luggage, itemsDb, unlocked, stamps);
  if (!probs.length) return null;
  const picked = weightedPick(rng, probs.map((e) => ({ ...e, weight: e.p })));
  return worlds.find((w) => w.id === picked.worldId) ?? null;
}

/* ---------------- 昼夜相位 / 时间加速（引擎开关，features 驱动） ---------------- */

/**
 * 世界时刻（小时 [0,24)）。
 * timeScale=1 → 现实 24h = 世界一天；timeScale=24 → 现实 1h = 世界一天（W5 微观）。
 * 周期锚定 UTC 起点而非本地时区：预计算模型的回放确定性优先（异世界自有昼夜）。
 */
export function worldTime(ts, timeScale = 1) {
  const scale = timeScale > 0 ? timeScale : 1;
  const dayMs = (24 * HOUR) / scale;
  const inDay = ((ts % dayMs) + dayMs) % dayMs;
  return (inDay / dayMs) * 24;
}

/**
 * 昼夜相位：'day' | 'night'（dayStart ≤ h < dayEnd 为 day）。
 * @param {object} [opts] { timeScale, dayStart, dayEnd }（来自 world.dayNight / features.timeScale）
 */
export function dayPhase(ts, opts = {}) {
  const { timeScale = 1, dayStart = 6, dayEnd = 18 } = opts;
  const h = worldTime(ts, timeScale);
  return h >= dayStart && h < dayEnd ? 'day' : 'night';
}

/** 世界的昼夜配置（features.dayNight 关闭时返回 null = 引擎不启用夜间规则） */
export function dayNightOpts(world) {
  if (!world?.features?.dayNight) return null;
  return {
    dayStart: 6,
    dayEnd: 18,
    nightMul: 2,
    ...(world.dayNight ?? {}),
    timeScale: world.features?.timeScale ?? 1,
  };
}

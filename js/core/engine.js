/**
 * 时间结算引擎（core/engine.js）
 * 唯一驱动源：advance(state, now)。没有游戏循环，打开页面 / 切回标签页时调用。
 *
 * M1 范围：草重生 / 沙坑冷却 / 补算封顶 24h / 离线超 7 天彩蛋标记。
 * M2 扩展：advance 内追加旅行推进（预计算事件序列回放）与访客结算。
 *
 * 约定：本模块全部为纯函数（不触碰 DOM / localStorage / Date.now），
 *       由 main.js 注入 now 与 rng —— 便于 Vitest 单测时间快照。
 */
import { randInt, randRange } from './rng.js';

export const SCHEMA_VER = 1;

/** 单次补算封顶：24h（requirements §8 时间作弊策略） */
export const CAP_MS = 24 * 60 * 60 * 1000;
/** 离线超过 7 天：庭院出现戴墨镜小恐龙彩蛋（不惩罚，幽默化） */
export const EASTER_MS = 7 * 24 * 60 * 60 * 1000;

/** 三叶草田：20 槽位（requirements §3.1） */
export const CLOVER_SLOTS = 20;
/** 单株重生 5min ~ 4h（原型同款参数；上限抑制挂机刷草） */
export const GROW_MIN_MS = 5 * 60 * 1000;
export const GROW_MAX_MS = 4 * 60 * 60 * 1000;

/** 本地日历日 key（沙坑“每日一次”按自然日重置） */
export function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/**
 * 新档初始化。
 * @param {number} now    注入时间戳
 * @param {() => number} rng  种子化 rng
 */
export function initState(now, rng) {
  const clovers = [];
  for (let i = 0; i < CLOVER_SLOTS; i++) {
    // 开局撒种：立即成熟 6 株 + 5min~4h 随机散布（新玩家有东西可收）
    clovers.push({
      readyAt: i < 6 ? now - 1 : now + randRange(rng, GROW_MIN_MS, GROW_MAX_MS),
    });
  }
  return {
    ver: SCHEMA_VER,
    saveId: 'sd-' + Math.floor(rng() * 1e9).toString(36),
    lastSeen: now,
    longGone: false,          // 超 7 天彩蛋标记（持久）
    clovers,                 // 20 槽三叶草田
    purse: 0,                // 三叶草货币
    fossils: 0,              // 化石碎片货币
    pit: { lastDigDay: null },// 沙坑：每日一次
    trip: null,              // M2：预计算旅行
    inventory: {},           // M3：装备背包
    luggage: null,           // M3：打包行李
    album: {},               // M2：明信片图鉴
    stamps: [],              // M2+：印章
    tripsDone: 0,
  };
}

/**
 * 时间结算总入口（M1）。
 * 草的成熟是“绝对时间判断”（readyAt <= now 即可收），不受补算封顶影响；
 * 封顶 delta 供 M2 旅行回放与访客结算使用。离线 7 天以上打彩蛋标记。
 *
 * @returns {object} report 本次结算报告
 */
export function advance(state, now) {
  const lastSeen = typeof state.lastSeen === 'number' ? state.lastSeen : now;
  const rawDelta = Math.max(0, now - lastSeen);
  const longGone = rawDelta > EASTER_MS;
  const delta = Math.min(rawDelta, CAP_MS);

  state.lastSeen = now;
  if (longGone) state.longGone = true;

  const readyCount = state.clovers.reduce(
    (n, c) => n + (c.readyAt <= now ? 1 : 0), 0);
  const pitAvailable = state.pit.lastDigDay !== dayKey(now);

  return {
    rawDeltaMs: rawDelta,
    deltaMs: delta,          // 封顶后实际参与后续结算的时长
    capped: rawDelta > CAP_MS,
    longGone,                // 本次是否触发彩蛋（庭院渲染用）
    readyCount,              // 当前可收草数
    pitAvailable,            // 今天沙坑是否可挖
  };
}

/**
 * 收割一株三叶草：成熟才可收；收后立即排定下次重生（5min~4h 随机）。
 * @returns {{ok: boolean, purse?: number}} 失败时 ok=false
 */
export function harvestClover(state, index, now, rng) {
  const c = state.clovers[index];
  if (!c || c.readyAt > now) return { ok: false };
  c.readyAt = now + randRange(rng, GROW_MIN_MS, GROW_MAX_MS);
  state.purse += 1;
  return { ok: true, purse: state.purse };
}

/**
 * 沙坑挖掘：每日一次，随机产出 0~3 枚化石碎片。
 * @returns {{ok: boolean, got?: number}} 今日已挖则 ok=false
 */
export function digPit(state, now, rng) {
  const today = dayKey(now);
  if (state.pit.lastDigDay === today) return { ok: false };
  const got = randInt(rng, 0, 3);
  state.pit.lastDigDay = today;
  state.fossils += got;
  return { ok: true, got, fossils: state.fossils };
}

/**
 * 时间结算引擎（core/engine.js）
 * 唯一驱动源：advance(state, now)。没有游戏循环，打开页面 / 切回标签页时调用。
 *
 * M1 范围：草重生 / 沙坑冷却 / 补算封顶 24h / 离线超 7 天彩蛋标记。
 * M2 扩展：now ≥ trip.returnAt 时结算归家（settleTrip，绝对时间不吃封顶）。
 *
 * 约定：本模块全部为纯函数（不触碰 DOM / localStorage / Date.now），
 *       由 main.js 注入 now 与 rng —— 便于 Vitest 单测时间快照。
 */
import { hashSeed, randInt, randRange } from './rng.js';
import { settleTrip } from './trip.js';
import { initQuiz } from './quiz.js';

export const SCHEMA_VER = 6;

/** 单次补算封顶：24h（requirements §8 时间作弊策略） */
export const CAP_MS = 24 * 60 * 60 * 1000;
/** 离线超过 7 天：庭院出现戴墨镜小恐龙彩蛋（不惩罚，幽默化） */
export const EASTER_MS = 7 * 24 * 60 * 60 * 1000;

/** 三叶草田：20 槽位（requirements §3.1；视觉上呈现为麦子/西红柿等多品种“粮食”） */
export const CLOVER_SLOTS = 20;
/** 单株重生 5min ~ 4h（原型同款参数；上限抑制挂机刷草） */
export const GROW_MIN_MS = 5 * 60 * 1000;
export const GROW_MAX_MS = 4 * 60 * 60 * 1000;

/** 苹果树（M6 UI）：结果周期 2~6h 随机；视觉成长跨度 4h */
export const TREE_MIN_MS = 2 * 60 * 60 * 1000;
export const TREE_MAX_MS = 6 * 60 * 60 * 1000;
export const TREE_SPAN_MS = 4 * 60 * 60 * 1000;

/** 某一茬苹果的个数（2~5，按 saveId+readyAt 确定性派生，渲染与收获共用） */
export function treeTotal(saveId, readyAt) {
  return 2 + (hashSeed(`${saveId}|tree|${readyAt}`) % 4);
}

/** 本地日历日 key（沙坑“每日一次”按自然日重置） */
export function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/**
 * 新档初始化。
 * @param {number} now    注入时间戳
 * @param {() => number} rng  种子化 rng
 * @param {object} starterKit  新手装备包 { itemId: 数量 }（M2 起随 data/items.json 注入）
 */
export function initState(now, rng, starterKit = {}) {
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
    clovers,                 // 20 槽粮食田（数值统一记入 purse）
    purse: 0,                // 粮食货币（三叶草/麦子/西红柿/苹果…视觉多品种，数值一个）
    fossils: 0,              // 化石碎片货币
    pit: { lastDigDay: null },// 沙坑：每日一次
    tree: { readyAt: now + randRange(rng, TREE_MIN_MS, TREE_MAX_MS) }, // 苹果树：下次熟透时间
    trip: null,              // M2：预计算旅行（出发瞬间生成，归家结算后清除）
    inventory: { ...starterKit }, // 装备背包（含新手包）
    unlocked: [],            // M3：已用化石解锁的世界 id（免费世界不进列表）
    luggage: null,           // 打包行李（槽位 → 物品 id）
    album: {},               // M2：明信片图鉴 { cardId: {n, firstAt} }
    souvenirs: {},           // M2：特产累计 { id: n }
    stamps: [],              // M2+：世界印章（集齐特产点亮）
    mail: null,              // M2：未读来信（归家生成，收下后清除）
    knowledge: [],           // M4：知识卡（W3/W9 等，拍照节点附带）
    companion: null,         // M4：妖怪伙伴（W6 起遇到的同行伙伴）
    progress: {},            // M4：线性世界进度（W7 取经路 81 难）
    quiz: initQuiz(),        // M7：恐龙学堂（题包/智慧星/宝石/错题本）
    tripsDone: 0,
  };
}

/**
 * 时间结算总入口（M1 + M2 旅行结算）。
 * 草的成熟是“绝对时间判断”（readyAt <= now 即可收），不受补算封顶影响；
 * 封顶 delta 供后续版本结算使用。旅行归家按绝对时间结算（不吃封顶：
 * 离线超过 returnAt 多少都会结算，邮件等待玩家回来看）。
 *
 * @returns {object} report 本次结算报告
 */
export function advance(state, now, ctx = {}) {
  const lastSeen = typeof state.lastSeen === 'number' ? state.lastSeen : now;
  const rawDelta = Math.max(0, now - lastSeen);
  const longGone = rawDelta > EASTER_MS;
  const delta = Math.min(rawDelta, CAP_MS);

  state.lastSeen = now;
  if (longGone) state.longGone = true;

  // M2：旅行归家结算（绝对时间）
  let justReturned = null;
  if (state.trip && now >= state.trip.returnAt) {
    justReturned = settleTrip(state, now, ctx);
  }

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
    tripAway: !!state.trip,  // 旅行中（庭院/屋内渲染用）
    returnsAt: state.trip ? state.trip.returnAt : null, // 预计归家时间
    justReturned,            // 本次结算的来信（无则 null）
    mailCount: state.mail ? state.mail.cards.length : 0,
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

/* ---------------- M3 商店（纯函数，actions 只做包装） ---------------- */

/**
 * 商店购买：三叶草付账，装备入背包。
 * @returns {{ok: boolean, reason?: string, purse?: number}} 余额不足 reason='poor'
 */
/** 摇苹果树：熟透时收下整树苹果（入 purse 粮食），并排下一茬 */
export function shakeTree(state, now, rng) {
  const readyAt = state.tree?.readyAt ?? Infinity;
  if (readyAt > now) return { ok: false, reason: 'raw', readyAt };
  const total = treeTotal(state.saveId, readyAt);
  state.purse += total;
  state.tree = { readyAt: now + randRange(rng, TREE_MIN_MS, TREE_MAX_MS) };
  return { ok: true, got: total, purse: state.purse };
}

export function buyItem(state, itemId, itemsDb) {
  const it = itemsDb?.[itemId];
  if (!it) return { ok: false, reason: 'no-item' };
  if ((state.purse ?? 0) < (it.price ?? 0)) return { ok: false, reason: 'poor' };
  state.purse -= it.price;
  state.inventory[itemId] = (state.inventory[itemId] ?? 0) + 1;
  return { ok: true, purse: state.purse };
}

/**
 * 解锁世界：化石碎片付账（unlockCost>0 的世界才可买，W1 恒免费）。
 * 印章门控世界（world.gate）不可购买（reason='gate'）。
 * @returns {{ok: boolean, reason?: string, fossils?: number}}
 */
export function unlockWorld(state, worldId, ctx) {
  const w = ctx?.worlds?.find((x) => x.id === worldId);
  if (w?.gate?.stamps) return { ok: false, reason: 'gate' };
  if (!w || (w.unlockCost ?? 0) <= 0) return { ok: false, reason: 'no-world' };
  if (state.unlocked?.includes(worldId)) return { ok: false, reason: 'owned' };
  if ((state.fossils ?? 0) < w.unlockCost) return { ok: false, reason: 'poor' };
  state.fossils -= w.unlockCost;
  state.unlocked = [...(state.unlocked ?? []), worldId];
  return { ok: true, fossils: state.fossils };
}

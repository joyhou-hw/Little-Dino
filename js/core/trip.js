/**
 * 旅行生成器（core/trip.js）
 * 预计算模型：出发瞬间用种子化 RNG 一次性生成完整事件序列（带绝对时间戳），
 * 归家 = advance 在 now ≥ returnAt 时按序结算（绝对时间，不吃 24h 补算封顶）。
 *
 * 时长规则（W1 参数下保证总时长 ∈ [6,24]h）：
 *   D_target ∈ [min,max]h 目标时长 → 直达路线 T_direct → 35% 抽绕路点
 *   （仅当 T_way ≤ D_target）→ T < D_target 时在目的地悠闲补足 → returnAt。
 */
import { mulberry32, hashSeed, weightedPick, randRange, chance } from './rng.js';
import { buildAdj, dijkstra } from './graph.js';
import { pickWorld, dayNightOpts, dayPhase } from './world.js';
import { expandGrid } from './mapgen.js';

const HOUR = 3600_000;
const MIN = 60_000;

/** 地形体力系数（requirements §4 通用地形规则） */
export const TERRAIN_F = { plain: 1, forest: 1.2, rocky: 1.4, mountain: 1.8, volcano: 2.2 };
/** 体力不足时的休息时长：3h 恢复满值 */
export const REST_MS = 3 * HOUR;
/** 每点边 cost 对应的行进时间 */
export const TRAVEL_MS_PER_COST = 0.18 * HOUR;
/** 中途节点 / 目的地停留时长 */
export const MID_STAY_MS = 1.5 * HOUR;
export const DEST_STAY_MS = 2.5 * HOUR;
/** 绕路概率 / 中途拍照概率 / 特产基础概率 */
export const DETOUR_CHANCE = 0.35;
export const MID_PHOTO_CHANCE = 0.45;
export const SOUVENIR_BASE = 0.5;
/** M4 伙伴同行加成：特产概率 +0.2、中途拍照概率 +0.15 */
export const COMPANION_SOUV_BONUS = 0.2;
export const COMPANION_PHOTO_BONUS = 0.15;
/** M4 气候装备：无对应防护服时该边体力消耗 ×1.6（"带错持续扣体力"） */
export const CLIMATE_PENALTY = 1.6;
/** 气候缺装风味文案（edge.climate 无匹配装备时） */
export const CLIMATE_MSG = {
  polar: '风雪扑面，小恐龙冻得直哆嗦，只能缩着脖子慢慢挪。',
  desert: '烈日烤得沙子发烫，小恐龙不得不频繁躲进阴影里歇脚。',
};
/** 附近散步（无便当兜底）参数 */
export const WALK_MIN_MS = 1 * HOUR;
export const WALK_MAX_MS = 2 * HOUR;
export const WALK_PHOTO_CHANCE = 0.6;
export const WALK_SOUVENIR_CHANCE = 0.35;
/** 便当兜底不足时的家世界（散步发生在离家最近的世界） */
export const HOME_WORLD = 'w1';

const DEFAULT_POSES = ['look', 'wave', 'sleep'];

/** 姿势抽取（M3 昼夜）：夜时优先带 @night 的姿势，无则回落白天姿势（明信片不标夜） */
function pickPose(rng, poses, night) {
  const pool = poses?.length ? poses : DEFAULT_POSES;
  if (night) {
    const nights = pool.filter((p) => p.endsWith('@night'));
    if (nights.length) return pickFrom(rng, nights);
  }
  const days = pool.filter((p) => !p.endsWith('@night'));
  return pickFrom(rng, days.length ? days : pool);
}

/** 网格世界（map.gen="grid"）按种子展开成标准 nodes/edges 图 */
function resolveMap(world, seed) {
  if (world.map?.gen === 'grid') {
    return expandGrid(world.map, hashSeed(seed + ':map:' + world.id));
  }
  return world.map;
}

/* ---------------- 工具 ---------------- */

function nodeMap(map) {
  const m = {};
  for (const n of map.nodes) m[n.id] = n;
  return m;
}

function pickFrom(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

/** 特产获取概率：基础 0.5 + 护符加成 */
export function souvenirChance(luggage, itemsDb) {
  const charm = luggage?.charm ? itemsDb[luggage.charm] : null;
  return SOUVENIR_BASE + (charm?.souvenirChance ?? 0);
}

/* ---------------- 路线模拟（事件序列核心） ---------------- */

/**
 * 沿 route 逐边模拟，产出事件序列（绝对时间戳，严格递增）。
 * 体力：每边消耗 cost × 地形系数 × terrainMul；不足则先休息 3h（恢复满值）。
 * 昼夜（M3）：世界 features.dayNight 开启时，夜间节点事件概率 × nightMul。
 * 伙伴（M4）：features.companions 世界可遇伙伴；同行伙伴提升特产/拍照概率。
 * 气候（M4）：edge.climate 无匹配防护装备 → 体力消耗 ×1.6 + 风味事件。
 * 知识卡（M4）：features.knowledge 世界拍照节点附带 node.knowledge。
 */
function simulateRoute(rng, world, map, route, opts) {
  const { departAt, staminaMax, terrainMul, souvChance, luggage, itemsDb, companion: aboard } = opts;
  const dn = dayNightOpts(world); // null = 该世界不启用昼夜
  const adj = buildAdj(map);
  const nodes = nodeMap(map);
  const events = [{ at: departAt, type: 'depart', payload: { worldId: world.id } }];
  const postcards = [];
  const souvenirs = [];
  const knowledge = [];
  let t = departAt;
  let stam = staminaMax;
  let companion = aboard ?? null;
  let wishFulfilled = false; // M7 许愿：是否保底到一张未收集明信片

  // 同行伙伴出发小剧场
  if (companion) {
    events.push({
      at: departAt + 5 * MIN,
      type: 'companion',
      payload: { id: companion.id, name: companion.name, aboard: true },
    });
  }

  for (let i = 1; i < route.length; i++) {
    const from = route[i - 1];
    const to = route[i];
    const edge = (adj[from] || []).find((e) => e.to === to);
    if (!edge) continue; // 数据容错：断边跳过（正常世界不会发生）

    // 气候装备准入：带错/没带防护 → 边消耗加重（W8 环球走廊）
    let climateBad = null;
    if (edge.climate) {
      const gear = luggage?.protection ? itemsDb[luggage.protection] : null;
      if (!gear?.climates?.includes(edge.climate)) climateBad = edge.climate;
    }

    const need =
      edge.cost * (TERRAIN_F[edge.terrain] ?? 1) * terrainMul * (climateBad ? CLIMATE_PENALTY : 1);
    const travelStart = t;
    if (stam < need) {
      events.push({ at: t, type: 'rest', payload: { node: from } });
      t += REST_MS;
      stam = staminaMax; // 休息 3h 恢复满值
    }
    stam -= need;
    t += edge.cost * TRAVEL_MS_PER_COST;

    if (climateBad) {
      events.push({
        at: travelStart + 10 * MIN,
        type: 'flavor',
        payload: { node: from, text: CLIMATE_MSG[climateBad] ?? CLIMATE_MSG.desert },
      });
    }

    const node = nodes[to];
    const isDest = i === route.length - 1;
    const night = dn ? dayPhase(t, dn) === 'night' : false;
    const mul = night ? (dn.nightMul ?? 2) : 1;
    events.push({ at: t, type: 'arrive', payload: { node: to, name: node.name } });

    // 伙伴相遇（W6 起）：node.companion 定义可遇伙伴，遇新伙伴即加入队伍
    if (world.features?.companions && node.companion && companion?.id !== node.companion.id) {
      companion = { id: node.companion.id, name: node.companion.name };
      events.push({
        at: t + 6 * MIN,
        type: 'companion',
        payload: { id: companion.id, name: companion.name, met: true },
      });
    }
    // 同行伙伴的概率加成
    const compBonus = companion ? 1 : 0;

    // 节点期间的风味小事（停留中发生）
    if (node.events?.length) {
      events.push({
        at: t + 12 * MIN,
        type: 'flavor',
        payload: { node: to, text: pickFrom(rng, node.events) },
      });
    }
    // 特产：每到访节点判定一次（护符/伙伴加成；夜间 ×nightMul）
    if (
      node.souvenirs?.length &&
      chance(rng, Math.min(0.95, (souvChance + compBonus * COMPANION_SOUV_BONUS) * mul))
    ) {
      const id = pickFrom(rng, node.souvenirs);
      souvenirs.push(id);
      events.push({ at: t + 30 * MIN, type: 'souvenir', payload: { id } });
    }
    // 拍照：目的地必有 1 张；中途节点 45%（夜间/伙伴加成）
    if (isDest || chance(rng, Math.min(0.95, (MID_PHOTO_CHANCE + compBonus * COMPANION_PHOTO_BONUS) * mul))) {
      let pose = pickPose(rng, node.poses, night);
      // 许愿（M7）：目的地明信片优先选未收集的姿势，保底必得一张新卡
      if (isDest && opts.wish && opts.album) {
        const pool = node.poses?.length ? node.poses : DEFAULT_POSES;
        const fresh = pool.filter((p) => !opts.album[`${world.id}-${to}-${p}`]);
        if (fresh.length) {
          pose = pickFrom(rng, fresh);
          wishFulfilled = true;
        }
      }
      const cardId = `${world.id}-${to}-${pose}`;
      postcards.push(cardId);
      events.push({ at: t + 48 * MIN, type: 'photo', payload: { cardId } });
      // 知识卡：明信片背面的小知识（W3 历史长廊 / W9 实验室）
      if (world.features?.knowledge && node.knowledge?.id && !knowledge.includes(node.knowledge.id)) {
        knowledge.push(node.knowledge.id);
      }
    }
    t += isDest ? DEST_STAY_MS : MID_STAY_MS;
  }
  return { events, endMs: t, postcards, souvenirs, companion, knowledge, wishFulfilled };
}

/** 完整旅行预计算（map 为已展开的静态图：static 原样 / grid 程序化展开） */
function planTrip(rng, world, map, luggage, itemsDb, departAt, companion, wishCtx) {
  const start = map.start ?? 'camp';
  const bento = luggage?.bento ? itemsDb[luggage.bento] : null;
  const staminaMax = 100 + (bento?.stamina ?? 0);
  const terrainMul = world.stamina?.terrainMul ?? 1;
  const souvChance = souvenirChance(luggage, itemsDb);
  const opts = {
    departAt, staminaMax, terrainMul, souvChance, luggage, itemsDb, companion,
    album: wishCtx?.album ?? null, // M7 许愿：未收集卡保底参照
    wish: !!wishCtx?.wish,
  };

  // 目标时长与目的地（非起点节点等权抽取）
  const targetMs = randRange(rng, world.duration.min * HOUR, world.duration.max * HOUR);
  const dests = map.nodes.filter((n) => n.id !== start);
  const dest = weightedPick(rng, dests.map((n) => ({ id: n.id, weight: n.weight ?? 1 })));

  // 直达路线
  const direct = dijkstra(map, start, dest.id);
  let route = direct.path;
  let sim = simulateRoute(rng, world, map, route, opts);

  // 绕路：35% 抽一个绕路点（camp→wp→dest 两段最短路拼接，允许途经重复节点）
  if (rng() < DETOUR_CHANCE) {
    const cands = map.nodes.filter((n) => n.id !== start && n.id !== dest.id);
    if (cands.length) {
      const wp = weightedPick(rng, cands.map((n) => ({ id: n.id, weight: n.weight ?? 1 })));
      const l1 = dijkstra(map, start, wp.id);
      const l2 = dijkstra(map, wp.id, dest.id);
      if (l1 && l2) {
        const wayRoute = l1.path.concat(l2.path.slice(1));
        const waySim = simulateRoute(rng, world, map, wayRoute, opts);
        if (waySim.endMs - departAt <= targetMs) {
          route = wayRoute;
          sim = waySim;
        }
      }
    }
  }

  // 悠闲补足：T < D_target 时在目的地多待一会儿
  const returnAt = Math.max(sim.endMs, departAt + targetMs);
  sim.events.push({ at: returnAt, type: 'return', payload: { worldId: world.id } });

  return {
    worldId: world.id,
    departAt,
    returnAt,
    durationMs: returnAt - departAt,
    route,
    events: sim.events,
    staminaMax,
    postcards: sim.postcards,
    souvenirs: sim.souvenirs,
    companion: sim.companion ?? null,
    knowledge: sim.knowledge,
    wishFulfilled: sim.wishFulfilled ?? false, // M7 许愿是否兑现
    walk: false,
  };
}

/** 空行李兜底：附近散步（1~2h，最近节点，60% 一张明信片，35% 一件特产） */
function planWalk(rng, world, departAt, companion) {
  const map = resolveMap(world, 0); // 散步只在静态家世界，0 种子恒定
  const start = map.start ?? 'camp';
  const adj = buildAdj(map);
  const nodes = nodeMap(map);
  const durationMs = randRange(rng, WALK_MIN_MS, WALK_MAX_MS);
  const arriveAt = departAt + Math.floor(durationMs * 0.45);

  // 最近的节点（cost 最低；并列取字典序稳定）
  let edge = null;
  for (const e of (adj[start] || []).slice().sort((a, b) =>
    a.cost - b.cost || a.to.localeCompare(b.to))) {
    if (!edge || e.cost < edge.cost) edge = e;
  }

  const events = [{ at: departAt, type: 'depart', payload: { worldId: world.id, walk: true } }];
  if (companion) {
    events.push({
      at: departAt + 3 * MIN,
      type: 'companion',
      payload: { id: companion.id, name: companion.name, aboard: true },
    });
  }
  const postcards = [];
  const souvenirs = [];
  let route = [start];

  if (edge) {
    const node = nodes[edge.to];
    route = [start, edge.to];
    events.push({ at: arriveAt, type: 'arrive', payload: { node: node.id, name: node.name } });
    if (node.events?.length) {
      events.push({
        at: arriveAt + 8 * MIN,
        type: 'flavor',
        payload: { node: node.id, text: pickFrom(rng, node.events) },
      });
    }
    if (chance(rng, WALK_PHOTO_CHANCE)) {
      const pose = pickFrom(rng, node.poses ?? DEFAULT_POSES);
      const cardId = `${world.id}-${node.id}-${pose}`;
      postcards.push(cardId);
      events.push({ at: arriveAt + 16 * MIN, type: 'photo', payload: { cardId } });
    }
    if (node.souvenirs?.length && chance(rng, WALK_SOUVENIR_CHANCE)) {
      const id = pickFrom(rng, node.souvenirs);
      souvenirs.push(id);
      events.push({ at: arriveAt + 24 * MIN, type: 'souvenir', payload: { id } });
    }
  }
  events.push({ at: departAt + durationMs, type: 'return', payload: { worldId: world.id } });

  return {
    worldId: world.id,
    departAt,
    returnAt: departAt + durationMs,
    durationMs,
    route,
    events,
    staminaMax: 100,
    postcards,
    souvenirs,
    companion: companion ?? null,
    knowledge: [],
    walk: true,
  };
}

/* ---------------- 出发 / 归家（引擎入口） ---------------- */

/**
 * 出发：消耗 1 份便当生成预计算旅行；无便当时在家世界附近散步。
 * 种子 = hash(saveId + ':' + tripNo) —— 同一次旅行重放结果恒定。
 * @returns {{ok: boolean, reason?: string, trip?: object}}
 */
export function depart(state, now, ctx) {
  if (state.trip) return { ok: false, reason: 'already-away' };
  if (!ctx?.worlds?.length) return { ok: false, reason: 'no-world' };

  const tripNo = state.tripsDone + 1;
  const seed = hashSeed(state.saveId + ':' + tripNo);
  const rng = mulberry32(seed);
  const luggage = state.luggage;

  // 便当判定：行李便当槽有货且物品表存在 → 完整旅行；否则附近散步
  const bentoId = luggage?.bento;
  const hasBento = !!(bentoId && (state.inventory[bentoId] ?? 0) > 0 && ctx.items[bentoId]);

  // 伙伴信物（自由槽）：携带上次的妖怪伙伴同行（M4）
  let carried = null;
  if (state.companion) {
    for (const itemId of Object.values(luggage ?? {})) {
      if (itemId && ctx.items?.[itemId]?.companionToken) {
        carried = state.companion;
        break;
      }
    }
  }

  let trip;
  if (hasBento) {
    const world = pickWorld(rng, ctx.worlds, luggage, ctx.items, state.unlocked ?? [], state.stamps ?? []);
    if (!world) return { ok: false, reason: 'no-world' };
    state.inventory[bentoId] -= 1;
    if (state.inventory[bentoId] <= 0) delete state.inventory[bentoId];
    const map = resolveMap(world, seed); // grid 世界按种子展开（与主 rng 解耦，重放恒定）
    // M7 许愿：许愿中时传入图鉴，目的地明信片保底选未收集的
    const wishCtx = state.quiz?.wish ? { album: state.album, wish: true } : null;
    trip = planTrip(rng, world, map, luggage, ctx.items, now, carried, wishCtx);
    if (state.quiz?.wish && trip.wishFulfilled) state.quiz.wish = false; // 兑现即消耗
  } else {
    const world = ctx.worlds.find((w) => w.id === HOME_WORLD) ?? ctx.worlds[0];
    trip = planWalk(rng, world, now, carried);
  }

  trip.seed = seed;
  state.trip = trip;
  return { ok: true, trip };
}

/** 某世界的全部特产 id（去重；static 图取 nodes，grid 图取 tiles 池） */
export function worldSouvenirIds(world) {
  const set = new Set();
  const list = world.map?.nodes ?? world.map?.tiles ?? [];
  for (const n of list) for (const id of n.souvenirs ?? []) set.add(id);
  return [...set];
}

/**
 * 归家结算：明信片入图鉴、特产累计、集齐点亮印章、生成未读来信。
 * 由 engine.advance 在 now ≥ returnAt 时调用（不吃补算封顶）。
 * @returns {object|null} 生成的 mail（未产生变化返回 null）
 */
export function settleTrip(state, now, ctx) {
  const trip = state.trip;
  if (!trip) return null;

  // 明信片图鉴：n 计数 + 首次收到时间
  for (const cardId of trip.postcards) {
    const prev = state.album[cardId];
    state.album[cardId] = prev ? { n: prev.n + 1, firstAt: prev.firstAt } : { n: 1, firstAt: now };
  }
  // 特产累计
  for (const id of trip.souvenirs) {
    state.souvenirs[id] = (state.souvenirs[id] ?? 0) + 1;
  }
  // 世界印章：集齐该世界全部特产点亮
  const world = ctx?.worlds?.find((w) => w.id === trip.worldId);
  if (world) {
    const all = worldSouvenirIds(world);
    if (all.length && all.every((id) => (state.souvenirs[id] ?? 0) > 0)) {
      if (!state.stamps.includes(world.id)) state.stamps.push(world.id);
    }
  }
  // M4 知识卡：拍照节点附带的小知识（去重收集）
  for (const id of trip.knowledge ?? []) {
    if (!state.knowledge.includes(id)) state.knowledge.push(id);
  }
  // M4 伙伴：记住本次同行的妖怪伙伴（下次带信物可再同行）
  if (trip.companion) state.companion = trip.companion;
  // M4 线性世界进度（W7 取经路）：走过几段路 = 渡过几难，封顶 progressTotal
  let progressInfo = null;
  if (world?.progressTotal) {
    const legs = Math.max(0, (trip.route?.length ?? 1) - 1);
    const done = Math.min(world.progressTotal, (state.progress[trip.worldId] ?? 0) + legs);
    state.progress[trip.worldId] = done;
    progressInfo = { done, total: world.progressTotal };
  }
  state.tripsDone += 1;
  state.mail = {
    worldId: trip.worldId,
    cards: [...trip.postcards],
    souvenirs: [...trip.souvenirs],
    knowledge: [...(trip.knowledge ?? [])],
    companion: trip.companion ?? null,
    progress: progressInfo,
  };
  state.trip = null;
  return state.mail;
}

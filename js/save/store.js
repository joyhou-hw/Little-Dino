/**
 * 存档层（save/store.js）
 * - localStorage 单键 JSON（< 32KB）
 * - 损坏 JSON 容错：解析/迁移失败返回 null → 上层重建新档
 * - 版本迁移：v0 → v1（链式，后续版本只追加迁移函数）
 * - Base64 存档码导出/导入（清库兜底，可跨设备迁移）
 * - 双键轮换快照：save 前把当前主键内容备份到 SNAP_KEY，主键损坏时可回退
 */
import { SCHEMA_VER } from '../core/engine.js';
import { initQuiz } from '../core/quiz.js';

const KEY = 'travel-dino-save';
const SNAP_KEY = 'travel-dino-snap';
const CODE_PREFIX = 'TD1.'; // 稳定 magic 标识（不随 SCHEMA_VER 提升，保证存档码跨版本可导）

/** 可注入存储（Node/Vitest 无 localStorage） */
let storage = (typeof localStorage !== 'undefined') ? localStorage : null;

/** 测试注入用：换掉底层存储实现 */
export function useStorage(s) { storage = s; }

/** 读取存档；无档/损坏/迁移失败均返回 null（主键失败时回退快照） */
export function load() {
  for (const key of [KEY, SNAP_KEY]) {
    const raw = readKey(key);
    if (raw == null) continue;
    try {
      return migrate(JSON.parse(raw));
    } catch {
      continue; // 此键损坏 → 尝试下一键
    }
  }
  return null;
}

/** 写入存档（先轮换快照再写主键） */
export function save(state) {
  if (!storage) return false;
  try {
    const prev = storage.getItem(KEY);
    if (prev) storage.setItem(SNAP_KEY, prev);
    storage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

function readKey(key) {
  try {
    return storage ? storage.getItem(key) : null;
  } catch {
    return null;
  }
}

/* ---------------- 版本迁移 ---------------- */

/**
 * 链式迁移：把任意历史版本数据升到当前 SCHEMA_VER。
 * v0：早期测试格式——缺 ver 字段，clovers 为纯时间戳数组。
 */
export function migrate(data) {
  if (!data || typeof data !== 'object') throw new Error('bad save');
  let d = data;
  let v = typeof d.ver === 'number' ? d.ver : 0;
  if (v > SCHEMA_VER) throw new Error('save from newer version');
  if (v === 0) d = migrateV0to1(d);
  v = d.ver;
  if (v === 1) d = migrateV1to2(d);
  v = d.ver;
  if (v === 2) d = migrateV2to3(d);
  v = d.ver;
  if (v === 3) d = migrateV3to4(d);
  v = d.ver;
  if (v === 4) d = migrateV4to5(d);
  v = d.ver;
  if (v === 5) d = migrateV5to6(d);
  return d;
}

function migrateV0to1(d) {
  const clovers = Array.isArray(d.clovers)
    ? d.clovers.map((c) => (typeof c === 'number' ? { readyAt: c } : c))
    : [];
  while (clovers.length < 20) clovers.push({ readyAt: 0 });
  return {
    ver: 1,
    saveId: d.saveId ?? 'sd-legacy',
    lastSeen: d.lastSeen ?? 0,
    longGone: d.longGone ?? false,
    clovers: clovers.slice(0, 20),
    purse: d.purse ?? 0,
    fossils: d.fossils ?? 0,
    pit: d.pit ?? { lastDigDay: null },
    trip: d.trip ?? null,
    inventory: d.inventory ?? {},
    luggage: d.luggage ?? null,
    album: d.album ?? {},
    stamps: d.stamps ?? [],
    tripsDone: d.tripsDone ?? 0,
  };
}

/** v1 → v2：M2 旅行闭环新增 特产累计 / 未读来信 字段 */
function migrateV1to2(d) {
  return {
    ...d,
    ver: 2,
    souvenirs: d.souvenirs ?? {},
    mail: d.mail ?? null,
  };
}

/** v2 → v3：M3 世界门控新增 已解锁世界列表（免费世界不进列表） */
function migrateV2to3(d) {
  return {
    ...d,
    ver: 3,
    unlocked: Array.isArray(d.unlocked) ? d.unlocked : [],
  };
}

/** v3 → v4：M4 收集系统新增 知识卡 / 妖怪伙伴 / 线性世界进度 */
function migrateV3to4(d) {
  return {
    ...d,
    ver: 4,
    knowledge: Array.isArray(d.knowledge) ? d.knowledge : [],
    companion: d.companion && typeof d.companion === 'object' ? d.companion : null,
    progress: d.progress && typeof d.progress === 'object' ? d.progress : {},
  };
}

/** v4 → v5：M6 庭院新增 苹果树（老档直接熟透，摇一摇就有惊喜） */
function migrateV4to5(d) {
  return {
    ...d,
    ver: 5,
    tree: d.tree && typeof d.tree === 'object' ? d.tree : { readyAt: 0 },
  };
}

/** v5 → v6：M7 学堂新增 quiz（年级/题包/智慧星/宝石/错题本） */
function migrateV5to6(d) {
  return {
    ...d,
    ver: 6,
    quiz: d.quiz && typeof d.quiz === 'object' ? { ...initQuiz(), ...d.quiz } : initQuiz(),
  };
}

/* ---------------- 存档码 ---------------- */

/** state → "TD1.<base64>" 迁移用 */
export function exportCode(state) {
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return CODE_PREFIX + btoa(bin);
}

/** 存档码 → state；前缀/内容非法返回 null */
export function importCode(code) {
  if (typeof code !== 'string' || !code.startsWith(CODE_PREFIX)) return null;
  try {
    const bin = atob(code.slice(CODE_PREFIX.length));
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    return migrate(JSON.parse(json));
  } catch {
    return null;
  }
}

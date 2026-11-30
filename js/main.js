/**
 * 入口（main.js）
 * 无游戏循环：打开页面 / 切回标签页 / 每分钟唤醒 → advance 结算 → 存档 → 渲染。
 * 静态数据：data/items.json + data/worlds/*.json（fetch 失败降级为空列表，旅行暂不可用）。
 */
import { initState, advance, harvestClover, digPit, buyItem, unlockWorld, shakeTree } from './core/engine.js';
import { depart as departTrip } from './core/trip.js';
import { mulberry32 } from './core/rng.js';
import { load, save } from './save/store.js';
import { ensureDaily, answer, reviewAnswer, setGrade, buyGem, accelerateTrip, tradeFossils, makeWish } from './core/quiz.js';
import { currentRouteId, startRouter, navigate, ROUTES } from './ui/scene.js';
import { showWelcome } from './ui/welcome.js';
import { renderStatusBar, renderNavBar, bindNavBar, toast } from './ui/widgets.js';

const sceneEl = document.getElementById('scene');
const statusEl = document.getElementById('status-bar');
const navEl = document.getElementById('nav-bar');

/* ---------- 静态数据（顶层 await，index.html 为 module） ---------- */
async function fetchJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url);
  return r.json();
}

let ITEMS = { items: [], starterKit: {} };
let WORLDS = [];
{
  const WORLD_FILES = [
    'w1_jurassic.json',
    'w2_block.json',
    'w3_history.json',
    'w4_space.json',
    'w5_micro.json',
    'w6_shanhai.json',
    'w7_journey.json',
    'w8_geography.json',
    'w9_lab.json',
    'w10_penglai.json',
  ];
  const [items, ...worlds] = await Promise.all([
    fetchJson('data/items.json').catch(() => null),
    ...WORLD_FILES.map((f) => fetchJson('data/worlds/' + f).catch(() => null)),
  ]);
  if (items) ITEMS = items;
  WORLDS = worlds.filter(Boolean); // 缺文件降级：已有世界照常可玩
}

const itemsDb = {};
for (const it of ITEMS.items) itemsDb[it.id] = it;
const ctx = { worlds: WORLDS, items: itemsDb };

/* ---------- 存档与首次结算 ---------- */
let state = load();
if (!state) {
  state = initState(Date.now(), mulberry32((Math.random() * 2 ** 31) | 0), ITEMS.starterKit);
  save(state);
  setTimeout(() => toast('欢迎来到小恐龙的庭院'), 400);
}

/* ---------- M7 题库：按存档年级懒加载（失败降级：学堂暂不可用，其余照常） ---------- */
let QUIZ = null;
async function loadQuizDb(grade) {
  try {
    QUIZ = await fetchJson(`data/quiz/g${grade}.json`);
  } catch {
    QUIZ = null;
  }
  ctx.quiz = QUIZ;
  return QUIZ;
}
await loadQuizDb(state.quiz?.grade ?? 3);

let eggNotified = false;

/* ---------- 渲染 ---------- */
function renderRoute() {
  const id = currentRouteId();
  document.title = `${ROUTES[id].title} · 旅行小恐龙`;
  ROUTES[id].render(sceneEl, state, actions, Date.now(), ctx);
  renderNavBar(navEl, id);
}

function renderAll() {
  renderStatusBar(statusEl, state);
  renderRoute();
}

/* ---------- 玩家操作（数据层，返回结果交场景做局部反馈） ---------- */
const actions = {
  harvest(i) {
    const r = harvestClover(state, i, Date.now(), Math.random);
    if (!r.ok) return null;
    save(state);
    renderStatusBar(statusEl, state);
    return r;
  },
  dig() {
    const r = digPit(state, Date.now(), Math.random);
    save(state);
    renderStatusBar(statusEl, state);
    if (!r.ok) toast('沙坑今天已经挖过啦，明天再来');
    else if (r.got === 0) toast('挖了半天，一无所获…');
    else toast(`挖到 ${r.got} 枚化石碎片！`);
    return r;
  },
  touchMailbox() {
    // 有未读来信，或明信片墙上已有收藏：邮箱都是进入相册的入口
    if (state.mail || Object.keys(state.album).length) navigate('album');
    else toast('邮箱空空的，还没有来信');
  },
  openLuggage() {
    navigate('luggage');
  },
  /** 槽位点击循环：空 → 物品1 → 物品2 → … → 空（库存为 0 的装备视为空） */
  cycleSlot(slot) {
    if (state.trip) return;
    const ids = Object.keys(state.inventory)
      .filter((id) => (state.inventory[id] ?? 0) > 0 && itemsDb[id]?.slot === slot)
      .sort();
    const opts = [null, ...ids];
    const cur = state.luggage?.[slot] ?? null;
    const idx = opts.indexOf(cur);
    const next = idx === -1 ? null : opts[(idx + 1) % opts.length];
    state.luggage = { ...(state.luggage ?? {}), [slot]: next };
    save(state);
    renderAll();
  },
  /** 出发：带便当去旅行，没带便当附近散步 */
  depart() {
    const r = departTrip(state, Date.now(), ctx);
    if (!r.ok) {
      toast(r.reason === 'already-away' ? '小恐龙已经在路上啦' : '世界数据没有加载出来，稍后再试');
      return;
    }
    save(state);
    renderAll();
    toast(r.trip.walk ? '没带便当，小恐龙只在附近散了个步' : '小恐龙出发啦，一路顺风');
  },
  /** 收下未读来信（图鉴已入库，仅清空邮箱红点） */
  collectMail() {
    if (!state.mail) return;
    state.mail = null;
    save(state);
    renderAll();
  },
  /** 商店购买装备（三叶草付账） */
  buy(itemId) {
    const r = buyItem(state, itemId, itemsDb);
    if (!r.ok) {
      toast(r.reason === 'poor' ? '粮食不够啦，去庭院收一收、摇摇苹果树' : '这件商品下架了');
      return r;
    }
    save(state);
    renderStatusBar(statusEl, state);
    renderRoute();
    return r;
  },
  /** 摇苹果树：熟透时满树苹果入粮仓，没熟先等等 */
  shake() {
    const r = shakeTree(state, Date.now(), Math.random);
    if (!r.ok) {
      toast('苹果还没熟透，再等等');
      return r;
    }
    save(state);
    renderStatusBar(statusEl, state);
    return r;
  },
  /** 化石碎片解锁世界（W2/W5 等付费世界；W1 恒免费） */
  unlock(worldId) {
    const r = unlockWorld(state, worldId, ctx);
    if (!r.ok) {
      toast(r.reason === 'poor'
        ? `化石碎片不够（沙坑每日可挖 0~3 枚）`
        : r.reason === 'owned' ? '这个世界已经解锁过了'
        : r.reason === 'gate' ? '这个世界要集齐印章才能开启，去收集各国特产吧'
        : '这个世界不需要解锁');
      return r;
    }
    save(state);
    renderAll();
    toast('新世界解锁！小恐龙迫不及待想去看看');
    return r;
  },

  /* ---------- M7 恐龙学堂（学堂场景内联反馈，这里只存档 + 刷状态栏） ---------- */
  quizAnswer(setIdx, choice) {
    const r = answer(state, setIdx, choice, Date.now(), ctx.quiz);
    if (r.ok) {
      save(state);
      renderStatusBar(statusEl, state);
    }
    return r;
  },
  quizReview(idx, choice) {
    const r = reviewAnswer(state, idx, choice, Date.now());
    if (r.ok) {
      save(state);
      renderStatusBar(statusEl, state);
    }
    return r;
  },
  /** 切换年级：换题库 + 立即重生成今日题包（今日星数保留，防换级刷星） */
  async quizGrade(grade) {
    const r = setGrade(state, grade);
    if (!r.ok) return r;
    if (r.changed) {
      await loadQuizDb(grade);
      ensureDaily(state, Date.now(), ctx.quiz);
      save(state);
      renderAll();
      toast(`已切换到${grade}年级题库`);
    }
    return r;
  },
  quizBuyGem(tier) {
    const r = buyGem(state, tier);
    if (r.ok) {
      save(state);
      renderStatusBar(statusEl, state);
    }
    return r;
  },
  quizAccelerate(tier) {
    const r = accelerateTrip(state, tier, Date.now());
    if (r.ok) {
      save(state);
      renderStatusBar(statusEl, state);
    }
    return r;
  },
  quizFossils() {
    const r = tradeFossils(state);
    if (r.ok) {
      save(state);
      renderStatusBar(statusEl, state);
    }
    return r;
  },
  quizWish() {
    const r = makeWish(state);
    if (r.ok) save(state);
    return r;
  },
  /** 轻量刷新：重绘当前场景（许愿等需要整页小改的动作用） */
  refresh() {
    renderRoute();
  },
};

/* ---------- 唤醒结算（唯一驱动源） ---------- */
function onWake() {
  ensureDaily(state, Date.now(), ctx.quiz); // M7：每日题包跨天刷新（幂等）
  const report = advance(state, Date.now(), ctx);
  save(state);
  renderAll();
  if (report.longGone && !eggNotified) {
    eggNotified = true;
    toast('你离开了好多天…小恐龙给自己戴上了墨镜');
  }
  if (report.justReturned) {
    toast(report.mailCount ? '小恐龙回来了！邮箱里有新明信片' : '小恐龙回来了，行程顺利');
  }
}

/* ---------- 启动 ---------- */
onWake(); // 首屏结算（离线补算 + 可能的归家）
startRouter(renderRoute);
bindNavBar(navEl, navigate);
showWelcome(state, ctx); // 进入欢迎：随机一条近况

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') onWake();
});
window.addEventListener('pageshow', onWake);
setInterval(onWake, 60_000); // 在线期间温和刷新草成熟态（无高频游戏循环）

/* ---------- PWA：注册 Service Worker（相对路径，兼容子路径部署） ---------- */
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

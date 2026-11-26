/**
 * 入口（main.js）
 * 无游戏循环：打开页面 / 切回标签页 / 每分钟唤醒 → advance 结算 → 存档 → 渲染。
 */
import { initState, advance, harvestClover, digPit } from './core/engine.js';
import { mulberry32 } from './core/rng.js';
import { load, save } from './save/store.js';
import { currentRouteId, startRouter, navigate, ROUTES } from './ui/scene.js';
import { renderStatusBar, renderNavBar, bindNavBar, toast } from './ui/widgets.js';

const sceneEl = document.getElementById('scene');
const statusEl = document.getElementById('status-bar');
const navEl = document.getElementById('nav-bar');

/* ---------- 存档与首次结算 ---------- */
let state = load();
if (!state) {
  state = initState(Date.now(), mulberry32((Math.random() * 2 ** 31) | 0));
  save(state);
  setTimeout(() => toast('欢迎来到小恐龙的庭院'), 400);
}

let eggNotified = false;

/* ---------- 渲染 ---------- */
function renderRoute() {
  const id = currentRouteId();
  document.title = `${ROUTES[id].title} · 旅行小恐龙`;
  ROUTES[id].render(sceneEl, state, actions, Date.now());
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
    toast('邮箱空空的，还没有来信');
  },
  openLuggage() {
    navigate('luggage');
  },
};

/* ---------- 唤醒结算（唯一驱动源） ---------- */
function onWake() {
  const report = advance(state, Date.now());
  save(state);
  renderAll();
  if (report.longGone && !eggNotified) {
    eggNotified = true;
    toast('你离开了好多天…小恐龙给自己戴上了墨镜');
  }
}

/* ---------- 启动 ---------- */
advance(state, Date.now()); // 首屏结算（离线补算）
renderAll();
startRouter(renderRoute);
bindNavBar(navEl, navigate);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') onWake();
});
window.addEventListener('pageshow', onWake);
setInterval(onWake, 60_000); // 在线期间温和刷新草成熟态（无高频游戏循环）

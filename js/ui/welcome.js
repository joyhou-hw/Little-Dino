/**
 * 欢迎弹窗（ui/welcome.js）— 每次打开游戏时随机展示一条近况
 * 内容池来自存档：小恐龙动态 / 庄稼 / 学堂答题 / 旅行足迹 / 收集进度，
 * 每次只随机挑一条，配合随机打招呼语欢迎小朋友回来。
 * 点「出发咯」或遮罩关闭；只在页面加载时弹一次（切后台回来不弹）。
 */
import { dinoSvg } from './dino.js';
import { sfx } from './sfx.js';

const HELLOS = ['欢迎回来！', '你回来啦！', '哇，是老朋友！'];

/** 居家状态（与 home 场景同时段口径一致） */
function homeDoing(h) {
  if (h >= 22 || h < 6) return '呼呼大睡';
  if (h < 11) return '吃早饭';
  if (h < 14) return '捧着书打盹';
  if (h < 18) return '削小木剑';
  return '趴窗边看远山';
}

/** 生成全部可选近况（每条 = 一个方面） */
function lines(state, ctx, now) {
  const out = [];
  const h = new Date(now).getHours();

  // ① 小恐龙动态
  if (state.trip) {
    const wname = ctx.worlds.find((w) => w.id === state.trip.worldId)?.name ?? '远方';
    const back = new Date(state.trip.returnAt);
    out.push(`小恐龙正在「${wname}」旅行，大概 ${back.getHours()} 点回来，说不定会带明信片哦！`);
  } else {
    out.push(`小恐龙正在家里${homeDoing(h)}呢，要不要给它打包行李出门呀？`);
  }

  // ② 庄稼与果树（readyAt=0 是空地，不算成熟）
  const ripe = (state.clovers ?? []).filter((c) => c && c.readyAt > 0 && c.readyAt <= now).length;
  if (ripe > 0) out.push(`庭院里有 ${ripe} 株庄稼熟啦，快去收粮食吧！`);
  else out.push('庄稼还在咕嘟咕嘟长，记得常回来看看呀。');
  if (state.tree?.readyAt && state.tree.readyAt <= now) {
    out.push('苹果树的果子熟透了，摇一摇就有苹果吃！');
  }

  // ③ 学堂答题
  const q = state.quiz;
  if (q) {
    if ((q.answeredToday ?? 0) === 0) out.push('今天的题包还没动笔哦，去学堂答对赢时间宝石吧！');
    else if ((q.starsToday ?? 0) >= 12) out.push('今天的智慧星拿满啦，你真是小天才！');
    else out.push(`今天已经答了 ${q.answeredToday} 题、拿到 ${q.starsToday} 颗智慧星，继续加油！`);
    if (q.wrong?.length) out.push(`错题本里有 ${q.wrong.length} 道题可以复习，答对还能 +0.5⭐。`);
  }

  // ④ 旅行足迹与收集
  out.push(`小恐龙已经完成 ${state.tripsDone ?? 0} 次旅行啦！`);
  out.push(`图鉴里已经收了 ${Object.keys(state.album ?? {}).length} 张明信片，加油集齐！`);
  const total = ctx.worlds?.length || 10;
  const visited = Math.min((state.unlocked ?? []).length + 1, total);
  out.push(`已经解锁 ${visited} / ${total} 个世界，还有好多地方没去过呢！`);
  out.push(`印章收集了 ${(state.stamps ?? []).length} 枚，集齐 9 枚能开启蓬莱哦！`);

  return out;
}

/** 展示欢迎弹窗（主流程外，失败静默） */
export function showWelcome(state, ctx, now = Date.now()) {
  try {
    const pool = lines(state, ctx, now);
    const text = pool[Math.floor(Math.random() * pool.length)] ?? '欢迎回来！';
    const hi = HELLOS[Math.floor(Math.random() * HELLOS.length)];
    const wrap = document.createElement('div');
    wrap.className = 'welcome-mask';
    wrap.innerHTML = `
      <div class="welcome-card" role="dialog" aria-label="欢迎回来">
        <svg class="welcome-dino" viewBox="-60 -72 116 92" aria-hidden="true">${dinoSvg({})}</svg>
        <div class="welcome-bubble">
          <p class="welcome-hi">${hi}</p>
          <p class="welcome-text">${text}</p>
        </div>
        <button class="welcome-btn">出发咯！</button>
      </div>`;
    const close = () => wrap.remove();
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) close();
    });
    wrap.querySelector('.welcome-btn').addEventListener('click', close);
    document.body.appendChild(wrap);
    sfx('hello');
  } catch { /* 欢迎弹窗绝不影响游戏 */ }
}

/**
 * 屋内场景（ui/scenes/home.js）
 * 陪伴屏：按时段活动气泡 + 桌上行囊底条（ui-design §2④）。
 * 点小恐龙仅换一句呢喃——不可干预；旅行中恐龙缺席，点提示跳打包页看归期。
 */
import { fmtTime } from '../widgets.js';
import { getEnv, envClass, windowViewSvg } from '../env.js';
import { dinoSvg } from '../dino.js';
const HOURS_SAY = [
  [22, '呼呼大睡 Zzz…'], [7, '正在吃早饭，腮帮鼓鼓'], [11, '捧着书打起了盹'],
  [14, '在削一把小木剑，木屑纷飞'], [18, '趴在窗边看远处的山'],
];

const NAGS = [
  '木剑削好就可以出发啦。', '书里说山那边还有山。', '下一个世界会有什么呢？',
  '行囊里想装点什么呢？', '有点想念路上的风。',
];

let nagIdx = 0;

export function renderHome(el, state, actions, now = Date.now(), ctx) {
  const h = new Date(now).getHours();
  const say = HOURS_SAY.find(([from, text]) => h >= from) ?? HOURS_SAY[0];
  const asleep = h >= 22 || h < 6;
  const env = getEnv(now, state.saveId);
  const away = !!state.trip;
  const packedNames = Object.values(state.luggage ?? {})
    .filter((id) => id && (state.inventory?.[id] ?? 0) > 0)
    .map((id) => ctx?.items?.[id]?.name ?? id);
  const trayValue = away
    ? '小恐龙旅行中，等它回来吧'
    : packedNames.length
      ? `已打包：${packedNames.join('、')}`
      : '空空如也 · 没打包时，小恐龙会从这里拿必需品';
  const trayMark = away ? '…' : packedNames.length ? String(packedNames.length) : '空';
  const awaySay = away ? `旅行中，${fmtTime(state.trip.returnAt)} 左右回来` : say[1];
  el.innerHTML = `
  <div class="home-wrap">
    <svg class="home-room ${envClass(env)}" viewBox="0 0 375 460" role="img" aria-label="屋内">
      <rect width="375" height="460" fill="var(--ill-wall)"/>
      <rect y="380" width="375" height="80" fill="var(--ill-floor)"/>
      <g stroke="var(--ill-floor-d)" stroke-width="2" opacity=".5">
        <path d="M0 396h375 M0 416h375 M0 436h375"/>
        <path d="M60 380v80 M170 380v80 M280 380v80"/>
      </g>
      <!-- 窗（与庭院同源的时段 × 天气景致） -->
      <rect x="248" y="96" width="92" height="112" rx="10" fill="var(--ill-sky)"/>
      ${windowViewSvg(env)}
      <rect x="242" y="90" width="104" height="124" rx="12" fill="none" stroke="var(--ill-wood)" stroke-width="9"/>
      <!-- 桌子与桌上行囊 -->
      <rect x="52" y="352" width="150" height="12" rx="5" fill="var(--ill-wood)"/>
      <rect x="66" y="364" width="10" height="34" fill="var(--ill-wood-d)"/>
      <rect x="180" y="364" width="10" height="34" fill="var(--ill-wood-d)"/>
      <rect x="108" y="322" width="40" height="30" rx="9" fill="none" stroke="var(--ill-wood-d)" stroke-width="3" stroke-dasharray="6 5"/>
      <text x="128" y="341" text-anchor="middle" class="tray-mark">${trayMark}</text>
      <!-- 小恐龙（旅行中缺席：脚印 + 归期气泡） -->
      ${away ? `
      <g class="dino-spot away" role="button" aria-label="小恐龙旅行中">
        <ellipse cx="210" cy="372" rx="24" ry="5" fill="#000" opacity=".05"/>
        <g class="footprints" fill="var(--ill-floor-d)" opacity=".55">
          <ellipse cx="180" cy="372" rx="4" ry="2.5"/><ellipse cx="170" cy="362" rx="4" ry="2.5"/>
          <ellipse cx="176" cy="350" rx="4" ry="2.5"/>
        </g>
        ${homeBubble(awaySay)}
      </g>` : `
      <g class="dino-spot" role="button" aria-label="小恐龙">
        <ellipse cx="210" cy="372" rx="32" ry="6" fill="#000" opacity=".08"/>
        <g class="dino" transform="translate(210,370)">
          ${dinoSvg({ asleep })}
        </g>
        ${homeBubble(say[1])}
      </g>`}
    </svg>
    <div class="tray-bar">
      <span class="tray-label">桌上行囊</span>
      <span class="tray-value">${trayValue}</span>
    </div>
  </div>`;
  el.querySelector('.dino-spot')?.addEventListener('click', () => {
    if (state.trip) {
      actions.openLuggage();
      return;
    }
    nagIdx = (nagIdx + 1) % NAGS.length;
    const t = el.querySelector('.bubble-text');
    if (t) t.textContent = NAGS[nagIdx];
  });
}

/** 恐龙头顶气泡（宽度随文案伸缩，居中于 x=210 / y=272） */
function homeBubble(text) {
  const w = Math.max(104, text.length * 13 + 22);
  return `<g class="bubble" transform="translate(210, 272)">
    <rect x="${-w / 2}" y="-40" width="${w}" height="32" rx="14" fill="var(--surface)" stroke="var(--border)"/>
    <path d="M-6 -8 L0 2 L6 -8 Z" fill="var(--surface)"/>
    <text y="-19" text-anchor="middle" class="bubble-text">${text}</text>
  </g>`;
}

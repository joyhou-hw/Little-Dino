/**
 * 屋内场景（ui/scenes/home.js）
 * 陪伴屏：按时段活动气泡 + 桌上行囊底条（ui-design §2④）。
 * 点小恐龙仅换一句呢喃——不可干预；旅行中恐龙缺席，点提示跳打包页看归期。
 */
import { fmtTime } from '../widgets.js';
import { getEnv, envClass, windowViewSvg } from '../env.js';
import { dinoSvg } from '../dino.js';
import { bubbleSvg } from '../bubble.js';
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
    <svg class="home-room ${envClass(env)}" viewBox="0 0 375 460" preserveAspectRatio="xMidYMax meet" role="img" aria-label="屋内">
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
        ${bubbleSvg(210, 272, awaySay)}
      </g>` : `
      <g class="dino-spot" role="button" aria-label="小恐龙">
        <ellipse cx="210" cy="372" rx="32" ry="6" fill="#000" opacity=".08"/>
        <g class="dino" transform="translate(210,370)">
          ${dinoSvg({ asleep })}
        </g>
        ${bubbleSvg(210, 272, say[1])}
      </g>`}
      <!-- 宽屏外延装饰：画在 viewBox 之外（x<0 / x>375），桌面端 svg 铺满
           内容区时延伸进两侧留白与主景连成整幅；手机端元素盒即 viewBox
           （flex 拉出的侧留白由 scenes.css 小屏隐藏兜底），零影响 -->
      <g class="wide-ext" aria-hidden="true">
        <!-- 地板缝向两侧延伸，拼成整片地板 -->
        <g stroke="var(--ill-floor-d)" stroke-width="2" opacity=".5">
          <path d="M-260 396H0 M375 396H640"/>
          <path d="M-260 416H0 M375 416H640"/>
          <path d="M-260 436H0 M375 436H640"/>
        </g>
        <!-- 左墙：相框与挂钟 -->
        <g transform="translate(-140,158)">
          <rect x="-33" y="-25" width="66" height="50" rx="6" fill="var(--ill-wood)"/>
          <rect x="-27" y="-19" width="54" height="38" fill="var(--ill-window)"/>
          <circle cx="15" cy="-11" r="7" fill="var(--ill-sun)"/>
          <path d="M-27 19 L-27 8 Q-12 -6 2 4 Q16 12 27 0 L27 19 Z" fill="var(--ill-fern)"/>
        </g>
        <g transform="translate(-58,120)">
          <circle r="15" fill="var(--ill-window)"/>
          <circle r="15" fill="none" stroke="var(--ill-wood)" stroke-width="5"/>
          <path d="M0 0 L0 -8 M0 0 L6 3" stroke="var(--ill-wood-d)" stroke-width="2" stroke-linecap="round" fill="none"/>
        </g>
        <!-- 左地板：盆栽与拖鞋 -->
        <g transform="translate(-66,410)">
          <ellipse cy="31" rx="17" ry="4" fill="#000" opacity=".08"/>
          <path d="M-13 8 L13 8 L10 29 L-10 29 Z" fill="var(--ill-roof)"/>
          <rect x="-15" y="3" width="30" height="7" rx="2" fill="var(--ill-roof-d)"/>
          <g fill="var(--ill-fern)">
            <ellipse cx="-10" cy="-8" rx="9" ry="14" transform="rotate(-24 -10 -8)"/>
            <ellipse cx="10" cy="-8" rx="9" ry="14" transform="rotate(24 10 -8)"/>
            <ellipse cy="-13" rx="8" ry="15"/>
          </g>
          <ellipse cy="-13" rx="6" ry="4" fill="var(--ill-clover)" opacity=".6"/>
        </g>
        <g transform="translate(-150,438)">
          <ellipse cy="6" rx="17" ry="5" fill="#000" opacity=".07"/>
          <rect x="-16" y="-4" width="15" height="9" rx="4" fill="var(--ill-roof)"/>
          <rect x="1" y="-4" width="15" height="9" rx="4" fill="var(--ill-roof)"/>
          <ellipse cx="-8.5" cy="-4.5" rx="5.5" ry="2.6" fill="var(--ill-roof-d)"/>
          <ellipse cx="8.5" cy="-4.5" rx="5.5" ry="2.6" fill="var(--ill-roof-d)"/>
        </g>
        <!-- 右墙：小书架 -->
        <g transform="translate(424,168)">
          <rect x="-38" y="-2" width="76" height="8" rx="3" fill="var(--ill-wood)"/>
          <rect x="-30" y="-30" width="10" height="28" rx="2" fill="var(--ill-roof)"/>
          <rect x="-18" y="-26" width="9" height="24" rx="2" fill="var(--ill-wheat)"/>
          <rect x="-7" y="-32" width="11" height="30" rx="2" fill="var(--ill-fern)"/>
          <rect x="7" y="-24" width="9" height="22" rx="2" fill="var(--ill-window)"/>
          <rect x="19" y="-28" width="10" height="26" rx="2" fill="var(--ill-mailbox)"/>
        </g>
        <!-- 右地板：皮球与盆栽 -->
        <g transform="translate(452,430)">
          <ellipse cy="14" rx="14" ry="3.5" fill="#000" opacity=".08"/>
          <circle r="13" fill="var(--ill-mailbox)"/>
          <path d="M-13 0 A13 13 0 0 1 13 0 Z" fill="var(--ill-window)" opacity=".85"/>
          <path d="M-13 0 H13" stroke="var(--ill-roof-d)" stroke-width="2"/>
        </g>
        <g transform="translate(556,404)">
          <ellipse cy="34" rx="15" ry="4" fill="#000" opacity=".08"/>
          <path d="M-12 6 L12 6 L9 31 L-9 31 Z" fill="var(--ill-roof)"/>
          <rect x="-14" y="1" width="28" height="7" rx="2" fill="var(--ill-roof-d)"/>
          <g fill="var(--ill-fern)">
            <ellipse cx="-9" cy="-10" rx="8" ry="13" transform="rotate(-22 -9 -10)"/>
            <ellipse cx="9" cy="-10" rx="8" ry="13" transform="rotate(22 9 -10)"/>
            <ellipse cy="-15" rx="7" ry="14"/>
          </g>
        </g>
      </g>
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

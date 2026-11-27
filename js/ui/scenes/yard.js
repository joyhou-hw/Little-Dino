/**
 * 庭院场景（ui/scenes/yard.js）
 * 每日常驻屏：收草 / 挖沙坑 / 邮箱(占位) / 居家小恐龙 / 打包入口。
 * 一屏内完成全部日常操作，无滚动（ui-design §2①）。
 */
import { fmtTime } from '../widgets.js';
/** 20 株三叶草的固定坐标（避开小径/小屋/沙坑/邮箱） */
const CLOVER_SPOTS = [
  [28, 352], [66, 370], [30, 412], [58, 392], [150, 362],
  [185, 350], [215, 372], [322, 372], [350, 352], [332, 432],
  [120, 425], [205, 450], [218, 478], [35, 468], [180, 525],
  [245, 515], [290, 508], [335, 520], [255, 430], [22, 518],
];

const NAGS = [
  '今天想去哪儿玩呢…', '远方的风是什么味道？', '收拾收拾就出发！',
  '门前的小路通向远方。', '三叶草又长出来啦。', '背上小行囊，天下我都闯。',
];

let nagIdx = 0;

export function renderYard(el, state, actions, now = Date.now()) {
  el.innerHTML = `
  <div class="yard-wrap">
    <svg class="yard" viewBox="0 0 375 560" role="img" aria-label="庭院">
      <!-- 天空与远景 -->
      <rect width="375" height="560" fill="var(--ill-sky)"/>
      <circle cx="322" cy="66" r="26" fill="var(--ill-sun)"/>
      <g fill="#ffffff" opacity=".9">
        <ellipse cx="70" cy="86" rx="30" ry="13"/><ellipse cx="92" cy="80" rx="18" ry="10"/>
        <ellipse cx="236" cy="128" rx="24" ry="11"/>
      </g>
      <path d="M0 330 Q60 268 130 322 T300 316 T375 300 L375 340 L0 340 Z" fill="var(--ill-hill)"/>
      <rect y="320" width="375" height="240" fill="var(--ill-ground)"/>

      <!-- 蕨类（侏罗纪氛围） -->
      <g class="fern">
        <path d="M20 316 Q14 260 2 244 Q22 258 26 286 Q30 250 44 236 Q34 262 34 316 Z" fill="var(--ill-fern)"/>
        <path d="M46 318 Q46 282 38 270 Q54 284 52 318 Z" fill="var(--ill-fern)" opacity=".85"/>
      </g>

      <!-- 小屋 -->
      <g class="house">
        <rect x="108" y="176" width="16" height="30" rx="3" fill="var(--ill-roof-d)"/>
        <rect x="30" y="236" width="100" height="80" rx="6" fill="var(--ill-wood)"/>
        <path d="M18 240 L80 168 L142 240 Z" fill="var(--ill-roof)"/>
        <rect x="62" y="266" width="32" height="50" rx="10" fill="var(--ill-wood-d)"/>
        <circle cx="86" cy="292" r="2.5" fill="var(--ill-brass)"/>
        <rect x="38" y="252" width="22" height="20" rx="4" fill="var(--ill-window)"/>
        <path d="M49 252v20 M38 262h22" stroke="var(--ill-wood-d)" stroke-width="2"/>
      </g>

      <!-- 小径 -->
      <path d="M90 340 L240 560 L330 560 L150 340 Z" fill="var(--ill-path)" opacity=".92"/>
      <g fill="var(--ill-path-d)" opacity=".5">
        <ellipse cx="120" cy="390" rx="4" ry="2.5"/><ellipse cx="150" cy="440" rx="5" ry="3"/>
        <ellipse cx="185" cy="492" rx="4" ry="2.5"/><ellipse cx="215" cy="530" rx="5" ry="3"/>
      </g>

      <!-- 邮箱 -->
      <g class="mailbox" role="button" aria-label="邮箱">
        <rect x="286" y="352" width="10" height="62" rx="4" fill="var(--ill-wood-d)"/>
        <rect x="262" y="326" width="46" height="30" rx="7" fill="var(--ill-mailbox)"/>
        <path d="M258 328 Q285 312 312 328 Z" fill="var(--ill-roof-d)"/>
        <rect x="306" y="330" width="6" height="16" rx="2" fill="var(--ill-flag)"/>
        <!-- 归家信件红点（脉冲动画 = 白名单#1，见 scenes.css .mail-badge） -->
        ${state.mail ? `
        <g class="mail-badge" aria-label="${state.mail.cards.length} 封新来信">
          <circle cx="260" cy="326" r="8" fill="var(--brand)"/>
          ${state.mail.cards.length
            ? `<text x="260" y="330" text-anchor="middle" font-size="11" fill="#fff" font-weight="700">${Math.min(9, state.mail.cards.length)}</text>`
            : ''}
        </g>` : ''}
      </g>

      <!-- 打包行囊（入口道具） -->
      <g class="bag-prop" role="button" aria-label="打包行李">
        <ellipse cx="205" cy="332" rx="20" ry="5" fill="#000" opacity=".08"/>
        <rect x="187" y="302" width="36" height="30" rx="10" fill="var(--ill-wood)"/>
        <path d="M197 302 q8-10 16 0" fill="none" stroke="var(--ill-wood-d)" stroke-width="4" stroke-linecap="round"/>
        <rect x="198" y="312" width="14" height="9" rx="3" fill="var(--ill-brass)"/>
      </g>

      <!-- 沙坑（每日一次） -->
      <g class="sandpit ${state.pit.lastDigDay ? 'dug' : ''}" role="button" aria-label="沙坑">
        <ellipse cx="100" cy="500" rx="60" ry="34" fill="var(--ill-sand)"/>
        <ellipse cx="100" cy="500" rx="60" ry="34" fill="none" stroke="var(--ill-sand-d)" stroke-width="3"/>
        <g fill="var(--ill-stone)">
          <circle cx="48" cy="512" r="5"/><circle cx="152" cy="508" r="6"/>
          <circle cx="70" cy="530" r="4"/><circle cx="130" cy="528" r="5"/>
        </g>
        <g class="shovel">
          <rect x="162" y="478" width="5" height="34" rx="2" fill="var(--ill-wood-d)" transform="rotate(18 164 495)"/>
          <path d="M158 508 q8 12 14 0 l-2 8 q-6 4 -10 -2 Z" fill="var(--ill-brass)" transform="rotate(18 164 495)"/>
        </g>
      </g>

      <!-- 三叶草田（20 槽） -->
      <g class="clover-field">${CLOVER_SPOTS.map((p, i) => cloverSvg(i, p, state.clovers[i], now)).join('')}</g>

      <!-- 居家小恐龙（旅行中暂时离家：脚印 + 旅行中气泡） -->
      ${state.trip ? `
      <g class="dino-spot away" role="button" aria-label="小恐龙旅行中">
        <ellipse cx="146" cy="338" rx="30" ry="6" fill="#000" opacity=".05"/>
        <g class="footprints" fill="var(--ill-path-d)" opacity=".55">
          <ellipse cx="112" cy="330" rx="4" ry="2.5"/><ellipse cx="104" cy="318" rx="4" ry="2.5"/>
          <ellipse cx="118" cy="306" rx="4" ry="2.5"/><ellipse cx="108" cy="294" rx="4" ry="2.5"/>
        </g>
        ${bubbleSvg(146, 242, `旅行中，${fmtTime(state.trip.returnAt)} 左右回来`)}
      </g>` : `
      <g class="dino-spot" role="button" aria-label="小恐龙">
        <ellipse cx="146" cy="338" rx="34" ry="7" fill="#000" opacity=".08"/>
        <g class="dino" transform="translate(146,336)">
          ${state.longGone ? sunglassSvg() : ''}
          <path d="M-40 -6 Q-58 -18 -50 -36 Q-46 -20 -30 -14 Z" fill="var(--ill-dino-d)"/>
          <path d="M-16 -32 l5 -9 5 9 z M-6 -36 l5 -9 5 9 z M4 -38 l5 -9 5 9 z" fill="var(--ill-dino-d)"/>
          <ellipse cx="0" cy="-12" rx="26" ry="21" fill="var(--ill-dino)"/>
          <ellipse cx="4" cy="-6" rx="14" ry="12" fill="var(--ill-dino-belly)"/>
          <rect x="-17" y="6" width="11" height="11" rx="5" fill="var(--ill-dino-d)"/>
          <rect x="5" y="6" width="11" height="11" rx="5" fill="var(--ill-dino-d)"/>
          <circle cx="18" cy="-42" r="17" fill="var(--ill-dino)"/>
          <circle cx="24" cy="-46" r="4.6" fill="#fff"/>
          <circle cx="25" cy="-46" r="2.1" fill="var(--text)"/>
          <ellipse cx="29" cy="-38" rx="3" ry="2" fill="var(--ill-blush)" opacity=".8"/>
          <path d="M27 -36 q4 3 8 0" stroke="var(--text)" fill="none" stroke-width="1.6" stroke-linecap="round"/>
        </g>
        ${bubbleSvg(146, 242, bubbleText(now))}
      </g>`}
    </svg>
  </div>`;

  bind(el, state, actions, now);
}

/* ---------------- 子绘制 ---------------- */

function cloverSvg(i, [x, y], slot, now) {
  const ready = slot && slot.readyAt <= now;
  return `<g class="clover ${ready ? 'ready' : 'growing'}" data-i="${i}"
      transform="translate(${x},${y})" role="button" aria-label="${ready ? '可收割的三叶草' : '生长中'}">
    <circle r="24" fill="transparent"/>
    <g class="plant" transform="scale(${ready ? 1 : 0.55})">
      <path d="M0 16 V2" stroke="var(--ill-clover-d)" stroke-width="3" stroke-linecap="round"/>
      <path d="M0 0 C-9 -2 -12 -10 -8 -14 C-4 -17 -1 -13 0 -8 C1 -13 4 -17 8 -14 C12 -10 9 -2 0 0 Z" fill="var(--ill-clover)"/>
    </g>
  </g>`;
}

function sunglassSvg() {
  return `<g class="sunglass">
    <rect x="8" y="-52" width="18" height="8" rx="3" fill="var(--text)"/>
    <rect x="26" y="-52" width="18" height="8" rx="3" fill="var(--text)"/>
    <path d="M26 -48 h-4" stroke="var(--text)" stroke-width="2.4"/>
  </g>`;
}

function bubbleSvg(x, y, text) {
  const w = Math.max(86, text.length * 13 + 22);
  return `<g class="bubble" transform="translate(${x}, ${y})">
    <rect x="${-w / 2}" y="-40" width="${w}" height="32" rx="14" fill="var(--surface)" stroke="var(--border)"/>
    <path d="M-6 -8 L0 2 L6 -8 Z" fill="var(--surface)"/>
    <text y="-19" text-anchor="middle" class="bubble-text">${text}</text>
  </g>`;
}

function bubbleText(now) {
  const h = new Date(now).getHours();
  if (h >= 6 && h < 11) return '刚浇过门前的三叶草';
  if (h < 14) return '晒着太阳打瞌睡…';
  if (h < 18) return '望着远处发呆';
  if (h < 22) return '在数傍晚的星星';
  return 'Zzz…（睡着了）';
}

/* ---------------- 交互绑定 ---------------- */

function bind(el, state, actions, now) {
  // 收草
  el.querySelectorAll('.clover').forEach((g) => {
    g.addEventListener('click', () => {
      const i = +g.dataset.i;
      const r = actions.harvest(i);
      if (r) popRing(g);
    });
  });
  // 沙坑
  const pit = el.querySelector('.sandpit');
  pit?.addEventListener('click', () => {
    const r = actions.dig();
    if (r?.ok) pit.classList.add('dug');
  });
  // 邮箱（M1 占位）
  el.querySelector('.mailbox')?.addEventListener('click', actions.touchMailbox);
  // 打包入口
  el.querySelector('.bag-prop')?.addEventListener('click', actions.openLuggage);
  // 点小恐龙 → 旅行中跳转打包页查看归期；在家则换一句呢喃
  el.querySelector('.dino-spot')?.addEventListener('click', () => {
    if (state.trip) {
      actions.openLuggage();
      return;
    }
    nagIdx = (nagIdx + 1 + Math.floor(Math.random() * 2)) % NAGS.length;
    const t = el.querySelector('.bubble-text');
    if (t) t.textContent = NAGS[nagIdx];
  });
}

/** 收获圈：操作反馈，600ms 自动消失 */
function popRing(g) {
  const ns = 'http://www.w3.org/2000/svg';
  const c = document.createElementNS(ns, 'circle');
  c.setAttribute('r', '10');
  c.setAttribute('class', 'pop-ring');
  g.appendChild(c);
  c.addEventListener('animationend', () => c.remove());
}

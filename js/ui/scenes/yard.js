/**
 * 庭院场景（ui/scenes/yard.js）
 * 每日常驻屏：收粮食（三叶草/麦子/西红柿/胡萝卜多品种） / 摇苹果树 / 挖沙坑 /
 * 邮箱 / 居家小恐龙（随机位置·随时段状态） / 打包入口。
 * 天空走 env.js（时段 × 天气，与屋内窗外同源）；一屏无滚动（ui-design §2①）。
 */
import { fmtTime } from '../widgets.js';
import { hashSeed } from '../../core/rng.js';
import { dayKey, TREE_SPAN_MS, treeTotal } from '../../core/engine.js';
import { getEnv, envClass, yardSkySvg } from '../env.js';
import { dinoSvg } from '../dino.js';
import { bubbleSvg } from '../bubble.js';
import { sfx } from '../sfx.js';

/** 20 株粮食的固定坐标（避开小径/小屋/沙坑/邮箱/苹果树） */
const CLOVER_SPOTS = [
  [28, 352], [66, 370], [30, 412], [58, 392], [150, 362],
  [185, 350], [215, 372], [322, 372], [350, 352], [332, 432],
  [120, 425], [205, 450], [218, 478], [35, 468], [180, 525],
  [245, 515], [290, 508], [335, 520], [255, 430], [22, 518],
];

/** 视觉品种（数值仍统一入 purse“粮食”） */
const CROPS = [
  { id: 'clover', name: '三叶草' },
  { id: 'wheat', name: '麦子' },
  { id: 'tomato', name: '西红柿' },
  { id: 'carrot', name: '胡萝卜' },
];

/** 小恐龙的候选位置（当天同时段稳定，按时段轮换） */
const DINO_SPOTS = [
  { x: 146, y: 336, where: '门前' },
  { x: 238, y: 300, where: '小屋旁' },
  { x: 296, y: 448, where: '沙坑边' },
  { x: 60, y: 452, where: '西边草地上' },
];

const NAGS = [
  '今天想去哪儿玩呢…', '远方的风是什么味道？', '收拾收拾就出发！',
  '门前的小路通向远方。', '粮食又长出来啦。', '背上小行囊，天下我都闯。',
];

const SLEEP_NAGS = [
  '（说梦话）苹果…大苹果…', '（翻身）唔…再睡五分钟…', '（梦话）下一站…去海边…',
];

/** 飞舞收获物的小图（26×26） */
const FLIERS = {
  clover: '<svg viewBox="0 0 26 26"><path d="M13 23 V11" stroke="var(--ill-clover-d)" stroke-width="2.5" stroke-linecap="round"/><path d="M13 11 C5 9 3 2 7 0 C11 -2 13 1 13 5 C13 1 15 -2 19 0 C23 2 21 9 13 11Z" fill="var(--ill-clover)"/></svg>',
  wheat: '<svg viewBox="0 0 26 26"><path d="M13 24 V8" stroke="var(--ill-wheat-d)" stroke-width="2" stroke-linecap="round"/><ellipse cx="13" cy="8" rx="4" ry="7" fill="var(--ill-wheat)"/><path d="M13 1 v4 M10 3 l2 3 M16 3 l-2 3" stroke="var(--ill-wheat-d)" stroke-width="1.4" stroke-linecap="round"/></svg>',
  tomato: '<svg viewBox="0 0 26 26"><circle cx="13" cy="15" r="8" fill="var(--ill-tomato)"/><path d="M13 7 l-3 -3 M13 7 l3 -3 M13 7 v-4" stroke="var(--ill-clover-d)" stroke-width="1.6" stroke-linecap="round"/></svg>',
  carrot: '<svg viewBox="0 0 26 26"><path d="M13 24 l-4 -12 q4 -6 8 0 Z" fill="var(--ill-carrot)"/><path d="M13 10 l-4 -5 M13 10 l0 -6 M13 10 l4 -5" stroke="var(--ill-clover-d)" stroke-width="1.6" stroke-linecap="round"/></svg>',
  apple: '<svg viewBox="0 0 26 26"><circle cx="13" cy="15" r="8" fill="var(--ill-apple)"/><path d="M13 7 q1 -4 4 -4" stroke="var(--ill-trunk)" stroke-width="1.8" fill="none" stroke-linecap="round"/><ellipse cx="17" cy="5" rx="4" ry="2.5" fill="var(--ill-clover)"/></svg>',
  fossil: '<svg viewBox="0 0 26 26"><path d="M3 14 q10 -16 20 0 q-6 9 -20 0 Z" fill="var(--ill-fossil)"/><path d="M7 13 q6 -8 12 0" stroke="var(--ill-fossil-d)" stroke-width="1.5" fill="none"/></svg>',
};

let nagIdx = 0;

const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function renderYard(el, state, actions, now = Date.now()) {
  const env = getEnv(now, state.saveId);
  const dinoSpot = state.trip
    ? null
    : DINO_SPOTS[hashSeed(`${state.saveId}|dino|${dayKey(now)}|${env.phase}`) % DINO_SPOTS.length];
  const asleep = env.phase === 'night';
  el.innerHTML = `
  <div class="yard-wrap">
    <svg class="yard ${envClass(env)}" viewBox="0 0 375 560" role="img" aria-label="庭院">
      <!-- 天空与远景（时段 × 天气，与屋内窗外同源） -->
      <rect width="375" height="560" fill="var(--ill-sky)"/>
      ${yardSkySvg(env)}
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

      <!-- 苹果树（摇一摇收粮食） -->
      <g class="tree-spot" transform="translate(322,302)">
        ${treeSvg(state, now)}
      </g>

      <!-- 沙坑（每日一次，挖出化石碎片） -->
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

      <!-- 粮食田（20 槽 · 多品种 · 小苗/开花/成熟三阶段） -->
      <g class="clover-field">${CLOVER_SPOTS.map((p, i) => cropSvg(state.saveId, i, p, state.clovers[i], now)).join('')}</g>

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
        <ellipse cx="${dinoSpot.x}" cy="${dinoSpot.y + 2}" rx="34" ry="7" fill="#000" opacity=".08"/>
        <g class="dino" transform="translate(${dinoSpot.x},${dinoSpot.y})">
          ${state.longGone && !asleep ? sunglassSvg() : ''}
          ${dinoSvg({ asleep })}
        </g>
        ${bubbleSvg(dinoSpot.x, dinoSpot.y - 94, bubbleText(now, dinoSpot.where))}
      </g>`}
      <!-- 宽屏外延装饰：画在 viewBox 之外（x<0 / x>375），桌面端 svg 元素
           铺满内容区时延伸进两侧留白与主景连成整幅；手机端元素盒即
           viewBox，超出部分自动裁掉，零影响 -->
      <g class="wide-ext" aria-hidden="true">
        <!-- 左侧远山：沿 y=320 地平线收口，与主景山体同色相连 -->
        <path d="M-250 320 Q-198 250 -142 290 Q-96 260 -48 302 Q-24 314 0 320 Z" fill="var(--ill-hill)"/>
        <path d="M-140 320 Q-84 282 -30 314 Z" fill="var(--ill-fern)" opacity=".4"/>
        <!-- 右侧远山：起点 (375,300) 正好接上主景山脊 -->
        <path d="M375 300 Q428 254 484 278 Q540 244 588 296 Q612 314 635 320 L375 320 Z" fill="var(--ill-hill)"/>
        <path d="M470 320 Q520 288 566 312 Z" fill="var(--ill-fern)" opacity=".4"/>
        <!-- 侧边云（时段联动色见 scenes.css） -->
        <g class="cloud" fill="var(--ill-cloud)">
          <ellipse cx="-206" cy="112" rx="27" ry="11"/><ellipse cx="-188" cy="104" rx="17" ry="8"/>
          <ellipse cx="-96" cy="164" rx="21" ry="9"/><ellipse cx="-82" cy="157" rx="13" ry="7"/>
          <ellipse cx="440" cy="92" rx="26" ry="11"/><ellipse cx="458" cy="84" rx="16" ry="8"/>
          <ellipse cx="556" cy="150" rx="20" ry="9"/><ellipse cx="568" cy="143" rx="12" ry="7"/>
        </g>
        <!-- 左侧草地小景：灌木 / 花 / 石头 / 草叶 -->
        <g transform="translate(-196,378)"><ellipse rx="21" ry="12" fill="var(--ill-leaf)"/><ellipse cx="-11" cy="-6" rx="13" ry="9" fill="var(--ill-leaf)"/><ellipse cx="10" cy="-7" rx="12" ry="9" fill="var(--ill-clover)" opacity=".55"/></g>
        <g transform="translate(-84,432)"><path d="M0 8 V-6" stroke="var(--ill-clover-d)" stroke-width="2.2" stroke-linecap="round"/><g fill="#fff"><circle cx="-4" cy="-9" r="2.6"/><circle cx="4" cy="-9" r="2.6"/><circle cx="0" cy="-13" r="2.8"/><circle cx="0" cy="-6" r="2" fill="var(--ill-wheat)"/></g></g>
        <g transform="translate(-42,486)"><path d="M0 8 V-6" stroke="var(--ill-clover-d)" stroke-width="2.2" stroke-linecap="round"/><g fill="var(--ill-tomato)"><circle cx="-4" cy="-9" r="2.6"/><circle cx="4" cy="-9" r="2.6"/><circle cx="0" cy="-13" r="2.8"/></g></g>
        <ellipse cx="-148" cy="486" rx="9" ry="5.5" fill="var(--ill-stone)"/>
        <ellipse cx="-230" cy="440" rx="7" ry="4.5" fill="var(--ill-stone)" opacity=".8"/>
        <g stroke="var(--ill-clover-d)" stroke-width="2" stroke-linecap="round" opacity=".7">
          <path d="M-124 470 v-8 M-120 470 l-4 -7 M-128 470 l4 -7"/>
          <path d="M-60 530 v-9 M-55 530 l-5 -8 M-65 530 l5 -8"/>
        </g>
        <!-- 右侧草地小景 -->
        <g transform="translate(560,372)"><ellipse rx="22" ry="12" fill="var(--ill-leaf)"/><ellipse cx="12" cy="-6" rx="13" ry="9" fill="var(--ill-leaf)"/><ellipse cx="-10" cy="-7" rx="12" ry="9" fill="var(--ill-clover)" opacity=".55"/></g>
        <g transform="translate(462,436)"><path d="M0 8 V-6" stroke="var(--ill-clover-d)" stroke-width="2.2" stroke-linecap="round"/><g fill="#fff"><circle cx="-4" cy="-9" r="2.6"/><circle cx="4" cy="-9" r="2.6"/><circle cx="0" cy="-13" r="2.8"/><circle cx="0" cy="-6" r="2" fill="var(--ill-wheat)"/></g></g>
        <g transform="translate(610,478)"><path d="M0 8 V-6" stroke="var(--ill-clover-d)" stroke-width="2.2" stroke-linecap="round"/><g fill="var(--ill-tomato)"><circle cx="-4" cy="-9" r="2.6"/><circle cx="4" cy="-9" r="2.6"/><circle cx="0" cy="-13" r="2.8"/></g></g>
        <ellipse cx="500" cy="500" rx="10" ry="6" fill="var(--ill-stone)"/>
        <g stroke="var(--ill-clover-d)" stroke-width="2" stroke-linecap="round" opacity=".7">
          <path d="M432 460 v-8 M436 460 l4 -7 M428 460 l-4 -7"/>
          <path d="M524 522 v-9 M529 522 l5 -8 M519 522 l-5 -8"/>
        </g>
      </g>
    </svg>
  </div>`;

  bind(el, state, actions, now);
}

/* ---------------- 子绘制 ---------------- */

/** 品种：每茬由 (saveId, 槽位, readyAt) 确定性决定，收一茬换一茬 */
function cropOf(saveId, i, readyAt) {
  return CROPS[hashSeed(`${saveId}|crop${i}|${readyAt}`) % CROPS.length];
}

function cropSvg(saveId, i, [x, y], slot, now) {
  const ready = slot && slot.readyAt <= now;
  const kind = cropOf(saveId, i, slot.readyAt);
  const stage = ready ? 'ripe' : (now >= slot.readyAt - 10 * 60_000 ? 'bloom' : 'sprout');
  return `<g class="clover ${ready ? 'ready' : 'growing'}" data-i="${i}" data-kind="${kind.id}"
      transform="translate(${x},${y})" role="button" aria-label="${ready ? `可收割的${kind.name}` : `${kind.name}生长中`}">
    <circle r="24" fill="transparent"/>
    <g class="plant" transform="scale(${ready ? 1 : 0.55})">${cropArt(kind.id, stage)}</g>
  </g>`;
}

/** 生长阶段：sprout 小苗 → bloom 开花（临熟 10 分钟）→ ripe 成熟 */
function cropArt(kind, stage) {
  const stem = '<path d="M0 16 V2" stroke="var(--ill-clover-d)" stroke-width="3" stroke-linecap="round"/>';
  if (stage === 'sprout') {
    return `${stem}<path d="M0 4 C-6 2 -8 -3 -5 -5 C-2 -6 0 -3 0 0 C1 -3 3 -6 6 -5 C8 -3 6 2 0 4 Z" fill="var(--ill-clover)"/>`;
  }
  switch (kind) {
    case 'wheat': {
      const grain = stage === 'ripe'
        ? { fill: 'var(--ill-wheat)', stroke: 'var(--ill-wheat-d)' }
        : { fill: 'var(--ill-clover)', stroke: 'var(--ill-clover-d)' };
      const s = 1;
      return `
        <g stroke="var(--ill-clover-d)" stroke-width="2.4" stroke-linecap="round">
          <path d="M-7 16 V0"/><path d="M0 16 V-4"/><path d="M7 16 V0"/>
        </g>
        <g fill="${grain.fill}">
          <ellipse cx="-7" cy="-6" rx="3.8" ry="6"/><ellipse cx="0" cy="-11" rx="4.2" ry="6.5"/><ellipse cx="7" cy="-6" rx="3.8" ry="6"/>
        </g>
        <g stroke="${grain.stroke}" stroke-width="1.2" stroke-linecap="round" opacity=".8">
          <path d="M-7 -12 v4 M-9 -10 l1 3 M-5 -10 l-1 3 M0 -17 v4 M-2 -15 l1 3 M2 -15 l-1 3 M7 -12 v4 M5 -10 l1 3 M9 -10 l-1 3"/>
        </g>`;
    }
    case 'tomato': {
      if (stage === 'bloom') {
        return `${stem}<path d="M0 0 C-9 -2 -12 -10 -8 -14 C-4 -17 -1 -13 0 -8 C1 -13 4 -17 8 -14 C12 -10 9 -2 0 0 Z" fill="var(--ill-clover)"/>
          <g fill="var(--ill-wheat)"><circle cx="-3" cy="-18" r="2.2"/><circle cx="3" cy="-18" r="2.2"/><circle cx="0" cy="-21" r="2.2"/><circle cx="0" cy="-15" r="1.8" fill="var(--ill-tomato)"/></g>`;
      }
      return `${stem}<path d="M0 0 C-9 -2 -12 -10 -8 -14 C-4 -17 -1 -13 0 -8 C1 -13 4 -17 8 -14 C12 -10 9 -2 0 0 Z" fill="var(--ill-clover)"/>
        <g fill="var(--ill-tomato)"><circle cx="-6" cy="-2" r="5.5"/><circle cx="6" cy="3" r="5.5"/></g>
        <g fill="var(--ill-clover-d)"><path d="M-6 -7 l2 -3 M-6 -7 l-2 -3 M6 -2 l2 -3 M6 -2 l-2 -3" stroke="var(--ill-clover-d)" stroke-width="1.4"/></g>`;
    }
    case 'carrot': {
      if (stage === 'bloom') {
        return `<g stroke="var(--ill-clover-d)" stroke-width="2.2" stroke-linecap="round">
          <path d="M0 16 V0 M0 0 l-6 -8 M0 0 l6 -8"/>
        </g>
        <g fill="#fff"><circle cx="-7" cy="-10" r="2.4"/><circle cx="7" cy="-10" r="2.4"/><circle cx="0" cy="-14" r="2.6"/></g>`;
      }
      return `<path d="M-7 16 q7 -20 14 0 q-7 8 -14 0 Z" fill="var(--ill-carrot)"/>
        <g stroke="var(--ill-clover-d)" stroke-width="2.2" stroke-linecap="round">
          <path d="M0 0 l-7 -9 M0 0 l0 -11 M0 0 l7 -9"/>
        </g>`;
    }
    default: { // clover
      const leaf = '<path d="M0 0 C-9 -2 -12 -10 -8 -14 C-4 -17 -1 -13 0 -8 C1 -13 4 -17 8 -14 C12 -10 9 -2 0 0 Z" fill="var(--ill-clover)"/>';
      if (stage === 'bloom') {
        return `${stem}${leaf}<g fill="#fff"><circle cx="-4" cy="-18" r="2.2"/><circle cx="4" cy="-18" r="2.2"/><circle cx="0" cy="-21" r="2.4"/><circle cx="0" cy="-15" r="1.6" fill="var(--ill-wheat)"/></g>`;
      }
      return `${stem}${leaf}`;
    }
  }
}

/** 苹果树：成长进度渐次挂果，熟透后红果满树，摇一摇全收 */
function treeSvg(state, now) {
  const t = state.tree;
  const ready = t && t.readyAt <= now;
  const total = t ? treeTotal(state.saveId, t.readyAt) : 0;
  const n = ready ? total : Math.round(clamp01(1 - (t.readyAt - now) / TREE_SPAN_MS) * total);
  const APPLE_POS = [[-28, -58], [-12, -84], [10, -70], [26, -50], [-4, -42]];
  const apples = APPLE_POS.slice(0, n)
    .map(([ax, ay]) => `<circle cx="${ax}" cy="${ay}" r="5.5" fill="${ready ? 'var(--ill-apple)' : 'var(--ill-apple-green)'}"/>`)
    .join('');
  return `<g class="apple-tree ${ready ? 'ready' : ''}" role="button" aria-label="苹果树${ready ? `（${n} 个熟苹果，摇一摇收获）` : ''}">
    <ellipse cy="2" rx="34" ry="7" fill="#000" opacity=".08"/>
    <path d="M-7 2 L-4 -46 L4 -46 L7 2 Z" fill="var(--ill-trunk)"/>
    <path d="M-4 -30 L-22 -46 M4 -30 L22 -44" stroke="var(--ill-trunk)" stroke-width="4" stroke-linecap="round" fill="none"/>
    <g fill="var(--ill-leaf)">
      <ellipse cx="0" cy="-62" rx="34" ry="26"/>
      <ellipse cx="-26" cy="-50" rx="22" ry="17"/>
      <ellipse cx="26" cy="-48" rx="22" ry="17"/>
    </g>
    <g fill="var(--ill-clover)" opacity=".4">
      <ellipse cx="-12" cy="-68" rx="12" ry="8"/><ellipse cx="18" cy="-62" rx="10" ry="7"/>
    </g>
    ${apples}
  </g>`;
}

function sunglassSvg() {
  return `<g class="sunglass">
    <rect x="8" y="-52" width="18" height="8" rx="3" fill="var(--text)"/>
    <rect x="26" y="-52" width="18" height="8" rx="3" fill="var(--text)"/>
    <path d="M26 -48 h-4" stroke="var(--text)" stroke-width="2.4"/>
  </g>`;
}

function bubbleText(now, where) {
  const h = new Date(now).getHours();
  if (h >= 6 && h < 11) return `在${where}伸了个大懒腰`;
  if (h < 14) return `在${where}晒太阳打盹…`;
  if (h < 18) return `在${where}望着远山发呆`;
  if (h < 22) return `在${where}数傍晚的星星`;
  return 'Zzz…（睡着了）';
}

/* ---------------- 交互绑定 ---------------- */

function bind(el, state, actions, now) {
  // 收粮：即时变回小苗 + 飞舞到状态栏“粮食”胶囊
  el.querySelectorAll('.clover').forEach((g) => {
    g.addEventListener('click', () => {
      const i = +g.dataset.i;
      const r = actions.harvest(i);
      if (!r) return;
      sfx('pick');
      popRing(g);
      regrow(g);
      flyGoods(g, 0, g.dataset.kind ?? 'clover', 1);
    });
  });
  // 沙坑：挖出化石碎片飞舞
  const pit = el.querySelector('.sandpit');
  pit?.addEventListener('click', () => {
    const r = actions.dig();
    if (r?.ok) {
      sfx('dig');
      pit.classList.add('dug');
      if (r.got > 0) flyGoods(pit, 1, 'fossil', r.got);
    }
  });
  // 苹果树：熟透时摇一摇，满树苹果飞进粮仓
  const tree = el.querySelector('.apple-tree');
  tree?.addEventListener('click', () => {
    const r = actions.shake();
    if (!r?.ok) return;
    sfx('shake');
    const spot = tree.closest('.tree-spot');
    spot.classList.remove('tree-shake');
    void spot.offsetWidth;
    spot.classList.add('tree-shake');
    flyGoods(spot, 0, 'apple', r.got);
    setTimeout(() => renderYard(el, state, actions, now), 550);
  });
  // 邮箱
  el.querySelector('.mailbox')?.addEventListener('click', actions.touchMailbox);
  // 打包入口
  el.querySelector('.bag-prop')?.addEventListener('click', actions.openLuggage);
  // 点小恐龙 → 旅行中跳转打包页查看归期；在家则换一句呢喃（夜里是梦话）
  el.querySelector('.dino-spot')?.addEventListener('click', () => {
    if (state.trip) {
      actions.openLuggage();
      return;
    }
    const pool = getEnv(now, state.saveId).phase === 'night' ? SLEEP_NAGS : NAGS;
    nagIdx = (nagIdx + 1 + Math.floor(Math.random() * 2)) % pool.length;
    const t = el.querySelector('.bubble-text');
    if (t) t.textContent = pool[nagIdx];
  });
}

/** 收割后立即在视觉上变回小苗（不必等整屏重渲染） */
function regrow(g) {
  g.classList.remove('ready');
  g.classList.add('growing');
  const plant = g.querySelector('.plant');
  if (plant) {
    plant.setAttribute('transform', 'scale(0.55)');
    plant.innerHTML = cropArt(g.dataset.kind, 'sprout');
  }
  g.setAttribute('aria-label', '生长中');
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

/** 收获飞舞：从场景元素飞向状态栏胶囊（capIdx 0=粮食 1=化石），落袋时胶囊弹跳 */
function flyGoods(fromEl, capIdx, kind, count = 1) {
  const cap = document.querySelector(capIdx === 1 ? '#status-bar .cap-fossils' : '#status-bar .cap-purse');
  if (!cap || !fromEl) return;
  const from = fromEl.getBoundingClientRect();
  const to = cap.getBoundingClientRect();
  for (let k = 0; k < count; k++) {
    const el = document.createElement('div');
    el.className = 'fly-goods';
    el.innerHTML = FLIERS[kind] ?? FLIERS.clover;
    el.style.setProperty('--x0', `${from.left + from.width / 2 - 13 + (Math.random() * 16 - 8)}px`);
    el.style.setProperty('--y0', `${from.top + from.height / 2 - 13 + (Math.random() * 16 - 8)}px`);
    el.style.setProperty('--x1', `${to.left + to.width / 2 - 13}px`);
    el.style.setProperty('--y1', `${to.top + to.height / 2 - 13}px`);
    el.style.animationDelay = `${k * 70}ms`;
    el.addEventListener('animationend', () => {
      el.remove();
      cap.classList.remove('bump');
      void cap.offsetWidth; // 重启动画
      cap.classList.add('bump');
    });
    document.body.appendChild(el);
  }
}

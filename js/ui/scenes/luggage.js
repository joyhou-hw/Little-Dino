/**
 * 打包行李场景（ui/scenes/luggage.js）
 * 5 个行李槽（点击循环切换，无弹窗）+ 世界概率条 + 出发按钮。
 * 旅行中：锁定槽位、显示预计归家时间。
 */
import { worldProbabilities } from '../../core/world.js';
import { souvenirChance } from '../../core/trip.js';
import { fmtTime } from '../widgets.js';
import { sfx } from '../sfx.js';

const SLOTS = [
  { key: 'bento', label: '便当' },
  { key: 'compass', label: '罗盘' },
  { key: 'protection', label: '防护' },
  { key: 'charm', label: '护符' },
  { key: 'free', label: '自由' },
];

export function renderLuggage(el, state, actions, now, ctx) {
  const worlds = ctx?.worlds ?? [];
  const itemsDb = ctx?.items ?? {};
  const trip = state.trip;
  const luggage = state.luggage ?? {};

  // 槽位当前有效装备（库存为 0 视为空）
  const equipped = {};
  for (const s of SLOTS) {
    const id = luggage[s.key];
    equipped[s.key] = id && (state.inventory[id] ?? 0) > 0 ? id : null;
  }

  const probs = worldProbabilities(worlds, luggage, itemsDb, state.unlocked ?? [], state.stamps ?? []);
  const top = probs.slice().sort((a, b) => b.p - a.p)[0];
  const topWorld = top ? worlds.find((w) => w.id === top.worldId) : null;
  const durTxt = topWorld ? `约 ${topWorld.duration.min}~${topWorld.duration.max} 小时` : '';
  const charmBonus = souvenirChance(luggage, itemsDb) - 0.5;

  el.innerHTML = `
  <div class="page luggage-page">
    <h2 class="page-title">打包行李</h2>
    ${trip ? `<p class="away-note">小恐龙旅行中 · 预计 ${fmtTime(trip.returnAt)} 归家</p>` : ''}
    <div class="slot-list">
      ${SLOTS.map((s) => {
        const id = equipped[s.key];
        const it = id ? itemsDb[id] : null;
        return `
        <button class="slot-row ${id ? 'filled' : ''}" data-slot="${s.key}"
          ${trip ? 'disabled' : ''} aria-label="切换${s.label}槽位装备">
          <span class="slot-label">${s.label}</span>
          <span class="slot-item">${it
            ? `${it.name}<em>×${state.inventory[id]}</em>`
            : '<i>空</i>'}</span>
          <svg class="slot-chev" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M9 6 l6 6 -6 6" fill="none" stroke="currentColor" stroke-width="2.4"
              stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>`;
      }).join('')}
    </div>
    <section class="world-probs">
      <h3 class="sec-title">世界概率</h3>
      ${probs.length ? `
      <div class="prob-bars">
        ${probs.map((p) => `
        <div class="prob-row">
          <span class="prob-name">${p.name}</span>
          <span class="prob-track"><span class="prob-fill" style="width:${Math.round(p.p * 100)}%"></span></span>
          <span class="prob-num">${Math.round(p.p * 100)}%</span>
        </div>`).join('')}
      </div>
      <div class="capsule-row">
        ${durTxt ? `<span class="capsule">${durTxt}</span>` : ''}
        ${charmBonus > 0 ? `<span class="capsule capsule-brand">特产概率 +${Math.round(charmBonus * 100)}%</span>` : ''}
        ${!equipped.bento && !trip ? `<span class="capsule">没带便当，只会在附近散步</span>` : ''}
      </div>` : `<p class="empty-hint">世界数据没有加载出来，旅行暂不可用。</p>`}
    </section>
    <div class="depart-area">
      <button class="depart-btn" ${trip || !worlds.length ? 'disabled' : ''}>
        ${trip ? `小恐龙旅行中…` : `出发！`}
      </button>
    </div>
  </div>`;

  el.querySelectorAll('.slot-row').forEach((b) =>
    b.addEventListener('click', () => {
      sfx('pack');
      actions.cycleSlot(b.dataset.slot);
    }));
  el.querySelector('.depart-btn')?.addEventListener('click', () => {
    sfx('depart');
    actions.depart();
  });
}

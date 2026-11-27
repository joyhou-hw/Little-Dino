/**
 * 收集图鉴场景（ui/scenes/collection.js）
 * 页签：[特产]（世界特产网格，未获得显示剪影"？"） [印章]（集齐世界特产点亮）。
 */
const PALETTE = ['#7cc47f', '#e5b54e', '#d9776b', '#7fb8d9', '#b07d4f', '#9d8fc9'];

/** 会话内页签（不进存档） */
let tab = 'souvenirs';

export function renderCollection(el, state, actions, now, ctx) {
  const worlds = ctx?.worlds ?? [];
  el.innerHTML = `
  <div class="page collection-page">
    <h2 class="page-title">收集图鉴</h2>
    <div class="tab-row" role="tablist">
      <button class="tab-btn ${tab === 'souvenirs' ? 'active' : ''}" data-tab="souvenirs">特产</button>
      <button class="tab-btn ${tab === 'stamps' ? 'active' : ''}" data-tab="stamps">印章</button>
    </div>
    ${tab === 'souvenirs' ? souvenirView(worlds, state) : stampView(worlds, state)}
  </div>`;

  el.querySelectorAll('.tab-btn').forEach((b) =>
    b.addEventListener('click', () => {
      tab = b.dataset.tab;
      renderCollection(el, state, actions, now, ctx);
    }));
}

/* ---------------- 特产页签 ---------------- */

function souvenirView(worlds, state) {
  if (!worlds.length) return `<p class="empty-hint">图鉴暂未开放。</p>`;
  return worlds.map((w) => {
    const ids = Object.keys(w.souvenirs ?? {});
    const got = ids.filter((id) => (state.souvenirs[id] ?? 0) > 0).length;
    return `
    <section class="coll-world">
      <h3 class="sec-title">${w.name}<em>${got}/${ids.length}</em></h3>
      <div class="souvenir-grid">
        ${ids.map((id, i) => souvenirCell(w.souvenirs[id], state.souvenirs[id] ?? 0, i)).join('')}
      </div>
    </section>`;
  }).join('');
}

function souvenirCell(meta, count, i) {
  const color = PALETTE[i % PALETTE.length];
  const got = count > 0;
  return `
  <div class="souvenir-cell ${got ? 'got' : ''}" title="${got ? meta.name : '尚未获得'}">
    <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
      <path d="M17 12 h14 l5 9 v13 a4 4 0 0 1 -4 4 h-16 a4 4 0 0 1 -4 -4 v-13 Z"
        fill="${got ? color : 'var(--surface-muted)'}"
        stroke="${got ? 'none' : 'var(--border)'}" stroke-dasharray="4 3"/>
      <path d="M24 12 c-4 -3 -3 -7 0 -8 c3 1 4 5 0 8"
        fill="${got ? color : 'var(--border)'}"/>
      <path d="M17 22 q7 -4 14 0" stroke="${got ? 'rgba(255,255,255,.85)' : 'var(--border)'}"
        stroke-width="2.4" fill="none" stroke-linecap="round"/>
      ${got ? `<circle cx="24" cy="31" r="6.5" fill="rgba(255,255,255,.55)"/>` : ''}
    </svg>
    <span class="souv-name">${got ? meta.name : '？？？'}</span>
    ${count > 1 ? `<span class="souv-count">×${count}</span>` : ''}
  </div>`;
}

/* ---------------- 印章页签 ---------------- */

function stampView(worlds, state) {
  if (!worlds.length) return `<p class="empty-hint">图鉴暂未开放。</p>`;
  return `
  <div class="stamp-grid">
    ${worlds.map((w) => {
      const lit = state.stamps.includes(w.id);
      const ink = '#b8564c';
      const FONT = `'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif`;
      return `
      <div class="stamp-cell ${lit ? 'lit' : ''}"
        title="${lit ? `${w.name} · 已集齐特产` : '集齐该世界全部特产后点亮'}">
        <svg viewBox="0 0 96 96" width="86" height="86" aria-hidden="true">
          ${lit ? `
          <circle cx="48" cy="48" r="40" fill="none" stroke="${ink}" stroke-width="3"/>
          <circle cx="48" cy="48" r="33" fill="none" stroke="${ink}" stroke-width="1.6" stroke-dasharray="3 4"/>
          <text x="48" y="46" text-anchor="middle" font-size="13" fill="${ink}" font-weight="700" font-family="${FONT}">${w.title}</text>
          <text x="48" y="62" text-anchor="middle" font-size="9" fill="${ink}" opacity=".8" font-family="${FONT}">${w.name}</text>
          <path d="M38 72 q10 7 20 0" stroke="${ink}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
          ` : `
          <circle cx="48" cy="48" r="40" fill="none" stroke="var(--border)" stroke-width="3" stroke-dasharray="6 6"/>
          <text x="48" y="57" text-anchor="middle" font-size="24" fill="var(--text-muted)" font-family="${FONT}">?</text>
          `}
        </svg>
        <span class="stamp-name">${w.name}</span>
        <span class="stamp-cond">${lit ? '已集齐' : '集齐特产点亮'}</span>
      </div>`;
    }).join('')}
  </div>`;
}

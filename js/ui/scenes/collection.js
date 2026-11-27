/**
 * 收集图鉴场景（ui/scenes/collection.js）
 * 页签：[特产]（世界特产网格，未获得显示剪影"？"） [印章]（集齐世界特产点亮）
 *       [知识卡]（M4：W3/W9 拍照节点附带的小知识）。
 * 特产区头标：W7 线性进度（81 难）、W10 印章之门提示。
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
      <button class="tab-btn ${tab === 'knowledge' ? 'active' : ''}" data-tab="knowledge">知识卡</button>
    </div>
    ${tab === 'souvenirs'
      ? souvenirView(worlds, state)
      : tab === 'stamps'
        ? stampView(worlds, state)
        : knowledgeView(worlds, state)}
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
    // W7 取经路：走过几段路 = 渡过几难
    const prog = w.progressTotal
      ? `<em>${state.progress?.[w.id] ?? 0}/${w.progressTotal} 难</em>`
      : '';
    // W10 印章之门：集齐其他世界印章才开启（不可购买）
    let gate = '';
    if (w.gate?.stamps) {
      const have = (state.stamps ?? []).filter((id) => id !== w.id).length;
      gate = have >= w.gate.stamps
        ? '<em>印章之门已开启</em>'
        : `<em>印章之门 ${have}/${w.gate.stamps}</em>`;
    }
    return `
    <section class="coll-world">
      <h3 class="sec-title">${w.name}<em>${got}/${ids.length}</em>${prog}${gate}</h3>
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

/* ---------------- 知识卡页签（M4：拍照节点附带的小知识） ---------------- */

function knowledgeView(worlds, state) {
  const sections = [];
  for (const w of worlds) {
    if (!w.features?.knowledge) continue;
    const list = (w.map?.nodes ?? w.map?.tiles ?? []).filter((n) => n.knowledge?.id);
    if (!list.length) continue;
    const got = list.filter((n) => (state.knowledge ?? []).includes(n.knowledge.id)).length;
    sections.push(`
    <section class="coll-world">
      <h3 class="sec-title">${w.name}<em>${got}/${list.length}</em></h3>
      <div class="knowledge-list">
        ${list.map((n) => knowledgeCell(n.knowledge, (state.knowledge ?? []).includes(n.knowledge.id))).join('')}
      </div>
    </section>`);
  }
  return sections.join('')
    || `<p class="empty-hint">还没有知识卡。去历史长廊和研究所拍照，明信片背面藏着小知识。</p>`;
}

function knowledgeCardShape(got) {
  // 卡片剪影：获得后是摊开的书页，未获得是虚线问号卡
  if (!got) return `
    <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
      <path d="M12 10 h24 a4 4 0 0 1 4 4 v20 a4 4 0 0 1 -4 4 h-24 a4 4 0 0 1 -4 -4 v-20 a4 4 0 0 1 4 -4 Z"
        fill="none" stroke="var(--border)" stroke-dasharray="4 3"/>
      <text x="24" y="32" text-anchor="middle" font-size="22" fill="var(--text-muted)"
        font-family="'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif">?</text>
    </svg>`;
  return `
    <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
      <path d="M10 12 q10 -4 14 2 q4 -6 14 -2 v26 q-10 -4 -14 2 q-4 -6 -14 -2 Z"
        fill="#f4ead8" stroke="#c9a24e" stroke-width="2"/>
      <path d="M24 14 v26" stroke="#d8c9a8" stroke-width="2"/>
      <path d="M13 18 l6 2 M13 24 l6 2 M13 30 l4 2 M29 18 l6 2 M29 24 l6 2 M29 30 l4 2"
        stroke="#c9a24e" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`;
}

function knowledgeCell(kn, got) {
  return `
  <div class="knowledge-cell ${got ? 'got' : ''}">
    ${knowledgeCardShape(got)}
    <span class="kn-title">${got ? kn.title : '？？？'}</span>
    ${got ? `<span class="kn-text">${kn.text}</span>` : '<span class="kn-text">拍照后解锁</span>'}
  </div>`;
}

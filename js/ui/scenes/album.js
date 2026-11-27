/**
 * 明信片场景（ui/scenes/album.js）
 * ① 未读来信区（归家后 advance 生成，明信片入场动画 = 白名单#3）
 * ② 明信片墙（图鉴缩略图，点击查看大图 / 导出 PNG）
 */
import { composePostcard, exportPng } from '../composer.js';
import { fmtTime } from '../widgets.js';

/** 会话内选中的大图（不进存档） */
let selected = null;

export function renderAlbum(el, state, actions, now, ctx) {
  const mail = state.mail;
  const entries = Object.entries(state.album).sort((a, b) => a[1].firstAt - b[1].firstAt);

  el.innerHTML = `
  <div class="page album-page">
    <h2 class="page-title">明信片</h2>
    ${mail ? mailSection(mail, ctx) : ''}
    ${selected && state.album[selected] ? detailSection(selected, state, ctx) : ''}
    <section class="album-wall">
      <h3 class="sec-title">明信片墙${entries.length ? `<em>${entries.length} 种</em>` : ''}</h3>
      ${entries.length ? `
      <div class="wall-grid">
        ${entries.map(([cardId, info]) => `
        <button class="postcard-thumb ${cardId === selected ? 'active' : ''}"
          data-card="${cardId}" aria-label="查看明信片大图">
          ${composePostcard(cardId, ctx)}
          ${info.n > 1 ? `<span class="thumb-count">×${info.n}</span>` : ''}
        </button>`).join('')}
      </div>` : `<p class="empty-hint">还没有明信片。${mail ? '收下来信吧！' : '打包行李，送小恐龙去旅行。'}</p>`}
    </section>
  </div>`;

  el.querySelector('.mail-take')?.addEventListener('click', () => actions.collectMail());
  el.querySelectorAll('.postcard-thumb').forEach((b) =>
    b.addEventListener('click', () => {
      selected = b.dataset.card;
      renderAlbum(el, state, actions, now, ctx); // 仅本地选中态，直接重渲染本场景
    }));
  el.querySelector('.detail-export')?.addEventListener('click', () => {
    if (selected) exportPng(selected, ctx, { dateTs: state.album[selected]?.firstAt });
  });
}

/* ---------------- 子区块 ---------------- */

function mailSection(mail, ctx) {
  const worldName = ctx?.worlds?.find((w) => w.id === mail.worldId)?.name ?? '远方';
  return `
  <section class="mail-arrival">
    <h3 class="sec-title">新来信</h3>
    <p class="mail-line">小恐龙从「${worldName}」寄回了明信片！</p>
    <div class="mail-cards">
      ${mail.cards.map((cardId, i) => `
      <div class="postcard-wrap card-in" style="animation-delay:${i * 90}ms">
        ${composePostcard(cardId, ctx)}
      </div>`).join('')}
    </div>
    ${mail.souvenirs.length ? `
    <p class="mail-souvenirs">带回特产：${mail.souvenirs.map((id) => souvenirName(ctx, id)).join('、')}</p>` : ''}
    ${mail.knowledge?.length ? `
    <p class="mail-souvenirs">寄回知识卡：${mail.knowledge.map((id) => knowledgeMeta(ctx, id).title).join('、')}</p>` : ''}
    ${mail.companion ? `<p class="mail-souvenirs">同行伙伴：${mail.companion.name}</p>` : ''}
    ${mail.progress ? `<p class="mail-souvenirs">取经进度：${mail.progress.done}/${mail.progress.total} 难</p>` : ''}
    <button class="mail-take">收下</button>
  </section>`;
}

function detailSection(cardId, state, ctx) {
  const info = state.album[cardId];
  return `
  <section class="postcard-detail">
    <div class="postcard-wrap">${composePostcard(cardId, ctx, { dateTs: info.firstAt })}</div>
    <div class="detail-meta">
      <span>第一次收到：${fmtTime(info.firstAt)}</span>
      <span>共收到 ${info.n} 张</span>
    </div>
    <button class="detail-export">导出 PNG</button>
  </section>`;
}

function souvenirName(ctx, id) {
  for (const w of ctx?.worlds ?? []) {
    const n = w.souvenirs?.[id]?.name;
    if (n) return n;
  }
  return id;
}

/** 知识卡 id → { title, text, worldName }（遍历世界的节点 knowledge 定义） */
function knowledgeMeta(ctx, id) {
  for (const w of ctx?.worlds ?? []) {
    const list = w.map?.nodes ?? w.map?.tiles ?? [];
    for (const n of list) {
      if (n.knowledge?.id === id) return { ...n.knowledge, worldName: w.name };
    }
  }
  return { title: id, text: '', worldName: '' };
}

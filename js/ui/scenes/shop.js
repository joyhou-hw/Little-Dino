/**
 * 商店场景（ui/scenes/shop.js）
 * 装备是世界的钥匙：GoodsRow 商品 + wtag 世界标签（装备影响哪个世界）
 * + 化石碎片解锁的世界票券（W2/W5 等付费世界）。
 * 无弹窗：购买/解锁结果就地反馈（toast + 按钮态变化）。
 */
import { isUnlocked } from '../../core/world.js';

/** 物品 → 世界标签 [{ name, mul }]（罗盘权重指向的世界） */
function wtags(item, worlds) {
  const list = [];
  for (const [wid, mul] of Object.entries(item.weights ?? {})) {
    const w = worlds.find((x) => x.id === wid);
    if (w) list.push({ name: w.name, mul });
  }
  return list;
}

export function renderShop(el, state, actions, now, ctx) {
  const itemsDb = ctx?.items ?? {};
  const worlds = ctx?.worlds ?? [];
  const goods = Object.values(itemsDb).sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
  const tickets = worlds.filter((w) => (w.unlockCost ?? 0) > 0);
  const gates = worlds.filter((w) => w.gate?.stamps); // M4 印章之门（W10 终章，不可购买）

  const goodsRows = goods.map((it) => {
    const owned = state.inventory[it.id] ?? 0;
    const tags = wtags(it, worlds);
    const afford = (state.purse ?? 0) >= (it.price ?? 0);
    return `
    <div class="goods-row">
      <div class="goods-main">
        <div class="goods-head">
          <span class="goods-name">${it.name}</span>
          ${tags.map((t) => `<span class="goods-tag">${t.name}${t.mul > 1 ? ` ×${t.mul}` : ''}</span>`).join('')}
        </div>
        <p class="goods-desc">${it.desc ?? ''}</p>
      </div>
      <div class="goods-side">
        <span class="goods-price">🍀${it.price}</span>
        <button class="goods-btn" data-buy="${it.id}" ${afford ? '' : 'disabled'}>购买</button>
        <span class="goods-owned">${owned > 0 ? `已有 ${owned}` : ''}</span>
      </div>
    </div>`;
  }).join('');

  const ticketRows = tickets.map((w) => {
    const unlocked = isUnlocked(w, state.unlocked ?? [], state.stamps ?? []);
    const afford = (state.fossils ?? 0) >= w.unlockCost;
    return `
    <div class="ticket-row">
      <div class="goods-main">
        <div class="goods-head">
          <span class="goods-name">${w.name}</span>
          <span class="goods-tag">${w.cardStyle?.skin === 'pixel' ? '像素风' : w.cardStyle?.skin === 'micro' ? '显微镜' : '水彩'}明信片</span>
        </div>
        <p class="goods-desc">${unlocked ? '已解锁，小恐龙随时可以出发去玩。' : `解锁后进入可去世界池：${w.duration.min}~${w.duration.max} 小时旅程。`}</p>
      </div>
      <div class="goods-side">
        <span class="goods-price goods-fossil">🦴${w.unlockCost}</span>
        ${unlocked
          ? '<span class="goods-owned ticket-done">已解锁</span>'
          : `<button class="goods-btn ticket-btn" data-unlock="${w.id}" ${afford ? '' : 'disabled'}>解锁</button>`}
      </div>
    </div>`;
  }).join('');

  const gateRows = gates.map((w) => {
    const have = (state.stamps ?? []).filter((id) => id !== w.id).length;
    const open = have >= w.gate.stamps;
    return `
    <div class="ticket-row">
      <div class="goods-main">
        <div class="goods-head">
          <span class="goods-name">${w.name}</span>
          <span class="goods-tag">印章之门</span>
        </div>
        <p class="goods-desc">${open
          ? '印章之门已经开启，小恐龙随时可以去终章看看。'
          : `集齐 ${w.gate.stamps} 枚世界印章后开启（当前 ${have}/${w.gate.stamps}）。印章靠集齐各国全部特产点亮，买不到哦。`}</p>
      </div>
      <div class="goods-side">
        <span class="goods-price">印章×${w.gate.stamps}</span>
        ${open
          ? '<span class="goods-owned ticket-done">已开启</span>'
          : '<span class="goods-owned">不可购买</span>'}
      </div>
    </div>`;
  }).join('');

  el.innerHTML = `
  <div class="page shop-page">
    <h2 class="page-title">小商店</h2>
    <p class="shop-sub">装备决定小恐龙去哪儿玩 · 草币 🍃${state.purse ?? 0} / 化石 🦴${state.fossils ?? 0}</p>
    ${tickets.length ? `
    <section class="shop-sec">
      <h3 class="sec-title">世界票券 <em>化石碎片解锁新世界</em></h3>
      ${ticketRows}
    </section>` : ''}
    ${gates.length ? `
    <section class="shop-sec">
      <h3 class="sec-title">印章之门 <em>集齐世界印章开启，无法购买</em></h3>
      ${gateRows}
    </section>` : ''}
    <section class="shop-sec">
      <h3 class="sec-title">旅行装备 <em>标签提示该装备影响的世界</em></h3>
      ${goodsRows || '<p class="empty-hint">商店没有进货，先去庭院转转吧。</p>'}
    </section>
  </div>`;

  el.querySelectorAll('[data-buy]').forEach((b) =>
    b.addEventListener('click', () => actions.buy(b.dataset.buy)));
  el.querySelectorAll('[data-unlock]').forEach((b) =>
    b.addEventListener('click', () => actions.unlock(b.dataset.unlock)));
}

/**
 * 通用组件（ui/widgets.js）
 * StatusBar 货币胶囊 · NavBar 底部导航 · Badge 红点 · toast 轻提示
 * 交互遵循 ui-design §3：无弹窗，全部轻量反馈。
 */

export function renderStatusBar(el, state) {
  el.innerHTML = `
    <span class="app-title">旅行小恐龙</span>
    <div class="capsule cap-purse" title="粮食">
      ${svgGrain()}
      <span class="capsule-num">${state.purse}</span>
    </div>
    <div class="capsule cap-fossils" title="化石碎片">
      ${svgFossil()}
      <span class="capsule-num">${state.fossils}</span>
    </div>
    <div class="capsule cap-stars" title="智慧星">
      ${svgStar()}
      <span class="capsule-num">${state.quiz?.stars ?? 0}</span>
    </div>`;
}

export function renderNavBar(el, routeId) {
  const tabs = [
    { id: 'yard', label: '庭院', icon: svgTabLeaf() },
    { id: 'home', label: '屋内', icon: svgTabHouse() },
    { id: 'shop', label: '商店', icon: svgTabShop() },
    { id: 'school', label: '学堂', icon: svgTabSchool() },
    { id: 'collection', label: '图鉴', icon: svgTabBook() },
  ];
  el.innerHTML = tabs.map((t) => `
    <button class="nav-item ${routeId === t.id ? 'active' : ''}" data-route="${t.id}" aria-label="${t.label}">
      ${t.icon}
      <span class="nav-label">${t.label}</span>
    </button>`).join('');
}

/** 初始化 NavBar 点击（一次性绑定，事件委托） */
export function bindNavBar(el, navigate) {
  el.addEventListener('click', (e) => {
    const btn = e.target.closest('.nav-item');
    if (btn) navigate(btn.dataset.route);
  });
}

/** 邮箱/收件红点：n<=0 隐藏 */
export function badgeHtml(n) {
  return n > 0
    ? `<span class="badge ${n > 9 ? 'wide' : ''}">${n > 99 ? '99+' : n}</span>`
    : '';
}

/** 顶部轻提示（唯一的文字反馈通道，1.8s 自动消失） */
/** 人类可读时间：今天 15:30 / 明天 08:12 / 11-27 15:30 */
export function fmtTime(ts) {
  if (ts == null || !Number.isFinite(ts)) return '';
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  const hm = `${p(d.getHours())}:${p(d.getMinutes())}`;
  const now = new Date();
  const sameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(d, now)) return `今天 ${hm}`;
  const tm = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (sameDay(d, tm)) return `明天 ${hm}`;
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${hm}`;
}

export function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 300);
  }, 1800);
}

/* ---------- 内联小图标 ---------- */

/** 粮食货币图标：一株麦穗（庭院的“粮食”多品种，数值统一） */
function svgGrain() {
  return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 22V9M7 22V11M17 22V11" stroke="#c2a33f" stroke-width="1.8" stroke-linecap="round"/>
    <g fill="#e5c95e" stroke="#c2a33f" stroke-width="1">
      <ellipse cx="12" cy="6" rx="3.4" ry="5"/><ellipse cx="7" cy="8" rx="2.8" ry="4.2"/><ellipse cx="17" cy="8" rx="2.8" ry="4.2"/>
    </g>
    <path d="M12 1v4M9.5 2.5l1 3M14.5 2.5l-1 3" stroke="#c2a33f" stroke-width="1.2" stroke-linecap="round"/>
  </svg>`;
}

function svgFossil() {
  return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 4l10 16M12 4l6 16M5 8l14 8" stroke="#c9a06b" stroke-width="2" stroke-linecap="round"/>
    <circle cx="12" cy="12" r="9.5" fill="none" stroke="#a8834f" stroke-width="1.6"/>
  </svg>`;
}

/** 智慧星（M7 学堂货币） */
function svgStar() {
  return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"
      fill="#f4c542" stroke="#c99a2e" stroke-width="1.4" stroke-linejoin="round"/>
  </svg>`;
}

function svgTabLeaf() {
  return `<svg class="tab-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20c8 0 16-6 16-16-10 0-16 6-16 16z" fill="currentColor"/></svg>`;
}

function svgTabHouse() {
  return `<svg class="tab-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 3l9 8v10H3z" fill="currentColor"/></svg>`;
}

function svgTabShop() {
  return `<svg class="tab-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16v11H4zM4 9l2-5h12l2 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`;
}

function svgTabSchool() {
  return `<svg class="tab-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2.5 7.5 12 12l9.5-4.5z" fill="currentColor"/><path d="M6 10v5c0 1.6 2.8 3 6 3s6-1.4 6-3v-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
}

function svgTabBook() {
  return `<svg class="tab-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h7v16H4zM13 4h7v16h-7z" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
}

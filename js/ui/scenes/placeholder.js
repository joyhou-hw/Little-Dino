/**
 * 占位场景（ui/scenes/placeholder.js）
 * shop / luggage / album / collection —— M2/M3 填充，M1 展示建设卡片。
 */
export function renderPlaceholder(el, _state, _actions, cfg) {
  el.innerHTML = `
    <div class="page">
      <div class="ph-card">
        ${phIcon(cfg.icon)}
        <h2 class="ph-title">${cfg.title}</h2>
        <p class="ph-desc">${cfg.desc}</p>
      </div>
    </div>`;
}

function phIcon(kind) {
  const common = 'class="ph-ico" viewBox="0 0 96 96" aria-hidden="true"';
  if (kind === 'shop') return `<svg ${common}>
    <path d="M18 34h60v44H18z" fill="var(--surface-muted)" stroke="var(--border)" stroke-width="3"/>
    <path d="M22 34l8-16h36l8 16" fill="none" stroke="var(--brand)" stroke-width="4" stroke-linejoin="round"/>
    <circle cx="48" cy="56" r="10" fill="var(--brand-weak)"/></svg>`;
  if (kind === 'luggage') return `<svg ${common}>
    <rect x="26" y="30" width="44" height="42" rx="8" fill="var(--surface-muted)" stroke="var(--brand)" stroke-width="3"/>
    <path d="M38 30v-8h20v8" fill="none" stroke="var(--brand)" stroke-width="4" stroke-linecap="round"/>
    <path d="M26 46h44" stroke="var(--border)" stroke-width="3"/></svg>`;
  if (kind === 'album') return `<svg ${common}>
    <rect x="20" y="22" width="56" height="52" rx="6" fill="var(--surface-muted)" stroke="var(--border)" stroke-width="3"/>
    <path d="M20 24l28-6v56l-28 2z" fill="var(--brand-weak)"/>
    <circle cx="64" cy="36" r="4" fill="var(--brand)"/></svg>`;
  return `<svg ${common}>
    <rect x="24" y="16" width="20" height="64" rx="4" fill="var(--surface-muted)" stroke="var(--border)" stroke-width="3"/>
    <rect x="52" y="16" width="20" height="64" rx="4" fill="var(--surface-muted)" stroke="var(--border)" stroke-width="3"/>
    <path d="M34 30v14" stroke="var(--brand)" stroke-width="3" stroke-linecap="round"/></svg>`;
}

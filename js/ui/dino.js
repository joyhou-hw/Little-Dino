/**
 * 共享恐龙本体（ui/dino.js）
 * 庭院 / 屋内同一只恐龙：尾巴 + 背刺 + 身体 + 肚皮 + 脚 + 头 + 表情。
 * asleep=true 时闭眼（深夜睡觉变体）。调用方负责外层 translate 与气泡。
 */
export function dinoSvg({ asleep = false } = {}) {
  const face = asleep
    ? '<path d="M20 -46 q4 3.5 8 0" stroke="var(--text)" fill="none" stroke-width="1.8" stroke-linecap="round"/>'
    : '<circle cx="24" cy="-46" r="4.6" fill="#fff"/><circle cx="25" cy="-46" r="2.1" fill="var(--text)"/>';
  const mouth = asleep
    ? '<ellipse cx="29" cy="-37" rx="3" ry="2.4" fill="var(--ill-dino-d)" opacity=".5"/>'
    : '<ellipse cx="29" cy="-38" rx="3" ry="2" fill="var(--ill-blush)" opacity=".8"/><path d="M27 -36 q4 3 8 0" stroke="var(--text)" fill="none" stroke-width="1.6" stroke-linecap="round"/>';
  return `
    <path d="M-40 -6 Q-58 -18 -50 -36 Q-46 -20 -30 -14 Z" fill="var(--ill-dino-d)"/>
    <path d="M-16 -32 l5 -9 5 9 z M-6 -36 l5 -9 5 9 z M4 -38 l5 -9 5 9 z" fill="var(--ill-dino-d)"/>
    <ellipse cx="0" cy="-12" rx="26" ry="21" fill="var(--ill-dino)"/>
    <ellipse cx="4" cy="-6" rx="14" ry="12" fill="var(--ill-dino-belly)"/>
    <rect x="-17" y="6" width="11" height="11" rx="5" fill="var(--ill-dino-d)"/>
    <rect x="5" y="6" width="11" height="11" rx="5" fill="var(--ill-dino-d)"/>
    <circle cx="18" cy="-42" r="17" fill="var(--ill-dino)"/>
    ${face}
    ${mouth}
    ${asleep ? '<text x="42" y="-58" class="zzz">z</text><text x="52" y="-70" class="zzz">z</text>' : ''}`;
}

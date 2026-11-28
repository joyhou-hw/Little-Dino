/**
 * 对话气泡组件（ui/bubble.js）
 * 庭院/屋内共用：胶囊主体 + 内高光 + 弯曲小尾巴 + 尾迹小点（手绘漫画感）。
 * 宽度随文案伸缩；投影/文字样式见 scenes.css 的 .bubble / .bubble-text。
 */

/** 气泡 SVG（x/y 为锚点：尾巴尖端上方，主体在其上 40px） */
export function bubbleSvg(x, y, text) {
  const w = Math.max(92, text.length * 13 + 26);
  const hw = w / 2;
  const line = 'var(--bubble-line, var(--border))';
  return `<g class="bubble" transform="translate(${x}, ${y})">
    <g class="bubble-in">
      <rect x="${-hw}" y="-40" width="${w}" height="32" rx="16"
        fill="var(--surface)" stroke="${line}" stroke-width="2"/>
      <path d="M${-hw + 11} -34 Q${-hw + 6} -39 ${-hw + 14} -40"
        fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2.5" stroke-linecap="round"/>
      <path class="bubble-tail" d="M-5 -9 C-4 -2 -2 1.5 0 4 C2 0.5 4 -4 5 -9 Z" fill="var(--surface)"/>
      <path d="M-5.1 -8.4 C-4.1 -2.4 -2.3 0.9 0 3.7" fill="none" stroke="${line}" stroke-width="2" stroke-linecap="round"/>
      <path d="M5.1 -8.4 C4.1 -3.4 2.3 0.1 0 3.7" fill="none" stroke="${line}" stroke-width="2" stroke-linecap="round"/>
      <circle class="bubble-dot" cx="9" cy="3" r="1.8" fill="${line}" opacity=".4"/>
      <circle class="bubble-dot" cx="15" cy="7" r="1.1" fill="${line}" opacity=".25"/>
      <text y="-19" text-anchor="middle" class="bubble-text">${text}</text>
    </g>
  </g>`;
}

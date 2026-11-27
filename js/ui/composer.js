/**
 * 明信片合成器（ui/composer.js）
 * cardId 格式：<worldId>-<nodeId>-<pose>，如 w1-fern-field-look
 *
 * 硬约束：所有颜色使用字面量 hex —— 不用 CSS var()。
 * 原因：exportPng 需要把 SVG 序列化成独立文档画上 canvas，
 * var() 在脱离页面的 SVG 里不解析，会输出黑块。
 */

const S = `xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" width="300" height="200"`;
const FONT = `'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif`;

/** cardId → { worldId, nodeId, pose }（首段=世界，末段=姿势，中间连回 nodeId） */
export function parseCardId(cardId) {
  if (typeof cardId !== 'string') return null;
  const parts = cardId.split('-');
  if (parts.length < 3) return null;
  return { worldId: parts[0], pose: parts[parts.length - 1], nodeId: parts.slice(1, -1).join('-') };
}

/* ---------------- 恐龙姿势（水彩小恐龙，与庭院画风一致） ---------------- */

const DINO = {
  look: `
    <ellipse cx="126" cy="152" rx="20" ry="5" fill="#2b2620" opacity=".12"/>
    <path d="M104 144 Q84 140 88 124 Q92 112 106 116" fill="#7cc47f"/>
    <ellipse cx="120" cy="136" rx="24" ry="17" fill="#7cc47f"/>
    <ellipse cx="119" cy="141" rx="14" ry="10" fill="#d9f0cf"/>
    <path d="M108 122 l5 -8 5 8 5 -7 4 7 5 -6 4 7 Z" fill="#5aa860"/>
    <rect x="106" y="148" width="9" height="11" rx="4" fill="#7cc47f"/>
    <rect x="124" y="148" width="9" height="11" rx="4" fill="#7cc47f"/>
    <circle cx="140" cy="112" r="12" fill="#7cc47f"/>
    <circle cx="145" cy="109" r="3.6" fill="#ffffff"/>
    <circle cx="146" cy="109" r="1.8" fill="#2b2620"/>
    <ellipse cx="146" cy="117" rx="3" ry="2" fill="#f2a9a9" opacity=".85"/>`,
  wave: `
    <ellipse cx="126" cy="152" rx="20" ry="5" fill="#2b2620" opacity=".12"/>
    <path d="M104 144 Q84 140 88 124 Q92 112 106 116" fill="#7cc47f"/>
    <ellipse cx="120" cy="134" rx="24" ry="17" fill="#7cc47f"/>
    <ellipse cx="119" cy="139" rx="14" ry="10" fill="#d9f0cf"/>
    <path d="M110 120 l5 -8 5 8 5 -7 4 7 5 -6 4 7 Z" fill="#5aa860"/>
    <rect x="106" y="146" width="9" height="11" rx="4" fill="#7cc47f"/>
    <rect x="124" y="146" width="9" height="11" rx="4" fill="#7cc47f"/>
    <path d="M124 124 Q130 106 142 100" stroke="#7cc47f" stroke-width="7" stroke-linecap="round" fill="none"/>
    <circle cx="143" cy="99" r="4.5" fill="#7cc47f"/>
    <path d="M150 96 q6 -2 8 4 M152 90 q4 -5 9 -2" stroke="#ffffff" stroke-width="2" stroke-linecap="round" fill="none" opacity=".8"/>
    <circle cx="138" cy="116" r="12" fill="#7cc47f"/>
    <circle cx="143" cy="113" r="3.6" fill="#ffffff"/>
    <circle cx="144" cy="113" r="1.8" fill="#2b2620"/>
    <ellipse cx="144" cy="121" rx="3" ry="2" fill="#f2a9a9" opacity=".85"/>`,
  sleep: `
    <ellipse cx="124" cy="152" rx="26" ry="5" fill="#2b2620" opacity=".12"/>
    <path d="M96 148 Q76 146 78 132 Q80 120 94 124" fill="#7cc47f"/>
    <ellipse cx="112" cy="142" rx="28" ry="13" fill="#7cc47f"/>
    <ellipse cx="112" cy="146" rx="18" ry="8" fill="#d9f0cf"/>
    <path d="M100 132 l5 -7 5 7 5 -6 4 6 5 -5 4 6 Z" fill="#5aa860"/>
    <circle cx="88" cy="138" r="11" fill="#7cc47f"/>
    <path d="M84 138 q3 3 7 0" stroke="#2b2620" stroke-width="1.6" stroke-linecap="round" fill="none"/>
    <ellipse cx="82" cy="143" rx="2.6" ry="1.8" fill="#f2a9a9" opacity=".85"/>
    <text x="146" y="120" font-family="${FONT}" font-size="11" fill="#5aa860" font-weight="700">z</text>
    <text x="155" y="108" font-family="${FONT}" font-size="14" fill="#5aa860" font-weight="700">z</text>
    <text x="166" y="94" font-family="${FONT}" font-size="17" fill="#5aa860" font-weight="700">z</text>`,
  soak: `
    <ellipse cx="124" cy="152" rx="34" ry="7" fill="#7fd4d9" opacity=".9"/>
    <ellipse cx="124" cy="148" rx="26" ry="10" fill="#7cc47f"/>
    <ellipse cx="118" cy="152" rx="15" ry="7" fill="#d9f0cf"/>
    <path d="M100 140 l5 -8 5 8 6 -7 4 7 5 -6 4 7 Z" fill="#5aa860"/>
    <circle cx="132" cy="128" r="12" fill="#7cc47f"/>
    <circle cx="137" cy="125" r="3.4" fill="#ffffff"/>
    <circle cx="138" cy="125" r="1.7" fill="#2b2620"/>
    <path d="M134 132 q3 3 6 0" stroke="#2b2620" stroke-width="1.6" stroke-linecap="round" fill="none"/>
    <ellipse cx="86" cy="132" rx="4" ry="3" fill="#a8e4e8"/>
    <ellipse cx="160" cy="138" rx="5" ry="3.5" fill="#a8e4e8"/>
    <path d="M104 116 q4 -8 0 -14 M136 110 q4 -8 0 -14" stroke="#ffffff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".7"/>`,
};

/* ---------------- 节点背景（水彩平涂，300×200） ---------------- */

const BGS = {
  'bg-camp': `
    <rect width="300" height="200" fill="#cdeafc"/>
    <circle cx="252" cy="36" r="17" fill="#ffd88a"/>
    <ellipse cx="70" cy="52" rx="26" ry="10" fill="#ffffff" opacity=".85"/>
    <ellipse cx="92" cy="47" rx="15" ry="8" fill="#ffffff" opacity=".7"/>
    <path d="M0 122 Q75 104 150 118 T300 112 L300 200 L0 200 Z" fill="#a8d78f"/>
    <path d="M0 144 Q90 130 180 142 T300 136 L300 200 L0 200 Z" fill="#94c97e"/>
    <path d="M56 136 L88 86 L120 136 Z" fill="#d9776b"/>
    <path d="M88 136 L88 104 L104 118 L100 136 Z" fill="#c25f54"/>
    <path d="M84 86 l4 -9 4 9" stroke="#b8564c" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M196 138 Q192 108 178 96 Q200 104 204 124 Q208 106 222 98 Q212 116 212 138 Z" fill="#5da25f"/>
    <path d="M232 140 Q232 120 242 112 Q236 126 240 140 Z" fill="#6fb56d" opacity=".8"/>
    <g fill="#7cbf6f"><circle cx="30" cy="150" r="3"/><circle cx="270" cy="156" r="3"/><circle cx="180" cy="168" r="3"/></g>`,
  'bg-fern': `
    <rect width="300" height="200" fill="#e8f4e0"/>
    <circle cx="52" cy="34" r="13" fill="#ffe3a1"/>
    <path d="M0 132 Q60 118 120 130 T300 122 L300 200 L0 200 Z" fill="#c4e3a6"/>
    <path d="M0 156 Q80 144 170 154 T300 148 L300 200 L0 200 Z" fill="#b2d992"/>
    <path d="M18 168 Q10 108 34 74 Q30 116 44 140 Q50 96 74 72 Q64 116 66 168 Z" fill="#5da25f"/>
    <path d="M278 168 Q288 112 268 82 Q272 120 258 142 Q254 102 232 80 Q240 118 240 168 Z" fill="#4a8f52"/>
    <path d="M52 172 Q46 140 62 122 Q58 148 66 160 Q70 138 84 128 Q76 152 78 172 Z" fill="#7cbf6f"/>
    <path d="M242 174 Q240 152 252 142 Q248 160 254 168 Q258 154 268 148 Q262 166 262 174 Z" fill="#6fb56d" opacity=".85"/>
    <g fill="#8fd08a" opacity=".8"><circle cx="120" cy="180" r="4"/><circle cx="190" cy="176" r="3"/><circle cx="150" cy="188" r="3"/></g>`,
  'bg-spring': `
    <rect width="300" height="200" fill="#f6e7d4"/>
    <circle cx="240" cy="40" r="15" fill="#ffcf8f"/>
    <path d="M0 108 Q80 96 160 106 T300 100 L300 200 L0 200 Z" fill="#d9c3a8"/>
    <path d="M0 118 Q100 106 200 116 T300 110 L300 200 L0 200 Z" fill="#c9b195"/>
    <path d="M18 118 Q10 74 30 58 Q26 92 38 110 Z" fill="#b8b0a4"/>
    <path d="M26 120 Q24 90 42 78 Q36 100 44 116 Z" fill="#c9c2b6"/>
    <path d="M282 120 Q290 80 272 62 Q276 96 264 114 Z" fill="#b8b0a4"/>
    <ellipse cx="150" cy="150" rx="132" ry="42" fill="#7fd4d9"/>
    <path d="M60 148 q16 -8 32 0 M118 160 q16 -8 32 0 M196 146 q16 -8 32 0" stroke="#a8e4e8" stroke-width="5" stroke-linecap="round" fill="none"/>
    <ellipse cx="150" cy="158" rx="70" ry="18" fill="#94dde2" opacity=".7"/>
    <g fill="#ffffff" opacity=".55">
      <circle cx="96" cy="96" r="9"/><circle cx="110" cy="78" r="12"/><circle cx="128" cy="60" r="15"/>
      <circle cx="206" cy="92" r="10"/><circle cx="192" cy="72" r="13"/>
    </g>`,
  'bg-amber': `
    <rect width="300" height="200" fill="#f9e8bd"/>
    <circle cx="60" cy="38" r="14" fill="#ffcf8f"/>
    <path d="M0 138 Q100 126 200 136 T300 130 L300 200 L0 200 Z" fill="#e0bc80"/>
    <path d="M0 160 Q90 150 190 158 T300 154 L300 200 L0 200 Z" fill="#d4ac6c"/>
    <rect x="34" y="52" width="18" height="96" rx="8" fill="#b07d4f"/>
    <path d="M30 56 q-12 -16 4 -26 q4 14 12 18 Z" fill="#c9a05e"/>
    <rect x="88" y="72" width="16" height="76" rx="7" fill="#9c6a3f"/>
    <path d="M84 76 q-10 -14 4 -22 q4 12 10 16 Z" fill="#d9b579"/>
    <rect x="212" y="44" width="20" height="104" rx="9" fill="#b07d4f"/>
    <path d="M208 48 q-12 -16 4 -26 q4 14 12 18 Z" fill="#c9a05e"/>
    <rect x="256" y="78" width="15" height="70" rx="7" fill="#9c6a3f"/>
    <path d="M252 82 q-10 -14 4 -22 q4 12 10 16 Z" fill="#d9b579"/>
    <g fill="#ffb347" opacity=".9">
      <circle cx="120" cy="118" r="5"/><circle cx="176" cy="126" r="4"/><circle cx="188" cy="86" r="3.5"/><circle cx="240" cy="132" r="4.5"/>
    </g>
    <g fill="#a8814f" opacity=".5"><circle cx="90" cy="170" r="3"/><circle cx="200" cy="178" r="3"/><circle cx="140" cy="182" r="3"/></g>`,
  'bg-valley': `
    <rect width="300" height="200" fill="#cfe8f5"/>
    <circle cx="254" cy="34" r="15" fill="#ffd88a"/>
    <ellipse cx="64" cy="46" rx="24" ry="9" fill="#ffffff" opacity=".8"/>
    <g fill="#8fba90" opacity=".75">
      <ellipse cx="176" cy="92" rx="42" ry="18"/>
      <path d="M198 84 Q216 44 244 36 Q230 66 232 88 Z"/>
      <circle cx="246" cy="32" r="7"/>
    </g>
    <path d="M0 96 Q70 78 140 92 T300 84 L300 200 L0 200 Z" fill="#93c47e"/>
    <path d="M0 122 Q90 104 190 118 T300 110 L300 200 L0 200 Z" fill="#7ab06a"/>
    <path d="M0 148 Q100 132 200 144 T300 138 L300 200 L0 200 Z" fill="#a8d78f"/>
    <path d="M46 158 q8 -18 26 -18 q4 -12 18 -10" stroke="#5aa860" stroke-width="4" fill="none" stroke-linecap="round" opacity=".6"/>`,
  'bg-fall': `
    <rect width="300" height="200" fill="#dceef7"/>
    <path d="M0 96 Q40 40 96 44 L96 200 L0 200 Z" fill="#a89a85"/>
    <path d="M0 96 Q40 40 96 44 l0 18 Q52 66 14 108 Z" fill="#93846f"/>
    <path d="M300 96 Q260 36 204 40 L204 200 L300 200 Z" fill="#a89a85"/>
    <path d="M300 96 Q260 36 204 40 l0 18 Q248 62 286 108 Z" fill="#93846f"/>
    <rect x="120" y="44" width="60" height="122" fill="#cfe8f2"/>
    <g stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".85">
      <path d="M134 52 v104"/><path d="M150 50 v110"/><path d="M166 52 v104"/>
    </g>
    <ellipse cx="150" cy="172" rx="128" ry="30" fill="#a8d4e0"/>
    <path d="M62 168 q14 -7 28 0 M226 168 q14 -7 28 0 M150 182 q16 -7 32 0" stroke="#c9e6ef" stroke-width="5" stroke-linecap="round" fill="none"/>
    <g fill="#ffffff" opacity=".8"><circle cx="112" cy="152" r="10"/><circle cx="188" cy="148" r="12"/><circle cx="150" cy="142" r="8"/></g>`,
  'bg-canyon': `
    <rect width="300" height="200" fill="#f5dfc0"/>
    <circle cx="58" cy="36" r="14" fill="#ffcf8f"/>
    <path d="M0 52 Q50 44 100 52 L300 48 L300 200 L0 200 Z" fill="#d9a06b"/>
    <path d="M0 88 Q60 78 120 88 T300 84 L300 200 L0 200 Z" fill="#c98a5b"/>
    <path d="M0 122 Q80 112 160 122 T300 118 L300 200 L0 200 Z" fill="#b8774d"/>
    <path d="M0 154 Q90 144 180 154 T300 150 L300 200 L0 200 Z" fill="#a86840"/>
    <path d="M96 130 a7 7 0 1 0 7 7 a7 7 0 1 0 -7 -7 M103 137 q0 6 6 6" stroke="#8f5a38" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <g stroke="#8f5a38" stroke-width="2" fill="none" opacity=".8">
      <path d="M212 158 q10 -8 20 0 M216 166 q6 -5 12 0"/>
      <path d="M40 176 q10 -8 20 0 M44 184 q6 -5 12 0"/>
    </g>
    <ellipse cx="248" cy="176" rx="6" ry="4" fill="#8f5a38" opacity=".7"/>
    <ellipse cx="66" cy="148" rx="5" ry="3.5" fill="#8f5a38" opacity=".7"/>`,
  'bg-star': `
    <rect width="300" height="200" fill="#2c3a5c"/>
    <path d="M236 30 a17 17 0 1 0 12 29 a14 14 0 1 1 -12 -29 Z" fill="#f4e9c8"/>
    <g fill="#f4e9c8">
      <circle cx="36" cy="42" r="2"/><circle cx="70" cy="26" r="1.5"/><circle cx="104" cy="52" r="1.8"/>
      <circle cx="150" cy="30" r="2.2"/><circle cx="188" cy="48" r="1.5"/><circle cx="216" cy="22" r="1.8"/>
      <circle cx="266" cy="58" r="1.5"/><circle cx="48" cy="80" r="1.5"/><circle cx="128" cy="76" r="1.2"/>
      <circle cx="170" cy="20" r="1.4"/><circle cx="286" cy="34" r="1.6"/>
    </g>
    <path d="M92 44 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" fill="#f4e9c8"/>
    <path d="M252 84 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6 Z" fill="#f4e9c8" opacity=".9"/>
    <path d="M0 128 Q60 108 130 122 T300 114 L300 200 L0 200 Z" fill="#3d5a3f"/>
    <path d="M0 152 Q90 136 190 148 T300 144 L300 200 L0 200 Z" fill="#34523a"/>
    <g fill="#d9f28f"><circle cx="58" cy="160" r="2.4"/><circle cx="210" cy="154" r="2.6"/><circle cx="254" cy="168" r="2.2"/><circle cx="150" cy="166" r="2.4"/></g>`,
};

/* ---------------- 邮票 / 邮戳 ---------------- */

const STAMPS = {
  'jurassic-stamp': `<path d="M14 24 Q11 14 17 8 Q16 16 20 19 Q21 12 26 9 Q23 16 24 24 Z" fill="#5aa860"/><circle cx="21" cy="28" r="3" fill="#e5b54e"/>`,
};
const STAMP_DEFAULT = `<path d="M15 9 l2.4 5 5.6.8 -4 4 1 5.6 -5 -2.6 -5 2.6 1 -5.6 -4 -4 5.6 -.8 Z" fill="#7c5cff"/>`;

/* ---------------- 合成 ---------------- */

function fmtDate(ts) {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
}

/**
 * 合成明信片 SVG（字符串）。
 * @param {string} cardId
 * @param {object} ctx    { worlds }（节点背景与邮票样式来自世界数据）
 * @param {object} [opts] { dateTs } 拍摄日期（不传则不显示日期）
 */
export function composePostcard(cardId, ctx, opts = {}) {
  const info = parseCardId(cardId) ?? { worldId: 'w1', nodeId: 'fern-field', pose: 'look' };
  const world = ctx?.worlds?.find((w) => w.id === info.worldId);
  const node = world?.map?.nodes?.find((n) => n.id === info.nodeId);
  const bg = BGS[node?.postcardBg] ?? BGS['bg-fern'];
  const dino = DINO[info.pose] ?? DINO.look;
  const stampArt = (world && STAMPS[world.stamp]) || STAMP_DEFAULT;
  const title = node ? `${node.name} · ${world?.title ?? ''}` : cardId;
  const dateTxt = Number.isFinite(opts.dateTs) ? fmtDate(opts.dateTs) : '';

  return `<svg ${S}>
  <!-- 背景 -->
  ${bg}
  <!-- 恐龙 -->
  ${dino}
  <!-- 边框 / 邮票 / 邮戳 -->
  <rect x="3" y="3" width="294" height="194" rx="10" fill="none" stroke="#ffffff" stroke-width="6"/>
  <rect x="8.5" y="8.5" width="283" height="183" rx="7" fill="none" stroke="#2b2620" stroke-width="1" opacity=".1"/>
  <g>
    <rect x="254" y="14" width="32" height="40" rx="3" fill="#ffffff" stroke="#d8d2c8"/>
    <rect x="258.5" y="18.5" width="23" height="31" rx="2" fill="#f2eee6"/>
    <g transform="translate(8,10)">${stampArt}</g>
    <circle cx="248" cy="36" r="13" fill="none" stroke="#8a5a44" stroke-width="2" opacity=".85"/>
    <circle cx="248" cy="36" r="9" fill="none" stroke="#8a5a44" stroke-width="1.2" opacity=".6"/>
    <path d="M228 30 h14 M228 36 h11 M228 42 h14" stroke="#8a5a44" stroke-width="1.6" opacity=".7" stroke-linecap="round"/>
  </g>
  <!-- 标题条 -->
  <g>
    <rect x="12" y="166" width="276" height="22" rx="11" fill="#ffffff" opacity=".94"/>
    <text x="24" y="181" font-family="${FONT}" font-size="12.5" fill="#2b2620" font-weight="600">${title}</text>
    ${dateTxt ? `<text x="276" y="181" text-anchor="end" font-family="${FONT}" font-size="10.5" fill="#8a8378">${dateTxt}</text>` : ''}
  </g>
</svg>`;
}

/**
 * 导出 PNG（浏览器端）：SVG → Blob → Image → canvas 600×400（2x）→ 下载。
 */
export function exportPng(cardId, ctx, opts = {}) {
  const svg = composePostcard(cardId, ctx, opts);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = 600;
    c.height = 400;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 600, 400);
    g.drawImage(img, 0, 0, 600, 400);
    URL.revokeObjectURL(url);
    c.toBlob((b) => {
      if (!b) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = `${cardId}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, 'image/png');
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
}

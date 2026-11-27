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

/** cardId → { worldId, nodeId, pose, night }（首段=世界，末段=姿势，中间连回 nodeId；姿势可带 @night 夜拍标记） */
export function parseCardId(cardId) {
  if (typeof cardId !== 'string') return null;
  const parts = cardId.split('-');
  if (parts.length < 3) return null;
  let pose = parts[parts.length - 1];
  const night = pose.endsWith('@night');
  if (night) pose = pose.slice(0, -'@night'.length);
  return { worldId: parts[0], pose, nodeId: parts.slice(1, -1).join('-'), night };
}

/** 节点查找（static 图用 nodes，grid 图查瓦片池 tiles） */
function findNode(world, nodeId) {
  const list = world?.map?.nodes ?? world?.map?.tiles ?? [];
  return list.find((n) => n.id === nodeId) ?? null;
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
  tardi: `
    <ellipse cx="124" cy="152" rx="20" ry="5" fill="#2b2620" opacity=".12"/>
    <path d="M104 144 Q84 140 88 124 Q92 112 106 116" fill="#7cc47f"/>
    <ellipse cx="120" cy="136" rx="24" ry="17" fill="#7cc47f"/>
    <ellipse cx="119" cy="141" rx="14" ry="10" fill="#d9f0cf"/>
    <path d="M108 122 l5 -8 5 8 5 -7 4 7 5 -6 4 7 Z" fill="#5aa860"/>
    <rect x="106" y="148" width="9" height="11" rx="4" fill="#7cc47f"/>
    <rect x="124" y="148" width="9" height="11" rx="4" fill="#7cc47f"/>
    <circle cx="140" cy="112" r="12" fill="#7cc47f"/>
    <circle cx="145" cy="109" r="3.6" fill="#ffffff"/>
    <circle cx="146" cy="109" r="1.8" fill="#2b2620"/>
    <ellipse cx="146" cy="117" rx="3" ry="2" fill="#f2a9a9" opacity=".85"/>
    <g>
      <ellipse cx="196" cy="146" rx="26" ry="17" fill="#c9b291"/>
      <ellipse cx="192" cy="141" rx="18" ry="11" fill="#e2cfae" opacity=".9"/>
      <circle cx="212" cy="138" r="2.2" fill="#2b2620"/>
      <circle cx="218" cy="136" r="2.2" fill="#2b2620"/>
      <path d="M172 152 l-6 8 M182 158 l-4 9 M194 160 l0 10 M206 158 l4 9 M216 152 l6 8" stroke="#b8a17e" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M196 128 q3 -7 8 -3" stroke="#8a8378" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    </g>`,
  /* M4 W4：失重漂浮 + 泡泡头盔 + 星尘（星空宇宙专用） */
  astro: `
    <g transform="rotate(-8 126 130)">
      <path d="M104 144 Q84 140 88 124 Q92 112 106 116" fill="#7cc47f"/>
      <ellipse cx="120" cy="136" rx="24" ry="17" fill="#7cc47f"/>
      <ellipse cx="119" cy="141" rx="14" ry="10" fill="#d9f0cf"/>
      <path d="M108 122 l5 -8 5 8 5 -7 4 7 5 -6 4 7 Z" fill="#5aa860"/>
      <rect x="106" y="150" width="9" height="11" rx="4" fill="#7cc47f" transform="rotate(14 110 155)"/>
      <rect x="124" y="150" width="9" height="11" rx="4" fill="#7cc47f" transform="rotate(-10 128 155)"/>
      <circle cx="140" cy="112" r="12" fill="#7cc47f"/>
      <circle cx="145" cy="109" r="3.6" fill="#ffffff"/>
      <circle cx="146" cy="109" r="1.8" fill="#2b2620"/>
      <ellipse cx="146" cy="117" rx="3" ry="2" fill="#f2a9a9" opacity=".85"/>
    </g>
    <circle cx="140" cy="104" r="18" fill="#bfe6ee" opacity=".28"/>
    <circle cx="140" cy="104" r="18" fill="none" stroke="#a8e4e8" stroke-width="2.4" opacity=".9"/>
    <ellipse cx="132" cy="92" rx="7" ry="4" fill="#ffffff" opacity=".65" transform="rotate(-28 132 92)"/>
    <g fill="#f4e9c8">
      <circle cx="58" cy="64" r="2"/><circle cx="222" cy="88" r="1.7"/><circle cx="84" cy="122" r="1.4"/>
      <circle cx="188" cy="58" r="1.5"/><circle cx="248" cy="126" r="1.9"/>
    </g>`,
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
  /* ---- W5 微观世界（mc-*）：放大镜下的水彩 ---- */
  'mc-home': `
    <rect width="300" height="200" fill="#e4f2d8"/>
    <path d="M30 30 Q60 18 88 34 Q70 24 48 34 Z" fill="#9fce8a"/>
    <path d="M14 60 q26 -34 58 -30 M14 60 q10 22 30 26 M72 30 q26 12 30 44 M14 60 q-8 30 12 50" stroke="#7cb56d" stroke-width="7" fill="none" stroke-linecap="round"/>
    <path d="M36 66 L64 52 M60 62 L84 44 M50 78 L78 62" stroke="#6aa85e" stroke-width="5" stroke-linecap="round"/>
    <path d="M0 120 Q150 100 300 118 L300 200 L0 200 Z" fill="#bfe0a8"/>
    <path d="M0 146 Q150 128 300 142 L300 200 L0 200 Z" fill="#aad494"/>
    <path d="M150 52 q10 -12 22 -6 q12 -8 20 2 q-14 -2 -21 3 q-10 -5 -21 1 Z" fill="#ffffff" opacity=".85"/>
    <g fill="#8fc47e"><circle cx="240" cy="70" r="6"/><circle cx="252" cy="60" r="4"/><circle cx="230" cy="56" r="3"/></g>`,
  'mc-grass': `
    <rect width="300" height="200" fill="#dff0e4"/>
    <path d="M10 200 Q18 60 34 26 Q40 70 52 96 Q52 40 70 14 Q66 72 76 112 Q84 66 98 44 Q92 104 100 130 Q108 88 122 70 Q112 122 118 146 L6 146 Z" fill="#7cc47f"/>
    <path d="M186 200 Q192 70 206 40 Q212 90 224 120 Q226 54 242 30 Q236 96 246 136 Q252 100 264 82 Q258 132 262 152 L182 152 Z" fill="#5da25f"/>
    <path d="M60 200 Q64 120 74 100 Q80 140 90 156 Q88 116 100 104 Q96 150 100 168 L58 168 Z" fill="#8fd08a"/>
    <path d="M0 176 Q150 162 300 174 L300 200 L0 200 Z" fill="#c9e4b2"/>
    <ellipse cx="232" cy="52" rx="12" ry="7" fill="#a8e4e8" opacity=".8"/>
    <ellipse cx="76" cy="44" rx="9" ry="5" fill="#a8e4e8" opacity=".7"/>`,
  'mc-dew': `
    <rect width="300" height="200" fill="#e0f0ea"/>
    <path d="M0 148 Q100 132 200 146 T300 140 L300 200 L0 200 Z" fill="#a5d4b4"/>
    <circle cx="118" cy="88" r="58" fill="#bfe6ee" opacity=".9"/>
    <circle cx="118" cy="88" r="58" fill="none" stroke="#ffffff" stroke-width="3" opacity=".7"/>
    <ellipse cx="98" cy="66" rx="16" ry="10" fill="#ffffff" opacity=".8" transform="rotate(-24 98 66)"/>
    <circle cx="118" cy="88" r="46" fill="none" stroke="#9fd2de" stroke-width="2" opacity=".7"/>
    <path d="M52 96 q14 -8 28 0 M168 84 q14 -8 28 0 M96 152 q16 -8 32 0 M186 156 q16 -8 32 0" stroke="#a5d4b4" stroke-width="6" stroke-linecap="round" fill="none"/>
    <ellipse cx="230" cy="70" rx="24" ry="14" fill="#bfe6ee" opacity=".65"/>
    <ellipse cx="236" cy="66" rx="8" ry="5" fill="#ffffff" opacity=".8" transform="rotate(-20 236 66)"/>`,
  'mc-fungus': `
    <rect width="300" height="200" fill="#f2ead6"/>
    <rect x="128" y="96" width="44" height="76" rx="16" fill="#e8dcc0"/>
    <path d="M96 104 Q104 40 150 32 Q196 40 204 104 Q150 120 96 104 Z" fill="#d9776b"/>
    <path d="M120 62 a10 10 0 1 0 14 12 a8 8 0 1 1 -14 -12 Z M176 70 a9 9 0 1 1 -12 10 a7 7 0 1 0 12 -10 Z" fill="#f2d3c2"/>
    <circle cx="136" cy="48" r="7" fill="#f2d3c2" opacity=".9"/>
    <circle cx="168" cy="56" r="5" fill="#f2d3c2" opacity=".8"/>
    <g fill="#e2cfae" opacity=".9"><circle cx="60" cy="168" r="4"/><circle cx="236" cy="160" r="5"/><circle cx="200" cy="174" r="3.4"/></g>
    <path d="M0 170 Q150 158 300 168 L300 200 L0 200 Z" fill="#dccba4"/>
    <g fill="#c9b291"><circle cx="52" cy="186" r="3"/><circle cx="260" cy="188" r="3"/><circle cx="120" cy="190" r="3"/></g>`,
  'mc-moss': `
    <rect width="300" height="200" fill="#d8ecc4"/>
    <path d="M0 96 Q150 76 300 92 L300 200 L0 200 Z" fill="#8fc47e"/>
    <path d="M0 122 Q150 102 300 118 L300 200 L0 200 Z" fill="#7cb56d"/>
    <path d="M0 152 Q150 136 300 148 L300 200 L0 200 Z" fill="#6aa85e"/>
    <g fill="#a5d494">
      <circle cx="40" cy="140" r="7"/><circle cx="58" cy="134" r="5"/><circle cx="74" cy="142" r="6"/>
      <circle cx="226" cy="150" r="6"/><circle cx="242" cy="144" r="5"/><circle cx="256" cy="152" r="7"/>
      <circle cx="150" cy="126" r="5"/><circle cx="164" cy="120" r="4"/>
    </g>
    <g fill="#c9e4b2">
      <circle cx="100" cy="158" r="5"/><circle cx="112" cy="152" r="4"/><circle cx="124" cy="160" r="4.6"/>
      <circle cx="190" cy="172" r="4.4"/><circle cx="202" cy="166" r="3.6"/>
    </g>`,
  'mc-feather': `
    <rect width="300" height="200" fill="#e8f0f2"/>
    <path d="M150 18 Q172 60 168 108 Q164 150 150 176 Q136 150 132 108 Q128 60 150 18 Z" fill="#f4f6f2"/>
    <path d="M150 24 Q166 62 162 106 Q158 146 150 170 Q142 146 138 106 Q134 62 150 24 Z" fill="#e2e8e4"/>
    <path d="M150 20 L150 180" stroke="#c9cfc8" stroke-width="3" stroke-linecap="round"/>
    <g stroke="#c9cfc8" stroke-width="2" stroke-linecap="round" fill="none" opacity=".9">
      <path d="M150 40 l-20 12 M150 40 l20 12 M150 64 l-24 14 M150 64 l24 14 M150 90 l-24 14 M150 90 l24 14 M150 116 l-22 13 M150 116 l22 13 M150 142 l-18 11 M150 142 l18 11"/>
    </g>
    <path d="M0 172 Q150 160 300 170 L300 200 L0 200 Z" fill="#b8d4b0"/>`,
  'mc-pollen': `
    <rect width="300" height="200" fill="#f6ecd4"/>
    <path d="M0 156 Q80 142 160 152 T300 148 L300 200 L0 200 Z" fill="#e8d5a0"/>
    <path d="M70 160 Q66 92 108 52 Q152 20 196 44 Q238 70 230 116 Q224 156 196 158 Z" fill="#f2c94e" opacity=".55"/>
    <ellipse cx="150" cy="88" rx="14" ry="26" fill="#e8b83a" opacity=".8"/>
    <path d="M150 62 l0 52 M150 70 l-16 -8 M150 70 l16 -8 M150 84 l-18 0 M150 84 l18 0 M150 98 l-14 8 M150 98 l14 8 M150 112 l-8 10 M150 112 l8 10" stroke="#d9a52e" stroke-width="3" stroke-linecap="round"/>
    <g fill="#f2c94e">
      <circle cx="66" cy="60" r="4"/><circle cx="238" cy="70" r="5"/><circle cx="248" cy="46" r="3"/>
      <circle cx="56" cy="110" r="3.4"/><circle cx="222" cy="120" r="4"/>
    </g>
    <g fill="#ffffff" opacity=".6"><circle cx="96" cy="40" r="6"/><circle cx="206" cy="28" r="5"/></g>`,
  'mc-spring': `
    <rect width="300" height="200" fill="#e2f0e6"/>
    <path d="M0 108 Q150 92 300 104 L300 200 L0 200 Z" fill="#a5d4b4"/>
    <ellipse cx="150" cy="140" rx="120" ry="38" fill="#9fd2de"/>
    <ellipse cx="150" cy="134" rx="104" ry="30" fill="#bfe6ee" opacity=".8"/>
    <path d="M76 132 q20 -10 40 0 M136 148 q20 -10 40 0 M196 128 q18 -9 36 0" stroke="#ffffff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".7"/>
    <path d="M40 96 q10 -22 24 -24 M258 88 q-8 -24 -24 -26" stroke="#7cb56d" stroke-width="6" fill="none" stroke-linecap="round"/>
    <g fill="#8fc47e"><circle cx="52" cy="66" r="7"/><circle cx="62" cy="58" r="5"/><circle cx="246" cy="58" r="7"/><circle cx="236" cy="50" r="5"/></g>
    <g fill="#ffffff" opacity=".8"><circle cx="96" cy="72" r="5"/><circle cx="214" cy="66" r="5.5"/><circle cx="160" cy="52" r="4"/></g>`,

  /* ---- W3 历史长廊（hg-*）：古卷朝代调色 ---- */
  'hg-gate': `
    <rect width="300" height="200" fill="#f0e6d2"/>
    <circle cx="52" cy="36" r="13" fill="#e8b08a"/>
    <path d="M0 118 Q150 104 300 114 L300 200 L0 200 Z" fill="#d9c9a8"/>
    <path d="M0 148 Q150 136 300 144 L300 200 L0 200 Z" fill="#c9b195"/>
    <rect x="40" y="78" width="15" height="72" fill="#a67b5b"/>
    <rect x="33" y="70" width="29" height="10" rx="2" fill="#8a6a4a"/>
    <rect x="245" y="78" width="15" height="72" fill="#a67b5b"/>
    <rect x="238" y="70" width="29" height="10" rx="2" fill="#8a6a4a"/>
    <path d="M100 112 L100 140 Q150 132 200 140 L200 112 Z" fill="#cbb896"/>
    <path d="M142 140 v-22 h16 v22 Z" fill="#8a6a4a"/>
    <path d="M60 70 q0 -14 6 -20" stroke="#b5432f" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <g fill="#ffffff" opacity=".6"><ellipse cx="92" cy="58" rx="20" ry="7"/><ellipse cx="112" cy="52" rx="12" ry="6"/></g>`,
  'hg-yin': `
    <rect width="300" height="200" fill="#ece6d0"/>
    <circle cx="246" cy="36" r="13" fill="#e8b08a"/>
    <path d="M0 124 Q150 110 300 122 L300 200 L0 200 Z" fill="#d9c9a8"/>
    <path d="M0 152 Q150 140 300 148 L300 200 L0 200 Z" fill="#c9b195"/>
    <path d="M40 52 q8 -8 16 0 q8 8 16 0" stroke="#a5845c" stroke-width="2" fill="none" opacity=".6"/>
    <path d="M64 66 q6 -6 12 0 q6 6 12 0" stroke="#a5845c" stroke-width="1.6" fill="none" opacity=".5"/>
    <path d="M212 84 L262 84 L254 108 Q237 116 220 108 Z" fill="#6f8f6a"/>
    <path d="M212 84 h50" stroke="#8fae86" stroke-width="3"/>
    <rect x="224" y="70" width="4" height="14" fill="#8fae86"/>
    <rect x="246" y="70" width="4" height="14" fill="#8fae86"/>
    <path d="M224 108 l-7 22 M237 110 l0 24 M252 108 l7 22" stroke="#6f8f6a" stroke-width="5" stroke-linecap="round"/>
    <circle cx="237" cy="94" r="4" fill="#8fae86" opacity=".85"/>`,
  'hg-zhou': `
    <rect width="300" height="200" fill="#f2ead6"/>
    <circle cx="48" cy="34" r="12" fill="#e8b08a"/>
    <path d="M0 118 Q60 96 120 112 T240 108 L240 118 Z" fill="#cbb896" opacity=".7"/>
    <path d="M0 150 Q150 138 300 146 L300 200 L0 200 Z" fill="#c9b195"/>
    <rect x="180" y="126" width="96" height="5" rx="2" fill="#b8926f"/>
    <rect x="180" y="134" width="96" height="5" rx="2" fill="#c9a486"/>
    <rect x="180" y="142" width="96" height="5" rx="2" fill="#b8926f"/>
    <rect x="180" y="150" width="96" height="5" rx="2" fill="#c9a486"/>
    <rect x="172" y="124" width="6" height="33" rx="3" fill="#8a6a4a"/>
    <rect x="272" y="124" width="6" height="33" rx="3" fill="#8a6a4a"/>
    <path d="M198 128 v4 M216 128 v4 M234 128 v4 M252 128 v4 M198 136 v4 M216 136 v4 M234 136 v4 M252 136 v4 M198 144 v4 M216 144 v4 M234 144 v4 M252 144 v4" stroke="#8a6a4a" stroke-width="1"/>
    <g fill="#ffffff" opacity=".6"><ellipse cx="110" cy="56" rx="22" ry="8"/></g>`,
  'hg-qin': `
    <rect width="300" height="200" fill="#f0e6d2"/>
    <circle cx="50" cy="34" r="12" fill="#e8b08a"/>
    <path d="M0 116 Q150 102 300 112 L300 200 L0 200 Z" fill="#d9c9a8"/>
    <path d="M0 150 Q150 138 300 146 L300 200 L0 200 Z" fill="#c9a486"/>
    <g>
      <path d="M224 93 l3 -7 3 7 Z" fill="#8a6a4a"/>
      <circle cx="227" cy="104" r="8" fill="#b8926f"/>
      <path d="M215 150 L215 116 q12 -9 24 0 L239 150 Z" fill="#b8926f"/>
    </g>
    <g opacity=".75">
      <path d="M256 96 l2.6 -6 2.6 6 Z" fill="#8a6a4a"/>
      <circle cx="259" cy="106" r="7" fill="#b8926f"/>
      <path d="M248 150 L248 117 q11 -8 22 0 L270 150 Z" fill="#b8926f"/>
    </g>
    <g opacity=".5">
      <circle cx="287" cy="110" r="6" fill="#b8926f"/>
      <path d="M277 150 L277 120 q10 -7 20 0 L297 150 Z" fill="#b8926f"/>
    </g>
    <g fill="#ffffff" opacity=".55"><ellipse cx="120" cy="60" rx="24" ry="8"/><ellipse cx="142" cy="54" rx="13" ry="6"/></g>`,
  'hg-han': `
    <rect width="300" height="200" fill="#f4e2c2"/>
    <circle cx="52" cy="36" r="14" fill="#e8956b"/>
    <path d="M170 112 L210 84 L250 112 Z" fill="#c4ccc0" opacity=".8"/>
    <path d="M0 118 Q90 100 180 112 T300 106 L300 200 L0 200 Z" fill="#e0c9a0"/>
    <path d="M0 148 Q100 134 200 144 T300 138 L300 200 L0 200 Z" fill="#d4b788"/>
    <g fill="#6b5138">
      <ellipse cx="234" cy="134" rx="16" ry="8"/>
      <ellipse cx="228" cy="126" rx="5" ry="5"/>
      <ellipse cx="240" cy="126" rx="5" ry="5"/>
      <rect x="247" y="116" width="5" height="18" rx="2" transform="rotate(16 250 125)"/>
      <circle cx="255" cy="114" r="4"/>
      <rect x="224" y="140" width="3.6" height="14"/>
      <rect x="231" y="140" width="3.6" height="14"/>
      <rect x="237" y="140" width="3.6" height="14"/>
      <rect x="244" y="140" width="3.6" height="14"/>
    </g>
    <g fill="#6b5138" opacity=".7">
      <ellipse cx="278" cy="140" rx="11" ry="5.6"/>
      <ellipse cx="274" cy="134" rx="3.4" ry="3.4"/>
      <ellipse cx="282" cy="134" rx="3.4" ry="3.4"/>
    </g>
    <path d="M60 160 q16 -8 32 0 M160 168 q16 -8 32 0" stroke="#c9a486" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>`,
  'hg-tang': `
    <rect width="300" height="200" fill="#f0e6d2"/>
    <path d="M0 124 Q150 110 300 120 L300 200 L0 200 Z" fill="#d9c9a8"/>
    <path d="M0 152 Q150 140 300 148 L300 200 L0 200 Z" fill="#c9b195"/>
    <circle cx="232" cy="64" r="26" fill="#d4a94e"/>
    <circle cx="232" cy="64" r="21" fill="none" stroke="#b5852e" stroke-width="1.6"/>
    <circle cx="232" cy="64" r="12" fill="#e8c86a"/>
    <circle cx="232" cy="64" r="7" fill="#f4e0a0"/>
    <path d="M232 34 v-4 M232 98 v-4 M202 64 h-4 M262 64 h-4 M211 43 l-3 -3 M253 43 l3 -3 M211 85 l-3 3 M253 85 l3 3" stroke="#b5852e" stroke-width="2"/>
    <ellipse cx="120" cy="52" rx="24" ry="9" fill="#ffffff" opacity=".6"/>
    <g fill="#e8a4b8"><circle cx="42" cy="150" r="5"/><circle cx="54" cy="144" r="4"/><circle cx="66" cy="152" r="4.6"/></g>`,
  'hg-song': `
    <rect width="300" height="200" fill="#f4f1ea"/>
    <path d="M0 108 Q60 88 120 104 T240 100 L240 200 L0 200 Z" fill="#d9d2c0"/>
    <path d="M0 150 Q150 138 300 146 L300 200 L0 200 Z" fill="#c9c2b0"/>
    <rect x="178" y="118" width="54" height="36" rx="3" fill="#ffffff" stroke="#b8b0a4"/>
    <rect x="232" y="118" width="54" height="36" rx="3" fill="#ffffff" stroke="#b8b0a4"/>
    <rect x="228" y="130" width="8" height="12" fill="#d9d2c0"/>
    <path d="M188 126 h34 M188 132 h34 M188 138 h34 M188 144 h34 M240 126 h34 M240 132 h34 M240 138 h34 M240 144 h34" stroke="#8a8378" stroke-width="1.4" opacity=".7"/>
    <path d="M28 18 q-10 26 6 52" stroke="#5a5650" stroke-width="2.6" fill="none"/>
    <g fill="#c25f54"><circle cx="26" cy="30" r="3"/><circle cx="34" cy="46" r="3.4"/><circle cx="24" cy="60" r="2.6"/></g>
    <ellipse cx="120" cy="60" rx="22" ry="8" fill="#ffffff" opacity=".55"/>`,
  'hg-ming': `
    <rect width="300" height="200" fill="#f0e6d2"/>
    <circle cx="60" cy="38" r="14" fill="#e8b83a"/>
    <path d="M0 118 Q150 110 300 118 L300 200 L0 200 Z" fill="#7fa8c2"/>
    <path d="M0 130 Q150 122 300 130 L300 200 L0 200 Z" fill="#6f96b2"/>
    <path d="M202 140 L274 140 L262 152 L212 152 Z" fill="#8a6a4a"/>
    <rect x="234" y="84" width="4" height="56" fill="#6b5138"/>
    <path d="M240 86 L272 92 L272 128 L240 134 Z" fill="#d4b788" stroke="#8a6a4a" stroke-width="1.4"/>
    <path d="M240 96 h32 M240 106 h32 M240 116 h30" stroke="#a5845c" stroke-width="1.2"/>
    <path d="M236 82 l14 4 -14 4 Z" fill="#b5432f"/>
    <path d="M20 148 q14 -6 28 0 M84 158 q14 -6 28 0 M150 150 q14 -6 28 0" stroke="#a8c8da" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
    <ellipse cx="120" cy="56" rx="26" ry="9" fill="#ffffff" opacity=".65"/>`,

  /* ---- W4 星空宇宙（sp-*）：深空 + astro 姿势 ---- */
  'sp-launch': `
    <rect width="300" height="200" fill="#101538"/>
    <g fill="#f4e9c8"><circle cx="40" cy="36" r="2"/><circle cx="90" cy="70" r="1.6"/><circle cx="140" cy="30" r="2.2"/><circle cx="196" cy="58" r="1.4"/><circle cx="60" cy="110" r="1.4"/></g>
    <path d="M0 158 Q150 146 300 158 L300 200 L0 200 Z" fill="#3a4a6e"/>
    <path d="M0 176 Q150 168 300 176 L300 200 L0 200 Z" fill="#2e3c5c"/>
    <rect x="240" y="60" width="14" height="98" rx="6" fill="#d8dce8"/>
    <rect x="243" y="54" width="8" height="8" rx="2" fill="#d8544a"/>
    <circle cx="247" cy="92" r="4" fill="#7fa8d9"/>
    <path d="M262 158 L262 76 M262 76 L272 62 M262 76 L254 62" stroke="#8a92a8" stroke-width="3" fill="none"/>
    <path d="M247 158 q-8 18 0 34 q8 -16 0 -34" fill="#ff9a3c"/>
    <path d="M247 158 q-4 10 0 20 q4 -10 0 -20" fill="#ffd88a"/>
    <ellipse cx="240" cy="164" rx="26" ry="7" fill="#a8b0c2" opacity=".6"/>
    <ellipse cx="266" cy="168" rx="20" ry="6" fill="#a8b0c2" opacity=".5"/>`,
  'sp-moon': `
    <rect width="300" height="200" fill="#0c0e28"/>
    <g fill="#f4e9c8"><circle cx="52" cy="30" r="1.8"/><circle cx="98" cy="52" r="1.4"/><circle cx="150" cy="26" r="2"/><circle cx="210" cy="44" r="1.5"/><circle cx="262" cy="24" r="1.8"/><circle cx="34" cy="84" r="1.3"/></g>
    <circle cx="62" cy="52" r="20" fill="#7fa8d9"/>
    <path d="M46 46 q8 -8 16 -2 q8 4 18 0" stroke="#5aa860" stroke-width="4" fill="none"/>
    <circle cx="56" cy="58" r="5" fill="#a8e4e8" opacity=".8"/>
    <path d="M0 140 Q150 126 300 140 L300 200 L0 200 Z" fill="#b8b8c2"/>
    <path d="M0 164 Q150 154 300 164 L300 200 L0 200 Z" fill="#a8a8b4"/>
    <g fill="#8a8a96" opacity=".7"><ellipse cx="60" cy="176" rx="12" ry="6"/><ellipse cx="140" cy="188" rx="9" ry="4.4"/><ellipse cx="228" cy="172" rx="14" ry="7"/><ellipse cx="268" cy="190" rx="8" ry="4"/></g>
    <path d="M54 178 a5 3 0 1 0 5 3" fill="none" stroke="#d4d4dc" stroke-width="1.4" opacity=".7"/>
    <g fill="#ffffff" opacity=".5"><circle cx="120" cy="120" r="1"/><circle cx="190" cy="108" r="1.2"/><circle cx="80" cy="100" r="1"/></g>`,
  'sp-mars': `
    <rect width="300" height="200" fill="#1a1028"/>
    <g fill="#f4e9c8"><circle cx="54" cy="28" r="1.8"/><circle cx="120" cy="46" r="1.4"/><circle cx="196" cy="30" r="2"/><circle cx="36" cy="96" r="1.5"/></g>
    <circle cx="240" cy="40" r="5" fill="#8a8f9e"/>
    <circle cx="256" cy="28" r="3" fill="#a8adb8"/>
    <circle cx="58" cy="60" r="9" fill="#e8a4a0" opacity=".9"/>
    <path d="M0 128 L60 96 L120 128 L180 104 L240 128 L300 112 L300 134 L0 134 Z" fill="#8a3a28"/>
    <path d="M0 136 Q150 124 300 136 L300 200 L0 200 Z" fill="#c96b4a"/>
    <path d="M0 166 Q80 154 160 164 T300 158 L300 200 L0 200 Z" fill="#b85a3c"/>
    <path d="M40 176 q30 -10 60 0 M170 184 q30 -10 60 0" stroke="#e8896a" stroke-width="3" fill="none" opacity=".6"/>`,
  'sp-belt': `
    <rect width="300" height="200" fill="#0e1030"/>
    <g fill="#f4e9c8"><circle cx="30" cy="40" r="1.6"/><circle cx="130" cy="22" r="1.4"/><circle cx="250" cy="34" r="1.8"/><circle cx="90" cy="60" r="1.2"/><circle cx="200" cy="70" r="1.4"/><circle cx="270" cy="120" r="1.6"/></g>
    <circle cx="232" cy="52" r="16" fill="#3a4468"/>
    <g fill="#8a8f9e">
      <path d="M20 60 l10 -6 8 8 -8 6 Z"/>
      <circle cx="66" cy="80" r="7"/>
      <path d="M96 104 l14 -6 8 12 -12 8 Z"/>
      <circle cx="140" cy="128" r="9"/>
      <path d="M176 150 l12 -8 10 10 -10 8 Z"/>
      <circle cx="222" cy="168" r="8"/>
    </g>
    <g fill="#6e7480"><circle cx="48" cy="72" r="2"/><circle cx="86" cy="96" r="2.4"/><circle cx="122" cy="118" r="2"/><circle cx="166" cy="142" r="2.6"/><circle cx="204" cy="162" r="2.2"/></g>`,
  'sp-comet': `
    <rect width="300" height="200" fill="#101538"/>
    <g fill="#f4e9c8"><circle cx="40" cy="120" r="1.6"/><circle cx="80" cy="160" r="1.8"/><circle cx="130" cy="180" r="1.4"/><circle cx="220" cy="168" r="1.6"/><circle cx="280" cy="130" r="1.4"/><circle cx="262" cy="90" r="1.2"/></g>
    <path d="M238 30 Q150 60 60 130 Q140 80 244 44 Z" fill="#a8c8f0" opacity=".35"/>
    <path d="M238 30 Q160 62 96 108 Q168 74 244 42 Z" fill="#a8c8f0" opacity=".5"/>
    <path d="M238 30 Q190 52 150 84 Q200 58 244 40 Z" fill="#d4e4f8" opacity=".7"/>
    <circle cx="244" cy="34" r="14" fill="#f4e9c8" opacity=".3"/>
    <circle cx="244" cy="34" r="9" fill="#f4e9c8"/>
    <circle cx="244" cy="34" r="4" fill="#ffffff"/>`,
  'sp-nebula': `
    <rect width="300" height="200" fill="#1a1442"/>
    <ellipse cx="150" cy="90" rx="90" ry="56" fill="#d9a0c2" opacity=".28"/>
    <ellipse cx="180" cy="80" rx="64" ry="40" fill="#a874d9" opacity=".3"/>
    <ellipse cx="120" cy="104" rx="52" ry="32" fill="#7fb8d9" opacity=".26"/>
    <ellipse cx="150" cy="92" rx="28" ry="18" fill="#f2c1d9" opacity=".4"/>
    <g fill="#ffffff"><circle cx="90" cy="60" r="2"/><circle cx="210" cy="54" r="2.4"/><circle cx="250" cy="120" r="1.8"/><circle cx="60" cy="130" r="1.6"/><circle cx="160" cy="40" r="1.4"/><circle cx="130" cy="150" r="2"/></g>
    <path d="M210 52 v6 M207 55 h6" stroke="#ffffff" stroke-width="1.4"/>
    <circle cx="210" cy="55" r="2.6" fill="#f4e9c8"/>`,
  'sp-blackhole': `
    <rect width="300" height="200" fill="#08080f"/>
    <g fill="#f4e9c8"><circle cx="34" cy="30" r="1.6"/><circle cx="70" cy="60" r="1.2"/><circle cx="44" cy="150" r="1.8"/><circle cx="80" cy="172" r="1.3"/><circle cx="262" cy="160" r="1.6"/><circle cx="244" cy="42" r="1.4"/></g>
    <g transform="rotate(-14 150 78)">
      <ellipse cx="150" cy="78" rx="52" ry="16" fill="none" stroke="#ff9a3c" stroke-width="7" opacity=".85"/>
      <ellipse cx="150" cy="78" rx="40" ry="11" fill="none" stroke="#ffd88a" stroke-width="4" opacity=".9"/>
    </g>
    <path d="M112 66 Q150 40 188 66" fill="none" stroke="#ff9a3c" stroke-width="4" opacity=".7"/>
    <circle cx="150" cy="78" r="20" fill="none" stroke="#ffd88a" stroke-width="2" opacity=".3"/>
    <circle cx="150" cy="78" r="17" fill="#08080f"/>
    <circle cx="150" cy="78" r="17" fill="none" stroke="#ffb86a" stroke-width="1.6" opacity=".8"/>`,

  /* ---- W6 山海经（sh-*）：重彩桃粉青绿 ---- */
  'sh-foot': `
    <rect width="300" height="200" fill="#f2e6da"/>
    <circle cx="52" cy="36" r="13" fill="#e8b08a"/>
    <path d="M0 108 L48 78 L96 108 Z" fill="#7fbfa8" opacity=".9"/>
    <path d="M180 106 L232 72 L300 106 Z" fill="#5f9e8f" opacity=".9"/>
    <path d="M0 118 Q150 104 300 116 L300 200 L0 200 Z" fill="#a8cfa0"/>
    <path d="M0 150 Q150 140 300 148 L300 200 L0 200 Z" fill="#8fbf8c"/>
    <path d="M188 150 L212 150 L226 106 L200 106 Z" fill="#c9b195"/>
    <ellipse cx="90" cy="88" rx="30" ry="9" fill="#ffffff" opacity=".55"/>
    <ellipse cx="230" cy="80" rx="26" ry="8" fill="#ffffff" opacity=".5"/>
    <g fill="#e8a4b8"><circle cx="40" cy="130" r="3"/><circle cx="262" cy="158" r="3"/><circle cx="200" cy="168" r="2.6"/></g>`,
  'sh-qingqiu': `
    <rect width="300" height="200" fill="#f8e8ee"/>
    <path d="M0 124 Q150 108 300 118 L300 200 L0 200 Z" fill="#a8cfa0"/>
    <path d="M0 152 Q150 138 300 148 L300 200 L0 200 Z" fill="#8fbf8c"/>
    <path d="M120 138 Q180 118 240 138 L240 152 Q180 138 120 152 Z" fill="#8fbf8c" opacity=".8"/>
    <path d="M52 148 q-2 -30 4 -44" stroke="#8a6a4a" stroke-width="5" fill="none" stroke-linecap="round"/>
    <g fill="#f2b8c8"><circle cx="44" cy="92" r="14"/><circle cx="66" cy="84" r="12"/><circle cx="56" cy="104" r="11"/><circle cx="34" cy="108" r="9"/></g>
    <circle cx="78" cy="98" r="8" fill="#e8a4b8"/>
    <path d="M262 150 q-2 -26 4 -38" stroke="#8a6a4a" stroke-width="4.4" fill="none" stroke-linecap="round"/>
    <g fill="#f2b8c8" opacity=".85"><circle cx="258" cy="102" r="11"/><circle cx="278" cy="96" r="9"/><circle cx="268" cy="114" r="8"/></g>
    <g fill="#f2b8c8"><circle cx="110" cy="170" r="2.4"/><circle cx="170" cy="180" r="2"/><circle cx="230" cy="166" r="2.6"/><circle cx="90" cy="186" r="2"/></g>`,
  'sh-buzhou': `
    <rect width="300" height="200" fill="#ece4dc"/>
    <path d="M0 130 Q150 116 300 126 L300 200 L0 200 Z" fill="#b8a486"/>
    <path d="M0 158 Q150 148 300 156 L300 200 L0 200 Z" fill="#a8947c"/>
    <path d="M208 150 L252 84 L300 150 Z" fill="#8a7a68" opacity=".85"/>
    <path d="M62 152 L52 62 Q60 46 78 42 L84 54 L76 152 Z" fill="#b8a486"/>
    <path d="M52 62 Q60 46 78 42 L80 56 Q66 60 58 64 Z" fill="#d4c2a8"/>
    <path d="M70 132 l4 -18 -2 -16" stroke="#8a6a4a" stroke-width="2" fill="none"/>
    <g fill="#a8947c"><circle cx="62" cy="156" r="7"/><circle cx="76" cy="160" r="5"/><circle cx="50" cy="160" r="4"/></g>
    <path d="M200 48 q14 -12 30 -2 q16 8 34 2" stroke="#e8888a" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>`,
  'sh-swamp': `
    <rect width="300" height="200" fill="#4a5e58"/>
    <ellipse cx="150" cy="86" rx="120" ry="20" fill="#a8bdb4" opacity=".3"/>
    <path d="M0 112 L50 88 L100 112 L160 96 L220 112 L280 100 L300 112 L300 122 L0 122 Z" fill="#384a44"/>
    <path d="M0 126 Q150 118 300 126 L300 200 L0 200 Z" fill="#3a5450"/>
    <path d="M0 158 Q150 150 300 158 L300 200 L0 200 Z" fill="#2e4440"/>
    <path d="M30 140 h24 M76 148 h18 M120 138 h28 M176 152 h20 M226 142 h26 M260 166 h20" stroke="#6a8a84" stroke-width="2.4" opacity=".7" stroke-linecap="round"/>
    <path d="M28 148 q-4 -30 2 -46 M40 148 q0 -26 8 -38 M252 150 q2 -28 -2 -42 M264 150 q4 -24 -4 -40" stroke="#5a7a6a" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <ellipse cx="30" cy="98" rx="3.6" ry="8" fill="#6b5138"/><ellipse cx="48" cy="108" rx="3" ry="7" fill="#6b5138"/><ellipse cx="250" cy="104" rx="3.4" ry="7.6" fill="#6b5138"/>
    <circle cx="212" cy="118" r="3" fill="#a8e4c8" opacity=".8"/><circle cx="70" cy="122" r="2.4" fill="#a8e4c8" opacity=".6"/>`,
  'sh-xuanpu': `
    <rect width="300" height="200" fill="#f2e6da"/>
    <circle cx="54" cy="34" r="12" fill="#e8b83a"/>
    <path d="M40 88 L76 66 L112 88 L104 100 Q76 92 48 100 Z" fill="#8fbf8c" opacity=".8"/>
    <path d="M48 100 Q76 92 104 100 L82 118 Q76 104 64 116 Z" fill="#b8a486" opacity=".7"/>
    <path d="M192 96 L242 62 L292 96 L282 108 Q242 100 202 108 Z" fill="#7fbfa8"/>
    <path d="M202 108 Q242 100 282 108 L252 146 Q242 132 224 142 Z" fill="#b8a486"/>
    <path d="M258 84 q0 -14 6 -18" stroke="#8a6a4a" stroke-width="3" fill="none"/>
    <circle cx="266" cy="62" r="8" fill="#5aa860"/>
    <path d="M192 96 L242 62 L292 96" stroke="#c9a24e" stroke-width="1.6" fill="none" opacity=".8"/>
    <path d="M0 150 Q60 142 120 150 T240 148 L300 150 L300 200 L0 200 Z" fill="#ffffff" opacity=".85"/>
    <path d="M0 168 Q80 160 160 168 T300 166 L300 200 L0 200 Z" fill="#f4f0e8" opacity=".9"/>`,
  'sh-kunlun': `
    <rect width="300" height="200" fill="#e8f0f4"/>
    <circle cx="48" cy="32" r="12" fill="#ffd88a"/>
    <path d="M0 120 Q60 100 120 116 T240 112 L240 124 L0 124 Z" fill="#c4d8e0"/>
    <path d="M0 148 L36 112 L76 148 Z" fill="#dce8ee"/>
    <path d="M224 148 L268 104 L300 148 Z" fill="#dce8ee"/>
    <path d="M60 148 L140 68 L220 148 Z" fill="#f4f8fc"/>
    <path d="M140 68 L108 96 L128 104 L112 120 L134 128 L140 148 Z" fill="#b8ccd4"/>
    <path d="M140 68 L172 98 L152 106 L168 122 L146 130 Z" fill="#c9dbe2"/>
    <rect x="128" y="132" width="24" height="16" fill="#c9a24e"/>
    <path d="M124 132 L140 122 L156 132 Z" fill="#e8c86a"/>
    <path d="M0 148 Q150 140 300 148 L300 200 L0 200 Z" fill="#c4d8e0"/>
    <path d="M0 176 Q150 168 300 176 L300 200 L0 200 Z" fill="#b8ccd4"/>
    <ellipse cx="196" cy="70" rx="26" ry="8" fill="#ffffff" opacity=".8"/>`,
  'sh-baize': `
    <rect width="300" height="200" fill="#f8f2ea"/>
    <circle cx="52" cy="34" r="12" fill="#e8b08a"/>
    <path d="M0 122 Q150 104 300 120 L300 200 L0 200 Z" fill="#efe8dc"/>
    <path d="M0 152 Q150 140 300 150 L300 200 L0 200 Z" fill="#e4dbc8"/>
    <path d="M0 122 Q40 112 80 118 L80 124 L0 126 Z" fill="#7fbfa8" opacity=".5"/>
    <path d="M96 70 q-16 -14 2 -22 q16 -7 26 6 q8 12 -4 20" stroke="#ffffff" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M96 70 q-16 -14 2 -22" stroke="#c9a24e" stroke-width="1.4" fill="none" opacity=".6"/>
    <path d="M210 56 q-14 -12 2 -19 q14 -6 22 5" stroke="#ffffff" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <path d="M160 96 q-12 -10 2 -16 q12 -5 20 4" stroke="#f2e8d8" stroke-width="3" fill="none" stroke-linecap="round"/>
    <rect x="248" y="130" width="18" height="18" rx="3" fill="#b5432f" opacity=".85"/>
    <rect x="253" y="135" width="8" height="8" fill="#f8f2ea" opacity=".9"/>`,

  /* ---- W7 取经路（xw-*）：水墨宣纸（火焰山赭红特例） ---- */
  'xw-changan': `
    <rect width="300" height="200" fill="#f4f1ea"/>
    <circle cx="52" cy="34" r="11" fill="#e0c9a8"/>
    <path d="M0 140 Q60 126 120 134 T240 130 L240 140 Z" fill="#c4bfb2" opacity=".6"/>
    <path d="M64 122 L64 58 L76 48 L88 58 L88 122 Z" fill="#c4bfb2"/>
    <path d="M60 58 L76 42 L92 58 Z" fill="#a8a29a"/>
    <rect x="72" y="78" width="8" height="8" fill="#f4f1ea"/>
    <path d="M190 140 L190 96 L270 96 L270 140 Z" fill="#cbb896"/>
    <path d="M182 96 L230 74 L278 96 Z" fill="#5a5650"/>
    <path d="M182 96 q-6 6 -12 4 M278 96 q6 6 12 4" stroke="#5a5650" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M226 140 v-26 h12 v26 Z" fill="#807b73"/>
    <path d="M0 140 Q150 132 300 140 L300 200 L0 200 Z" fill="#e0dacd"/>
    <path d="M0 166 Q150 158 300 166 L300 200 L0 200 Z" fill="#d4cec0"/>
    <path d="M20 174 h18 M60 180 h18 M110 172 h18 M160 182 h18 M210 176 h18" stroke="#c4bfb2" stroke-width="1.6"/>`,
  'xw-liangshan': `
    <rect width="300" height="200" fill="#f4f1ea"/>
    <path d="M0 118 Q80 104 160 114 T300 110 L300 120 L0 120 Z" fill="#c4bfb2" opacity=".7"/>
    <path d="M0 120 Q150 112 300 120 L300 200 L0 200 Z" fill="#b8b4aa"/>
    <path d="M0 152 Q150 144 300 152 L300 200 L0 200 Z" fill="#a8a49a"/>
    <path d="M28 132 q16 -6 32 0 M104 142 q16 -6 32 0 M180 134 q16 -6 32 0 M66 162 q16 -6 32 0 M218 158 q16 -6 32 0" stroke="#d4d0c6" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".8"/>
    <path d="M34 150 q-4 -34 2 -52 M48 150 q-2 -30 8 -44" stroke="#807b73" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <ellipse cx="36" cy="94" rx="3.4" ry="9" fill="#6b5138"/><ellipse cx="58" cy="102" rx="3" ry="8" fill="#6b5138"/>
    <path d="M262 154 q2 -30 -4 -46" stroke="#807b73" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <ellipse cx="258" cy="104" rx="3.2" ry="8" fill="#6b5138"/>
    <path d="M150 128 Q166 138 150 146 Q134 138 150 128 Z" fill="#5a5650"/>
    <path d="M204 108 q4 -4 8 0 q-4 4 -8 0 Z" fill="#5a5650"/>`,
  'xw-gaolao': `
    <rect width="300" height="200" fill="#f4f1ea"/>
    <circle cx="250" cy="36" r="11" fill="#e0c9a8"/>
    <path d="M0 128 Q150 116 300 126 L300 200 L0 200 Z" fill="#e0dacd"/>
    <path d="M0 158 Q150 148 300 156 L300 200 L0 200 Z" fill="#d4cec0"/>
    <path d="M20 172 q60 -8 120 -2 M160 186 q60 -8 120 -2" stroke="#c4bfb2" stroke-width="2.6" fill="none"/>
    <path d="M206 140 L206 100 L276 100 L276 140 Z" fill="#cbb896"/>
    <path d="M198 100 L241 76 L284 100 Z" fill="#5a5650"/>
    <path d="M206 96 l6 -8 M224 90 l6 -8 M242 88 l6 -8 M260 90 l6 -8" stroke="#5a5650" stroke-width="2"/>
    <rect x="232" y="116" width="18" height="24" rx="2" fill="#8a6a4a"/>
    <rect x="212" y="112" width="10" height="10" fill="#f4f1ea" stroke="#8a6a4a" stroke-width="1.4"/>
    <path d="M30 148 L30 136 M46 148 L46 134 M62 148 L62 136 M78 148 L78 134 M26 142 h58" stroke="#a5845c" stroke-width="2.2"/>
    <path d="M44 130 q0 -14 -4 -20" stroke="#807b73" stroke-width="3" fill="none"/>
    <circle cx="36" cy="104" r="9" fill="#807b73" opacity=".6"/>`,
  'xw-liusha': `
    <rect width="300" height="200" fill="#f4f1ea"/>
    <path d="M0 118 Q80 104 160 112 T300 108 L300 200 L0 200 Z" fill="#e0dacd"/>
    <path d="M180 118 L224 92 L268 118 Z" fill="#d4c0a0" opacity=".7"/>
    <path d="M0 128 Q150 120 300 128 L300 200 L0 200 Z" fill="#c9a96e"/>
    <path d="M0 160 Q150 152 300 160 L300 200 L0 200 Z" fill="#bd9a58"/>
    <path d="M24 140 q18 -8 36 0 M96 136 q18 -8 36 0 M180 142 q18 -8 36 0 M52 168 q18 -8 36 0 M140 172 q18 -8 36 0 M232 170 q18 -8 36 0" stroke="#e0c488" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
    <path d="M108 128 Q130 118 152 128 Z" fill="#d4c0a0"/>
    <path d="M60 116 q0 -10 -4 -14" stroke="#807b73" stroke-width="2.4" fill="none"/>
    <circle cx="54" cy="98" r="6" fill="#807b73" opacity=".6"/>`,
  'xw-tongtian': `
    <rect width="300" height="200" fill="#f4f1ea"/>
    <path d="M0 114 Q70 100 140 110 T300 106 L300 200 L0 200 Z" fill="#d4cec0"/>
    <path d="M0 124 Q150 116 300 124 L300 200 L0 200 Z" fill="#a8c2cc"/>
    <path d="M0 158 Q150 150 300 158 L300 200 L0 200 Z" fill="#98b4c0"/>
    <path d="M30 138 q16 -6 32 0 M120 144 q16 -6 32 0 M210 140 q16 -6 32 0 M70 172 q16 -6 32 0 M180 178 q16 -6 32 0" stroke="#c4d4da" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="M178 150 Q232 100 286 150" stroke="#5a5650" stroke-width="7" fill="none"/>
    <path d="M178 150 Q232 100 286 150 L286 136 Q232 88 178 136 Z" fill="#807b73" opacity=".3"/>
    <path d="M182 146 L282 146" stroke="#5a5650" stroke-width="3"/>
    <path d="M192 146 v-10 M212 140 v-10 M232 137 v-10 M252 137 v-10 M272 140 v-10" stroke="#5a5650" stroke-width="2"/>`,
  'xw-huoyan': `
    <rect width="300" height="200" fill="#e8956b"/>
    <circle cx="56" cy="40" r="14" fill="#b5432f"/>
    <path d="M0 146 L70 78 L130 118 L200 66 L270 122 L300 96 L300 146 Z" fill="#c2543f"/>
    <path d="M70 78 L96 102 L82 110 L104 128 L86 138" stroke="#8a3a28" stroke-width="2.4" fill="none"/>
    <path d="M200 66 L224 92 L208 102 L230 120 L212 130" stroke="#8a3a28" stroke-width="2.4" fill="none"/>
    <path d="M84 104 q-4 -14 6 -20 q-2 10 4 16 Z" fill="#e86a3c"/>
    <path d="M212 92 q-4 -14 6 -20 q-2 10 4 16 Z" fill="#ff9a3c"/>
    <path d="M148 132 q-4 -12 6 -18 q-2 8 4 14 Z" fill="#e86a3c"/>
    <path d="M0 146 Q150 138 300 146 L300 200 L0 200 Z" fill="#b85a3c"/>
    <path d="M0 172 Q150 164 300 172 L300 200 L0 200 Z" fill="#a84a34"/>
    <path d="M60 60 q6 -10 2 -18 M264 58 q-6 -10 -2 -18" stroke="#f4b088" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".8"/>`,
  'xw-panling': `
    <rect width="300" height="200" fill="#f4f1ea"/>
    <path d="M0 120 Q60 102 120 112 T300 108 L300 200 L0 200 Z" fill="#d4cec0"/>
    <path d="M0 156 Q150 146 300 154 L300 200 L0 200 Z" fill="#c4bfb2"/>
    <path d="M160 152 L200 118 L244 152 Z" fill="#807b73"/>
    <path d="M210 130 L232 152 L188 152 Z" fill="#a8a29a" opacity=".7"/>
    <path d="M300 60 q-30 6 -46 26 M262 74 q-10 2 -16 10" stroke="#5a5650" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <g stroke="#a8a29a" stroke-width="1.1" fill="none" opacity=".7">
      <path d="M238 66 L298 46 M238 66 L294 74 M238 66 L286 92 M238 66 L270 104 M238 66 L250 108"/>
      <path d="M258 58 q6 12 -2 22 M272 56 q8 14 -4 26 M284 62 q10 12 -2 26"/>
    </g>
    <path d="M36 118 q4 14 -2 26 q-4 10 2 20" stroke="#807b73" stroke-width="2.2" fill="none"/>
    <ellipse cx="40" cy="132" rx="4" ry="8" fill="#807b73" opacity=".7" transform="rotate(24 40 132)"/>
    <path d="M20 172 Q100 158 190 170 T300 168" stroke="#d4cec0" stroke-width="10" fill="none" opacity=".8"/>`,
  'xw-xiaoleiyin': `
    <rect width="300" height="200" fill="#f4f1ea"/>
    <path d="M0 116 Q80 100 160 110 T300 106 L300 200 L0 200 Z" fill="#d4cec0"/>
    <path d="M200 142 L200 106 L280 106 L280 142 Z" fill="#cbb896"/>
    <path d="M192 106 L240 82 L288 106 Z" fill="#5a5650"/>
    <path d="M240 82 L240 94" stroke="#c25f54" stroke-width="4"/>
    <circle cx="240" cy="80" r="3.4" fill="#c25f54"/>
    <path d="M192 106 q-6 6 -12 4 M288 106 q6 6 12 4" stroke="#5a5650" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M232 142 v-22 h14 v22 Z" fill="#807b73"/>
    <circle cx="212" cy="120" r="5" fill="#f4f1ea" stroke="#c25f54" stroke-width="1.6"/>
    <circle cx="268" cy="120" r="5" fill="#f4f1ea" stroke="#c25f54" stroke-width="1.6"/>
    <path d="M76 152 L96 152 L92 164 L80 164 Z" fill="#807b73"/>
    <path d="M80 152 h12 l-2 -6 h-8 Z" fill="#c25f54"/>
    <path d="M82 140 q2 -6 0 -10 M88 140 q-2 -6 0 -10" stroke="#c4bfb2" stroke-width="2" fill="none"/>
    <path d="M0 152 Q150 144 300 152 L300 200 L0 200 Z" fill="#e0dacd"/>
    <path d="M0 176 Q150 168 300 176 L300 200 L0 200 Z" fill="#d4cec0"/>`,
  'xw-lingshan': `
    <rect width="300" height="200" fill="#f4eddc"/>
    <circle cx="150" cy="78" r="52" fill="none" stroke="#e8c86a" stroke-width="2.4" opacity=".55"/>
    <circle cx="150" cy="78" r="44" fill="none" stroke="#c9a24e" stroke-width="1.4" opacity=".4"/>
    <path d="M0 148 L56 108 L112 148 Z" fill="#7fbfa8" opacity=".55"/>
    <path d="M188 148 L244 104 L300 148 Z" fill="#7fbfa8" opacity=".55"/>
    <path d="M118 120 L118 96 L182 96 L182 120 Z" fill="#c9b192"/>
    <path d="M110 96 L150 78 L190 96 Z" fill="#c9a24e"/>
    <path d="M104 140 L104 112 L196 112 L196 140 Z" fill="#cbb896"/>
    <path d="M94 112 L150 88 L206 112 Z" fill="#e8c86a"/>
    <path d="M94 112 q-8 6 -14 4 M206 112 q8 6 14 4" stroke="#b5852e" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M140 140 v-20 h20 v20 Z" fill="#b5432f"/>
    <ellipse cx="60" cy="70" rx="22" ry="8" fill="#ffffff" opacity=".8"/>
    <ellipse cx="240" cy="62" rx="24" ry="8" fill="#ffffff" opacity=".8"/>
    <path d="M0 148 Q75 140 150 148 T300 146 L300 200 L0 200 Z" fill="#ffffff" opacity=".9"/>
    <path d="M0 170 Q80 162 160 170 T300 168 L300 200 L0 200 Z" fill="#f8f4ea"/>
    <g fill="#e8b83a"><circle cx="40" cy="156" r="4"/><circle cx="262" cy="162" r="4"/><circle cx="210" cy="176" r="3.4"/></g>`,

  /* ---- W8 环球地理走廊（geo-*）：气候带实景 ---- */
  'geo-port': `
    <rect width="300" height="200" fill="#cdeafc"/>
    <circle cx="54" cy="34" r="13" fill="#ffd88a"/>
    <ellipse cx="150" cy="48" rx="30" ry="9" fill="#ffffff" opacity=".7"/>
    <path d="M0 116 Q150 106 300 116 L300 200 L0 200 Z" fill="#7fb8d9"/>
    <path d="M0 132 Q150 124 300 132 L300 200 L0 200 Z" fill="#6fa6c9"/>
    <path d="M20 146 q16 -6 32 0 M110 154 q16 -6 32 0 M200 148 q16 -6 32 0" stroke="#a8d4e8" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
    <path d="M242 138 L242 158 M268 138 L268 158" stroke="#8a6a4a" stroke-width="4"/>
    <path d="M226 138 L284 138 L280 148 L230 148 Z" fill="#a5845c"/>
    <path d="M60 108 L96 108 L92 138 L64 138 Z" fill="#d9776b" opacity=".85"/>
    <path d="M100 108 L126 108 L123 138 L103 138 Z" fill="#5aa860" opacity=".85"/>
    <path d="M150 96 L152 96 L152 134 L150 134 Z" fill="#8a6a4a"/>
    <path d="M152 96 Q170 100 168 118 Q158 112 152 120 Z" fill="#f4f0e8" stroke="#8a6a4a" stroke-width="1.2"/>`,
  'geo-polar': `
    <rect width="300" height="200" fill="#e8f4f8"/>
    <path d="M20 30 Q70 12 120 30 T220 26 T300 34" stroke="#7fd4a8" stroke-width="6" fill="none" opacity=".5" stroke-linecap="round"/>
    <path d="M40 46 Q90 30 150 44 T260 40" stroke="#a8e4e8" stroke-width="4" fill="none" opacity=".5" stroke-linecap="round"/>
    <path d="M0 120 Q150 108 300 120 L300 200 L0 200 Z" fill="#d4e8ee"/>
    <path d="M0 150 Q150 140 300 150 L300 200 L0 200 Z" fill="#c4dce6"/>
    <path d="M198 138 L240 86 L286 138 Z" fill="#f4f8fc"/>
    <path d="M240 86 L224 108 L240 112 L228 128 L246 138 Z" fill="#b8d4de"/>
    <path d="M40 142 L72 112 L104 142 Z" fill="#f4f8fc" opacity=".9"/>
    <path d="M72 112 L60 126 L74 132 L64 142 Z" fill="#c4dce6"/>
    <g fill="#ffffff"><circle cx="60" cy="70" r="2.4"/><circle cx="140" cy="58" r="2"/><circle cx="220" cy="66" r="2.6"/><circle cx="270" cy="84" r="2"/><circle cx="100" cy="88" r="2.2"/></g>`,
  'geo-desert': `
    <rect width="300" height="200" fill="#ffe3b0"/>
    <circle cx="248" cy="42" r="15" fill="#ff9a3c"/>
    <path d="M0 118 Q100 104 200 114 T300 110 L300 200 L0 200 Z" fill="#e8b578"/>
    <path d="M0 148 Q120 136 240 146 T300 142 L300 200 L0 200 Z" fill="#d99a58"/>
    <path d="M216 146 L252 106 L288 146 Z" fill="#c9a24e"/>
    <path d="M252 106 L240 124 L252 128 L244 146 Z" fill="#b5852e"/>
    <path d="M40 156 q-6 -22 4 -42" stroke="#5a8a5e" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M44 118 q-20 -4 -26 -16 q18 0 26 8 Z M44 120 q-16 6 -34 4 q12 -12 30 -8 Z M44 114 q0 -18 8 -26 q4 16 -4 28 Z" fill="#5a8a5e"/>
    <path d="M30 168 q16 -6 32 0 M120 178 q16 -6 32 0" stroke="#f4c98a" stroke-width="2.6" fill="none" opacity=".7"/>`,
  'geo-rainforest': `
    <rect width="300" height="200" fill="#d8ecb2"/>
    <circle cx="52" cy="34" r="12" fill="#ffe3a1"/>
    <path d="M0 116 Q150 104 300 114 L300 200 L0 200 Z" fill="#5aa860"/>
    <path d="M0 140 Q150 130 300 138 L300 200 L0 200 Z" fill="#4a8f52"/>
    <path d="M20 60 Q60 30 110 60 Q70 78 20 60 Z" fill="#6fb56d"/>
    <path d="M190 48 Q240 20 290 50 Q240 68 190 48 Z" fill="#5da25f"/>
    <path d="M36 140 q-8 -36 6 -56 M56 140 q4 -32 -2 -48" stroke="#4a8f52" stroke-width="3" fill="none"/>
    <path d="M46 96 q-22 -10 -30 -30 q26 4 32 22 Z" fill="#3a7a44"/>
    <path d="M256 142 q10 -34 -4 -54" stroke="#4a8f52" stroke-width="3" fill="none"/>
    <path d="M250 100 q26 -8 34 -30 q-26 2 -34 24 Z" fill="#3a7a44"/>
    <path d="M150 30 q-4 26 2 44" stroke="#5da25f" stroke-width="2" fill="none" opacity=".7"/>
    <ellipse cx="150" cy="92" rx="60" ry="14" fill="#ffffff" opacity=".25"/>`,
  'geo-alpine': `
    <rect width="300" height="200" fill="#dce8f0"/>
    <circle cx="50" cy="32" r="12" fill="#ffe3a1"/>
    <path d="M0 122 Q80 110 160 118 T300 114 L300 200 L0 200 Z" fill="#c4d8e0"/>
    <path d="M150 142 L226 50 L300 142 Z" fill="#f4f8fc"/>
    <path d="M226 50 L200 84 L218 92 L202 112 L224 120 L236 142 Z" fill="#8a97a2"/>
    <path d="M226 50 L254 86 L236 94 L252 114 L230 122 Z" fill="#a8b4be"/>
    <path d="M210 74 L226 50 L244 72 L232 80 Z" fill="#ffffff"/>
    <path d="M0 142 Q150 134 300 142 L300 200 L0 200 Z" fill="#b8ccd4"/>
    <path d="M0 170 Q150 162 300 170 L300 200 L0 200 Z" fill="#a8b4be"/>
    <ellipse cx="110" cy="66" rx="26" ry="9" fill="#ffffff" opacity=".85"/>
    <ellipse cx="132" cy="58" rx="14" ry="7" fill="#ffffff" opacity=".7"/>`,
  'geo-island': `
    <rect width="300" height="200" fill="#bfe6ee"/>
    <circle cx="54" cy="34" r="13" fill="#ffd88a"/>
    <path d="M0 128 Q150 118 300 128 L300 200 L0 200 Z" fill="#7fd4d9"/>
    <path d="M0 156 Q150 148 300 156 L300 200 L0 200 Z" fill="#5fbfc9"/>
    <path d="M20 148 q16 -6 32 0 M120 164 q16 -6 32 0 M210 150 q16 -6 32 0" stroke="#a8e4e8" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
    <ellipse cx="150" cy="140" rx="70" ry="18" fill="#f2dfa8"/>
    <ellipse cx="150" cy="136" rx="56" ry="12" fill="#e8cf94"/>
    <path d="M148 138 q-2 -34 4 -46" stroke="#8a6a4a" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M152 94 q-26 -10 -36 -30 q30 6 36 22 Z M152 92 q-10 -26 -4 -42 q18 14 12 42 Z M152 96 q24 -14 30 -34 q-28 6 -34 24 Z" fill="#5a8a5e"/>
    <path d="M84 74 q8 -8 16 0 M216 60 q8 -8 16 0 M60 92 q8 -8 16 0" stroke="#5a7a8a" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
  'geo-geyser': `
    <rect width="300" height="200" fill="#e8e0d0"/>
    <circle cx="54" cy="36" r="12" fill="#ffe3a1"/>
    <path d="M0 128 Q150 118 300 128 L300 200 L0 200 Z" fill="#c9b891"/>
    <path d="M0 158 Q150 150 300 158 L300 200 L0 200 Z" fill="#b8a67e"/>
    <ellipse cx="216" cy="142" rx="34" ry="9" fill="#e8b83a" opacity=".8"/>
    <ellipse cx="216" cy="142" rx="22" ry="6" fill="#ff9a3c" opacity=".75"/>
    <ellipse cx="216" cy="140" rx="10" ry="3.4" fill="#a8947c"/>
    <path d="M216 138 Q210 96 216 56 Q224 100 220 138 Z" fill="#ffffff" opacity=".85"/>
    <path d="M216 138 Q212 100 214 70 Q218 102 218 138 Z" fill="#a8e4e8" opacity=".7"/>
    <ellipse cx="214" cy="52" rx="18" ry="8" fill="#ffffff" opacity=".55"/>
    <ellipse cx="224" cy="38" rx="14" ry="6" fill="#ffffff" opacity=".4"/>
    <path d="M60 150 q16 -6 32 0 M130 162 q16 -6 32 0" stroke="#d4c2a0" stroke-width="2.6" fill="none"/>`,

  /* ---- W9 科学实验室（lb-*）：蓝图白底蓝线网格 ---- */
  'lb-lobby': `
    <rect width="300" height="200" fill="#f4f8fc"/>
    <path d="M75 0 V200 M150 0 V200 M225 0 V200 M0 50 H300 M0 100 H300 M0 150 H300" stroke="#d8e8f4" stroke-width="1"/>
    <rect x="190" y="70" width="80" height="64" fill="#eaf2fa" stroke="#2f6db5" stroke-width="1.6"/>
    <rect x="204" y="88" width="52" height="30" fill="#b8d4e8" opacity=".7"/>
    <rect x="224" y="98" width="12" height="20" fill="#2f6db5"/>
    <path d="M190 70 L230 52 L270 70" fill="none" stroke="#2f6db5" stroke-width="1.6"/>
    <circle cx="48" cy="48" r="14" fill="none" stroke="#7fa8d9" stroke-width="1.6"/>
    <ellipse cx="48" cy="48" rx="14" ry="5.6" fill="none" stroke="#7fa8d9" stroke-width="1.4"/>
    <circle cx="48" cy="48" r="2.6" fill="#2f6db5"/>
    <path d="M24 132 h44 M24 140 h44" stroke="#b8d4e8" stroke-width="2"/>
    <circle cx="30" cy="136" r="4" fill="none" stroke="#2f6db5" stroke-width="1.4"/>
    <circle cx="44" cy="136" r="4" fill="none" stroke="#2f6db5" stroke-width="1.4"/>
    <circle cx="58" cy="136" r="4" fill="none" stroke="#2f6db5" stroke-width="1.4"/>`,
  'lb-optics': `
    <rect width="300" height="200" fill="#f4f8fc"/>
    <path d="M75 0 V200 M150 0 V200 M225 0 V200 M0 50 H300 M0 100 H300 M0 150 H300" stroke="#d8e8f4" stroke-width="1"/>
    <path d="M20 76 L120 92" stroke="#8a8378" stroke-width="2.4"/>
    <path d="M126 94 L154 90 L146 118 Z" fill="#b8d4e8" stroke="#2f6db5" stroke-width="2" opacity=".9"/>
    <path d="M154 92 Q200 100 256 116" stroke="#d8544a" stroke-width="2.4" fill="none"/>
    <path d="M153 96 Q199 106 254 126" stroke="#ff9a3c" stroke-width="2.4" fill="none"/>
    <path d="M152 100 Q198 112 252 136" stroke="#ffd85e" stroke-width="2.4" fill="none"/>
    <path d="M151 104 Q197 118 250 146" stroke="#5aa860" stroke-width="2.4" fill="none"/>
    <path d="M150 108 Q196 124 248 156" stroke="#2f6db5" stroke-width="2.4" fill="none"/>
    <path d="M149 112 Q195 130 246 166" stroke="#7c5cff" stroke-width="2.4" fill="none"/>
    <path d="M20 70 L20 82 M14 76 L26 76" stroke="#2f6db5" stroke-width="1.6"/>
    <circle cx="66" cy="60" r="2" fill="#7fa8d9"/><circle cx="230" cy="58" r="2.4" fill="#7fa8d9"/><circle cx="272" cy="80" r="2" fill="#7fa8d9"/>`,
  'lb-chem': `
    <rect width="300" height="200" fill="#f4f8fc"/>
    <path d="M75 0 V200 M150 0 V200 M225 0 V200 M0 50 H300 M0 100 H300 M0 150 H300" stroke="#d8e8f4" stroke-width="1"/>
    <path d="M216 62 v30 L196 128 Q192 138 202 138 h36 q10 0 6 -10 L240 92 V62" fill="none" stroke="#2f6db5" stroke-width="2.2"/>
    <path d="M202 112 L242 112 Q246 130 228 134 h-12 Q202 130 202 112 Z" fill="#7fa8d9" opacity=".75"/>
    <path d="M216 62 h24" stroke="#2f6db5" stroke-width="2.6"/>
    <g fill="#7fa8d9"><circle cx="222" cy="100" r="3"/><circle cx="232" cy="92" r="2.2"/><circle cx="214" cy="120" r="2.4"/></g>
    <rect x="40" y="96" width="10" height="44" fill="#eaf2fa" stroke="#2f6db5" stroke-width="1.6"/>
    <rect x="56" y="104" width="10" height="36" fill="#b8d4e8" stroke="#2f6db5" stroke-width="1.6"/>
    <rect x="30" y="140" width="44" height="6" fill="#2f6db5"/>
    <path d="M56 104 q-4 -12 -2 -22" stroke="#2f6db5" stroke-width="1.6" fill="none"/>
    <circle cx="66" cy="48" r="2.4" fill="#7fa8d9"/><circle cx="284" cy="60" r="2" fill="#7fa8d9"/><circle cx="130" cy="44" r="2.6" fill="#7fa8d9"/>
    <path d="M150 56 v6 M147 59 h6" stroke="#7fa8d9" stroke-width="1.4"/>`,
  'lb-bio': `
    <rect width="300" height="200" fill="#f4f8fc"/>
    <path d="M75 0 V200 M150 0 V200 M225 0 V200 M0 50 H300 M0 100 H300 M0 150 H300" stroke="#d8e8f4" stroke-width="1"/>
    <path d="M226 122 Q200 118 198 96 Q200 76 220 72 L236 76 Q252 82 252 100 Q252 116 240 124 Z" fill="none" stroke="#2f6db5" stroke-width="2.2"/>
    <rect x="222" y="52" width="16" height="22" rx="4" fill="#eaf2fa" stroke="#2f6db5" stroke-width="1.8"/>
    <rect x="214" y="124" width="34" height="8" fill="#2f6db5"/>
    <rect x="206" y="132" width="8" height="12" fill="#2f6db5"/>
    <path d="M206 62 L228 72" stroke="#2f6db5" stroke-width="2"/>
    <circle cx="110" cy="80" r="30" fill="#eaf2fa" stroke="#2f6db5" stroke-width="1.8"/>
    <circle cx="110" cy="80" r="11" fill="#7fa8d9"/>
    <circle cx="110" cy="80" r="3.6" fill="#2f6db5"/>
    <g fill="#7fa8d9" opacity=".8"><circle cx="92" cy="96" r="3"/><circle cx="126" cy="66" r="2.4"/><circle cx="128" cy="96" r="2"/></g>
    <circle cx="60" cy="142" r="14" fill="#eaf2fa" stroke="#2f6db5" stroke-width="1.4" opacity=".8"/>
    <circle cx="60" cy="142" r="5" fill="#7fa8d9"/>
    <g fill="#7fa8d9"><circle cx="240" cy="40" r="2"/><circle cx="266" cy="54" r="2.4"/><circle cx="36" cy="44" r="2.2"/></g>`,
  'lb-mech': `
    <rect width="300" height="200" fill="#f4f8fc"/>
    <path d="M75 0 V200 M150 0 V200 M225 0 V200 M0 50 H300 M0 100 H300 M0 150 H300" stroke="#d8e8f4" stroke-width="1"/>
    <g fill="none" stroke="#2f6db5" stroke-width="2.4">
      <circle cx="98" cy="86" r="26"/>
      <circle cx="98" cy="86" r="9"/>
      <circle cx="98" cy="86" r="46" stroke-dasharray="7 7" opacity=".6"/>
      <circle cx="170" cy="122" r="17"/>
      <circle cx="170" cy="122" r="6"/>
    </g>
    <g fill="#2f6db5">
      <rect x="92" y="56" width="12" height="8"/><rect x="92" y="108" width="12" height="8"/>
      <rect x="68" y="80" width="8" height="12"/><rect x="120" y="80" width="8" height="12"/>
    </g>
    <path d="M98 86 L170 122" stroke="#7fa8d9" stroke-width="3"/>
    <path d="M124 56 Q160 50 188 68 Q200 78 202 96" stroke="#2f6db5" stroke-width="2.2" fill="none" stroke-dasharray="6 5"/>
    <circle cx="240" cy="150" r="11" fill="none" stroke="#2f6db5" stroke-width="2"/>
    <circle cx="240" cy="150" r="4" fill="#2f6db5"/>
    <g fill="#7fa8d9"><circle cx="252" cy="48" r="2.4"/><circle cx="40" cy="60" r="2"/><circle cx="270" cy="88" r="2"/></g>`,
  'lb-observ': `
    <rect width="300" height="200" fill="#f4f8fc"/>
    <path d="M75 0 V200 M150 0 V200 M225 0 V200 M0 50 H300 M0 100 H300 M0 150 H300" stroke="#d8e8f4" stroke-width="1"/>
    <g fill="#f4e9c8"><circle cx="46" cy="40" r="2"/><circle cx="80" cy="64" r="1.6"/><circle cx="36" cy="96" r="1.8"/><circle cx="64" cy="124" r="1.4"/><circle cx="120" cy="36" r="1.6"/><circle cx="270" cy="44" r="1.8"/><circle cx="284" cy="96" r="1.4"/></g>
    <path d="M246 62 a26 26 0 0 1 52 0 Z" fill="#eaf2fa" stroke="#2f6db5" stroke-width="2.2"/>
    <path d="M272 62 V36" stroke="#2f6db5" stroke-width="2.6"/>
    <rect x="264" y="30" width="16" height="7" rx="2" fill="#2f6db5"/>
    <rect x="234" y="62" width="76" height="44" fill="#eaf2fa" stroke="#2f6db5" stroke-width="1.8"/>
    <rect x="248" y="76" width="20" height="30" fill="#b8d4e8"/>
    <path d="M256 44 L286 26" stroke="#2f6db5" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M40 148 Q100 140 160 148 T280 146" stroke="#b8d4e8" stroke-width="2.4" fill="none"/>
    <path d="M52 56 a10 10 0 1 0 10 -10 a8 8 0 1 1 8 8 a6 6 0 1 0 -18 2 Z" fill="#7fa8d9" opacity=".8"/>`,

  /* ---- W10 蓬莱仙山（pl-*）：绢本暖金（summit 藏九彩点彩蛋） ---- */
  'pl-gate': `
    <rect width="300" height="200" fill="#f4ead8"/>
    <circle cx="52" cy="34" r="12" fill="#e8b83a"/>
    <path d="M0 124 Q150 112 300 122 L300 200 L0 200 Z" fill="#e8d8b8"/>
    <path d="M0 154 Q150 144 300 152 L300 200 L0 200 Z" fill="#dcc9a4"/>
    <rect x="84" y="76" width="12" height="76" fill="#c9a24e"/>
    <rect x="204" y="76" width="12" height="76" fill="#c9a24e"/>
    <rect x="64" y="64" width="172" height="14" rx="3" fill="#d9776b"/>
    <rect x="76" y="50" width="148" height="12" rx="3" fill="#c9a24e"/>
    <path d="M76 56 q-16 8 -30 4 M224 56 q16 8 30 4" stroke="#c9a24e" stroke-width="4" fill="none" stroke-linecap="round"/>
    <rect x="136" y="90" width="28" height="42" rx="3" fill="#8a6a4a"/>
    <g fill="#ffffff" opacity=".85"><ellipse cx="52" cy="112" rx="22" ry="7"/><ellipse cx="250" cy="118" rx="26" ry="8"/><ellipse cx="150" cy="132" rx="18" ry="6" opacity=".7"/></g>
    <path d="M30 168 q16 -6 32 0 M232 172 q16 -6 32 0" stroke="#c9a24e" stroke-width="2.4" fill="none" opacity=".6"/>`,
  'pl-field': `
    <rect width="300" height="200" fill="#f4ead8"/>
    <circle cx="54" cy="34" r="12" fill="#e8b83a"/>
    <path d="M0 120 Q150 106 300 116 L300 200 L0 200 Z" fill="#dccb9e"/>
    <path d="M0 148 Q150 138 300 146 L300 200 L0 200 Z" fill="#cfb888"/>
    <path d="M100 128 Q200 118 300 126" stroke="#c9a24e" stroke-width="2.4" fill="none" opacity=".5"/>
    <path d="M60 148 Q180 134 300 142" stroke="#c9a24e" stroke-width="2.4" fill="none" opacity=".4"/>
    <g>
      <path d="M48 150 v-12" stroke="#a5845c" stroke-width="2.6"/><ellipse cx="48" cy="136" rx="8" ry="6" fill="#c9a24e"/><ellipse cx="48" cy="136" rx="4" ry="2.6" fill="#e8c86a"/>
      <path d="M96 156 v-14" stroke="#a5845c" stroke-width="2.6"/><ellipse cx="96" cy="140" rx="9" ry="6.6" fill="#c9a24e"/><ellipse cx="96" cy="140" rx="4.4" ry="2.8" fill="#e8c86a"/>
      <path d="M200 152 v-12" stroke="#a5845c" stroke-width="2.6"/><ellipse cx="200" cy="138" rx="8" ry="5.6" fill="#c9a24e"/><ellipse cx="200" cy="138" rx="4" ry="2.4" fill="#e8c86a"/>
      <path d="M252 158 v-13" stroke="#a5845c" stroke-width="2.6"/><ellipse cx="252" cy="143" rx="9" ry="6" fill="#c9a24e"/><ellipse cx="252" cy="143" rx="4.4" ry="2.6" fill="#e8c86a"/>
    </g>
    <ellipse cx="150" cy="60" rx="24" ry="8" fill="#ffffff" opacity=".8"/>
    <ellipse cx="176" cy="52" rx="13" ry="6" fill="#ffffff" opacity=".65"/>`,
  'pl-spring': `
    <rect width="300" height="200" fill="#f4ead8"/>
    <path d="M0 116 Q150 104 300 114 L300 200 L0 200 Z" fill="#7fbfa8" opacity=".55"/>
    <path d="M0 140 Q150 128 300 138 L300 200 L0 200 Z" fill="#cfb888"/>
    <ellipse cx="150" cy="142" rx="86" ry="26" fill="#a8e4e8"/>
    <ellipse cx="150" cy="138" rx="72" ry="20" fill="#c9ecec"/>
    <ellipse cx="150" cy="134" rx="40" ry="11" fill="#e4f6f6"/>
    <circle cx="150" cy="132" r="7" fill="#a8e4e8"/>
    <circle cx="150" cy="132" r="3" fill="#7fd4d9"/>
    <path d="M150 108 q-8 10 0 22" stroke="#7fd4d9" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
    <path d="M76 132 q-20 4 -36 0 M224 134 q20 4 36 0" stroke="#5f9e8f" stroke-width="4" fill="none" stroke-linecap="round"/>
    <ellipse cx="150" cy="98" rx="30" ry="8" fill="#ffffff" opacity=".6"/>`,
  'pl-orchard': `
    <rect width="300" height="200" fill="#f4ead8"/>
    <circle cx="52" cy="34" r="12" fill="#e8b83a"/>
    <path d="M0 124 Q150 112 300 122 L300 200 L0 200 Z" fill="#dccb9e"/>
    <path d="M0 152 Q150 142 300 150 L300 200 L0 200 Z" fill="#cfb888"/>
    <path d="M54 152 q-4 -34 6 -48" stroke="#8a6a4a" stroke-width="5" fill="none" stroke-linecap="round"/>
    <circle cx="48" cy="94" r="17" fill="#7fbfa8"/><circle cx="72" cy="86" r="14" fill="#5f9e8f"/><circle cx="60" cy="108" r="13" fill="#6fbfa0"/>
    <circle cx="42" cy="100" r="5" fill="#f2b8c8"/><path d="M42 98 l2 -3 2 3 Z" fill="#d9776b"/>
    <circle cx="70" cy="98" r="5" fill="#f2b8c8"/><path d="M70 96 l2 -3 2 3 Z" fill="#d9776b"/>
    <path d="M258 154 q2 -30 -6 -42" stroke="#8a6a4a" stroke-width="4.4" fill="none" stroke-linecap="round"/>
    <circle cx="252" cy="104" r="14" fill="#7fbfa8"/><circle cx="270" cy="98" r="11" fill="#5f9e8f"/>
    <circle cx="256" cy="112" r="4.4" fill="#f2b8c8"/>
    <g fill="#ffffff" opacity=".8"><ellipse cx="160" cy="58" rx="24" ry="8"/><ellipse cx="184" cy="50" rx="13" ry="6"/></g>
    <g fill="#f2b8c8" opacity=".8"><circle cx="130" cy="168" r="2.4"/><circle cx="210" cy="176" r="2"/><circle cx="96" cy="180" r="2"/></g>`,
  'pl-valley': `
    <rect width="300" height="200" fill="#f4ead8"/>
    <path d="M0 116 L56 80 L112 116 Z" fill="#7fbfa8" opacity=".8"/>
    <path d="M188 116 L246 74 L300 116 Z" fill="#5f9e8f" opacity=".85"/>
    <path d="M0 124 Q150 112 300 122 L300 200 L0 200 Z" fill="#dccb9e"/>
    <path d="M0 152 Q150 142 300 150 L300 200 L0 200 Z" fill="#cfb888"/>
    <g fill="#ffffff" stroke="#c9a24e" stroke-width=".8">
      <path d="M84 66 q10 -8 20 0 l-4 12 q-6 4 -12 0 Z"/>
      <path d="M100 64 l10 2 M88 64 l-10 2" stroke="#c9a24e"/>
    </g>
    <circle cx="94" cy="60" r="2.4" fill="#d9776b"/>
    <g fill="#ffffff" stroke="#c9a24e" stroke-width=".8">
      <path d="M196 52 q9 -7 18 0 l-4 11 q-5 4 -11 0 Z"/>
    </g>
    <circle cx="205" cy="46" r="2.2" fill="#d9776b"/>
    <g fill="#ffffff" stroke="#c9a24e" stroke-width=".8">
      <path d="M150 88 q8 -6 15 0 l-3 9 q-4 3 -9 0 Z"/>
    </g>
    <circle cx="157" cy="83" r="2" fill="#d9776b"/>
    <ellipse cx="70" cy="140" rx="26" ry="8" fill="#ffffff" opacity=".7"/>
    <ellipse cx="230" cy="144" rx="22" ry="7" fill="#ffffff" opacity=".6"/>`,
  'pl-fall': `
    <rect width="300" height="200" fill="#f4ead8"/>
    <path d="M0 128 L52 64 L110 128 Z" fill="#5f9e8f"/>
    <path d="M52 64 L36 92 L52 100 L42 118 L58 128 Z" fill="#4a8a7c"/>
    <path d="M190 128 L248 60 L300 128 Z" fill="#5f9e8f"/>
    <path d="M248 60 L230 90 L248 98 L236 118 L254 128 Z" fill="#4a8a7c"/>
    <path d="M110 128 Q150 120 190 128 L190 200 L110 200 Z" fill="#dccb9e"/>
    <rect x="138" y="76" width="24" height="64" fill="#d4f0f4"/>
    <rect x="144" y="76" width="12" height="64" fill="#ffffff" opacity=".85"/>
    <ellipse cx="150" cy="144" rx="30" ry="8" fill="#a8e4e8" opacity=".8"/>
    <ellipse cx="150" cy="150" rx="44" ry="9" fill="#c9ecec" opacity=".6"/>
    <g fill="#ffffff" opacity=".7"><circle cx="132" cy="132" r="3"/><circle cx="168" cy="136" r="3.4"/><circle cx="150" cy="128" r="2.6"/></g>
    <path d="M0 128 Q60 120 110 128 L110 200 L0 200 Z" fill="#cfb888"/>
    <path d="M190 128 Q250 120 300 128 L300 200 L190 200 Z" fill="#cfb888"/>`,
  'pl-canyon': `
    <rect width="300" height="200" fill="#f4ead8"/>
    <path d="M0 120 L44 64 L96 120 Z" fill="#a8947c"/>
    <path d="M0 120 L44 64 L58 82 L34 120 Z" fill="#8a6a4a"/>
    <path d="M204 120 L256 58 L300 120 Z" fill="#a8947c"/>
    <path d="M300 120 L256 58 L242 78 L266 120 Z" fill="#8a6a4a"/>
    <path d="M0 120 Q150 108 300 120 L300 200 L0 200 Z" fill="#cfb888"/>
    <path d="M0 156 Q150 146 300 156 L300 200 L0 200 Z" fill="#c2ab84"/>
    <path d="M150 46 v28" stroke="#a5845c" stroke-width="2.6"/>
    <rect x="148" y="72" width="4" height="4" fill="#a5845c"/>
    <path d="M136 74 Q150 92 164 74 L164 88 Q150 104 136 88 Z" fill="#c9a24e"/>
    <path d="M136 74 Q150 92 164 74" fill="none" stroke="#e8c86a" stroke-width="2"/>
    <path d="M142 104 q8 8 16 0" fill="none" stroke="#a5845c" stroke-width="2.6" stroke-linecap="round"/>
    <ellipse cx="150" cy="136" rx="26" ry="7" fill="#ffffff" opacity=".6"/>
    <path d="M40 160 q16 -6 32 0 M230 164 q16 -6 32 0" stroke="#a8947c" stroke-width="2.6" fill="none" opacity=".7"/>`,
  'pl-summit': `
    <rect width="300" height="200" fill="#f4ead8"/>
    <circle cx="150" cy="84" r="54" fill="none" stroke="#e8c86a" stroke-width="2.4" opacity=".55"/>
    <circle cx="150" cy="84" r="45" fill="none" stroke="#c9a24e" stroke-width="1.2" opacity=".4"/>
    <path d="M0 140 L48 84 L104 140 Z" fill="#7fbfa8" opacity=".5"/>
    <path d="M196 140 L252 80 L300 140 Z" fill="#7fbfa8" opacity=".5"/>
    <rect x="118" y="104" width="64" height="34" fill="#b5432f"/>
    <path d="M110 104 L150 84 L190 104 Z" fill="#e8c86a"/>
    <path d="M110 104 q-10 8 -18 6 M190 104 q10 8 18 6" stroke="#c9a24e" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <path d="M144 138 v-22 h12 v22 Z" fill="#f4ead8"/>
    <circle cx="150" cy="92" r="4" fill="#f4e0a0"/>
    <path d="M0 140 Q75 132 150 140 T300 138 L300 200 L0 200 Z" fill="#ffffff" opacity=".9"/>
    <path d="M0 164 Q80 156 160 164 T300 162 L300 200 L0 200 Z" fill="#f8f4ea"/>
    <g>
      <circle cx="52" cy="152" r="3" fill="#d8544a"/><circle cx="84" cy="164" r="3" fill="#ff9a3c"/>
      <circle cx="112" cy="172" r="3" fill="#ffd85e"/><circle cx="150" cy="180" r="3" fill="#5aa860"/>
      <circle cx="188" cy="172" r="3" fill="#7fd4d9"/><circle cx="222" cy="162" r="3" fill="#2f6db5"/>
      <circle cx="254" cy="168" r="3" fill="#7c5cff"/><circle cx="36" cy="176" r="3" fill="#e8c86a"/>
      <circle cx="272" cy="150" r="3" fill="#ffffff"/>
    </g>
    <ellipse cx="60" cy="72" rx="20" ry="7" fill="#ffffff" opacity=".8"/>
    <ellipse cx="242" cy="64" rx="22" ry="7" fill="#ffffff" opacity=".8"/>`,
};

/* ---------------- 邮票 / 邮戳 ---------------- */

const STAMPS = {
  'jurassic-stamp': `<path d="M14 24 Q11 14 17 8 Q16 16 20 19 Q21 12 26 9 Q23 16 24 24 Z" fill="#5aa860"/><circle cx="21" cy="28" r="3" fill="#e5b54e"/>`,
  'block-stamp': `<rect x="12" y="10" width="8" height="8" fill="#5fbf63"/><rect x="22" y="10" width="8" height="8" fill="#e8b83a"/><rect x="12" y="20" width="8" height="8" fill="#7fd4d9"/><rect x="22" y="20" width="8" height="8" fill="#d9776b"/><rect x="17" y="16" width="8" height="8" fill="#2b2620" opacity=".18"/>`,
  'micro-stamp': `<circle cx="21" cy="20" r="10" fill="#9fd2de"/><circle cx="21" cy="20" r="6" fill="#d9f28f"/><path d="M21 8 v4 M21 28 v4 M9 20 h4 M29 20 h4" stroke="#5aa860" stroke-width="2"/><path d="M18 17 l6 6 M24 17 l-6 6" stroke="#d8544a" stroke-width="1.4"/>`,
  /* M4 新世界邮票（设计坐标系中心约 (20,20)，stampGroup 统一缩放入票窗） */
  'history-stamp': `<rect x="8" y="9" width="24" height="3.4" rx="1.7" fill="#8a6a4a"/><rect x="8" y="27.6" width="24" height="3.4" rx="1.7" fill="#8a6a4a"/><rect x="10" y="12.4" width="20" height="15.2" fill="#e2cfa6"/><path d="M13 15 v10 M17 15 v10 M21 15 v10 M25 15 v10" stroke="#a5845c" stroke-width="1.6" stroke-linecap="round"/>`,
  'space-stamp': `<path d="M26 10 Q18 14 12 22 Q8 27 6 31 Q12 28 16 24 Q22 18 27 13 Z" fill="#a8c8f0" opacity=".8"/><circle cx="27" cy="11" r="4" fill="#f4e9c8"/><circle cx="28" cy="10" r="2" fill="#ffffff"/><g fill="#7fa8d9"><circle cx="10" cy="12" r="1.2"/><circle cx="14" cy="30" r="1.4"/><circle cx="31" cy="26" r="1.1"/></g>`,
  'shanhai-stamp': `<path d="M6 31 L13 18 L19 27 L24 15 L32 31 Z" fill="#5f9e8f"/><path d="M6 31 L12 23 L18 31 Z" fill="#4a8a7c" opacity=".9"/><circle cx="26" cy="9" r="4" fill="#e8a4b8"/><path d="M9 12 q3 -3 7 -1 q3 2 6 0" stroke="#ffffff" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".9"/>`,
  'journey-stamp': `<path d="M20 8 Q24 14 22 20 Q20 24 18 20 Q16 14 20 8 Z" fill="#e8b83a"/><path d="M14 11 Q17 17 16 22 Q15 25 13 21 Q12 16 14 11 Z" fill="#f2c94e" opacity=".9"/><path d="M26 11 Q27 17 25 22 Q24 25 22 21 Q21 16 26 11 Z" fill="#f2c94e" opacity=".9"/><path d="M12 24 Q20 28 28 24 L26 30 L14 30 Z" fill="#c9a24e"/>`,
  'geo-stamp': `<circle cx="20" cy="20" r="11" fill="#7fb8d9"/><path d="M9 20 h22" stroke="#f4f8fc" stroke-width="1.4" fill="none"/><ellipse cx="20" cy="20" rx="11" ry="4.6" fill="none" stroke="#f4f8fc" stroke-width="1.4"/><ellipse cx="20" cy="20" rx="4.6" ry="11" fill="none" stroke="#f4f8fc" stroke-width="1.4"/><path d="M13 14 Q17 12 20 14 Q24 11 27 14" stroke="#5aa860" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  'lab-stamp': `<path d="M17 8 h7 M18.5 8 v6 L11 26 Q10 29 13 29 h15 q3 0 2 -3 L22.5 14 v-6" fill="none" stroke="#2f6db5" stroke-width="1.8" stroke-linecap="round"/><path d="M13.5 22 L26.5 22 Q27.5 27 23 27 h-6 Q16.5 27 13.5 22 Z" fill="#7fa8d9" opacity=".85"/><g fill="#2f6db5"><circle cx="19" cy="5" r="1.4"/><circle cx="23" cy="5.5" r="1"/><circle cx="16" cy="6.5" r="0.9"/></g>`,
  'penglai-stamp': `<path d="M8 30 L15 16 L20 22 L25 13 L32 30 Z" fill="#5f9e8f"/><path d="M16 16 l4 -5 3 5 Z" fill="#c9a24e"/><circle cx="20" cy="8" r="5.5" fill="none" stroke="#c9a24e" stroke-width="1.6" opacity=".9"/><path d="M8 25 q6 3 12 0 q6 -3 12 0" stroke="#ffffff" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".85"/>`,
};
const STAMP_DEFAULT = `<path d="M15 9 l2.4 5 5.6.8 -4 4 1 5.6 -5 -2.6 -5 2.6 1 -5.6 -4 -4 5.6 -.8 Z" fill="#7c5cff"/>`;

/* ---------------- W2 像素皮肤 ---------------- */

/** 像素调色板（方块世界；字面量 hex，禁 CSS var） */
const PX = {
  G: '#5fbf63', D: '#a8e08a', K: '#2b2620', W: '#ffffff', R: '#f2a9a9',
  Y: '#ffd85e', O: '#ff9a3c', B: '#8a5a44',
};

/** 像素恐龙（16 列字符串画，'.'=透明；cell=6px） */
const PX_DINO = {
  look: [
    '...........GGG..',
    '..........GGGGG.',
    '..........GWKGG.',
    '..........GGGGG.',
    'G.........GGGG..',
    'GG.......GGGGG..',
    'GGG.GGGGGGGGG...',
    '.GGGGGGGGGGGG...',
    '..GGGGGGGGGG....',
    '..GGDDDDDGG.....',
    '..GGDDDDDGG.....',
    '..GGGGGGGGG.....',
    '..GG..GG..G.....',
    '..GG..GG..G.....',
  ],
  wave: [
    '...........GGG..',
    '..........GGGGG.',
    '..........GWKGG.',
    '..........GGGGGW',
    '..........GGGG..',
    'G.........GGGG..',
    'GG.......GGGGG..',
    'GGG.GGGGGGGGG...',
    '.GGGGGGGGGGGG...',
    '..GGGGGGGGGG....',
    '..GGDDDDDGG.....',
    '..GGDDDDDGG.....',
    '..GGGGGGGGG.....',
    '..GG..GG..G.....',
  ],
  sleep: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '..........GGG...',
    'GGGGGGGGGGGGGG..',
    'GGWGGGGGGGGGGG..',
    'GGGGGGGGGGGGGG..',
    '.GGGGGGGGGGGG...',
    '..GG..GG..GG....',
    '................',
  ],
  fire: [
    '............YY..',
    '...........YYO.',
    '............B..',
    '...........GG..',
    '..........GGGGG',
    '..........GWKG.',
    '..........GGGG.',
    'G.........GGGG.',
    'GG.......GGGGG.',
    'GGG.GGGGGGGGG..',
    '.GGGGGGGGGGGG..',
    '..GGDDDDDGG....',
    '..GGDDDDDGG....',
    '..GG..GG..G....',
  ],
};

/** 像素画行 → rect 网格 SVG */
function pixSvg(rows, x0, y0, cell) {
  let out = '';
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      const c = row[rx];
      if (PX[c]) {
        out += `<rect x="${x0 + rx * cell}" y="${y0 + ry * cell}" width="${cell}" height="${cell}" fill="${PX[c]}"/>`;
      }
    }
  });
  return out;
}

/** 像素皮肤恐龙（含 zzz 与腮红装饰） */
function pxDino(pose) {
  const rows = PX_DINO[pose] ?? PX_DINO.look;
  let art = pixSvg(rows, 40, 72, 6);
  if (pose === 'sleep') {
    art += `<text x="150" y="96" font-family="${FONT}" font-size="12" fill="#5aa860" font-weight="700">z</text>
    <text x="160" y="84" font-family="${FONT}" font-size="15" fill="#5aa860" font-weight="700">z</text>
    <text x="172" y="70" font-family="${FONT}" font-size="18" fill="#5aa860" font-weight="700">z</text>`;
  } else {
    art += `<rect x="136" y="96" width="6" height="4" fill="${PX.R}" opacity=".85"/>`;
  }
  return art;
}

/** 像素皮肤夜幕（方形月亮 + 方块星星；夜拍 cardId 触发） */
function pxNightOverlay() {
  const stars = [
    [24, 20], [60, 34], [96, 18], [140, 30], [180, 16], [224, 38], [268, 24], [48, 64], [204, 58],
  ].map(([x, y]) => `<rect x="${x}" y="${y}" width="3" height="3" fill="#f4e9c8"/>`).join('');
  return `<rect width="300" height="200" fill="#101b3e" opacity=".42"/>
  <rect x="244" y="22" width="20" height="20" fill="#f4e9c8"/>
  <rect x="252" y="14" width="4" height="4" fill="#101b3e" opacity=".25"/>
  ${stars}`;
}

/** 像素背景（方块风：大色块 rect，无渐变无圆角） */
const BGS_PIXEL = {
  'px-hub': `
    <rect width="300" height="200" fill="#8fd0f0"/>
    <rect y="128" width="300" height="72" fill="#7cc47f"/>
    <rect y="128" width="300" height="5" fill="#5aa860"/>
    <rect x="118" y="88" width="64" height="40" fill="#d9776b"/>
    <rect x="130" y="112" width="24" height="16" fill="#b8564c"/>
    <rect x="52" y="144" width="16" height="16" fill="#8a5a44"/>
    <rect x="232" y="144" width="16" height="16" fill="#8a5a44"/>
    <rect x="60" y="136" width="32" height="8" fill="#ffffff" opacity=".8"/>
    <rect x="88" y="52" width="40" height="14" fill="#ffffff" opacity=".9"/>`,
  'px-oak': `
    <rect width="300" height="200" fill="#8fd0f0"/>
    <rect y="132" width="300" height="68" fill="#7cc47f"/>
    <rect x="24" y="60" width="44" height="44" fill="#4a8f52"/>
    <rect x="36" y="104" width="14" height="28" fill="#8a5a44"/>
    <rect x="122" y="44" width="48" height="48" fill="#5da25f"/>
    <rect x="136" y="92" width="16" height="40" fill="#8a5a44"/>
    <rect x="222" y="66" width="40" height="40" fill="#4a8f52"/>
    <rect x="232" y="106" width="14" height="26" fill="#8a5a44"/>
    <rect x="52" y="40" width="36" height="12" fill="#ffffff" opacity=".85"/>`,
  'px-mine': `
    <rect width="300" height="200" fill="#4a4248"/>
    <rect y="132" width="300" height="68" fill="#3a3339"/>
    <rect x="40" y="52" width="12" height="12" fill="#ffd85e"/>
    <rect x="112" y="80" width="10" height="10" fill="#7fd4d9"/>
    <rect x="184" y="44" width="12" height="12" fill="#d9776b"/>
    <rect x="244" y="88" width="10" height="10" fill="#ffd85e"/>
    <rect x="24" y="90" width="28" height="42" fill="#2f292e"/>
    <rect x="204" y="100" width="34" height="32" fill="#2f292e"/>
    <rect x="96" y="120" width="60" height="12" fill="#8a5a44"/>
    <rect x="108" y="112" width="8" height="8" fill="#f2eee6"/>`,
  'px-lake': `
    <rect width="300" height="200" fill="#8fd0f0"/>
    <rect y="118" width="300" height="82" fill="#5aa8c9"/>
    <rect y="118" width="300" height="4" fill="#7fd4d9"/>
    <rect x="36" y="128" width="24" height="6" fill="#a8e4e8"/>
    <rect x="120" y="148" width="30" height="6" fill="#a8e4e8"/>
    <rect x="216" y="132" width="24" height="6" fill="#a8e4e8"/>
    <rect x="60" y="44" width="52" height="36" fill="#7ab06a"/>
    <rect x="196" y="52" width="44" height="30" fill="#5da25f"/>
    <rect x="52" y="88" width="36" height="10" fill="#ffffff" opacity=".85"/>`,
  'px-wheat': `
    <rect width="300" height="200" fill="#a8d8f0"/>
    <rect y="96" width="300" height="34" fill="#e8c95e"/>
    <rect y="130" width="300" height="70" fill="#d9b54e"/>
    <rect y="96" width="300" height="4" fill="#c9a53f"/>
    <rect x="40" y="60" width="6" height="36" fill="#c9a53f"/>
    <rect x="38" y="54" width="10" height="8" fill="#ffd85e"/>
    <rect x="140" y="52" width="6" height="44" fill="#c9a53f"/>
    <rect x="138" y="46" width="10" height="8" fill="#ffd85e"/>
    <rect x="240" y="62" width="6" height="34" fill="#c9a53f"/>
    <rect x="238" y="56" width="10" height="8" fill="#ffd85e"/>
    <rect x="60" y="36" width="44" height="12" fill="#ffffff" opacity=".85"/>`,
  'px-mushroom': `
    <rect width="300" height="200" fill="#7fa8c9"/>
    <rect y="128" width="300" height="72" fill="#5da25f"/>
    <rect x="48" y="76" width="52" height="22" fill="#d9776b"/>
    <rect x="66" y="98" width="16" height="30" fill="#f2eee6"/>
    <rect x="150" y="60" width="64" height="26" fill="#d9776b"/>
    <rect x="172" y="86" width="20" height="42" fill="#f2eee6"/>
    <rect x="60" y="80" width="8" height="8" fill="#f2eee6"/>
    <rect x="84" y="84" width="6" height="6" fill="#f2eee6"/>
    <rect x="160" y="66" width="8" height="8" fill="#f2eee6"/>
    <rect x="188" y="70" width="6" height="6" fill="#f2eee6"/>
    <rect x="40" y="140" width="16" height="10" fill="#4a8f52"/>`,
  'px-sand': `
    <rect width="300" height="200" fill="#f0d8a8"/>
    <rect y="110" width="300" height="90" fill="#d9a05e"/>
    <rect y="134" width="300" height="66" fill="#c98a4e"/>
    <rect y="158" width="300" height="42" fill="#b8774d"/>
    <rect x="56" y="96" width="60" height="14" fill="#e8b56e"/>
    <rect x="180" y="82" width="72" height="16" fill="#e8b56e"/>
    <rect x="120" y="140" width="10" height="8" fill="#b8774d" opacity=".6"/>
    <rect x="230" y="160" width="10" height="8" fill="#a86840" opacity=".6"/>`,
  'px-ice': `
    <rect width="300" height="200" fill="#c9e6f2"/>
    <rect y="132" width="300" height="68" fill="#ffffff"/>
    <rect y="132" width="300" height="4" fill="#a8d4e0"/>
    <rect x="40" y="64" width="16" height="68" fill="#a8d4e0"/>
    <rect x="56" y="52" width="18" height="80" fill="#bfe6ee"/>
    <rect x="130" y="40" width="20" height="92" fill="#a8d4e0"/>
    <rect x="150" y="56" width="16" height="76" fill="#bfe6ee"/>
    <rect x="228" y="68" width="14" height="64" fill="#a8d4e0"/>
    <rect x="242" y="80" width="12" height="52" fill="#bfe6ee"/>`,
  'px-lava': `
    <rect width="300" height="200" fill="#2f292e"/>
    <rect y="116" width="300" height="84" fill="#3a3339"/>
    <rect y="140" width="300" height="60" fill="#d94f2e"/>
    <rect y="140" width="300" height="6" fill="#ff9a3c"/>
    <rect x="80" y="112" width="140" height="28" fill="#4a4248"/>
    <rect x="120" y="120" width="60" height="20" fill="#3a3339"/>
    <rect x="40" y="60" width="8" height="8" fill="#ff9a3c"/>
    <rect x="160" y="44" width="6" height="6" fill="#ffd85e"/>
    <rect x="250" y="70" width="8" height="8" fill="#ff9a3c"/>
    <rect x="20" y="92" width="6" height="6" fill="#ffd85e"/>`,
  'px-sky': `
    <rect width="300" height="200" fill="#a8d8f0"/>
    <rect x="40" y="60" width="56" height="18" fill="#ffffff" opacity=".9"/>
    <rect x="210" y="96" width="44" height="14" fill="#ffffff" opacity=".8"/>
    <rect x="104" y="64" width="96" height="30" fill="#7cc47f"/>
    <rect x="112" y="94" width="80" height="14" fill="#8a5a44"/>
    <rect x="128" y="108" width="48" height="12" fill="#6d4633"/>
    <rect x="140" y="120" width="24" height="10" fill="#5a3a2a"/>
    <rect y="190" width="300" height="10" fill="#7ab06a" opacity=".5"/>`,
  'px-bamboo': `
    <rect width="300" height="200" fill="#d8ecc4"/>
    <rect y="140" width="300" height="60" fill="#8fc47e"/>
    <rect x="42" y="16" width="16" height="124" fill="#5da25f"/>
    <rect x="42" y="44" width="16" height="4" fill="#4a8f52"/>
    <rect x="42" y="92" width="16" height="4" fill="#4a8f52"/>
    <rect x="130" y="4" width="18" height="136" fill="#6fb56d"/>
    <rect x="130" y="40" width="18" height="4" fill="#5da25f"/>
    <rect x="130" y="96" width="18" height="4" fill="#5da25f"/>
    <rect x="224" y="28" width="14" height="112" fill="#5da25f"/>
    <rect x="224" y="64" width="14" height="4" fill="#4a8f52"/>`,
  'px-prairie': `
    <rect width="300" height="200" fill="#8fd0f0"/>
    <rect y="136" width="300" height="64" fill="#7cc47f"/>
    <rect y="136" width="300" height="4" fill="#5aa860"/>
    <rect x="52" y="44" width="48" height="14" fill="#ffffff" opacity=".9"/>
    <rect x="76" y="52" width="32" height="10" fill="#ffffff" opacity=".75"/>
    <rect x="196" y="34" width="52" height="14" fill="#ffffff" opacity=".85"/>
    <rect x="60" y="152" width="10" height="10" fill="#5aa860" opacity=".7"/>
    <rect x="230" y="160" width="10" height="10" fill="#5aa860" opacity=".7"/>
    <rect x="150" y="148" width="8" height="8" fill="#ffd85e"/>`,
  'px-cross': `
    <rect width="300" height="200" fill="#a8d8f0"/>
    <rect y="120" width="300" height="80" fill="#8fc47e"/>
    <rect x="140" y="120" width="20" height="80" fill="#d9c3a8"/>
    <rect y="150" width="300" height="16" fill="#d9c3a8"/>
    <rect x="96" y="60" width="10" height="60" fill="#8a5a44"/>
    <rect x="96" y="52" width="52" height="24" fill="#f2eee6"/>
    <rect x="104" y="60" width="28" height="4" fill="#d9776b"/>
    <rect x="104" y="68" width="18" height="4" fill="#5aa860"/>`,
  'px-grove': `
    <rect width="300" height="200" fill="#dceef7"/>
    <rect y="124" width="300" height="76" fill="#7cb56d"/>
    <rect x="40" y="88" width="60" height="36" fill="#5da25f"/>
    <rect x="180" y="80" width="66" height="44" fill="#4a8f52"/>
    <rect x="52" y="94" width="8" height="8" fill="#d94f4f"/>
    <rect x="84" y="104" width="8" height="8" fill="#d94f4f"/>
    <rect x="196" y="92" width="8" height="8" fill="#c93a3a"/>
    <rect x="224" y="100" width="8" height="8" fill="#d94f4f"/>
    <rect x="140" y="136" width="8" height="8" fill="#d94f4f"/>
    <rect x="64" y="148" width="8" height="8" fill="#c93a3a"/>`,
  'px-cliff': `
    <rect width="300" height="200" fill="#a8d8f0"/>
    <rect x="0" y="80" width="120" height="120" fill="#93846f"/>
    <rect x="0" y="80" width="120" height="6" fill="#b8a98f"/>
    <rect x="96" y="60" width="60" height="140" fill="#a89a85"/>
    <rect x="96" y="60" width="60" height="6" fill="#c9baa0"/>
    <rect x="60" y="100" width="20" height="6" fill="#7a6d5a" opacity=".7"/>
    <rect x="110" y="128" width="24" height="6" fill="#7a6d5a" opacity=".7"/>
    <rect x="96" y="52" width="14" height="10" fill="#5da25f"/>`,
  'px-pond': `
    <rect width="300" height="200" fill="#dceef7"/>
    <rect y="132" width="300" height="68" fill="#9fd2de"/>
    <rect y="132" width="300" height="4" fill="#7fd4d9"/>
    <rect x="36" y="144" width="18" height="10" rx="5" fill="#c9c2b6"/>
    <rect x="86" y="158" width="22" height="12" rx="6" fill="#b8b0a4"/>
    <rect x="150" y="146" width="16" height="10" rx="5" fill="#c9c2b6"/>
    <rect x="210" y="162" width="20" height="12" rx="6" fill="#b8b0a4"/>
    <rect x="252" y="150" width="14" height="9" rx="4" fill="#c9c2b6"/>
    <rect x="60" y="100" width="12" height="12" rx="3" fill="#7cc47f"/>`,
};

/* ---------------- 合成 ---------------- */

function fmtDate(ts) {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
}

/** 邮票组（右上角票框 + 邮戳；frame 决定圆角/方角） */
function stampGroup(stampArt, square = false) {
  const rx = square ? 0 : 3;
  const rx2 = square ? 0 : 2;
  return `<g>
    <rect x="254" y="14" width="32" height="40" rx="${rx}" fill="#ffffff" stroke="#d8d2c8"/>
    <rect x="258.5" y="18.5" width="23" height="31" rx="${rx2}" fill="#f2eee6"/>
    <g transform="translate(255,19) scale(0.75)">${stampArt}</g>
    <circle cx="248" cy="36" r="13" fill="none" stroke="#8a5a44" stroke-width="2" opacity=".85"/>
    <circle cx="248" cy="36" r="9" fill="none" stroke="#8a5a44" stroke-width="1.2" opacity=".6"/>
    <path d="M228 30 h14 M228 36 h11 M228 42 h14" stroke="#8a5a44" stroke-width="1.6" opacity=".7" stroke-linecap="round"/>
  </g>`;
}

/** 底部标题条（dark = 像素风黑底白字） */
function titleBar(title, dateTxt, dark = false) {
  const bg = dark ? '#2b2620' : '#ffffff';
  const fg = dark ? '#f2eee6' : '#2b2620';
  const sub = dark ? '#a8a094' : '#8a8378';
  return `<g>
    <rect x="12" y="166" width="276" height="22" ${dark ? '' : 'rx="11"'} fill="${bg}" ${dark ? '' : 'opacity=".94"'}/>
    <text x="24" y="181" font-family="${FONT}" font-size="12.5" fill="${fg}" font-weight="600">${title}</text>
    ${dateTxt ? `<text x="276" y="181" text-anchor="end" font-family="${FONT}" font-size="10.5" fill="${sub}">${dateTxt}</text>` : ''}
  </g>`;
}

/** W2 像素皮肤：方块背景 + 像素恐龙 + 方角粗边框（夜拍叠夜幕） */
function composePixel(info, world, node, stampArt, opts) {
  const bg = BGS_PIXEL[node?.postcardBg] ?? BGS_PIXEL['px-prairie'];
  const dateTxt = Number.isFinite(opts.dateTs) ? fmtDate(opts.dateTs) : '';
  const title = node ? `${node.name} · ${world?.title ?? ''}` : '';
  return `<svg ${S}>
  ${bg}
  ${pxDino(info.pose)}
  ${info.night ? pxNightOverlay() : ''}
  <rect x="2" y="2" width="296" height="196" fill="none" stroke="#2b2620" stroke-width="4"/>
  <rect x="8" y="8" width="284" height="184" fill="none" stroke="#ffffff" stroke-width="2" opacity=".45"/>
  ${stampGroup(stampArt, true)}
  ${titleBar(title, dateTxt, true)}
</svg>`;
}

/** W5 显微镜皮肤：圆形视野 + 目镜刻度 + 放大倍数标注 */
function composeMicro(info, world, node, stampArt, opts, cardKey) {
  const bg = BGS[node?.postcardBg] ?? BGS['mc-moss'];
  const dino = DINO[info.pose] ?? DINO.look;
  const dateTxt = Number.isFinite(opts.dateTs) ? fmtDate(opts.dateTs) : '';
  const title = node ? `${node.name} · ${world?.title ?? ''}` : '';
  const cx = 150;
  const cy = 96;
  const r = 84;
  let ticks = '';
  for (let i = 0; i < 24; i++) {
    const a = (i * 15 * Math.PI) / 180;
    const r1 = i % 6 === 0 ? r + 2 : r + 5;
    const r2 = r + 9;
    ticks += `<path d="M${(cx + r1 * Math.cos(a)).toFixed(1)} ${(cy + r1 * Math.sin(a)).toFixed(1)} L${(cx + r2 * Math.cos(a)).toFixed(1)} ${(cy + r2 * Math.sin(a)).toFixed(1)}" stroke="#e8e4da" stroke-width="${i % 6 === 0 ? 1.8 : 1}"/>`;
  }
  return `<svg ${S}>
  <defs><clipPath id="mc${cardKey}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs>
  <rect width="300" height="200" fill="#1d2a20"/>
  <g clip-path="url(#mc${cardKey})">
    ${bg}
    ${dino}
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="#101a14" opacity=".12"/>
  </g>
  <circle cx="${cx}" cy="${cy}" r="${r + 2}" fill="none" stroke="#e8e4da" stroke-width="5"/>
  <circle cx="${cx}" cy="${cy}" r="${r - 4}" fill="none" stroke="#f4f6f2" stroke-width="1" opacity=".5"/>
  ${ticks}
  <path d="M${cx} ${cy - r + 8} v12 M${cx} ${cy + r - 20} v12 M${cx - r + 8} ${cy} h12 M${cx + r - 20} ${cy} h12" stroke="#d8544a" stroke-width="1.6" opacity=".9"/>
  <text x="150" y="52" text-anchor="middle" font-family="${FONT}" font-size="10" fill="#d8544a" font-weight="700" opacity=".9">×40</text>
  ${stampGroup(stampArt)}
  ${titleBar(title, dateTxt)}
</svg>`;
}

/**
 * 合成明信片 SVG（字符串）——统一管线，按世界 cardStyle.skin 换皮：
 * watercolor（默认）/ pixel（W2 方块世界）/ micro（W5 微观世界）。
 * @param {string} cardId
 * @param {object} ctx    { worlds }（节点背景与邮票样式来自世界数据）
 * @param {object} [opts] { dateTs } 拍摄日期（不传则不显示日期）
 */
export function composePostcard(cardId, ctx, opts = {}) {
  const info = parseCardId(cardId) ?? { worldId: 'w1', nodeId: 'fern-field', pose: 'look', night: false };
  const world = ctx?.worlds?.find((w) => w.id === info.worldId);
  const node = findNode(world, info.nodeId);
  const stampArt = (world && STAMPS[world.stamp]) || STAMP_DEFAULT;
  const skin = world?.cardStyle?.skin ?? 'watercolor';

  if (skin === 'pixel') return composePixel(info, world, node, stampArt, opts);
  if (skin === 'micro') {
    const cardKey = String(cardId).replace(/[^a-zA-Z0-9]/g, '');
    return composeMicro(info, world, node, stampArt, opts, cardKey);
  }

  // 水彩（默认）：W1 及无皮肤世界
  const bg = BGS[node?.postcardBg] ?? BGS['bg-fern'];
  const dino = DINO[info.pose] ?? DINO.look;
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
  ${stampGroup(stampArt)}
  ${titleBar(title, dateTxt)}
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

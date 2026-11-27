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
};

/* ---------------- 邮票 / 邮戳 ---------------- */

const STAMPS = {
  'jurassic-stamp': `<path d="M14 24 Q11 14 17 8 Q16 16 20 19 Q21 12 26 9 Q23 16 24 24 Z" fill="#5aa860"/><circle cx="21" cy="28" r="3" fill="#e5b54e"/>`,
  'block-stamp': `<rect x="12" y="10" width="8" height="8" fill="#5fbf63"/><rect x="22" y="10" width="8" height="8" fill="#e8b83a"/><rect x="12" y="20" width="8" height="8" fill="#7fd4d9"/><rect x="22" y="20" width="8" height="8" fill="#d9776b"/><rect x="17" y="16" width="8" height="8" fill="#2b2620" opacity=".18"/>`,
  'micro-stamp': `<circle cx="21" cy="20" r="10" fill="#9fd2de"/><circle cx="21" cy="20" r="6" fill="#d9f28f"/><path d="M21 8 v4 M21 28 v4 M9 20 h4 M29 20 h4" stroke="#5aa860" stroke-width="2"/><path d="M18 17 l6 6 M24 17 l-6 6" stroke="#d8544a" stroke-width="1.4"/>`,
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
    <g transform="translate(8,10)">${stampArt}</g>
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

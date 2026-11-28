/**
 * 环境模块（ui/env.js）
 * 庭院天空与屋内窗外共享同一套“时段 × 天气”环境，保证里外一致。
 * 确定性设计（与 trip 预计算同思路）：
 *   - 时段：按本地真实小时（6-11 早 / 11-16 午 / 16-19 暮 / 其余 夜）
 *   - 天气：hash(saveId + 日历日) 当天稳定、次日轮换（晴 5/8 · 雨 2/8 · 雪 1/8）
 * 天空底色通过 env-* class 覆盖 --ill-sky 实现（见 scenes.css），不重画底色。
 */
import { hashSeed } from '../core/rng.js';

/** 时段 key（本地小时 → morning/noon/evening/night） */
export function phaseOf(hour) {
  if (hour >= 6 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 16) return 'noon';
  if (hour >= 16 && hour < 19) return 'evening';
  return 'night';
}

/** 当天天气（saveId × 日历日 哈希，同一天恒定） */
export function weatherOf(now, saveId) {
  const d = new Date(now);
  const key = `${saveId}|${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const r = hashSeed(key) % 8;
  return r < 5 ? 'sunny' : r < 7 ? 'rain' : 'snow';
}

export function getEnv(now, saveId) {
  return {
    phase: phaseOf(new Date(now).getHours()),
    weather: weatherOf(now, saveId),
  };
}

/** 挂在场景 svg 根上的 class（驱动 --ill-sky 覆盖） */
export function envClass(env) {
  return `env-${env.phase} weather-${env.weather}`;
}

/* ---------------- 天空绘制 ---------------- */

/** 庭院天空内容（viewBox 375×560 的上部）：天体 + 云 + 雨丝/雪点 */
export function yardSkySvg(env) {
  const { phase, weather } = env;
  const sunny = weather === 'sunny';
  let sky = '';
  if (phase === 'night') {
    sky += `
      <g fill="var(--ill-star)"><circle cx="70" cy="70" r="2"/><circle cx="120" cy="44" r="2.6"/><circle cx="220" cy="84" r="2"/><circle cx="160" cy="120" r="1.7"/><circle cx="268" cy="52" r="2.2"/></g>
      <circle cx="322" cy="70" r="18" fill="var(--ill-moon)"/>
      <circle cx="330" cy="64" r="15" fill="var(--ill-sky)"/>`;
  } else if (sunny) {
    const sun = phase === 'morning'
      ? { cx: 64, cy: 92, r: 20, fill: 'var(--ill-sun)' }
      : phase === 'evening'
        ? { cx: 54, cy: 98, r: 23, fill: 'var(--ill-sun)' }
        : { cx: 322, cy: 66, r: 26, fill: 'var(--ill-sun)' };
    sky += `<circle cx="${sun.cx}" cy="${sun.cy}" r="${sun.r}" fill="${sun.fill}"/>`;
    sky += `
      <g fill="#ffffff" opacity=".9">
        <ellipse cx="70" cy="86" rx="30" ry="13"/><ellipse cx="92" cy="80" rx="18" ry="10"/>
        <ellipse cx="236" cy="128" rx="24" ry="11"/>
      </g>`;
  } else {
    // 雨天乌云 / 雪天灰云，均无日
    const cloudFill = weather === 'rain' ? 'var(--ill-cloud-d)' : 'var(--ill-cloud)';
    sky += `
      <g fill="${cloudFill}" opacity="${weather === 'rain' ? 0.95 : 0.85}">
        <ellipse cx="80" cy="86" rx="34" ry="15"/><ellipse cx="108" cy="78" rx="22" ry="12"/>
        <ellipse cx="250" cy="96" rx="30" ry="13"/><ellipse cx="280" cy="88" rx="20" ry="10"/>
      </g>`;
  }
  if (weather === 'rain') {
    sky += `<g stroke="var(--ill-rain)" stroke-width="2.2" stroke-linecap="round" opacity=".55">
      ${[38, 66, 118, 158, 204, 236, 286, 318, 352]
        .map((x, i) => `<path d="M${x} ${118 + (i % 3) * 14} l-7 20"/>`).join('')}
    </g>`;
  }
  if (weather === 'snow') {
    sky += `<g fill="#ffffff" opacity=".92">
      ${[[44, 116, 2.6], [92, 100, 2], [140, 132, 3], [186, 108, 2.2], [226, 138, 2.6], [266, 112, 2], [306, 134, 3], [344, 108, 2.2]]
        .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}
    </g>`;
  }
  return sky;
}

/** 屋内窗景（窗洞约 92×112，以 (294,152) 为中心）：与庭院同源，缩微版 */
export function windowViewSvg(env) {
  const { phase, weather } = env;
  const sunny = weather === 'sunny';
  let v = '';
  if (phase === 'night') {
    v += `<g fill="var(--ill-star)"><circle cx="268" cy="118" r="1.6"/><circle cx="306" cy="104" r="2"/><circle cx="330" cy="140" r="1.6"/><circle cx="284" cy="150" r="1.4"/></g>
      <circle cx="318" cy="116" r="9" fill="var(--ill-moon)"/><circle cx="322" cy="113" r="7.5" fill="var(--ill-sky)"/>`;
  } else if (sunny) {
    const sun = phase === 'morning'
      ? '<circle cx="272" cy="120" r="10" fill="var(--ill-sun)"/>'
      : phase === 'evening'
        ? '<circle cx="270" cy="130" r="11" fill="var(--ill-sun)"/>'
        : '<circle cx="316" cy="124" r="13" fill="var(--ill-sun)"/>';
    v += sun + '<ellipse cx="272" cy="152" rx="16" ry="7" fill="#fff" opacity=".9"/>';
  } else {
    v += `<g fill="${weather === 'rain' ? 'var(--ill-cloud-d)' : 'var(--ill-cloud)'}">
      <ellipse cx="282" cy="126" rx="22" ry="10"/><ellipse cx="306" cy="120" rx="14" ry="8"/></g>`;
  }
  if (weather === 'rain') {
    v += `<g stroke="var(--ill-rain)" stroke-width="1.8" stroke-linecap="round" opacity=".6">
      <path d="M266 150 l-5 14"/><path d="M286 156 l-5 14"/><path d="M308 148 l-5 14"/><path d="M328 158 l-5 14"/></g>`;
  }
  if (weather === 'snow') {
    v += `<g fill="#ffffff" opacity=".95">
      <circle cx="264" cy="146" r="2"/><circle cx="286" cy="160" r="2.4"/><circle cx="308" cy="144" r="2"/><circle cx="330" cy="158" r="2.2"/></g>`;
  }
  return v;
}

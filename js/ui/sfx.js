/**
 * 轻量音效（ui/sfx.js）— Web Audio 程序化合成，零资源请求（与插画同为“零图片”理念）。
 * 全部调用点都在用户手势（click）内，满足浏览器自动播放策略；
 * 环境不支持（happy-dom / 老浏览器）时静默失败，绝不影响游戏逻辑。
 *
 * 音色一览：pick 采集 / dig 挖沙 / shake 摇树 / coin 兑换落袋 /
 *           pack 打包槽 / depart 出发 / right·wrong 答题 / wish 许愿
 */
let ac = null;

function audio() {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!ac) ac = new Ctor();
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}

/** 单音：f→f2 滑音，快攻慢放包络（柔和短音，不吵） */
function tone(t0, f, f2, dur, { type = 'sine', vol = 0.1 } = {}) {
  const a = audio();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (f2 && f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

const BANK = {
  pick: (t) => tone(t, 660, 990, 0.14, { type: 'triangle', vol: 0.12 }),
  dig: (t) => {
    tone(t, 210, 130, 0.09, { type: 'square', vol: 0.06 });
    tone(t + 0.1, 620, 880, 0.1, { type: 'triangle', vol: 0.1 });
  },
  shake: (t) => {
    tone(t, 170, 120, 0.1, { type: 'triangle', vol: 0.12 });
    tone(t + 0.12, 200, 140, 0.1, { type: 'triangle', vol: 0.1 });
  },
  coin: (t) => {
    tone(t, 988, 988, 0.07, { type: 'square', vol: 0.07 });
    tone(t + 0.07, 1319, 1319, 0.16, { type: 'square', vol: 0.07 });
  },
  pack: (t) => tone(t, 1750, 1400, 0.045, { type: 'square', vol: 0.05 }),
  depart: (t) => {
    [523, 659, 784].forEach((f, i) => tone(t + i * 0.09, f, f, 0.14, { type: 'triangle', vol: 0.11 }));
  },
  right: (t) => {
    tone(t, 659, 659, 0.1, { type: 'triangle', vol: 0.11 });
    tone(t + 0.09, 880, 880, 0.16, { type: 'triangle', vol: 0.11 });
  },
  wrong: (t) => {
    tone(t, 330, 330, 0.12, { type: 'sine', vol: 0.09 });
    tone(t + 0.11, 247, 247, 0.2, { type: 'sine', vol: 0.09 });
  },
  wish: (t) => {
    [660, 880, 1100, 1320].forEach((f, i) => tone(t + i * 0.06, f, f, 0.18, { type: 'triangle', vol: 0.08 }));
  },
  hello: (t) => {
    tone(t, 523, 523, 0.1, { type: 'triangle', vol: 0.1 });
    tone(t + 0.09, 784, 784, 0.16, { type: 'triangle', vol: 0.1 });
  },
};

/** 播放一枚音效：sfx('pick')。未知名 / 环境不支持均静默。 */
export function sfx(name) {
  try {
    const fn = BANK[name];
    const a = audio();
    if (fn && a) fn(a.currentTime);
  } catch { /* 音效绝不抛错 */ }
}

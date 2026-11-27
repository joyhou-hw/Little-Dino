/**
 * 明信片合成器单测（tests/composer.test.js）
 * parseCardId（@night 夜拍标记）/ pixel·micro 皮肤分发 / 水彩默认不回归。
 */
import { describe, it, expect } from 'vitest';
import { composePostcard, parseCardId } from '../js/ui/composer.js';
import w1 from '../data/worlds/w1_jurassic.json';
import w2 from '../data/worlds/w2_block.json';
import w5 from '../data/worlds/w5_micro.json';

const CTX = { worlds: [w1, w2, w5] };
const T0 = Date.UTC(2026, 10, 26, 12);

describe('parseCardId', () => {
  it('三段基础格式', () => {
    expect(parseCardId('w1-camp-look'))
      .toEqual({ worldId: 'w1', nodeId: 'camp', pose: 'look', night: false });
  });

  it('@night 剥离并置夜标志', () => {
    expect(parseCardId('w2-lava-fire@night'))
      .toEqual({ worldId: 'w2', nodeId: 'lava', pose: 'fire', night: true });
  });

  it('nodeId 含连字符（中间段连回）', () => {
    expect(parseCardId('w1-hot-spring-soak'))
      .toMatchObject({ worldId: 'w1', nodeId: 'hot-spring', pose: 'soak', night: false });
  });

  it('非法输入返回 null', () => {
    expect(parseCardId('bad')).toBeNull();
    expect(parseCardId(123)).toBeNull();
    expect(parseCardId(null)).toBeNull();
  });
});

describe('像素皮肤（W2 cardStyle.skin=pixel）', () => {
  it('方块背景 + 4px 黑粗边方角 + 黑底标题条', () => {
    const svg = composePostcard('w2-lava-fire', CTX, { dateTs: T0 });
    expect(svg).toContain('<svg');
    expect(svg).toContain('熔岩裂隙');
    expect(svg).toContain('方块大地');
    expect(svg).toContain('stroke="#2b2620" stroke-width="4"'); // 方角粗边
    expect(svg).toContain('fill="#2b2620"');                    // dark 标题条
    expect(svg).not.toContain('rx="10"');                      // 非水彩圆角白边
  });

  it('夜拍：@night 触发夜幕层（方形月亮 + 方块星）', () => {
    const day = composePostcard('w2-lava-fire', CTX);
    const night = composePostcard('w2-lava-fire@night', CTX);
    expect(night).toContain('#101b3e'); // 夜幕主色
    expect(day).not.toContain('#101b3e');
    expect(night).not.toBe(day);
  });
});

describe('显微镜皮肤（W5 cardStyle.skin=micro）', () => {
  it('圆形视野 clipPath + 目镜刻度 + ×40 标注', () => {
    const svg = composePostcard('w5-dew-soak', CTX, { dateTs: T0 });
    expect(svg).toContain('clipPath');
    expect(svg).toContain('×40');
    expect(svg).toContain('露珠湖');
    expect(svg).toContain('露珠之下');
    expect(svg).toContain('<circle cx="150" cy="96" r="84"');
  });

  it('clipPath id 随 cardId 唯一（图鉴多卡同页不冲突）', () => {
    const a = composePostcard('w5-dew-soak', CTX);
    const b = composePostcard('w5-moss-sleep', CTX);
    const ida = a.match(/clipPath id="([^"]+)"/)[1];
    const idb = b.match(/clipPath id="([^"]+)"/)[1];
    expect(ida).not.toBe(idb);
  });
});

describe('水彩皮肤不回归（W1 默认）', () => {
  it('圆角白边，无显微镜件', () => {
    const svg = composePostcard('w1-camp-look', CTX, { dateTs: T0 });
    expect(svg).toContain('rx="10"');
    expect(svg).toContain('初始之森');
    expect(svg).not.toContain('clipPath');
    expect(svg).not.toContain('×40');
    expect(svg).not.toContain('#101b3e');
  });
});

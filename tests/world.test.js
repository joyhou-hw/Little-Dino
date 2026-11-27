/**
 * M3 世界映射单测（tests/world.test.js）
 * 昼夜相位（UTC 语义）/ 时间加速 / 世界门控 / 概率表解锁过滤 / 罗盘修正。
 */
import { describe, it, expect } from 'vitest';
import {
  compassMul, isUnlocked, availableWorlds,
  worldProbabilities, pickWorld, worldTime, dayPhase, dayNightOpts,
} from '../js/core/world.js';
import { mulberry32 } from '../js/core/rng.js';
import w1 from '../data/worlds/w1_jurassic.json';
import w2 from '../data/worlds/w2_block.json';
import w5 from '../data/worlds/w5_micro.json';
import itemsJson from '../data/items.json';

const itemsDb = {};
for (const it of itemsJson.items) itemsDb[it.id] = it;
const WORLDS = [w1, w2, w5];

const utc = (...a) => Date.UTC(...a);
const H = 3600_000;

describe('worldTime / dayPhase（UTC 语义）', () => {
  it('scale=1：世界小时 = UTC 小时', () => {
    expect(worldTime(utc(2026, 10, 26, 12), 1)).toBeCloseTo(12);
    expect(worldTime(utc(2026, 10, 26, 0), 1)).toBeCloseTo(0);
  });

  it('默认昼夜边界：6:00 起 day，18:00 起 night', () => {
    expect(dayPhase(utc(2026, 10, 26, 5, 59, 59))).toBe('night');
    expect(dayPhase(utc(2026, 10, 26, 6, 0, 0))).toBe('day');
    expect(dayPhase(utc(2026, 10, 26, 17, 59, 59))).toBe('day');
    expect(dayPhase(utc(2026, 10, 26, 18, 0, 0))).toBe('night');
    expect(dayPhase(utc(2026, 10, 26, 0, 0, 0))).toBe('night');
  });

  it('自定义昼夜窗口', () => {
    const o = { dayStart: 8, dayEnd: 20 };
    expect(dayPhase(utc(2026, 10, 26, 7), o)).toBe('night');
    expect(dayPhase(utc(2026, 10, 26, 8), o)).toBe('day');
  });

  it('timeScale=24：现实 1h = 世界一整天', () => {
    expect(worldTime(utc(2026, 10, 26, 12, 30), 24)).toBeCloseTo(12);
    expect(worldTime(utc(2026, 10, 26, 12) + H, 24)).toBeCloseTo(0); // 周期回卷
    const o = { timeScale: 24 };
    expect(dayPhase(utc(2026, 10, 26, 12, 10), o)).toBe('night'); // 10min → 世界 4 点
    expect(dayPhase(utc(2026, 10, 26, 12, 20), o)).toBe('day');   // 20min → 世界 8 点
  });

  it('dayNightOpts：W2 开启（nightMul=2）；W5 关闭返回 null', () => {
    expect(dayNightOpts(w2)).toEqual({ dayStart: 6, dayEnd: 18, nightMul: 2, timeScale: 1 });
    expect(dayNightOpts(w5)).toBeNull();
  });
});

describe('世界门控（unlockCost > 0 须在 unlocked）', () => {
  it('免费世界恒解锁，付费世界查 unlocked', () => {
    expect(isUnlocked(w1)).toBe(true);
    expect(isUnlocked(w1, [])).toBe(true);
    expect(isUnlocked(w2, [])).toBe(false);
    expect(isUnlocked(w2, ['w2'])).toBe(true);
    expect(isUnlocked(w5, ['w2'])).toBe(false);
  });

  it('availableWorlds 过滤出可去池', () => {
    expect(availableWorlds(WORLDS, []).map((x) => x.id)).toEqual(['w1']);
    expect(availableWorlds(WORLDS, ['w2']).map((x) => x.id)).toEqual(['w1', 'w2']);
    expect(availableWorlds(WORLDS, ['w2', 'w5']).map((x) => x.id)).toEqual(['w1', 'w2', 'w5']);
  });

  it('worldProbabilities：未解锁世界不进概率表，解锁后均分', () => {
    const locked = worldProbabilities(WORLDS, {}, itemsDb, []);
    expect(locked.map((p) => p.worldId)).toEqual(['w1']);
    expect(locked[0].p).toBeCloseTo(1);
    const open = worldProbabilities(WORLDS, {}, itemsDb, ['w2', 'w5']);
    expect(open).toHaveLength(3);
    for (const p of open) expect(p.p).toBeCloseTo(1 / 3);
  });

  it('pickWorld 永不抽中未解锁世界（200 次确定性采样）', () => {
    const rng = mulberry32(99);
    for (let i = 0; i < 200; i++) {
      expect(pickWorld(rng, WORLDS, {}, itemsDb, []).id).toBe('w1');
    }
  });
});

describe('罗盘修正（真实商店数据 ×3）', () => {
  it('方块/放大镜罗盘分别只放大对应世界', () => {
    expect(compassMul({ compass: 'compass-block' }, itemsDb, 'w2')).toBe(3);
    expect(compassMul({ compass: 'compass-lens' }, itemsDb, 'w5')).toBe(3);
    expect(compassMul({ compass: 'compass-block' }, itemsDb, 'w5')).toBe(1);
    expect(compassMul({ compass: 'compass-block' }, itemsDb, 'w1')).toBe(1);
    expect(compassMul({}, itemsDb, 'w2')).toBe(1);
    expect(compassMul({ compass: 'ghost' }, {}, 'w2')).toBe(1); // 物品表缺项兜底
  });

  it('compass-block 解锁后 w2 概率 0.75', () => {
    const probs = worldProbabilities(WORLDS, { compass: 'compass-block' }, itemsDb, ['w2']);
    expect(probs.find((p) => p.worldId === 'w2').p).toBeCloseTo(0.75);
    expect(probs.find((p) => p.worldId === 'w1').p).toBeCloseTo(0.25);
  });
});

import { describe, it, expect } from 'vitest';
import { phaseOf, weatherOf, getEnv, envClass } from '../js/ui/env.js';

const DAY = new Date(2026, 10, 28, 0, 30, 0).getTime(); // 本地 2026-11-28 00:30

describe('phaseOf 时段边界', () => {
  it.each([6, 7, 10])('h=%i → morning', (h) => expect(phaseOf(h)).toBe('morning'));
  it.each([11, 13, 15])('h=%i → noon', (h) => expect(phaseOf(h)).toBe('noon'));
  it.each([16, 17, 18])('h=%i → evening', (h) => expect(phaseOf(h)).toBe('evening'));
  it.each([19, 21, 23, 0, 3, 5])('h=%i → night', (h) => expect(phaseOf(h)).toBe('night'));
});

describe('weatherOf 确定性', () => {
  it('同一天同一存档：全天任意时刻采样恒定', () => {
    const base = weatherOf(DAY, 'save-1');
    for (let i = 0; i < 20; i++) {
      const t = DAY + i * 37 * 60_000; // 最远 ~12h，仍在本自然日内
      expect(weatherOf(t, 'save-1')).toBe(base);
    }
  });
  it('同一存档 40 天内出现多种天气（按日轮换而非恒定）', () => {
    const seen = new Set();
    for (let d = 1; d <= 40; d++) seen.add(weatherOf(new Date(2026, 11, d, 10, 0, 0).getTime(), 'save-1'));
    expect(seen.size).toBeGreaterThanOrEqual(2);
  });
  it('40 天取值都在 sunny/rain/snow 之内', () => {
    for (let d = 1; d <= 40; d++) {
      const t = new Date(2026, 11, d, 10, 0, 0).getTime();
      expect(['sunny', 'rain', 'snow']).toContain(weatherOf(t, 'save-1'));
    }
  });
  it('多存档同一天：至少出现两种天气（分布有区分度）', () => {
    const seen = new Set();
    for (let i = 0; i < 60; i++) seen.add(weatherOf(DAY, `save-${i}`));
    expect(seen.size).toBeGreaterThanOrEqual(2);
  });
});

describe('getEnv / envClass', () => {
  it('getEnv 组合时段与天气', () => {
    const t = new Date(2026, 10, 28, 7, 0, 0).getTime(); // 本地早 7 点
    const env = getEnv(t, 'save-1');
    expect(env.phase).toBe('morning');
    expect(['sunny', 'rain', 'snow']).toContain(env.weather);
  });
  it('envClass 拼接为 env-{phase} weather-{weather}', () => {
    expect(envClass({ phase: 'night', weather: 'snow' })).toBe('env-night weather-snow');
    expect(envClass({ phase: 'noon', weather: 'sunny' })).toBe('env-noon weather-sunny');
  });
});

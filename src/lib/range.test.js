import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RANGE_ID,
  MAX_SIDE_DAYS,
  MIN_SIDE_DAYS,
  RANGE_PRESETS,
  SLIDER_MAX,
  clampSideDays,
  daysToSlider,
  encodeSavedRange,
  getPreset,
  isLongRange,
  matchPreset,
  needsYearLabels,
  parseSavedRange,
  sliderToDays,
} from './range.js';
import { rangeAround } from './time.js';

describe('range 档位', () => {
  it('14 个档位：3 天 → 5 年，id 唯一、按窗口从小到大', () => {
    expect(RANGE_PRESETS).toHaveLength(14);
    expect(RANGE_PRESETS.map((p) => p.id)).toEqual([
      '3d', '1w', '2w', '4w', '1m', '2m', '3m', '4m', '6m', '9m', '1y', '2y', '3y', '5y',
    ]);
    expect(RANGE_PRESETS.map((p) => p.before)).toEqual([
      3, 7, 14, 28, 30, 60, 91, 121, 182, 274, 365, 731, 1096, 1826,
    ]);
    expect(new Set(RANGE_PRESETS.map((p) => p.id)).size).toBe(14);
  });

  it('每个档位今天居中（before === after），窗口天数为 2N+1', () => {
    for (const p of RANGE_PRESETS) {
      expect(p.before).toBe(p.after);
      expect(p.before).toBeGreaterThanOrEqual(MIN_SIDE_DAYS);
      expect(p.before).toBeLessThanOrEqual(MAX_SIDE_DAYS);
      const dates = rangeAround({ y: 2026, m: 12, d: 16 }, p.before, p.after);
      expect(dates).toHaveLength(2 * p.before + 1);
      expect(dates[p.before]).toEqual({ y: 2026, m: 12, d: 16 });
    }
    expect(getPreset('1y').before).toBe(365);
    expect(2 * getPreset('1y').before + 1).toBe(731); // 1 年档 = 两年窗口
    expect(2 * getPreset('5y').before + 1).toBe(3653); // 5 年档 = 十年窗口
  });

  it('默认档为 4 周（57 天），未知 id 回退到默认档', () => {
    expect(DEFAULT_RANGE_ID).toBe('4w');
    expect(getPreset(undefined).id).toBe('4w');
    expect(getPreset('nope').id).toBe('4w');
    expect(getPreset('9m').id).toBe('9m');
  });

  it('clampSideDays：夹在 3–1826，非法回退默认', () => {
    expect(clampSideDays(0)).toBe(3);
    expect(clampSideDays(-10)).toBe(3);
    expect(clampSideDays(9999)).toBe(1826);
    expect(clampSideDays('28.4')).toBe(28);
    expect(clampSideDays('abc')).toBe(28);
    expect(clampSideDays(undefined)).toBe(28);
  });

  it('对数滑块：端点 / 单调 / 各预设位置可往返', () => {
    expect(SLIDER_MAX).toBe(10000);
    expect(sliderToDays(0)).toBe(3);
    expect(sliderToDays(SLIDER_MAX)).toBe(1826);
    for (const p of RANGE_PRESETS) {
      const pos = daysToSlider(p.before);
      expect(pos).toBeGreaterThanOrEqual(0);
      expect(pos).toBeLessThanOrEqual(SLIDER_MAX);
      expect(sliderToDays(pos)).toBe(p.before);
    }
    // 单调不减
    let prev = -1;
    for (let pos = 0; pos <= SLIDER_MAX; pos += SLIDER_MAX / 40) {
      const d = sliderToDays(pos);
      expect(d).toBeGreaterThanOrEqual(prev);
      prev = d;
    }
    // 对数：小范围占的行程明显多于大范围（3→4 天 > 300→301 天）
    expect(daysToSlider(4) - daysToSlider(3)).toBeGreaterThan(daysToSlider(301) - daysToSlider(300));
  });

  it('保存 / 读取：预设存 id，自定义存 d<天数>，非法回退', () => {
    expect(encodeSavedRange({ before: 28, presetId: '4w' })).toBe('4w');
    expect(encodeSavedRange({ before: 60, presetId: null })).toBe('2m');
    expect(encodeSavedRange({ before: 35, presetId: null })).toBe('d35');
    expect(parseSavedRange('6m')).toEqual({ before: 182, after: 182, presetId: '6m' });
    expect(parseSavedRange('d35')).toEqual({ before: 35, after: 35, presetId: null });
    expect(parseSavedRange('d28')).toEqual({ before: 28, after: 28, presetId: '4w' });
    expect(parseSavedRange('d2')).toEqual({ before: 28, after: 28, presetId: '4w' });
    expect(parseSavedRange('d9999')).toEqual({ before: 28, after: 28, presetId: '4w' });
    expect(parseSavedRange(null)).toEqual({ before: 28, after: 28, presetId: '4w' });
    expect(parseSavedRange('garbage')).toEqual({ before: 28, after: 28, presetId: '4w' });
    expect(matchPreset(30)).toBe('1m');
    expect(matchPreset(35)).toBeNull();
  });

  it('长窗口标记：≥120 天按月取刻度；超过一年带年份', () => {
    expect(isLongRange(57)).toBe(false);
    expect(isLongRange(183)).toBe(true);
    expect(isLongRange(731)).toBe(true);
    expect(needsYearLabels(365)).toBe(false);
    expect(needsYearLabels(549)).toBe(true);
    expect(needsYearLabels(731)).toBe(true);
    expect(needsYearLabels(3653)).toBe(true);
  });
});

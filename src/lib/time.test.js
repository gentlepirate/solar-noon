import { describe, expect, it } from 'vitest';
import {
  addDays,
  dateKey,
  dateLong,
  dateShort,
  dateSpan,
  formatUtcOffset,
  lastNDates,
  rangeAround,
  tzOffsetMinutes,
  tzParts,
  weekdayCN,
} from './time.js';

describe('tzParts / tzOffsetMinutes', () => {
  it('UTC 03:41:44 → 上海 11:41:44，偏移 +480', () => {
    const d = new Date('2026-12-16T03:41:44Z');
    expect(tzParts('Asia/Shanghai', d)).toEqual({ y: 2026, m: 12, d: 16, hh: 11, mm: 41, ss: 44 });
    expect(tzOffsetMinutes('Asia/Shanghai', d)).toBe(480);
  });

  it('跨日边界：UTC 16:30 是上海次日 00:30', () => {
    const d = new Date('2026-12-16T16:30:00Z');
    expect(tzParts('Asia/Shanghai', d)).toEqual({ y: 2026, m: 12, d: 17, hh: 0, mm: 30, ss: 0 });
  });

  it('夏令时：纽约 7 月 −240、1 月 −300；印度 +330', () => {
    expect(tzOffsetMinutes('America/New_York', new Date('2026-07-01T16:00:00Z'))).toBe(-240);
    expect(tzOffsetMinutes('America/New_York', new Date('2026-01-15T17:00:00Z'))).toBe(-300);
    expect(tzOffsetMinutes('Asia/Kolkata', new Date('2026-12-16T03:41:44Z'))).toBe(330);
  });
});

describe('formatUtcOffset', () => {
  it('整小时 / 半小时 / 负偏移', () => {
    expect(formatUtcOffset(480)).toBe('UTC+8');
    expect(formatUtcOffset(330)).toBe('UTC+5:30');
    expect(formatUtcOffset(-210)).toBe('UTC−3:30');
    expect(formatUtcOffset(0)).toBe('UTC+0');
  });
});

describe('日期工具', () => {
  it('weekdayCN 与已知星期一致（2026-12-16 周三）', () => {
    expect(weekdayCN({ y: 2026, m: 12, d: 16 })).toBe('周三');
    expect(weekdayCN({ y: 2026, m: 11, d: 19 })).toBe('周四');
    expect(weekdayCN({ y: 2027, m: 1, d: 1 })).toBe('周五');
  });

  it('lastNDates：28 天窗口为 11/19 – 12/16，升序且连续', () => {
    const dates = lastNDates({ y: 2026, m: 12, d: 16 }, 28);
    expect(dates).toHaveLength(28);
    expect(dates[0]).toEqual({ y: 2026, m: 11, d: 19 });
    expect(dates[27]).toEqual({ y: 2026, m: 12, d: 16 });
    for (let i = 1; i < dates.length; i++) {
      expect(addDays(dates[i - 1], 1)).toEqual(dates[i]);
    }
  });

  it('lastNDates 跨年：截至 2027-01-03 的 5 天', () => {
    expect(lastNDates({ y: 2027, m: 1, d: 3 }, 5)).toEqual([
      { y: 2026, m: 12, d: 30 },
      { y: 2026, m: 12, d: 31 },
      { y: 2027, m: 1, d: 1 },
      { y: 2027, m: 1, d: 2 },
      { y: 2027, m: 1, d: 3 },
    ]);
  });

  it('addDays 跨年、跨闰年 2 月', () => {
    expect(addDays({ y: 2026, m: 12, d: 31 }, 1)).toEqual({ y: 2027, m: 1, d: 1 });
    expect(addDays({ y: 2027, m: 1, d: 1 }, -1)).toEqual({ y: 2026, m: 12, d: 31 });
    expect(addDays({ y: 2028, m: 2, d: 28 }, 1)).toEqual({ y: 2028, m: 2, d: 29 });
    expect(addDays({ y: 2028, m: 2, d: 29 }, 1)).toEqual({ y: 2028, m: 3, d: 1 });
    expect(addDays({ y: 2026, m: 3, d: 1 }, -1)).toEqual({ y: 2026, m: 2, d: 28 });
  });

  it('rangeAround：今天居中、前后各 28 天共 57 天，升序且连续', () => {
    const dates = rangeAround({ y: 2026, m: 12, d: 16 }, 28, 28);
    expect(dates).toHaveLength(57);
    expect(dates[0]).toEqual({ y: 2026, m: 11, d: 18 });
    expect(dates[28]).toEqual({ y: 2026, m: 12, d: 16 });
    expect(dates[56]).toEqual({ y: 2027, m: 1, d: 13 });
    for (let i = 1; i < dates.length; i++) {
      expect(addDays(dates[i - 1], 1)).toEqual(dates[i]);
    }
  });

  it('rangeAround 跨年与闰年 2 月', () => {
    expect(rangeAround({ y: 2027, m: 1, d: 1 }, 1, 1)).toEqual([
      { y: 2026, m: 12, d: 31 },
      { y: 2027, m: 1, d: 1 },
      { y: 2027, m: 1, d: 2 },
    ]);
    expect(rangeAround({ y: 2028, m: 2, d: 29 }, 1, 1)).toEqual([
      { y: 2028, m: 2, d: 28 },
      { y: 2028, m: 2, d: 29 },
      { y: 2028, m: 3, d: 1 },
    ]);
    expect(rangeAround({ y: 2026, m: 12, d: 16 }, 0, 0)).toEqual([{ y: 2026, m: 12, d: 16 }]);
  });

  it('dateKey / dateShort / dateLong 补零', () => {
    expect(dateKey({ y: 2026, m: 1, d: 5 })).toBe('2026-01-05');
    expect(dateShort({ y: 2026, m: 12, d: 16 })).toBe('12/16');
    expect(dateLong({ y: 2026, m: 12, d: 16 })).toBe('2026年12月16日');
  });

  it('dateSpan：不足一年用 M/D — M/D，超过一年（549 / 731 天）带年份', () => {
    const a = { y: 2026, m: 11, d: 18 };
    const b = { y: 2027, m: 1, d: 13 };
    expect(dateSpan(a, b, 57)).toBe('11/18 — 1/13');
    expect(dateSpan(a, b, 365)).toBe('11/18 — 1/13');
    const c = { y: 2025, m: 12, d: 16 };
    const d = { y: 2027, m: 12, d: 16 };
    expect(dateSpan(c, d, 731)).toBe('2025/12/16 — 2027/12/16');
    expect(dateSpan({ y: 2026, m: 3, d: 16 }, { y: 2027, m: 9, d: 16 }, 549)).toBe('2026/3/16 — 2027/9/16');
  });
});

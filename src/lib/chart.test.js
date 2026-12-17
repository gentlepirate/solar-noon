import { describe, expect, it } from 'vitest';
import {
  bandScales,
  commonBandScales,
  filterTickLabels,
  findLocalExtrema,
  monthStartIndices,
  monotonePath,
  niceScale,
  niceStep,
  pickXTicks,
  sampleIndices,
} from './chart.js';
import { rangeAround } from './time.js';

describe('commonBandScales', () => {
  it('4 周档：三段共用 45 分钟跨度 / 15 分钟刻度，数据都落在窗口内', () => {
    const ranges = [
      { min: 399, max: 434 }, // 日出 06:39–07:14
      { min: 691, max: 715 }, // 正午 11:31–11:55
      { min: 975, max: 997 }, // 日落 16:15–16:37
    ];
    const out = commonBandScales(ranges);
    expect(out.map((s) => s.yMax - s.yMin)).toEqual([45, 45, 45]);
    expect(out.map((s) => s.step)).toEqual([15, 15, 15]);
    expect(out.map((s) => s.ticks.length)).toEqual([4, 4, 4]);
    expect(out.map((s) => [s.yMin, s.yMax])).toEqual([
      [390, 435], // 06:30–07:15
      [675, 720], // 11:15–12:00
      [960, 1005], // 16:00–16:45
    ]);
    out.forEach((s, i) => {
      expect(s.yMin).toBeLessThanOrEqual(ranges[i].min);
      expect(s.yMax).toBeGreaterThanOrEqual(ranges[i].max);
    });
  });

  it('1 年档：三段都是 240 分钟（4 小时）跨度 / 120 分钟刻度', () => {
    const ranges = [
      { min: 251, max: 434 }, // 日出 04:11–07:14
      { min: 689, max: 720 }, // 正午 11:29–12:00
      { min: 975, max: 1165 }, // 日落 16:15–19:25
    ];
    const out = commonBandScales(ranges);
    expect(out.map((s) => s.step)).toEqual([120, 120, 120]);
    expect(out.map((s) => s.yMax - s.yMin)).toEqual([240, 240, 240]);
    expect(out.map((s) => [s.yMin, s.yMax])).toEqual([
      [240, 480], // 04:00–08:00
      [600, 840], // 10:00–14:00
      [960, 1200], // 16:00–20:00
    ]);
  });

  it('对齐不进 45 分钟窗口时自动多给一个步长（60 分钟），三段仍然等跨度', () => {
    const out = commonBandScales([
      { min: 405, max: 440 }, // 06:45–07:20
      { min: 691, max: 715 },
      { min: 975, max: 997 },
    ]);
    expect(out.map((s) => s.step)).toEqual([15, 15, 15]);
    expect(out.map((s) => s.yMax - s.yMin)).toEqual([60, 60, 60]);
    expect(out.every((s) => s.ticks.length === 5)).toBe(true);
  });

  it('某段没有数据（null）时输出 null，其余段照常共用尺子；全空则全 null', () => {
    const part = commonBandScales([null, { min: 691, max: 715 }, null]);
    expect(part[0]).toBeNull();
    expect(part[2]).toBeNull();
    expect(part[1]).not.toBeNull();
    expect(part[1].yMin).toBeLessThanOrEqual(691);
    expect(part[1].yMax).toBeGreaterThanOrEqual(715);
    expect(commonBandScales([null, null, null])).toEqual([null, null, null]);
  });
});

describe('sampleIndices', () => {
  it('点数不超过上限时返回 null（全量绘制）', () => {
    expect(sampleIndices(57, { maxPoints: 800 })).toBeNull();
    expect(sampleIndices(800, { maxPoints: 800 })).toBeNull();
    expect(sampleIndices(3653, { maxPoints: 1 })).toBeNull();
  });

  it('十年窗口（3653 点）抽稀到约 800 点，保留首尾与今天', () => {
    const idx = sampleIndices(3653, { maxPoints: 800, keep: 1826 });
    expect(idx).not.toBeNull();
    expect(idx.length).toBeLessThanOrEqual(802);
    expect(idx[0]).toBe(0);
    expect(idx[idx.length - 1]).toBe(3652);
    expect(idx).toContain(1826);
    for (let i = 1; i < idx.length; i++) expect(idx[i]).toBeGreaterThan(idx[i - 1]);
  });

  it('keep 已落在采样点上时不重复插入；keep 在首尾时不插', () => {
    const a = sampleIndices(3653, { maxPoints: 800, keep: 3650 }); // 3650 是步长 5 的整数倍
    expect(a.filter((i) => i === 3650).length).toBe(1);
    const b = sampleIndices(3653, { maxPoints: 800, keep: 0 });
    expect(b.filter((i) => i === 0).length).toBe(1);
    const c = sampleIndices(3653, { maxPoints: 800, keep: 3652 });
    expect(c.filter((i) => i === 3652).length).toBe(1);
  });

  it('刚超过上限时步长为 2；末尾不是步长整数倍时补上最后一个点', () => {
    const even = sampleIndices(801, { maxPoints: 800 });
    expect(even[0]).toBe(0);
    expect(even[1]).toBe(2);
    expect(even.length).toBe(401);
    expect(even[even.length - 1]).toBe(800);

    const odd = sampleIndices(804, { maxPoints: 800 });
    expect(odd[odd.length - 2]).toBe(802);
    expect(odd[odd.length - 1]).toBe(803);
  });
});

describe('niceStep', () => {
  it('选出 ≥ span/target 的最小候选步长', () => {
    expect(niceStep(13, 4.2, [1, 2, 5, 10, 15])).toBe(5);
    expect(niceStep(6, 4, [1, 2, 5, 10])).toBe(2);
    expect(niceStep(600, 4.2, [30, 60, 120, 180, 240, 360])).toBe(180);
    expect(niceStep(5, 4, [1, 2, 5, 10])).toBe(2);
  });

  it('候选都不够大时回退到最后一个候选', () => {
    expect(niceStep(1000, 1, [1, 2, 5])).toBe(5);
  });
});

describe('pickXTicks', () => {
  it('57 天、桌面宽度：每 7 天一个刻度并含首尾（共 9 个）', () => {
    const ticks = pickXTicks(57, 900);
    expect(ticks).toEqual([0, 7, 14, 21, 28, 35, 42, 49, 56]);
  });

  it('57 天、手机宽度：自动减到绘图区可容纳的数量，且含首尾', () => {
    for (const w of [260, 300, 340, 380, 470]) {
      const ticks = pickXTicks(57, w);
      const maxLabels = Math.max(2, Math.floor(w / 50));
      expect(ticks.length).toBeLessThanOrEqual(maxLabels);
      expect(ticks[0]).toBe(0);
      expect(ticks[ticks.length - 1]).toBe(56);
      expect(new Set(ticks).size).toBe(ticks.length);
      for (let i = 1; i < ticks.length; i++) expect(ticks[i]).toBeGreaterThan(ticks[i - 1]);
    }
  });

  it('传入 anchor（今天）：精简时保留今天，名额在左右两段均匀分配', () => {
    expect(pickXTicks(57, 266, 28)).toEqual([0, 14, 28, 42, 56]);
    expect(pickXTicks(57, 322, 28)).toEqual([0, 9, 19, 28, 42, 56]);
    expect(pickXTicks(57, 196, 28)).toEqual([0, 28, 56]);
    const t = pickXTicks(57, 415, 28);
    expect(t).toContain(28);
    expect(t).toContain(0);
    expect(t).toContain(56);
    expect(t.length).toBeLessThanOrEqual(Math.floor(415 / 50));
  });

  it('长窗口（365 天）：用「每月 1 日」作为候选刻度，桌面放得下全部月份', () => {
    const dates = rangeAround({ y: 2026, m: 12, d: 16 }, 182, 182);
    const months = monthStartIndices(dates);
    expect(months).toHaveLength(12);
    const t = pickXTicks(dates.length, 900, 182, months);
    expect(t).toEqual([0, ...months, dates.length - 1]);
    expect(t.length).toBeLessThanOrEqual(Math.floor(900 / 50));
  });

  it('长窗口缩到手机宽度：均匀精简、保留首尾与今天', () => {
    const dates = rangeAround({ y: 2026, m: 12, d: 16 }, 182, 182);
    const months = monthStartIndices(dates);
    expect(pickXTicks(dates.length, 266, 182, months)).toEqual([0, 91, 182, 273, 364]);
    expect(pickXTicks(dates.length, 196, 182, months)).toEqual([0, 182, 364]);
  });

  it('两年窗口（731 天）：桌面按月抽稀（约每 2 个月）并保留今天，手机退回均匀精简', () => {
    const dates = rangeAround({ y: 2026, m: 12, d: 16 }, 365, 365);
    expect(dates).toHaveLength(731);
    const months = monthStartIndices(dates);
    expect(months).toHaveLength(24);
    const t = pickXTicks(dates.length, 900, 365, months);
    expect(t).toContain(0);
    expect(t).toContain(365);
    expect(t).toContain(730);
    expect(t.length).toBeLessThanOrEqual(Math.floor(900 / 50));
    expect(t.length).toBeGreaterThanOrEqual(8);
    for (const i of t) {
      if (i !== 0 && i !== 365 && i !== 730) expect(months).toContain(i); // 抽稀后仍是「每月 1 日」
    }
    // 手机：均匀精简 5 个，保留今天
    expect(pickXTicks(dates.length, 266, 365, months)).toEqual([0, 183, 365, 548, 730]);
    expect(pickXTicks(dates.length, 196, 365, months)).toEqual([0, 365, 730]);
  });

  it('9 个月窗口（549 天）：桌面按月抽稀，手机 5 个刻度', () => {
    const dates = rangeAround({ y: 2026, m: 12, d: 16 }, 274, 274);
    expect(dates).toHaveLength(549);
    const months = monthStartIndices(dates);
    const desk = pickXTicks(dates.length, 900, 274, months);
    expect(desk).toContain(274);
    expect(desk.length).toBeLessThanOrEqual(Math.floor(900 / 50));
    const mob = pickXTicks(dates.length, 266, 274, months);
    expect(mob).toContain(274);
    expect(mob[0]).toBe(0);
    expect(mob[mob.length - 1]).toBe(548);
    expect(mob.length).toBeLessThanOrEqual(Math.floor(266 / 50));
  });

  it('monthStartIndices：只取每月 1 日的下标', () => {
    const dates = [
      { y: 2026, m: 12, d: 30 },
      { y: 2026, m: 12, d: 31 },
      { y: 2027, m: 1, d: 1 },
      { y: 2027, m: 1, d: 2 },
      { y: 2027, m: 2, d: 1 },
    ];
    expect(monthStartIndices(dates)).toEqual([2, 4]);
    expect(monthStartIndices([])).toEqual([]);
  });

  it('退化输入：n=0/1 返回 [0]，n=2 返回首尾，窄到放不下也至少含首尾', () => {
    expect(pickXTicks(0, 500)).toEqual([0]);
    expect(pickXTicks(1, 500)).toEqual([0]);
    expect(pickXTicks(2, 500)).toEqual([0, 1]);
    expect(pickXTicks(57, 10)).toEqual([0, 56]);
  });
});

describe('findLocalExtrema', () => {
  // 三年多的「一年一个波谷 + 一个波峰」正弦式序列（数值越大约当于「越晚」）
  // 加一点线性漂移，避免对称点取值完全相同被当成「平台」
  const yearly = () => {
    const vals = [];
    for (let i = 0; i < 1096; i++) {
      vals.push(50 + 30 * Math.cos((2 * Math.PI * (i + 7)) / 365) + i * 0.0007);
    }
    return vals;
  };

  it('多年序列：逐年找出局部极小 / 极大，不含首尾', () => {
    const vals = yearly();
    const { minima, maxima } = findLocalExtrema(vals, { window: 30 });
    expect(minima.length).toBe(3);
    expect(maxima.length).toBe(3); // 首尾不算，相位平移后 3 个波峰都在内部
    for (const i of minima) {
      expect(i).toBeGreaterThan(0);
      expect(i).toBeLessThan(vals.length - 1);
      expect(vals[i]).toBeLessThan(vals[i - 1]);
      expect(vals[i]).toBeLessThan(vals[i + 1]);
    }
    for (const i of maxima) {
      expect(vals[i]).toBeGreaterThan(vals[i - 1]);
      expect(vals[i]).toBeGreaterThan(vals[i + 1]);
    }
    // 相邻两个极小相隔约一年
    expect(minima[1] - minima[0]).toBeGreaterThan(350);
    expect(minima[1] - minima[0]).toBeLessThan(380);
  });

  it('短窗口单调序列：没有内部局部极值', () => {
    const vals = Array.from({ length: 57 }, (_, i) => 700 + i * 0.4);
    expect(findLocalExtrema(vals, { window: 30 })).toEqual({ minima: [], maxima: [] });
  });

  it('中间有 null 空洞：窗口两边都有有效值时才判，平台不重复上报', () => {
    const r = findLocalExtrema([3, 2, 1, null, 1.5, 2, 3], { window: 3 });
    expect(r.minima).toEqual([2]);
    expect(r.maxima).toEqual([]);
    // 平台（相等）不算严格极值
    expect(findLocalExtrema([5, 2, 2, 2, 5], { window: 4 }).minima).toHaveLength(0);
    expect(findLocalExtrema([1, 2, 2, 1], { window: 4 })).toEqual({ minima: [], maxima: [] });
  });
});

describe('filterTickLabels', () => {
  // 模拟窄屏两年窗口：横轴是 25/12/16 这类 8 字符日期，宽约 53px，首尾分别 start / end 对齐
  const narrowYear = () => {
    const ticks = [0, 183, 365, 549, 730];
    const xOf = (i) => (i / 730) * 266;
    const boxOf = (i) => {
      const x = xOf(i);
      const w = 53;
      if (i === 0) return { left: x, right: x + w };
      if (i === 730) return { left: x - w, right: x };
      return { left: x - w / 2, right: x + w / 2 };
    };
    return { ticks, boxOf };
  };

  it('标签太宽碰撞时丢弃中段，首尾与今天一定保留', () => {
    const { ticks, boxOf } = narrowYear();
    expect(filterTickLabels(ticks, boxOf, { keep: [365] })).toEqual([0, 365, 730]);
  });

  it('宽屏短标签（5 字符）不碰撞时全部保留', () => {
    const ticks = [0, 178, 356, 534, 712];
    const boxOf = (i) => {
      const x = (i / 712) * 700;
      const w = 33;
      return { left: x - w / 2, right: x + w / 2 };
    };
    expect(filterTickLabels(ticks, boxOf, { keep: [356] })).toEqual(ticks);
  });

  it('首尾相邻冲突时不会互相删掉，keep 的下标优先于普通刻度', () => {
    const ticks = [0, 2, 4, 6, 8];
    const boxOf = (i) => ({ left: i * 10, right: i * 10 + 45 });
    // 每两个相邻都重叠：只剩首尾 + keep 里的 4
    expect(filterTickLabels(ticks, boxOf, { keep: [4] })).toEqual([0, 4, 8]);
    expect(filterTickLabels(ticks, boxOf)).toEqual([0, 8]);
  });
});

describe('bandScales', () => {
  const ranges = [
    { min: 399, max: 434 }, // 日出 06:39–07:14
    { min: 691, max: 715 }, // 正午 11:31–11:55
    { min: 975, max: 997 }, // 日落 16:15–16:37
  ];

  it('默认（各自放大）与 individual 一致；unified 与 commonBandScales 一致', () => {
    expect(bandScales(ranges)).toEqual(bandScales(ranges, { mode: 'individual' }));
    expect(bandScales(ranges, { mode: 'unified' })).toEqual(commonBandScales(ranges));
  });

  it("'individual'：每段按自己的数据范围取整（恢复旧版各自放大）", () => {
    const out = bandScales(ranges, { mode: 'individual' });
    expect(out.map((s) => s.step)).toEqual([15, 10, 10]);
    expect(out.map((s) => s.yMax - s.yMin)).toEqual([60, 30, 30]);
    expect(out.map((s) => [s.yMin, s.yMax])).toEqual([
      [390, 450], // 06:30–07:30
      [690, 720], // 11:30–12:00
      [970, 1000], // 16:10–16:40
    ]);
    out.forEach((s, i) => {
      expect(s.yMin).toBeLessThanOrEqual(ranges[i].min);
      expect(s.yMax).toBeGreaterThanOrEqual(ranges[i].max);
    });
  });

  it('两种模式都会跳过没有数据的段（null）', () => {
    const rs = [{ min: 400, max: 430 }, null, { min: 975, max: 1000 }];
    expect(bandScales(rs, { mode: 'individual' }).map((s) => !!s)).toEqual([true, false, true]);
    expect(bandScales(rs, { mode: 'unified' }).map((s) => !!s)).toEqual([true, false, true]);
  });
});

describe('niceScale', () => {
  it('正午分钟数（691–715）：步长 10，刻度覆盖数据并向外取整', () => {
    const s = niceScale(691.3, 714.7, { pad: 0.9, target: 4.2 });
    expect(s.step).toBe(10);
    expect(s.yMin).toBe(690);
    expect(s.yMax).toBe(720);
    expect(s.ticks).toEqual([690, 700, 710, 720]);
  });

  it('日出时刻（约 06:40–07:14，400–434 分钟）：比对任意范围都包住数据、刻度等距', () => {
    const s = niceScale(400, 434, { pad: 0.8, target: 3.8, candidates: [1, 2, 5, 10, 15, 20, 30, 60, 120] });
    expect(s.yMin).toBeLessThanOrEqual(400);
    expect(s.yMax).toBeGreaterThanOrEqual(434);
    expect(s.yMax - s.yMin).toBeLessThan(60); // 明显放大了纵轴，而非 06:00–17:00
    expect(s.ticks[0]).toBe(s.yMin);
    expect(s.ticks[s.ticks.length - 1]).toBe(s.yMax);
    for (let i = 1; i < s.ticks.length; i++) {
      expect(Number((s.ticks[i] - s.ticks[i - 1]).toFixed(6))).toBe(s.step);
    }
  });

  it('数值相等（极点）时仍返回合法的非空区间', () => {
    const s = niceScale(720, 720, { pad: 1, target: 4, candidates: [1, 2, 5, 10] });
    expect(s.yMax).toBeGreaterThan(s.yMin);
    expect(s.ticks.length).toBeGreaterThanOrEqual(2);
  });
});

describe('monotonePath', () => {
  it('空数组 / 单点', () => {
    expect(monotonePath([])).toBe('');
    expect(monotonePath([{ x: 1, y: 2 }])).toBe('M 1 2');
  });

  it('n 个点生成 n−1 段三次贝塞尔，首尾坐标正确', () => {
    const pts = [
      { x: 0, y: 30 },
      { x: 10, y: 20 },
      { x: 20, y: 12 },
      { x: 30, y: 6 },
    ];
    const d = monotonePath(pts);
    expect(d.startsWith('M 0 30')).toBe(true);
    expect(d.endsWith('30 6')).toBe(true);
    expect(d.match(/ C /g)).toHaveLength(3);
    expect(d).not.toMatch(/NaN|undefined|Infinity/);
  });

  it('单调递增数据：控制点 y 落在相邻数据点的 y 区间内（不会过冲）', () => {
    const pts = [
      { x: 0, y: 100 },
      { x: 10, y: 80 },
      { x: 20, y: 70 },
      { x: 30, y: 10 },
    ];
    const d = monotonePath(pts);
    const nums = d.match(/-?\d+(\.\d+)?/g).map(Number);
    // 每段：c1x c1y c2x c2y x y
    for (let i = 0; i < 3; i++) {
      const base = 2 + i * 6;
      const y1 = pts[i].y;
      const y2 = pts[i + 1].y;
      const lo = Math.min(y1, y2);
      const hi = Math.max(y1, y2);
      expect(nums[base + 1]).toBeGreaterThanOrEqual(lo - 0.01);
      expect(nums[base + 1]).toBeLessThanOrEqual(hi + 0.01);
      expect(nums[base + 3]).toBeGreaterThanOrEqual(lo - 0.01);
      expect(nums[base + 3]).toBeLessThanOrEqual(hi + 0.01);
    }
  });

  it('水平线：所有控制点 y 与数据一致', () => {
    const pts = [
      { x: 0, y: 50 },
      { x: 10, y: 50 },
      { x: 20, y: 50 },
    ];
    const d = monotonePath(pts);
    expect(d).toBe('M 0 50 C 3.33 50, 6.67 50, 10 50 C 13.33 50, 16.67 50, 20 50');
  });

  it('存在拐点（上下波动）时仍不产生 NaN', () => {
    const pts = [
      { x: 0, y: 20 },
      { x: 10, y: 10 },
      { x: 20, y: 15 },
      { x: 30, y: 5 },
    ];
    expect(monotonePath(pts)).not.toMatch(/NaN/);
  });
});

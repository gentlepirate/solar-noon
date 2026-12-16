/**
 * 时间窗口：今天居中，前后各 N 天（共 2N+1 天）。
 * - 14 个预设档位（3 天 … 前后各 5 年）；
 * - 另外可用对数滑块在 3 天 … 1826 天之间连续选；滑块位置 0–10000 按对数映射到天数，
 *   小范围（几天）也能细调，大范围（几年）不会占太多行程；
 * - 选择结果写入 localStorage：命中预设存 id，自定义存 'd<天数>'。
 * - 最大档：前后各 5 年 = 1826 天，共 3653 天（约十年），这是「最长十年」的口径。
 */
export const MIN_SIDE_DAYS = 3;
export const MAX_SIDE_DAYS = 1826;
export const SLIDER_MAX = 10000;

export const RANGE_PRESETS = [
  { id: '3d', label: '3 天', before: 3, after: 3 },
  { id: '1w', label: '1 周', before: 7, after: 7 },
  { id: '2w', label: '2 周', before: 14, after: 14 },
  { id: '4w', label: '4 周', before: 28, after: 28 },
  { id: '1m', label: '1 个月', before: 30, after: 30 },
  { id: '2m', label: '2 个月', before: 60, after: 60 },
  { id: '3m', label: '3 个月', before: 91, after: 91 },
  { id: '4m', label: '4 个月', before: 121, after: 121 },
  { id: '6m', label: '6 个月', before: 182, after: 182 },
  { id: '9m', label: '9 个月', before: 274, after: 274 },
  { id: '1y', label: '1 年', before: 365, after: 365 },
  { id: '2y', label: '2 年', before: 731, after: 731 },
  { id: '3y', label: '3 年', before: 1096, after: 1096 },
  { id: '5y', label: '5 年', before: 1826, after: 1826 },
];

export const DEFAULT_RANGE_ID = '4w';

/** 按 id 取预设；未知 id 回退到默认档（4 周） */
export function getPreset(id) {
  return (
    RANGE_PRESETS.find((p) => p.id === id) ||
    RANGE_PRESETS.find((p) => p.id === DEFAULT_RANGE_ID)
  );
}

/** 前后天数对应的预设 id（没有完全匹配的返回 null） */
export function matchPreset(before) {
  const hit = RANGE_PRESETS.find((p) => p.before === before);
  return hit ? hit.id : null;
}

/** 把任意输入夹到 [3, 1826] 的整数天；非法输入回退默认档天数 */
export function clampSideDays(days) {
  const n = Math.round(Number(days));
  if (!Number.isFinite(n)) return getPreset(DEFAULT_RANGE_ID).before;
  return Math.max(MIN_SIDE_DAYS, Math.min(MAX_SIDE_DAYS, n));
}

/** 滑块位置（0–10000，对数刻度）→ 前后各 N 天 */
export function sliderToDays(position, sliderMax = SLIDER_MAX) {
  const t = Math.max(0, Math.min(1, Number(position) / sliderMax));
  return clampSideDays(MIN_SIDE_DAYS * Math.pow(MAX_SIDE_DAYS / MIN_SIDE_DAYS, t));
}

/** 前后各 N 天 → 滑块位置（0–10000，对数刻度） */
export function daysToSlider(days, sliderMax = SLIDER_MAX) {
  const d = clampSideDays(days);
  const t = Math.log(d / MIN_SIDE_DAYS) / Math.log(MAX_SIDE_DAYS / MIN_SIDE_DAYS);
  return Math.round(t * sliderMax);
}

/** 解析 localStorage 里的档位字符串：'4w' / '3m' / 'd35'；非法回退默认 */
export function parseSavedRange(raw) {
  if (typeof raw === 'string') {
    const p = RANGE_PRESETS.find((x) => x.id === raw);
    if (p) return { before: p.before, after: p.after, presetId: p.id };
    if (/^d\d+$/.test(raw)) {
      const n = Number(raw.slice(1));
      if (Number.isFinite(n) && n >= MIN_SIDE_DAYS && n <= MAX_SIDE_DAYS) {
        const before = Math.round(n);
        return { before, after: before, presetId: matchPreset(before) };
      }
    }
  }
  const d = getPreset(DEFAULT_RANGE_ID);
  return { before: d.before, after: d.after, presetId: d.id };
}

/** 档位对象 → localStorage 字符串（预设存 id，自定义存 'd<天数>'） */
export function encodeSavedRange({ before, presetId }) {
  const n = clampSideDays(before);
  const id = presetId && RANGE_PRESETS.some((p) => p.id === presetId) ? presetId : matchPreset(n);
  return id || `d${n}`;
}

/** 窗口是否 ≥120 天（横轴改用「每月 1 日」做主题刻度） */
export function isLongRange(days) {
  return days - 1 >= 120;
}

/** 窗口是否超过一年（549 天以上：横轴与极值日期要带年份） */
export function needsYearLabels(days) {
  return days - 1 > 366;
}

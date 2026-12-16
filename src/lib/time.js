/**
 * 时区与日期工具（纯函数，无依赖，浏览器和 Node 都能跑）
 *
 * 约定：
 * - 日期对象 { y, m, d }：m 为 1–12
 * - 时区一律用 IANA 名称（如 'Asia/Shanghai'），偏移量单位为「分钟，东为正」
 */

export const DAY_MS = 86400000;

/** 某一瞬间在指定时区里的年月日时分秒 */
export function tzParts(timeZone, date) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const out = {};
  for (const p of fmt.formatToParts(date)) {
    if (p.type !== 'literal') out[p.type] = p.value;
  }
  return {
    y: Number(out.year),
    m: Number(out.month),
    d: Number(out.day),
    hh: Number(out.hour),
    mm: Number(out.minute),
    ss: Number(out.second),
  };
}

/** 指定瞬间、指定时区相对 UTC 的偏移（分钟，东为正），如 Asia/Shanghai → 480 */
export function tzOffsetMinutes(timeZone, date) {
  const p = tzParts(timeZone, date);
  const asUTC = Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mm, p.ss);
  return Math.round((asUTC - date.getTime()) / 60000);
}

/** 480 → 'UTC+8'，330 → 'UTC+5:30'，-210 → 'UTC−3:30' */
export function formatUtcOffset(offMin) {
  const sign = offMin >= 0 ? '+' : '−';
  const a = Math.abs(offMin);
  const h = Math.floor(a / 60);
  const m = a % 60;
  return `UTC${sign}${h}${m ? ':' + String(m).padStart(2, '0') : ''}`;
}

/** 由 {y,m,d} 求星期几（中文，周一…周日） */
export function weekdayCN({ y, m, d }) {
  const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return names[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** 以 {y,m,d} 结尾、长度为 n 的连续日期（升序） */
export function lastNDates({ y, m, d }, n) {
  const base = Date.UTC(y, m - 1, d);
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const t = new Date(base - i * DAY_MS);
    out.push({ y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() });
  }
  return out;
}

/** 日期加减天数，返回新的 {y,m,d} */
export function addDays({ y, m, d }, delta) {
  const t = new Date(Date.UTC(y, m - 1, d) + delta * DAY_MS);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** {y,m,d} → 'YYYY-MM-DD' */
export function dateKey({ y, m, d }) {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** {y,m,d} → '12/16' */
export function dateShort({ m, d }) {
  return `${m}/${d}`;
}

/** {y,m,d} → '2026年12月16日' */
export function dateLong({ y, m, d }) {
  return `${y}年${m}月${d}日`;
}

/**
 * 窗口两端的日期文案：不足一年时用 '11/18 — 1/13'；
 * 超过一年（totalDays > 367，如前后各 1 年 = 731 天）时带上年份 '2025/12/16 — 2027/12/16'，
 * 否则两端会看起来一模一样。
 */
export function dateSpan(a, b, totalDays) {
  if (totalDays != null && totalDays - 1 > 366) {
    return `${a.y}/${a.m}/${a.d} — ${b.y}/${b.m}/${b.d}`;
  }
  return `${dateShort(a)} — ${dateShort(b)}`;
}

/**
 * 以 {y,m,d} 为中心、前 before 天到后 after 天的连续日期（升序，共 before+after+1 天）。
 * 页面用它生成可切换的时间窗口（前后 1 周 … 6 个月）；今天位于下标 before。
 */
export function rangeAround({ y, m, d }, before, after) {
  const base = Date.UTC(y, m - 1, d);
  const out = [];
  for (let i = -before; i <= after; i++) {
    const t = new Date(base + i * DAY_MS);
    out.push({ y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() });
  }
  return out;
}

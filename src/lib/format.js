/**
 * 展示层格式化（纯函数）。所有 "minutes" 均指「从当地 0 点起算的分钟数」，可为小数。
 */

const pad2 = (n) => String(n).padStart(2, '0');

/** 分钟 → { h, m, s, totalSeconds }，自动对 24 小时取模并四舍五入到秒 */
export function hmsFromMinutes(minutes) {
  const raw = Math.round(minutes * 60);
  const total = ((raw % 86400) + 86400) % 86400;
  return {
    h: Math.floor(total / 3600),
    m: Math.floor((total % 3600) / 60),
    s: total % 60,
    totalSeconds: total,
  };
}

/** 分钟 → 'HH:MM:SS'（四舍五入到秒） */
export function fmtHMS(minutes) {
  const t = hmsFromMinutes(minutes);
  return `${pad2(t.h)}:${pad2(t.m)}:${pad2(t.s)}`;
}

/** 秒 → 'HH:MM:SS'（向下取整，用于倒计时与实时钟） */
export function fmtClock(seconds) {
  const total = ((Math.floor(seconds) % 86400) + 86400) % 86400;
  return `${pad2(Math.floor(total / 3600))}:${pad2(Math.floor((total % 3600) / 60))}:${pad2(total % 60)}`;
}

/** 分钟 → 'HH:MM'（四舍五入到分钟，用于坐标轴刻度、日出日落） */
export function fmtHM(minutes) {
  const raw = Math.round(minutes);
  const total = ((raw % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

/** 总秒数 → '5分24秒' / '9小时23分' / '1小时5分12秒'；withSeconds=false 时省略秒 */
export function durationWords(totalSeconds, { withSeconds = true } = {}) {
  const a = Math.abs(Math.round(totalSeconds));
  const h = Math.floor(a / 3600);
  const m = Math.floor((a % 3600) / 60);
  const s = a % 60;
  const parts = [];
  if (h > 0) parts.push(`${h}小时`);
  if (m > 0 || h > 0) parts.push(`${m}分`);
  if (withSeconds && (s > 0 || parts.length === 0)) parts.push(`${s}秒`);
  return parts.join('');
}

/** 带符号的时长，如 '+4分42秒'、'−13分44秒'（入参为分钟） */
export function signedDurationWords(minutes, opts) {
  const total = Math.round(minutes * 60);
  if (total === 0) return '0秒';
  const sign = total < 0 ? '−' : '+';
  return sign + durationWords(total, opts);
}

/**
 * 钟表时刻相对 12:00 的偏差（入参为分钟差，负 = 早于 12:00）
 * → '早 28分34秒' / '晚 1小时5分' / '刚好 12:00'
 */
export function deltaText(deltaMinutes) {
  const s = Math.round(deltaMinutes * 60);
  if (s === 0) return '刚好 12:00';
  const word = s < 0 ? '早' : '晚';
  return `${word} ${durationWords(Math.abs(s))}`;
}

/** 秒数差 → '晚 19 秒' / '早 1分5秒' / '与昨天持平'（用于「比昨天」提示） */
export function changeText(deltaSeconds) {
  const s = Math.round(deltaSeconds);
  if (s === 0) return '与昨天持平';
  const word = s > 0 ? '晚' : '早';
  return `${word} ${durationWords(Math.abs(s))}`;
}

/** 经纬度 → '北纬 41.81° · 东经 123.43°' */
export function fmtLat(lat) {
  return `${lat >= 0 ? '北纬' : '南纬'} ${Math.abs(lat).toFixed(2)}°`;
}
export function fmtLon(lon) {
  return `${lon >= 0 ? '东经' : '西经'} ${Math.abs(lon).toFixed(2)}°`;
}
export function fmtLatLon(lat, lon) {
  return `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
}

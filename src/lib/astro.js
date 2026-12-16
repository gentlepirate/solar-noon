/**
 * 太阳位置与真太阳时计算（纯函数，无依赖）
 *
 * 理论依据：NOAA Solar Calculator 使用的方程组
 * （源自 Meeus, Astronomical Algorithms, 2nd ed.），对 1900–2100 年有效。
 * 角度单位统一为「度」，时间单位统一为「当地钟表时间的分钟数（0 点起算）」。
 * 精度：正午时刻误差约在半分钟以内；日出/日落误差约 ±1 分钟。
 *
 * 核心公式（推导见 docs/ASTRONOMY.md）：
 *   真太阳时 TST(分钟) = 钟表分钟 + 4 × 经度 − 时区偏移分钟 + 均时差
 *   真太阳正午 ⇔ TST = 12:00:00 ⇒ 钟表分钟 = 720 − (4 × 经度 − 偏移) − 均时差
 */
import { tzOffsetMinutes } from './time.js';

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const DAY_MS = 86400000;

/** 日出/日落取太阳上缘过地平线、含标准大气折射的太阳中心高度（度） */
export const SUNRISE_ALTITUDE = -0.833;

export const mod = (x, n) => ((x % n) + n) % n;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Unix 毫秒 → 儒略日 */
export function julianDayFromMs(ms) {
  return ms / DAY_MS + 2440587.5;
}

/**
 * 给定儒略日（力学时近似用 UTC），返回该时刻的均时差与太阳赤纬。
 * @returns {{ eqTime: number, decl: number, appLong: number, obliq: number }}
 *   eqTime 单位分钟：真太阳时 − 平太阳时（正值表示真太阳时更快）
 *   decl 单位度
 */
export function solarParams(jd) {
  const T = (jd - 2451545.0) / 36525.0;

  // 太阳几何平黄经与平近点角（度）
  const L0 = mod(280.46646 + T * (36000.76983 + 0.0003032 * T), 360);
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  // 地球轨道偏心率
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  // 中心差
  const C =
    Math.sin(M * RAD) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    Math.sin(2 * M * RAD) * (0.019993 - 0.000101 * T) +
    Math.sin(3 * M * RAD) * 0.000289;
  const trueLong = L0 + C;
  // 视黄经（含章动与光行差近似）
  const omega = 125.04 - 1934.136 * T;
  const appLong = trueLong - 0.00569 - 0.00478 * Math.sin(omega * RAD);
  // 黄赤交角（平 + 修正）
  const meanObliq =
    23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const obliq = meanObliq + 0.00256 * Math.cos(omega * RAD);

  const decl = Math.asin(Math.sin(obliq * RAD) * Math.sin(appLong * RAD)) * DEG;

  // 均时差（分钟）
  const y = Math.tan((obliq / 2) * RAD) ** 2;
  const eqTime =
    4 *
    DEG *
    (y * Math.sin(2 * L0 * RAD) -
      2 * e * Math.sin(M * RAD) +
      4 * e * y * Math.sin(M * RAD) * Math.cos(2 * L0 * RAD) -
      0.5 * y * y * Math.sin(4 * L0 * RAD) -
      1.25 * e * e * Math.sin(2 * M * RAD));

  return { eqTime, decl, appLong, obliq };
}

/**
 * 某瞬间的真太阳时（分钟，0–1440）。
 * @param {number} clockMinutes 当地钟表时间（分钟，0 点起算，可带小数秒）
 * @param {{ lon:number, offsetMinutes:number, eqTimeMinutes:number }} p
 */
export function trueSolarTimeMinutes(clockMinutes, { lon, offsetMinutes, eqTimeMinutes }) {
  return mod(clockMinutes + 4 * lon - offsetMinutes + eqTimeMinutes, 1440);
}

/**
 * 计算某个「地方民用日」的太阳正午、日出、日落。
 *
 * @param {{y:number, m:number, d:number}} date 地方民用日期
 * @param {{lat:number, lon:number, timeZone:string}} loc 纬度/经度（东正）/ IANA 时区
 * @returns {{
 *   off:number,                时区偏移（分钟）
 *   noonLocal:number,          真太阳正午对应的钟表分钟（可带小数）
 *   eqTime:number,             正午时均时差（分钟）
 *   decl:number,               正午时太阳赤纬（度）
 *   sunriseLocal:number|null,  日出钟表分钟；极昼/极夜为 null
 *   sunsetLocal:number|null,
 *   dayLength:number|null,     白昼分钟数
 *   polar: 'day'|'night'|null
 * }}
 */
export function solarDay({ y, m, d }, { lat, lon, timeZone }) {
  // 用 UTC 04:00（东八区正午）作为锚点求当天时区偏移；对中国城市恒为 +480
  const anchor = new Date(Date.UTC(y, m - 1, d, 4));
  const off = tzOffsetMinutes(timeZone, anchor);
  const dayStartUtc = Date.UTC(y, m - 1, d); // 「当地 0 点」按 UTC 记账的毫秒起点
  const toUtcMs = (localMin) => dayStartUtc + (localMin - off) * 60000;

  // ---- 1) 真太阳正午：迭代求 TST = 12:00 ----
  let noonLocal = 720;
  let noonParams = solarParams(julianDayFromMs(toUtcMs(noonLocal)));
  for (let i = 0; i < 4; i++) {
    noonLocal = 720 - (4 * lon - off) - noonParams.eqTime;
    noonParams = solarParams(julianDayFromMs(toUtcMs(noonLocal)));
  }
  // 再用最终时刻的均时差修正一次，保证自洽
  noonLocal = 720 - (4 * lon - off) - noonParams.eqTime;

  // ---- 2) 日出 / 日落 ----
  const cosH = (decl) => {
    const h0 = SUNRISE_ALTITUDE * RAD;
    return (
      (Math.sin(h0) - Math.sin(lat * RAD) * Math.sin(decl * RAD)) /
      (Math.cos(lat * RAD) * Math.cos(decl * RAD))
    );
  };

  const c = cosH(noonParams.decl);
  if (c > 1 || c < -1) {
    // 极昼（c < -1）或极夜（c > 1）
    return {
      off,
      noonLocal,
      eqTime: noonParams.eqTime,
      decl: noonParams.decl,
      sunriseLocal: null,
      sunsetLocal: null,
      dayLength: null,
      polar: c < -1 ? 'day' : 'night',
    };
  }

  const noonUtcMin = noonLocal - off; // 正午对应的 UTC 分钟数（相对 dayStartUtc）
  let riseUtc = noonUtcMin;
  let setUtc = noonUtcMin;
  {
    const H = Math.acos(clamp(c, -1, 1)) * DEG;
    riseUtc = noonUtcMin - 4 * H;
    setUtc = noonUtcMin + 4 * H;
  }
  // 在事件时刻重算赤纬与均时差，迭代两次
  for (let i = 0; i < 2; i++) {
    const pr = solarParams(julianDayFromMs(dayStartUtc + riseUtc * 60000));
    const Hr = Math.acos(clamp(cosH(pr.decl), -1, 1)) * DEG;
    riseUtc = 720 - 4 * (lon + Hr) - pr.eqTime;
    const ps = solarParams(julianDayFromMs(dayStartUtc + setUtc * 60000));
    const Hs = Math.acos(clamp(cosH(ps.decl), -1, 1)) * DEG;
    setUtc = 720 - 4 * (lon - Hs) - ps.eqTime;
  }
  const sunriseLocal = riseUtc + off;
  const sunsetLocal = setUtc + off;

  return {
    off,
    noonLocal,
    eqTime: noonParams.eqTime,
    decl: noonParams.decl,
    sunriseLocal,
    sunsetLocal,
    dayLength: sunsetLocal - sunriseLocal,
    polar: null,
  };
}

/**
 * 组件测试共用夹具：确定性日期（沈阳 2026-12-16）、matchMedia 可控替身。
 * 只被 *.test.jsx 使用，不进生产包。
 */
import { CITIES, cityToLocation } from '../lib/cities.js';
import { solarDay } from '../lib/astro.js';
import { rangeAround, weekdayCN } from '../lib/time.js';

export const TODAY = { y: 2026, m: 12, d: 16 };
export const SHENYANG = cityToLocation(CITIES.find((c) => c.name === '沈阳'), 'manual');

/** 用真实天文计算生成与 App 同构的 days 数组（测试基准日 2026-12-16） */
export function makeDays(total = 57, { before = Math.floor((total - 1) / 2), today = TODAY, location = SHENYANG } = {}) {
  const after = total - 1 - before;
  return rangeAround(today, before, after).map((dt, i) => ({
    ...dt,
    weekday: weekdayCN(dt),
    ...solarDay(dt, location),
    isToday: i === before,
    isFuture: i > before,
  }));
}

/** 快速合成 days（大窗口用，避免每个用例都算几千天）：fn(i, n) 返回该天的天文字段 */
export function makeSyntheticDays(total, fn, { before = Math.floor((total - 1) / 2), today = TODAY } = {}) {
  const after = total - 1 - before;
  return rangeAround(today, before, after).map((dt, i) => {
    const vals = fn(i, total);
    const has = (k) => Object.prototype.hasOwnProperty.call(vals, k);
    const sunriseLocal = has('sunriseLocal') ? vals.sunriseLocal : 420;
    const sunsetLocal = has('sunsetLocal') ? vals.sunsetLocal : 1020;
    return {
      off: 480,
      eqTime: 0,
      decl: 0,
      noonLocal: 720,
      dayLength: sunsetLocal != null && sunriseLocal != null ? sunsetLocal - sunriseLocal : null,
      polar: null,
      ...vals,
      sunriseLocal,
      sunsetLocal,
      ...dt,
      weekday: weekdayCN(dt),
      isToday: i === before,
      isFuture: i > before,
    };
  });
}

/**
 * 可控的 window.matchMedia 替身：
 *   const mm = installMatchMedia({ '(pointer: coarse)': true });
 *   mm.set('(prefers-color-scheme: dark)', true); // 会触发 change 监听
 */
export function installMatchMedia(initial = {}) {
  const state = {
    '(prefers-color-scheme: dark)': false,
    '(display-mode: standalone)': false,
    '(pointer: coarse)': false,
    '(hover: hover) and (pointer: fine)': true,
    ...initial,
  };
  const listeners = new Map();
  const original = window.matchMedia;
  window.matchMedia = (query) => {
    const q = String(query);
    return {
      media: q,
      get matches() {
        return !!state[q];
      },
      onchange: null,
      addEventListener(_type, cb) {
        if (!listeners.has(q)) listeners.set(q, new Set());
        listeners.get(q).add(cb);
      },
      removeEventListener(_type, cb) {
        listeners.get(q)?.delete(cb);
      },
      addListener(cb) {
        this.addEventListener('change', cb);
      },
      removeListener(cb) {
        this.removeEventListener('change', cb);
      },
      dispatchEvent() {
        return false;
      },
    };
  };
  return {
    state,
    set(query, matches) {
      state[query] = matches;
      for (const cb of listeners.get(query) || []) cb({ matches, media: query });
    },
    restore() {
      window.matchMedia = original;
    },
  };
}

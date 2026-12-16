import { describe, expect, it } from 'vitest';
import {
  changeText,
  deltaText,
  durationWords,
  fmtClock,
  fmtHM,
  fmtHMS,
  fmtLat,
  fmtLatLon,
  fmtLon,
  hmsFromMinutes,
  signedDurationWords,
} from './format.js';

describe('fmtHMS / hmsFromMinutes', () => {
  it('701.7268 分 → 11:41:44', () => {
    expect(hmsFromMinutes(701.7268)).toEqual({ h: 11, m: 41, s: 44, totalSeconds: 42104 });
    expect(fmtHMS(701.7268)).toBe('11:41:44');
  });

  it('对 24 小时取模（含负数与整点）', () => {
    expect(fmtHMS(1440)).toBe('00:00:00');
    expect(fmtHMS(-0.2)).toBe('23:59:48');
    expect(fmtHMS(720)).toBe('12:00:00');
  });

  it('四舍五入到秒', () => {
    expect(fmtHMS(720 + 29.4 / 60)).toBe('12:00:29');
    expect(fmtHMS(720 + 29.6 / 60)).toBe('12:00:30');
  });
});

describe('fmtHM', () => {
  it('四舍五入到分钟并处理跨日', () => {
    expect(fmtHM(701.73)).toBe('11:42');
    expect(fmtHM(701.4)).toBe('11:41');
    expect(fmtHM(1439.7)).toBe('00:00');
    expect(fmtHM(425.9)).toBe('07:06');
  });
});

describe('fmtClock', () => {
  it('秒 → HH:MM:SS，向下取整，支持负数取模', () => {
    expect(fmtClock(75)).toBe('00:01:15');
    expect(fmtClock(3661)).toBe('01:01:01');
    expect(fmtClock(3661.9)).toBe('01:01:01');
    expect(fmtClock(36000)).toBe('10:00:00');
    expect(fmtClock(-5)).toBe('23:59:55');
  });
});

describe('时长与偏差文案', () => {
  it('durationWords：秒 / 分 / 时', () => {
    expect(durationWords(45)).toBe('45秒');
    expect(durationWords(0)).toBe('0秒');
    expect(durationWords(300)).toBe('5分');
    expect(durationWords(300, { withSeconds: false })).toBe('5分');
    expect(durationWords(3661)).toBe('1小时1分1秒');
    expect(durationWords(549 * 60, { withSeconds: false })).toBe('9小时9分');
    expect(durationWords(65 * 60, { withSeconds: false })).toBe('1小时5分');
  });

  it('signedDurationWords：带正负号', () => {
    expect(signedDurationWords(4.547)).toBe('+4分33秒');
    expect(signedDurationWords(-13.73)).toBe('−13分44秒');
    expect(signedDurationWords(0)).toBe('0秒');
    expect(signedDurationWords(-140, { withSeconds: false })).toBe('−2小时20分');
    expect(signedDurationWords(-139.59, { withSeconds: false })).toBe('−2小时19分');
  });

  it('deltaText：早 / 晚 / 刚好 12:00', () => {
    expect(deltaText(701.7268 - 720)).toBe('早 18分16秒');
    expect(deltaText(0)).toBe('刚好 12:00');
    expect(deltaText(65.5)).toBe('晚 1小时5分30秒');
    expect(deltaText(-130)).toBe('早 2小时10分');
  });

  it('changeText：比昨天', () => {
    expect(changeText(29)).toBe('晚 29秒');
    expect(changeText(-65)).toBe('早 1分5秒');
    expect(changeText(0)).toBe('与昨天持平');
  });
});

describe('经纬度文案', () => {
  it('南北纬 / 东西经', () => {
    expect(fmtLat(41.8057)).toBe('北纬 41.81°');
    expect(fmtLat(-33.86)).toBe('南纬 33.86°');
    expect(fmtLon(123.4315)).toBe('东经 123.43°');
    expect(fmtLon(-74.006)).toBe('西经 74.01°');
    expect(fmtLatLon(41.8057, 123.4315)).toBe('41.81°N, 123.43°E');
    expect(fmtLatLon(-33.86, -151.2)).toBe('33.86°S, 151.20°W');
  });
});

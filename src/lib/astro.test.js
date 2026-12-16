import { describe, expect, it } from 'vitest';
import { julianDayFromMs, solarDay, trueSolarTimeMinutes } from './astro.js';

const SHENYANG = { lat: 41.8057, lon: 123.4315, timeZone: 'Asia/Shanghai' };

describe('solarDay · 沈阳 2026-12-16（基准回归）', () => {
  const day = solarDay({ y: 2026, m: 12, d: 16 }, SHENYANG);

  it('时区偏移 +480 分钟；正午 11:41:44、均时差 +4.55 分、赤纬 −23.31°', () => {
    expect(day.off).toBe(480);
    expect(day.noonLocal).toBeCloseTo(701.7268, 3);
    expect(day.eqTime).toBeCloseTo(4.547, 2);
    expect(day.decl).toBeCloseTo(-23.31, 2);
    expect(day.polar).toBeNull();
  });

  it('日出约 07:07、日落约 16:16、昼长约 549 分钟', () => {
    expect(day.sunriseLocal).toBeCloseTo(427.0, 0);
    expect(day.sunsetLocal).toBeCloseTo(976.4, 0);
    expect(day.dayLength).toBeCloseTo(549.4, 0);
    expect(day.dayLength).toBeCloseTo(day.sunsetLocal - day.sunriseLocal, 9);
  });

  it('不变量：日出 < 正午 < 日落，且正午瞬间的真太阳时恰好是 12:00', () => {
    expect(day.sunriseLocal).toBeLessThan(day.noonLocal);
    expect(day.noonLocal).toBeLessThan(day.sunsetLocal);
    const tst = trueSolarTimeMinutes(day.noonLocal, {
      lon: SHENYANG.lon,
      offsetMinutes: day.off,
      eqTimeMinutes: day.eqTime,
    });
    expect(tst).toBeCloseTo(720, 8);
  });
});

describe('solarDay · 独立参考值对照（sunrise-sunset.org，2026-12 抓取）', () => {
  // 参考（UTC）：2026-12-16 solar_noon 03:41:42Z，sunrise 2026-12-15T23:06:58Z，sunset 08:16:26Z
  // 参考（UTC）：2026-11-19 solar_noon 03:31:34Z，sunrise 2026-11-18T22:40:05Z，sunset 08:23:03Z
  it('2026-12-16 正午在 11:41:42 CST 的 15 秒内', () => {
    const noonSec = solarDay({ y: 2026, m: 12, d: 16 }, SHENYANG).noonLocal * 60;
    expect(Math.abs(noonSec - (11 * 3600 + 41 * 60 + 42))).toBeLessThanOrEqual(15);
  });

  it('2026-11-19 正午在 11:31:34 的 15 秒内，日出/日落在 1 分钟内', () => {
    const d = solarDay({ y: 2026, m: 11, d: 19 }, SHENYANG);
    expect(Math.abs(d.noonLocal * 60 - (11 * 3600 + 31 * 60 + 34))).toBeLessThanOrEqual(15);
    expect(Math.abs(d.sunriseLocal * 60 - (6 * 3600 + 40 * 60 + 5))).toBeLessThanOrEqual(60);
    expect(Math.abs(d.sunsetLocal * 60 - (16 * 3600 + 23 * 60 + 3))).toBeLessThanOrEqual(60);
  });
});

describe('均时差与赤纬的年内规律', () => {
  const eqtOn = (y, m, d) => solarDay({ y, m, d }, SHENYANG).eqTime;

  it('均时差约 11 月初最大（+16.5 分）、2 月中旬最小（−14.2 分）、12 月下旬过零', () => {
    expect(eqtOn(2026, 11, 3)).toBeCloseTo(16.49, 1);
    expect(eqtOn(2027, 2, 11)).toBeCloseTo(-14.22, 1);
    expect(eqtOn(2026, 12, 25)).toBeCloseTo(0.1, 1);
  });

  it('冬至太阳赤纬约 −23.44°', () => {
    expect(solarDay({ y: 2026, m: 12, d: 21 }, SHENYANG).decl).toBeCloseTo(-23.44, 1);
  });

  it('2026-11-19 → 2026-12-16 沈阳正午逐日变晚', () => {
    let prev = -Infinity;
    for (let d = 19; d <= 30; d++) {
      const noon = solarDay({ y: 2026, m: 11, d }, SHENYANG).noonLocal;
      expect(noon).toBeGreaterThan(prev);
      prev = noon;
    }
    for (let d = 1; d <= 16; d++) {
      const noon = solarDay({ y: 2026, m: 12, d }, SHENYANG).noonLocal;
      expect(noon).toBeGreaterThan(prev);
      prev = noon;
    }
  });

  it('julianDayFromMs：Unix 纪元 → 2440587.5', () => {
    expect(julianDayFromMs(0)).toBe(2440587.5);
    expect(julianDayFromMs(86400000)).toBe(2440588.5);
  });
});

describe('solarDay · 其他地点与时区', () => {
  it('北京（更靠西）正午比沈阳晚约 28 分钟；乌鲁木齐正午在 14:05 前后', () => {
    const bj = solarDay({ y: 2026, m: 12, d: 16 }, { lat: 39.9042, lon: 116.4074, timeZone: 'Asia/Shanghai' });
    const sy = solarDay({ y: 2026, m: 12, d: 16 }, SHENYANG);
    const diffMin = bj.noonLocal - sy.noonLocal;
    expect(diffMin).toBeGreaterThan(26);
    expect(diffMin).toBeLessThan(30);

    const urumqi = solarDay({ y: 2026, m: 12, d: 16 }, { lat: 43.8256, lon: 87.6168, timeZone: 'Asia/Shanghai' });
    expect(urumqi.noonLocal).toBeGreaterThan(14 * 60);
    expect(urumqi.noonLocal).toBeLessThan(14 * 60 + 10);
  });

  it('夏令时：纽约 7 月偏移 −240（EDT）、正午约 13:00；1 月偏移 −300（EST）、正午约 12:05', () => {
    const ny = { lat: 40.7128, lon: -74.006, timeZone: 'America/New_York' };
    const summer = solarDay({ y: 2026, m: 7, d: 1 }, ny);
    const winter = solarDay({ y: 2026, m: 1, d: 15 }, ny);
    expect(summer.off).toBe(-240);
    expect(winter.off).toBe(-300);
    expect(summer.noonLocal).toBeGreaterThan(12 * 60 + 55);
    expect(summer.noonLocal).toBeLessThan(13 * 60 + 5);
    expect(winter.noonLocal).toBeGreaterThan(12 * 60);
    expect(winter.noonLocal).toBeLessThan(12 * 60 + 10);
  });

  it('极昼 / 极夜：北纬 80° 夏至为极昼、冬至为极夜，仍能算出正午', () => {
    const loc = { lat: 80, lon: 15, timeZone: 'Europe/Oslo' };
    const summer = solarDay({ y: 2026, m: 6, d: 21 }, loc);
    expect(summer.polar).toBe('day');
    expect(summer.sunriseLocal).toBeNull();
    expect(summer.sunsetLocal).toBeNull();
    expect(summer.dayLength).toBeNull();
    expect(Number.isFinite(summer.noonLocal)).toBe(true);
    expect(summer.off).toBe(120);

    const winter = solarDay({ y: 2026, m: 12, d: 21 }, loc);
    expect(winter.polar).toBe('night');
    expect(winter.sunriseLocal).toBeNull();
    expect(winter.off).toBe(60);
  });
});

describe('trueSolarTimeMinutes', () => {
  it('结果落在 [0, 1440) 且对整日取模', () => {
    const p = { lon: 123.4315, offsetMinutes: 480, eqTimeMinutes: 4.5 };
    expect(trueSolarTimeMinutes(701.7, p)).toBeCloseTo(720, 0);
    const late = trueSolarTimeMinutes(1439, p);
    expect(late).toBeGreaterThanOrEqual(0);
    expect(late).toBeLessThan(1440);
    expect(late).toBeCloseTo((1439 + 4 * 123.4315 - 480 + 4.5) % 1440, 6);
  });
});

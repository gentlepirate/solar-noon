import { describe, expect, it } from 'vitest';
import {
  CHINA_TIME_ZONE,
  CITIES,
  DEFAULT_CITY,
  NEAR_CITY_KM,
  cityToLocation,
  haversineKm,
  nearestCity,
} from './cities.js';

describe('CITIES 数据完整性', () => {
  it('沈阳排第一且是默认城市', () => {
    expect(CITIES[0]).toBe(DEFAULT_CITY);
    expect(DEFAULT_CITY.name).toBe('沈阳');
    expect(DEFAULT_CITY.lat).toBeCloseTo(41.81, 2);
    expect(DEFAULT_CITY.lon).toBeCloseTo(123.43, 2);
  });

  it('至少 30 个城市、名称唯一、坐标落在中国大致范围内', () => {
    expect(CITIES.length).toBeGreaterThanOrEqual(30);
    const names = new Set(CITIES.map((c) => c.name));
    expect(names.size).toBe(CITIES.length);
    for (const c of CITIES) {
      expect(c.name.length).toBeGreaterThan(0);
      expect(c.lat).toBeGreaterThanOrEqual(18);
      expect(c.lat).toBeLessThanOrEqual(54);
      expect(c.lon).toBeGreaterThanOrEqual(73);
      expect(c.lon).toBeLessThanOrEqual(136);
    }
  });

  it('cityToLocation 补全时区与 source', () => {
    const loc = cityToLocation(DEFAULT_CITY);
    expect(loc.timeZone).toBe(CHINA_TIME_ZONE);
    expect(loc.timeZone).toBe('Asia/Shanghai');
    expect(loc.source).toBe('manual');
    expect(cityToLocation(DEFAULT_CITY, 'default').source).toBe('default');
    // 不修改原对象
    expect(DEFAULT_CITY.timeZone).toBeUndefined();
  });
});

describe('距离与最近城市', () => {
  it('haversineKm：北京—上海约 1067 km，同点位 0', () => {
    expect(haversineKm(39.9042, 116.4074, 31.2304, 121.4737)).toBeGreaterThan(1050);
    expect(haversineKm(39.9042, 116.4074, 31.2304, 121.4737)).toBeLessThan(1080);
    expect(haversineKm(41.8057, 123.4315, 41.8057, 123.4315)).toBe(0);
  });

  it('nearestCity：沈阳定位点 → 沈阳；上海定位点 → 上海；纽约 → 距离很远', () => {
    const sy = nearestCity(41.79, 123.4);
    expect(sy.city.name).toBe('沈阳');
    expect(sy.km).toBeLessThan(10);

    const sh = nearestCity(31.23, 121.47);
    expect(sh.city.name).toBe('上海');
    expect(sh.km).toBeLessThan(5);

    const ny = nearestCity(40.7128, -74.006);
    expect(ny.km).toBeGreaterThan(9000);
  });

  it('NEAR_CITY_KM 是「用城市名作为定位点名」的阈值', () => {
    expect(NEAR_CITY_KM).toBe(60);
  });
});

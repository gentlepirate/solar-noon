import { describe, expect, it } from 'vitest';
import { SRC_LABEL, geoStatusText } from './geoStatus.js';

const base = { name: '沈阳', lat: 41.8057, lon: 123.4315, timeZone: 'Asia/Shanghai' };
const geo = (near) => ({ ...base, source: 'geo', near });
const ip = (near, name = '上海') => ({ ...base, name, source: 'ip', near });

describe('geoStatusText', () => {
  it('正在定位（可能接着走 IP 兜底）', () => {
    const s = geoStatusText({ ...base, source: 'default' }, 'locating');
    expect(s.tone).toBe('busy');
    expect(s.text).toContain('正在获取定位');
  });

  it('浏览器定位成功且距城市 60 km 内：写出城市名与距离', () => {
    const s = geoStatusText(geo({ city: base, km: 3.2 }), 'ok');
    expect(s.tone).toBe('ok');
    expect(s.text).toBe('按浏览器定位坐标计算，定位点距沈阳市中心约 3 km');
  });

  it('浏览器定位成功但距离远（或无 near）：只说明按定位坐标计算', () => {
    expect(geoStatusText(geo({ city: base, km: 61 }), 'ok').text).toBe('按浏览器定位坐标计算');
    expect(geoStatusText(geo(null), 'ok').text).toBe('按浏览器定位坐标计算');
  });

  it('IP 推测（浏览器定位不可用时的兜底）：说明城市级、可能不准', () => {
    const nearCity = geoStatusText(ip({ city: { ...base, name: '上海' }, km: 4 }), 'ok');
    expect(nearCity.tone).toBe('ok');
    expect(nearCity.text).toBe('浏览器定位不可用，按 IP 推测为上海附近（城市级，可能不准）');

    const far = geoStatusText(ip(null), 'ok');
    expect(far.text).toBe('浏览器定位不可用，按 IP 推测的大致位置计算（城市级，可能不准）');
    const farCity = geoStatusText(ip({ city: { ...base, name: '北京' }, km: 120 }), 'ok');
    expect(farCity.text).toContain('城市级，可能不准');
  });

  it('PC 版一律按 IP 推测：文案说明是 PC 版，失败时也有对应提示', () => {
    const pc = geoStatusText(ip({ city: { ...base, name: '上海' }, km: 4 }, '上海'), 'pc');
    expect(pc.tone).toBe('ok');
    expect(pc.text).toBe('PC 版按 IP 推测为上海附近（城市级，可能不准）');
    const pcFar = geoStatusText(ip(null, '杭州'), 'pc');
    expect(pcFar.text).toBe('PC 版按 IP 推测的大致位置计算（城市级，可能不准）');
    const pcFail = geoStatusText({ ...base, source: 'default' }, 'pc-failed');
    expect(pcFail.tone).toBe('warn');
    expect(pcFail.text).toBe('PC 版按 IP 推测也未成功，按默认地点计算');
  });

  it('手动选择城市：正常 / 之前定位失败', () => {
    const ok = geoStatusText({ ...base, source: 'manual' }, 'idle');
    expect(ok).toMatchObject({ tone: 'ok' });
    expect(ok.text).toContain('手动选择');

    const failed = geoStatusText({ ...base, source: 'manual' }, 'failed');
    expect(failed.tone).toBe('warn');
    expect(failed.text).toContain('仍按手动选择的城市计算');
  });

  it('默认地点：权限被拒 / 浏览器不支持 / 初始状态（含 IP 也失败）', () => {
    const denied = geoStatusText({ ...base, source: 'default' }, 'failed');
    expect(denied.tone).toBe('warn');
    expect(denied.text).toContain('未获得定位权限');
    expect(denied.text).toContain('IP 推测也未成功');

    const unsupported = geoStatusText({ ...base, source: 'default' }, 'unsupported');
    expect(unsupported.tone).toBe('warn');
    expect(unsupported.text).toContain('不支持定位');

    const idle = geoStatusText({ ...base, source: 'default' }, 'idle');
    expect(idle.tone).toBe('ok');
    expect(idle.text).toBe('默认地点，未使用定位');
  });

  it('来源标签齐全（含 IP 推测）', () => {
    expect(SRC_LABEL).toEqual({ geo: '浏览器定位', ip: 'IP 推测', manual: '手动选择', default: '默认地点' });
  });
});

import { describe, expect, it } from 'vitest';
import { IP_CACHE_TTL_MS, IP_GEO_PROVIDERS, fetchIpLocation, isFreshIpCache } from './ipGeo.js';

const reply = (body, ok = true) => ({ ok, json: async () => body });

describe('fetchIpLocation', () => {
  it('首选 ipwho.is（中文城市名）：解析坐标 / 城市 / 时区', async () => {
    const calls = [];
    const fetchImpl = async (url) => {
      calls.push(url);
      return reply({ success: true, city: '上海', latitude: 31.22, longitude: 121.45, timezone: { id: 'Asia/Shanghai' } });
    };
    const r = await fetchIpLocation({ fetchImpl });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('ipwho.is');
    expect(r).toEqual({ lat: 31.22, lon: 121.45, city: '上海', timeZone: 'Asia/Shanghai', provider: 'ipwho' });
  });

  it('ipwho 返回 success:false / 抛错 / 坐标非法 → 回退 geojs（字符串坐标也能转数字）', async () => {
    const calls = [];
    const fetchImpl = async (url) => {
      calls.push(url);
      if (url.includes('ipwho.is')) return reply({ success: false, message: 'invalid ip' });
      return reply({ city: 'Shanghai', latitude: '31.2222', longitude: '121.4581', timezone: 'Asia/Shanghai' });
    };
    const r = await fetchIpLocation({ fetchImpl });
    expect(calls).toHaveLength(2);
    expect(calls[1]).toContain('geojs.io');
    expect(r).toMatchObject({ lat: 31.2222, lon: 121.4581, city: 'Shanghai', provider: 'geojs' });

    const thrown = await fetchIpLocation({
      fetchImpl: async (url) => {
        if (url.includes('ipwho.is')) throw new Error('network');
        return reply({ city: 'Shanghai', latitude: '31.2', longitude: '121.4', timezone: 'Asia/Shanghai' });
      },
    });
    expect(thrown.provider).toBe('geojs');

    const badCoords = await fetchIpLocation({
      fetchImpl: async (url) => {
        if (url.includes('ipwho.is')) return reply({ success: true, latitude: 'x', longitude: null });
        return reply({ city: 'Shanghai', latitude: 31.2, longitude: 121.4, timezone: 'Asia/Shanghai' });
      },
    });
    expect(badCoords.provider).toBe('geojs');
  });

  it('非 200 与全部失败 → null（不抛异常）', async () => {
    const r1 = await fetchIpLocation({ fetchImpl: async () => reply({}, false) });
    expect(r1).toBeNull();
    const r2 = await fetchIpLocation({
      fetchImpl: async () => {
        throw new Error('offline');
      },
    });
    expect(r2).toBeNull();
    expect(await fetchIpLocation({ fetchImpl: null })).toBeNull();
  });

  it('超时（AbortController）→ 立刻放弃该请求并最终返回 null', async () => {
    let aborted = 0;
    const fetchImpl = (url, opts) =>
      new Promise((_, reject) => {
        opts.signal.addEventListener('abort', () => {
          aborted += 1;
          reject(new Error('aborted'));
        });
      });
    const r = await fetchIpLocation({ fetchImpl, timeoutMs: 15 });
    expect(r).toBeNull();
    expect(aborted).toBe(IP_GEO_PROVIDERS.length);
  });

  it('两个来源地址都是 https', () => {
    for (const p of IP_GEO_PROVIDERS) expect(p.url.startsWith('https://')).toBe(true);
  });
});

describe('isFreshIpCache', () => {
  const now = 1_800_000_000_000;
  const base = { lat: 41.8, lon: 123.43, city: '沈阳', ts: now - 1000 };
  it('12 小时内且坐标合法 → 新鲜', () => {
    expect(isFreshIpCache(base, now)).toBe(true);
    expect(isFreshIpCache({ ...base, ts: now - 2000 }, now)).toBe(true);
  });
  it('过期 / 时间倒挂 / 坐标非法 / 非对象 → 不用', () => {
    expect(isFreshIpCache({ ...base, ts: now - IP_CACHE_TTL_MS - 1 }, now)).toBe(false);
    expect(isFreshIpCache({ ...base, ts: now + 5000 }, now)).toBe(false);
    expect(isFreshIpCache({ ...base, lat: 'x' }, now)).toBe(false);
    expect(isFreshIpCache({ ...base, lat: 91 }, now)).toBe(false);
    expect(isFreshIpCache({ ...base, ts: undefined }, now)).toBe(false);
    expect(isFreshIpCache(null, now)).toBe(false);
    expect(isFreshIpCache('nope', now)).toBe(false);
  });
});

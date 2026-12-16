/**
 * IP 定位兜底（浏览器定位被拒 / 失败 / 不支持时使用）。
 * - 只在浏览器定位不可用时调用；请求两个公开的免 key JSON 接口，第一个成功即返回；
 * - 只拿纬度 / 经度 / 城市名 / 时区，不保存 IP；
 * - 6 秒超时（AbortController），全部失败返回 null —— 绝不抛异常；
 * - 结果缓存在 localStorage 12 小时，避免每次打开都请求外网。
 * 注意：这是本项目唯一会发出外部请求的地方，文案里要如实说明（城市级，可能不准）。
 */
export const IP_CACHE_KEY = 'solar-noon-ip-v1';
export const IP_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

const num = (v) => (typeof v === 'number' ? v : Number(v));
const validCoords = (lat, lon) =>
  Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

export const IP_GEO_PROVIDERS = [
  {
    id: 'ipwho',
    url: 'https://ipwho.is/?lang=zh-CN',
    pick: (j) => {
      if (!j || j.success === false) return null;
      const lat = num(j.latitude);
      const lon = num(j.longitude);
      if (!validCoords(lat, lon)) return null;
      return {
        lat,
        lon,
        city: typeof j.city === 'string' ? j.city.trim() : '',
        timeZone: j.timezone && typeof j.timezone.id === 'string' ? j.timezone.id : '',
      };
    },
  },
  {
    id: 'geojs',
    url: 'https://get.geojs.io/v1/ip/geo.json',
    pick: (j) => {
      if (!j) return null;
      const lat = num(j.latitude);
      const lon = num(j.longitude);
      if (!validCoords(lat, lon)) return null;
      return {
        lat,
        lon,
        city: typeof j.city === 'string' ? j.city.trim() : '',
        timeZone: typeof j.timezone === 'string' ? j.timezone : '',
      };
    },
  },
];

/**
 * 依次尝试 IP_GEO_PROVIDERS；返回 { lat, lon, city, timeZone, provider } 或 null。
 * @param {{ fetchImpl?: typeof fetch, timeoutMs?: number }} [opts]
 */
export async function fetchIpLocation({ fetchImpl = globalThis.fetch, timeoutMs = 6000 } = {}) {
  if (typeof fetchImpl !== 'function') return null;
  for (const provider of IP_GEO_PROVIDERS) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetchImpl(provider.url, {
        signal: controller ? controller.signal : undefined,
        headers: { Accept: 'application/json' },
      });
      if (!res || !res.ok) continue;
      const picked = provider.pick(await res.json());
      if (picked) return { ...picked, provider: provider.id };
    } catch {
      /* 超时 / 网络错误 / JSON 解析失败 → 试下一个 */
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  return null;
}

/** 本地缓存的 IP 定位结果是否仍然新鲜（12 小时内、坐标合法） */
export function isFreshIpCache(entry, nowMs, ttlMs = IP_CACHE_TTL_MS) {
  if (!entry || typeof entry !== 'object') return false;
  const { lat, lon, ts } = entry;
  if (!validCoords(lat, lon)) return false;
  if (!Number.isFinite(ts)) return false;
  return nowMs - ts >= 0 && nowMs - ts < ttlMs;
}

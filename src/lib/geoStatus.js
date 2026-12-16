/**
 * 地点栏里「地点来源 / 状态」文案的纯函数逻辑。
 * 被 LocationBar.jsx 调用，也被单元测试直接覆盖（不依赖 React）。
 *
 * location.source：'default'（默认沈阳）| 'geo'（浏览器定位）| 'ip'（IP 推测）| 'manual'（手动选城市）
 * geoStatus：'idle' | 'locating' | 'ok'（手机浏览器定位 / IP 兜底成功）| 'pc'（PC 版按 IP 推测成功）
 *            | 'failed' | 'unsupported' | 'pc-failed'（PC 版 IP 也失败）
 */
import { NEAR_CITY_KM } from './cities.js';

export const SRC_LABEL = { geo: '浏览器定位', ip: 'IP 推测', manual: '手动选择', default: '默认地点' };

export function geoStatusText(location, geoStatus) {
  if (geoStatus === 'locating') return { tone: 'busy', text: '正在获取定位…' };

  if (location.source === 'geo') {
    if (location.near && location.near.km <= NEAR_CITY_KM) {
      const km = Math.max(1, Math.round(location.near.km));
      return { tone: 'ok', text: `按浏览器定位坐标计算，定位点距${location.name}市中心约 ${km} km` };
    }
    return { tone: 'ok', text: '按浏览器定位坐标计算' };
  }

  if (location.source === 'ip') {
    const nearOk = location.near && location.near.km <= NEAR_CITY_KM;
    const lead = geoStatus === 'pc' ? 'PC 版按 IP 推测' : '浏览器定位不可用，按 IP 推测';
    return {
      tone: 'ok',
      text: nearOk
        ? `${lead}为${location.name}附近（城市级，可能不准）`
        : `${lead}的大致位置计算（城市级，可能不准）`,
    };
  }

  if (location.source === 'manual') {
    if (geoStatus === 'failed') return { tone: 'warn', text: '定位未成功，仍按手动选择的城市计算' };
    return { tone: 'ok', text: '已手动选择，坐标取城市中心' };
  }

  if (geoStatus === 'failed') return { tone: 'warn', text: '未获得定位权限，IP 推测也未成功，按默认地点计算' };
  if (geoStatus === 'unsupported') return { tone: 'warn', text: '浏览器不支持定位，IP 推测也未成功，按默认地点计算' };
  if (geoStatus === 'pc-failed') return { tone: 'warn', text: 'PC 版按 IP 推测也未成功，按默认地点计算' };
  return { tone: 'ok', text: '默认地点，未使用定位' };
}

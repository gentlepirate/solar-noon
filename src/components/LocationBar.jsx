import { CITIES } from '../lib/cities.js';
import { fmtLat, fmtLon } from '../lib/format.js';
import { formatUtcOffset } from '../lib/time.js';
import { SRC_LABEL, geoStatusText } from '../lib/geoStatus.js';
import { CrosshairIcon, PinIcon } from './Icons.jsx';

/**
 * 页面顶部的「当前计算地点」条（紧凑版）：
 * 一眼能看到的是 地点名 + 来源徽标 + 经纬度 / 时区 + 城市下拉 + 定位按钮；
 * 状态文案只在需要你知道时才出现（定位中 / 定位失败），成功状态的说明收起来
 * （IP 推测的「城市级，可能不准」保留在坐标行里，不丢这条必要提示）。
 */
export default function LocationBar({ location, geoStatus, tzOffset, onChooseCity, onLocate }) {
  const inList = CITIES.some((c) => c.name === location.name);
  const selectValue = inList ? location.name : '__here__';
  const status = geoStatusText(location, geoStatus);
  const locating = geoStatus === 'locating';
  const showStatus = status.tone !== 'ok';
  const hereLabel = location.name === '我的位置'
    ? '我的位置（' + SRC_LABEL[location.source] + '）'
    : location.name + '（' + SRC_LABEL[location.source] + '）';

  return (
    <section className="locbar" aria-label="当前计算地点">
      <div className="locbar-main">
        <span className="locbar-icon"><PinIcon size={17} /></span>
        <div className="locbar-text">
          <div className="locbar-name">
            <strong>{location.name}</strong>
            <span className={'src-badge src-' + location.source}>{SRC_LABEL[location.source]}</span>
            {showStatus && <span className={'locbar-status tone-' + status.tone}>{status.text}</span>}
          </div>
          <div className="locbar-coords">
            <span>{fmtLat(location.lat)}</span><i>·</i>
            <span>{fmtLon(location.lon)}</span><i>·</i>
            <span>{formatUtcOffset(tzOffset)}</span>
            <span className="tz-name">{location.timeZone}</span>
            {location.source === 'ip' && <span className="locbar-caveat">城市级，可能不准</span>}
          </div>
        </div>
      </div>

      <div className="locbar-actions">
        <label className="select-wrap">
          <span className="sr-only">切换城市</span>
          <select value={selectValue} onChange={(e) => onChooseCity(e.target.value)} aria-label="切换城市">
            {!inList && <option value="__here__">{hereLabel}</option>}
            {CITIES.map((c) => (
              <option key={c.name} value={c.name}>{c.name}</option>
            ))}
          </select>
        </label>
        <button type="button" className="btn-locate" onClick={() => onLocate()} disabled={locating}>
          <CrosshairIcon size={15} />
          <span>
            {locating ? '定位中…' : location.source === 'geo' || location.source === 'ip' ? '重新定位' : '使用我的定位'}
          </span>
        </button>
      </div>
    </section>
  );
}

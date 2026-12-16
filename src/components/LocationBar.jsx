import { CITIES } from '../lib/cities.js';
import { fmtLat, fmtLon } from '../lib/format.js';
import { formatUtcOffset } from '../lib/time.js';
import { SRC_LABEL, geoStatusText } from '../lib/geoStatus.js';
import { CrosshairIcon, PinIcon } from './Icons.jsx';

/**
 * 页面顶部的「当前计算地点」卡片：醒目展示地点名、来源、经纬度、时区。
 * 右侧提供城市下拉与「使用我的定位 / 重新定位」按钮。
 */
export default function LocationBar({ location, geoStatus, tzOffset, onChooseCity, onLocate }) {
  const inList = CITIES.some((c) => c.name === location.name);
  const selectValue = inList ? location.name : '__here__';
  const status = geoStatusText(location, geoStatus);
  const locating = geoStatus === 'locating';

  return (
    <section className="locbar" aria-label="当前计算地点">
      <div className="locbar-main">
        <span className="locbar-icon"><PinIcon /></span>
        <div className="locbar-text">
          <div className="locbar-kicker">当前计算地点</div>
          <div className="locbar-name">
            <strong>{location.name}</strong>
            <span className={`src-badge src-${location.source}`}>{SRC_LABEL[location.source]}</span>
            <span className={`locbar-status tone-${status.tone}`}>{status.text}</span>
          </div>
          <div className="locbar-coords">
            <span>{fmtLat(location.lat)}</span><i>·</i>
            <span>{fmtLon(location.lon)}</span><i>·</i>
            <span>{formatUtcOffset(tzOffset)}</span>
            <span className="tz-name">{location.timeZone}</span>
          </div>
        </div>
      </div>

      <div className="locbar-actions">
        <label className="select-wrap">
          <span className="sr-only">切换城市</span>
          <select value={selectValue} onChange={(e) => onChooseCity(e.target.value)} aria-label="切换城市">
            {!inList && (
              <option value="__here__">
                {location.name === '我的位置' ? `我的位置（${SRC_LABEL[location.source]}）` : `${location.name}（${SRC_LABEL[location.source]}）`}
              </option>
            )}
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

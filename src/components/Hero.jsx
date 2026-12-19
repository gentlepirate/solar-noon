import { useState } from 'react';
import { changeText, durationWords, fmtClock, fmtHM, fmtHMS, signedDurationWords } from '../lib/format.js';
import { dateLong } from '../lib/time.js';

/**
 * 今日主区（紧凑版）：
 * - 左：今日真太阳正午（大号钟表时刻）+ 与昨天对比 + 可展开的「计算过程」
 * - 右：此刻真太阳时实时秒表、白昼进度条、距下一次真太阳正午倒计时
 * - 下：日出 / 日落 / 昼长 / 正午太阳高度
 */
export default function Hero({ location, today, weekday, todayData, yesterdayData, tomorrowData, nowParts, tstSec }) {
  const [calcOpen, setCalcOpen] = useState(false);
  const nowSec = nowParts.hh * 3600 + nowParts.mm * 60 + nowParts.ss;
  const noonSec = todayData.noonLocal * 60;
  const diff = noonSec - nowSec;

  const tstHours = tstSec / 3600;
  const hourAngle = (tstHours - 12) * 15; // −180°…+180°，0° 即上中天

  // 今日正午还没到 → 倒计时到今天；已过 → 倒计时到明天，并注明今天已过多久
  let cdLabel;
  let cdValue;
  let cdNote = null;
  if (diff > 0) {
    cdLabel = '距今日真太阳正午';
    cdValue = fmtClock(diff);
  } else {
    cdLabel = '距明日真太阳正午';
    cdValue = fmtClock(86400 - nowSec + tomorrowData.noonLocal * 60);
    cdNote = '今日正午已过 ' + fmtClock(nowSec - noonSec);
  }

  // 拆解公式：12:00:00 + 经度项 + 均时差项 = 真太阳正午
  const lonTermMin = todayData.off - 4 * location.lon; // −4×(经度 − 时区中央经线)
  const eqtTermMin = -todayData.eqTime;
  const changeSec = (todayData.noonLocal - yesterdayData.noonLocal) * 60;

  const rise = todayData.sunriseLocal;
  const set = todayData.sunsetLocal;
  const hasSun = rise != null && set != null;
  const noonAltitude = 90 - Math.abs(location.lat - todayData.decl);
  const trendWord = changeSec > 0.5 ? '正午仍在一天天推迟' : changeSec < -0.5 ? '正午开始提前了' : '';
  const noteText = '比昨天' + changeText(changeSec) + (trendWord ? ' · ' + trendWord : '');

  const stats = [
    {
      label: '日出',
      value: hasSun ? fmtHM(rise) : '—',
      sub: hasSun ? '太阳上缘露出地平线' : todayData.polar === 'day' ? '极昼' : '极夜',
    },
    {
      label: '日落',
      value: hasSun ? fmtHM(set) : '—',
      sub: hasSun ? '太阳上缘没入地平线' : todayData.polar === 'day' ? '极昼' : '极夜',
    },
    {
      label: '昼长',
      value: hasSun ? durationWords(todayData.dayLength * 60, { withSeconds: false }) : '—',
      sub: '日出到日落',
    },
    {
      label: '正午太阳高度',
      value: noonAltitude.toFixed(1) + '°',
      sub: '太阳与地平面的夹角',
    },
  ];

  return (
    <>
      <section className="hero" aria-label="今日真太阳正午">
        <div className="hero-main">
          <div className="hero-eyebrow">
            <span className="sec-no">01</span>
            <span>今日 · {dateLong(today)} {weekday}</span>
          </div>
          <div className="hero-label">真太阳正午 · 钟表时刻</div>
          <div className="hero-time">{fmtHMS(todayData.noonLocal)}</div>

          <div className="hero-sub">
            <div className="hero-note">{noteText}</div>
            <button
              type="button"
              className="hero-calc-btn"
              aria-expanded={calcOpen}
              aria-controls="hero-calc"
              onClick={() => setCalcOpen((v) => !v)}
            >
              计算过程
              <span className={'fold-caret' + (calcOpen ? ' is-open' : '')} aria-hidden="true" />
            </button>
          </div>

          {calcOpen && (
            <div className="hero-eq" id="hero-calc" aria-label="正午时刻的计算拆解">
              <span className="eq-term"><b>12:00:00</b><em>区时正午</em></span>
              <span className="eq-term"><b>{signedDurationWords(lonTermMin)}</b><em>经度修正</em></span>
              <span className="eq-term"><b>{signedDurationWords(eqtTermMin)}</b><em>均时差</em></span>
              {/* 把等号和结果绑在一起，换行时不会把 "=" 单独留在行尾 */}
              <span className="eq-tail">
                <span className="eq-op">=</span>
                <span className="eq-term eq-result"><b>{fmtHMS(todayData.noonLocal)}</b><em>真太阳正午</em></span>
              </span>
            </div>
          )}
        </div>

        <aside className="live-card" aria-label="此刻真太阳时">
          <div className="live-head">
            <span className="live-dot" />
            <span>此刻真太阳时</span>
          </div>
          <div className="live-time">{fmtClock(tstSec)}</div>
          <div className="live-sub">
            按 {location.name} 计算 · 太阳时角 {hourAngle >= 0 ? '+' : '−'}{Math.abs(hourAngle).toFixed(1)}°
          </div>

          <div className="daylight">
            <div className="dl-track" role="img" aria-label={hasSun ? '一天 24 小时的示意图：白昼从 ' + fmtHM(rise) + ' 到 ' + fmtHM(set) : '白昼示意'}>
              {hasSun && (
                <span
                  className="dl-day"
                  style={{ left: (rise / 1440) * 100 + '%', width: ((set - rise) / 1440) * 100 + '%' }}
                />
              )}
              <span className="dl-now" style={{ left: (nowSec / 86400) * 100 + '%' }} title="此刻" />
            </div>
            <div className="dl-labels">
              <span>{hasSun ? '日出 ' + fmtHM(rise) : '—'}</span>
              <span>{hasSun ? '日落 ' + fmtHM(set) : '—'}</span>
            </div>
          </div>

          <div className="countdown">
            <div className="cd-label">{cdLabel}</div>
            <div className="cd-value">{cdValue}</div>
            {cdNote && <div className="cd-note">{cdNote}</div>}
          </div>
        </aside>
      </section>

      <div className="stats">
        {stats.map((s) => (
          <div className="stat" key={s.label}>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-sub">{s.sub}</div>
          </div>
        ))}
      </div>
    </>
  );
}

import { durationWords, fmtHMS, signedDurationWords } from '../lib/format.js';
import { dateShort } from '../lib/time.js';
import Fold from './Fold.jsx';

/**
 * 04 原理：四张卡片（默认收起，点标题展开），数字全部按当前地点与今日数据实时生成。
 * 卡片 D 的公式与 Hero 里的拆解保持一致：
 *   钟表正午 = 12:00 − 4×(经度 − 时区中央经线) − 均时差
 */
export default function Theory({ location, days, todayData }) {
  const first = days[0];
  const lastDay = days[days.length - 1];
  const lonStd = todayData.off / 4; // 时区中央经线（度）；东八区 = 120
  const lonCorr = 4 * (location.lon - lonStd); // 经度修正（分钟），正 = 当地平太阳比区时平太阳早
  const eqt = todayData.eqTime;
  const lonTerm = -lonCorr;
  const eqtTerm = -eqt;
  const beforeEqt = 720 - lonCorr; // 只做经度修正后的正午
  const eastWest = location.lon >= lonStd ? '东' : '西';
  const spanSec = Math.round((lastDay.noonLocal - first.noonLocal) * 60);
  const trend = spanSec >= 0 ? '晚了 ' + durationWords(spanSec) : '早了 ' + durationWords(Math.abs(spanSec));
  const lonWord = lonCorr >= 0 ? '早' : '晚';
  const head = (tag, title) => (
    <>
      <span className="theory-tag">{tag}</span>
      <span className="theory-title" role="heading" aria-level={3}>{title}</span>
    </>
  );

  return (
    <div className="theory-grid">
      <article className="theory-card">
        <Fold className="theory-fold" summary={head('A · 定义', '真太阳时 12:00，是太阳「到顶」的那一刻')}>
          <p>
            真太阳时以太阳为准：当它走到当地子午线上（上中天）、影子最短、指向正北时，就是真太阳时 12:00。
            这一刻落到钟表上是几点，取决于你在哪条经线上，也取决于地球公转的快慢。
          </p>
          <p className="theory-foot">
            所以它只和日期、经纬度、时区有关，与海拔、天气无关。
          </p>
        </Fold>
      </article>

      <article className="theory-card">
        <Fold className="theory-fold" summary={head('B · 经度修正', '钟表按区时走，太阳只认本地经度')}>
          <p>
            东八区统一用 120°E 的平太阳时。{location.name} 位于东经 {location.lon.toFixed(2)}°，
            在中央经线以{eastWest} {Math.abs(location.lon - lonStd).toFixed(2)}°。地球每转 1° 要 4 分钟，
            所以这里的太阳比区时{lonWord} {durationWords(Math.abs(lonCorr) * 60)}。
          </p>
          <div className="formula">
            4 分钟 × (<span className="hl">{location.lon.toFixed(2)}°</span> − {lonStd.toFixed(0)}°) ={' '}
            <span className="hl">{signedDurationWords(lonCorr)}</span>
          </div>
          <p className="theory-foot">
            只算经度的话，正午 = 12:00 {lonTerm >= 0 ? '+' : '−'} {durationWords(Math.abs(lonTerm) * 60)} = {fmtHMS(beforeEqt)}（还没算均时差）。
          </p>
        </Fold>
      </article>

      <article className="theory-card">
        <Fold className="theory-fold" summary={head('C · 均时差', '地球公转，并不匀速')}>
          <p>
            轨道是椭圆，离太阳近时跑得快、远时跑得慢；加上黄道与赤道约有 23.4° 的夹角，两个因素叠加，
            让真太阳时和平太阳时每天差一点。全年在 −14 分到 +16 分之间摆动，这就是均时差（EoT）。
          </p>
          <div className="formula">
            真太阳时 = 平太阳时 + <span className="hl">均时差</span>
          </div>
          <p className="theory-foot">
            今天（{dateShort(todayData)}）均时差 {signedDurationWords(eqt)}：真太阳时比平太阳时
            {eqt >= 0 ? '快' : '慢'} {durationWords(Math.abs(eqt) * 60)}。
          </p>
        </Fold>
      </article>

      <article className="theory-card">
        <Fold className="theory-fold" summary={head('D · 合起来', '从 12:00 里减掉两项，就是答案')}>
          <div className="formula formula-multi">
            <div className="fm-row">
              <span className="fm-lhs">钟表时刻</span>
              <span className="fm-rhs">
                <span className="fm-tok">= 12:00:00</span>{' '}
                <span className="fm-tok">− 4 × (经度 − 中央经线)</span>{' '}
                <span className="fm-tok">− 均时差</span>
              </span>
            </div>
            <div className="fm-row">
              <span className="fm-lhs" aria-hidden="true" />
              <span className="fm-rhs">
                = 12:00:00 <span className="hl">{signedDurationWords(lonTerm)}</span>{' '}
                <span className="hl">{signedDurationWords(eqtTerm)}</span>
              </span>
            </div>
            <div className="fm-row">
              <span className="fm-lhs" aria-hidden="true" />
              <span className="fm-rhs">= <span className="hl">{fmtHMS(todayData.noonLocal)}</span></span>
            </div>
          </div>
          <p>
            当前窗口（{dateShort(first)} — {dateShort(lastDay)}，共 {days.length} 天，今天居中），正午从 {fmtHMS(first.noonLocal)} 走到 {fmtHMS(lastDay.noonLocal)}，{trend}；
            主要推手是均时差，它从 {signedDurationWords(first.eqTime)} 变到 {signedDurationWords(eqt)}。
          </p>
          <p className="theory-foot">
            一年里，均时差让真太阳正午在 11 月初最早、2 月中旬最晚，前后能差出半小时以上。
          </p>
        </Fold>
      </article>
    </div>
  );
}

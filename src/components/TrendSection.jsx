import { memo, startTransition, useEffect, useRef, useState } from 'react';
import { durationWords, fmtHMS } from '../lib/format.js';
import {
  MAX_SIDE_DAYS,
  MIN_SIDE_DAYS,
  RANGE_PRESETS,
  SLIDER_MAX,
  daysToSlider,
  sliderToDays,
} from '../lib/range.js';
import { dateSpan } from '../lib/time.js';
import SectionHead from './SectionHead.jsx';
import SolarBandsChart from './SolarBandsChart.jsx';

/**
 * 02 走势：
 * - 顶部一排时间范围按钮（14 个预设：3 天 … 5 年，今天居中），外加一条对数刻度滑块
 *   （前后 3 天 ↔ 1826 天，最长 3653 天 ≈ 十年），选择由 App 保存；
 * - 一张合并图：日出 / 真太阳正午 / 日落三条曲线，纵轴分三段各自放大、段间时段压缩省略。
 */
function TrendSection({ days, sideDays, presetId, onPresetChange, onSideDaysChange }) {
  const first = days[0];
  const lastDay = days[days.length - 1];
  const todayIdx = Math.max(0, days.findIndex((d) => d.isToday));
  const spanSec = Math.round((lastDay.noonLocal - first.noonLocal) * 60);
  const trend = spanSec >= 0 ? `晚了 ${durationWords(spanSec)}` : `早了 ${durationWords(Math.abs(spanSec))}`;

  // 滑块位置（0–10000，对数映射）。拖动时本地先动，再按帧把天数交给 App；
  // 点预设时 sideDays 变化，这里把滑块同步过去。
  const [pos, setPos] = useState(() => daysToSlider(sideDays));
  const sideRef = useRef(sideDays);
  sideRef.current = sideDays;
  const rafRef = useRef(0);
  // 拖动期间让图表用抽稀路径（大窗口省掉每帧几千段路径），停手 160ms 后恢复全精度
  const [coarse, setCoarse] = useState(false);
  const coarseTimer = useRef(0);

  useEffect(() => {
    if (sliderToDays(pos) !== sideDays) setPos(daysToSlider(sideDays));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sideDays]);

  useEffect(
    () => () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (coarseTimer.current) clearTimeout(coarseTimer.current);
    },
    [],
  );

  const handleSlider = (value) => {
    setPos(value);
    if (!coarse) startTransition(() => setCoarse(true));
    if (coarseTimer.current) clearTimeout(coarseTimer.current);
    coarseTimer.current = setTimeout(() => {
      coarseTimer.current = 0;
      setCoarse(false);
    }, 160);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const d = sliderToDays(value);
      if (d !== sideRef.current) onSideDaysChange(d);
    });
  };

  return (
    <section className="section" id="trend">
      <SectionHead
        no="02"
        title="日出 · 正午 · 日落"
        desc={`${dateSpan(first, lastDay, days.length)}，共 ${days.length} 天，今天居中：三条曲线是每天的日出、真太阳正午、日落钟表时刻。纵轴只保留这三段时刻、各自放大，中间的时段压缩省略。正午从 ${fmtHMS(first.noonLocal)} 走到 ${fmtHMS(lastDay.noonLocal)}，整体${trend}；今天之后为天文推算。窗口跨多年时会标出逐年的局部最早 / 最晚。悬停或轻触可看任意一天。`}
        meta="纵轴：三段各自放大 · 横轴：日期"
      />

      <div className="range-bar" role="group" aria-label="时间范围（今天居中）">
        <div className="range-row">
          <span className="range-label">时间范围</span>
          <div className="range-btns">
            {RANGE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`range-btn${p.before === sideDays && presetId === p.id ? ' is-on' : ''}`}
                aria-pressed={presetId === p.id}
                title={`前后各 ${p.before} 天，共 ${p.before + p.after + 1} 天`}
                onClick={() => onPresetChange(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="range-row range-row-slider">
          <span className="range-end">前后 {MIN_SIDE_DAYS} 天</span>
          <input
            type="range"
            className="range-slider"
            min="0"
            max={SLIDER_MAX}
            step="1"
            value={pos}
            onChange={(e) => handleSlider(Number(e.target.value))}
            aria-label={`自定义时间范围（对数滑块：前后 ${MIN_SIDE_DAYS} 天到 ${MAX_SIDE_DAYS} 天）`}
            aria-valuetext={`前后各 ${sideDays} 天，共 ${days.length} 天`}
            title="对数刻度滑块：小范围更好调；最长前后各 5 年，共 3653 天（约十年）"
          />
          <span className="range-end">前后 5 年</span>
          <span className="range-meta">
            今天居中 · 前后各 {sideDays} 天 · 共 {days.length} 天
          </span>
        </div>
      </div>

      <div className="card trend-card">
        <div className="chart-head">
          <h3>同一天的三个时刻 · 各段纵轴放大</h3>
          <div className="legend" aria-hidden="true">
            <span><i className="lg-dot lg-rise" />日出</span>
            <span><i className="lg-dot lg-noon" />真太阳正午</span>
            <span><i className="lg-dot lg-set" />日落</span>
            <span><i className="lg-dash lg-dotted" />未来（推算）</span>
            <span><i className="lg-dot lg-today" />今天</span>
          </div>
        </div>
        <p className="chart-sub">
          从上到下三段：日出 → 真太阳正午 → 日落；每段各自放大纵轴，段间时段压缩省略（虚线断开），
          所以段间不按时间比例、只看各自的变化。今天竖线贯穿三段，今天之后为虚线，是天文推算；
          窗口跨多年时，每段除全局最早 / 最晚外，还会用较淡的小字标出逐年的局部最早 / 最晚。
        </p>
        <SolarBandsChart days={days} coarse={coarse} />
      </div>
    </section>
  );
}

export default memo(TrendSection);

import { memo, startTransition, useCallback, useState } from 'react';
import { durationWords, fmtHMS } from '../lib/format.js';
import { dateSpan } from '../lib/time.js';
import SectionHead from './SectionHead.jsx';
import RangeBar from './RangeBar.jsx';
import SolarBandsChart from './SolarBandsChart.jsx';

/**
 * 02 走势：
 * - 顶部时间范围控件（RangeBar：14 个预设 + 对数滑块，与本区块绑定，独立于逐日数据）；
 * - 一张合并图：日出 / 真太阳正午 / 日落三条曲线，纵轴分三段各自放大、段间时段压缩省略。
 */
function TrendSection({ days, sideDays, presetId, onPresetChange, onSideDaysChange }) {
  const first = days[0];
  const lastDay = days[days.length - 1];
  const spanSec = Math.round((lastDay.noonLocal - first.noonLocal) * 60);
  const trend = spanSec >= 0 ? `晚了 ${durationWords(spanSec)}` : `早了 ${durationWords(Math.abs(spanSec))}`;

  // 拖动期间让图表用抽稀路径（大窗口省掉每帧几千段路径），停手 160ms 后恢复全精度
  const [coarse, setCoarse] = useState(false);
  const handleDrag = useCallback((active) => {
    if (active) startTransition(() => setCoarse(true));
    else setCoarse(false);
  }, []);

  return (
    <section className="section" id="trend">
      <SectionHead
        no="02"
        title="日出 · 正午 · 日落"
        desc={`${dateSpan(first, lastDay, days.length)}，共 ${days.length} 天，今天居中：三条曲线是每天的日出、真太阳正午、日落钟表时刻。纵轴只保留这三段时刻、各自放大，中间的时段压缩省略。正午从 ${fmtHMS(first.noonLocal)} 走到 ${fmtHMS(lastDay.noonLocal)}，整体${trend}；今天之后为天文推算。窗口跨多年时会标出逐年的局部最早 / 最晚。悬停或轻触可看任意一天。`}
        meta="纵轴：三段各自放大 · 横轴：日期"
      />

      <RangeBar
        sideDays={sideDays}
        presetId={presetId}
        onPresetChange={onPresetChange}
        onSideDaysChange={onSideDaysChange}
        onDragChange={handleDrag}
        groupLabel="走势图的时间范围（今天居中）"
      />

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
        <SolarBandsChart days={days} coarse={coarse} />
      </div>
    </section>
  );
}

export default memo(TrendSection);

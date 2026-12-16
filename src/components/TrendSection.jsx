import { memo, startTransition, useCallback, useState } from 'react';
import SectionHead from './SectionHead.jsx';
import RangeBar from './RangeBar.jsx';
import SolarBandsChart from './SolarBandsChart.jsx';

/**
 * 02 走势：
 * - 顶部时间范围控件（RangeBar：14 个预设 + 对数滑块，与本区块绑定，独立于逐日数据）；
 * - 一张合并图：日出 / 真太阳正午 / 日落三条曲线，三段共用同一把纵轴比例尺、段间时段压缩省略。
 */
function TrendSection({ days, sideDays, presetId, onPresetChange, onSideDaysChange }) {
  // 拖动期间让图表用抽稀路径（大窗口省掉每帧几千段路径），停手 160ms 后恢复全精度
  const [coarse, setCoarse] = useState(false);
  const handleDrag = useCallback((active) => {
    if (active) startTransition(() => setCoarse(true));
    else setCoarse(false);
  }, []);

  return (
    <section className="section" id="trend">
      <SectionHead no="02" title="日出 · 正午 · 日落" meta="纵轴：三段同比例尺 · 横轴：日期" />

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
          <h3>同一天的三个时刻 · 三段同一比例尺</h3>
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

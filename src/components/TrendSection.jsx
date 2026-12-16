import { memo, startTransition, useCallback, useState } from 'react';
import SectionHead from './SectionHead.jsx';
import RangeBar from './RangeBar.jsx';
import SolarBandsChart from './SolarBandsChart.jsx';

/** 纵轴比例尺的两种模式（用户可在图表卡片右上角一键切换） */
const SCALE_MODES = [
  {
    id: 'unified',
    label: '同比例尺',
    title: '三段纵轴共用同一把比例尺：跨度与刻度步长相同，同样的分钟数在三段里高度一样',
  },
  {
    id: 'individual',
    label: '各自放大',
    title: '每段按自己的数据范围单独取刻度，各自的起伏拉得更开',
  },
];

/**
 * 02 走势：
 * - 顶部时间范围控件（RangeBar：14 个预设 + 对数滑块，与本区块绑定，独立于逐日数据）；
 * - 一张合并图：日出 / 真太阳正午 / 日落三条曲线，纵轴分三段（同比例尺 / 各自放大可切换），
 *   段间时段压缩省略。
 */
function TrendSection({
  days,
  sideDays,
  presetId,
  onPresetChange,
  onSideDaysChange,
  scaleMode = 'unified',
  onScaleModeChange,
}) {
  // 拖动期间让图表用抽稀路径（大窗口省掉每帧几千段路径），停手 160ms 后恢复全精度
  const [coarse, setCoarse] = useState(false);
  const handleDrag = useCallback((active) => {
    if (active) startTransition(() => setCoarse(true));
    else setCoarse(false);
  }, []);

  const unified = scaleMode !== 'individual';
  const meta = unified ? '纵轴：三段同比例尺 · 横轴：日期' : '纵轴：三段各自放大 · 横轴：日期';

  return (
    <section className="section" id="trend">
      <SectionHead no="02" title="日出 · 正午 · 日落" meta={meta} />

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
          <div className="chart-head-title">
            <h3>同一天的三个时刻</h3>
            <div className="scale-seg" role="group" aria-label="三段纵轴比例尺">
              {SCALE_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`scale-btn${scaleMode === m.id ? ' is-on' : ''}`}
                  aria-pressed={scaleMode === m.id}
                  title={m.title}
                  onClick={() => onScaleModeChange && onScaleModeChange(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div className="legend" aria-hidden="true">
            <span><i className="lg-dot lg-rise" />日出</span>
            <span><i className="lg-dot lg-noon" />真太阳正午</span>
            <span><i className="lg-dot lg-set" />日落</span>
            <span><i className="lg-dash lg-dotted" />未来（推算）</span>
            <span><i className="lg-dot lg-today" />今天</span>
          </div>
        </div>
        <SolarBandsChart days={days} coarse={coarse} unified={unified} />
      </div>
    </section>
  );
}

export default memo(TrendSection);

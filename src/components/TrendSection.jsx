import { memo, startTransition, useCallback, useEffect, useRef, useState } from 'react';
import SectionHead from './SectionHead.jsx';
import RangeBar from './RangeBar.jsx';
import SolarBandsChart from './SolarBandsChart.jsx';
import { useElementSize } from '../lib/useElementWidth.js';

/** 横屏放大视图的退出提示只出现一次（看过即记 localStorage） */
const ZOOM_HINT_KEY = 'solar-noon-zoom-hint-v1';

function readZoomHintSeen() {
  try {
    return localStorage.getItem(ZOOM_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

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

function ScaleSeg({ scaleMode, onScaleModeChange }) {
  return (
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
  );
}

function ChartLegend() {
  return (
    <div className="legend" aria-hidden="true">
      <span><i className="lg-dot lg-rise" />日出</span>
      <span><i className="lg-dot lg-noon" />真太阳正午</span>
      <span><i className="lg-dot lg-set" />日落</span>
      <span><i className="lg-dash lg-dotted" />未来（推算）</span>
      <span><i className="lg-dot lg-today" />今天</span>
    </div>
  );
}

/** 两个气泡：把手机横过来提示 / 关闭图标 */
function ExpandIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

/**
 * 02 走势：
 * - 顶部时间范围控件（RangeBar：14 个预设 + 对数滑块，与本区块绑定，独立于逐日数据）；
 * - 一张合并图：日出 / 真太阳正午 / 日落三条曲线，纵轴分三段（同比例尺 / 各自放大可切换），
 *   段间时段压缩省略；
 * - 手机端卡片右上角「放大」按钮：整屏浮层 + 横屏（支持 Fullscreen / Orientation Lock 时自动转，
 *   不支持时提示把手机横过来），三段高度按可用高度自适应，一屏看全三条曲线。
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

  const [zoomed, setZoomed] = useState(false);
  const [bodyRef, bodyW, bodyH] = useElementSize();
  // 竖屏 vs 横屏按放大视图内容区的实测宽高判断（不依赖 @media (orientation)，内嵌浏览器也准）
  const landscape = bodyW > bodyH;
  const exitHintSeen = useRef(readZoomHintSeen());
  const [exitHintVisible, setExitHintVisible] = useState(false);

  const openZoom = useCallback(() => {
    setZoomed(true);
    // 先全屏再锁横屏（iOS Safari 不支持这两个 API 时静默跳过，浮层照常铺满视口）
    try {
      const p = document.documentElement.requestFullscreen ? document.documentElement.requestFullscreen() : null;
      if (p && p.then) {
        p.then(() => {
          try {
            const so = window.screen && window.screen.orientation;
            if (so && so.lock) so.lock('landscape').catch(() => {});
          } catch {
            /* ignore */
          }
        }).catch(() => {});
      }
    } catch {
      /* ignore */
    }
  }, []);

  const closeZoom = useCallback(() => {
    setZoomed(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    } catch {
      /* ignore */
    }
  }, []);

  // 放大视图打开时：锁住页面滚动，支持 Esc 关闭；用户用系统返回退出全屏时同步关闭
  useEffect(() => {
    if (!zoomed) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') closeZoom();
    };
    const onFs = () => {
      if (!document.fullscreenElement) setZoomed(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, [zoomed, closeZoom]);

  // 横屏第一次进来提示一次「点右上角 ✕ 退出」，4.5 秒后自动消失并记住，之后不再提示
  useEffect(() => {
    if (!zoomed || !landscape || exitHintSeen.current) {
      setExitHintVisible(false);
      return undefined;
    }
    exitHintSeen.current = true;
    try {
      localStorage.setItem(ZOOM_HINT_KEY, '1');
    } catch {
      /* ignore */
    }
    setExitHintVisible(true);
    const timer = setTimeout(() => setExitHintVisible(false), 4500);
    return () => clearTimeout(timer);
  }, [zoomed, landscape]);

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
            <ScaleSeg scaleMode={scaleMode} onScaleModeChange={onScaleModeChange} />
          </div>
          <div className="chart-head-meta">
            <ChartLegend />
            <button
              type="button"
              className="chart-zoom-btn"
              title="横屏放大查看走势图"
              aria-label="横屏放大查看走势图"
              onClick={openZoom}
            >
              <ExpandIcon />
              放大
            </button>
          </div>
        </div>
        <SolarBandsChart days={days} coarse={coarse} unified={unified} />
      </div>

      {zoomed && (
        <div className="chart-zoom" role="dialog" aria-modal="true" aria-label="横屏放大查看走势图">
          <div className="chart-zoom-head">
            <span className="chart-zoom-title">同一天的三个时刻</span>
            <ScaleSeg scaleMode={scaleMode} onScaleModeChange={onScaleModeChange} />
            <button type="button" className="chart-zoom-close" aria-label="关闭放大视图" autoFocus onClick={closeZoom}>
              <CloseIcon />
            </button>
          </div>
          <div className="chart-zoom-hint" aria-hidden="true">
            {landscape ? (exitHintVisible ? '点右上角 ✕ 退出' : '') : '把手机横过来，看得更宽'}
          </div>
          <div className="chart-zoom-body" ref={bodyRef}>
            <SolarBandsChart days={days} unified={unified} viewer availH={bodyH} />
          </div>
        </div>
      )}
    </section>
  );
}

export default memo(TrendSection);

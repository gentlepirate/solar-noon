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

/** 纵轴比例尺的两种模式（用户可在图表卡片右上角一键切换；默认各自放大） */
const SCALE_MODES = [
  {
    id: 'individual',
    label: '各自放大',
    title: '每段按自己的数据范围单独取刻度，各自的起伏拉得更开',
  },
  {
    id: 'unified',
    label: '同比例尺',
    title: '三段纵轴共用同一把比例尺：跨度与刻度步长相同，同样的分钟数在三段里高度一样',
  },
];

/** 是否运行在已安装的独立窗口里（PWA / iOS 主屏幕应用） */
function isStandaloneMode() {
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  } catch {
    return false;
  }
}

/** 粗指针（手机 / 平板）：系统不允许锁横屏时，用 CSS 把浮层转 90° 按横屏排版 */
function isCoarsePointer() {
  try {
    return window.matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
}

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
  scaleMode = 'individual',
  onScaleModeChange,
}) {
  // 拖动期间让图表用抽稀路径（大窗口省掉每帧几千段路径），停手 160ms 后恢复全精度
  const [coarse, setCoarse] = useState(false);
  const handleDrag = useCallback((active) => {
    if (active) startTransition(() => setCoarse(true));
    else setCoarse(false);
  }, []);

  const [zoomed, setZoomed] = useState(false);
  const fsEntered = useRef(false); // 是否真的进入过全屏（独立窗口里 requestFullscreen 可能不算数）
  const zoomHistory = useRef(false); // 放大视图是否压过一条历史记录（返回键先关视图）
  const [rotateFallback, setRotateFallback] = useState(false); // 锁横屏失败 → CSS 旋转浮层模拟横屏
  const [viewport, setViewport] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  const [bodyRef, bodyW, bodyH] = useElementSize();
  // 竖屏 vs 横屏按放大视图内容区的实测宽高判断（不依赖 @media (orientation)，内嵌浏览器也准）
  const landscape = bodyW > bodyH;
  const portraitViewport = viewport.h > viewport.w;
  // 竖屏 + 锁横屏失败 + 粗指针（手机 / 平板）→ 把整屏浮层转 90°：内容按横屏排版（宽 = 视口高），
  // 用户把手机转过去（或系统自动旋转）后视口变成横屏，rotated 自动变 false 回到正常排版
  const rotated = zoomed && rotateFallback && portraitViewport && isCoarsePointer();

  // 视口尺寸（窗口 / 屏幕方向变化时更新）
  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);
  const exitHintSeen = useRef(readZoomHintSeen());
  const [exitHintVisible, setExitHintVisible] = useState(false);

  const openZoom = useCallback(() => {
    setZoomed(true);
    setRotateFallback(false);
    fsEntered.current = false;

    // 压一条历史记录：安卓返回键 / 浏览器后退先关掉放大视图，而不是直接退出应用（装成 PWA 后尤其需要）
    try {
      if (!zoomHistory.current) {
        window.history.pushState({ solarNoonZoom: true }, '');
        zoomHistory.current = true;
      }
    } catch {
      /* ignore */
    }

    // 尝试锁横屏；失败 / 不支持 / 500ms 内没锁上 → rotateFallback（浮层用 CSS 转 90° 按横屏排版）
    const lockLandscape = () => {
      let lockPromise = null;
      try {
        const so = window.screen && window.screen.orientation;
        if (so && so.lock) lockPromise = so.lock('landscape');
      } catch {
        lockPromise = null;
      }
      if (!lockPromise || !lockPromise.then) {
        setRotateFallback(true);
        return;
      }
      let done = false;
      const timer = setTimeout(() => {
        if (!done) {
          done = true;
          setRotateFallback(true);
        }
      }, 500);
      lockPromise.then(
        () => {
          done = true;
          clearTimeout(timer);
        },
        () => {
          done = true;
          clearTimeout(timer);
          setRotateFallback(true);
        },
      );
    };

    try {
      if (isStandaloneMode()) {
        // 已安装的独立窗口本身就没有浏览器栏，不再请求 Fullscreen：部分安卓 Chrome 的 WebAPK 窗口里
        // requestFullscreen 会被拒绝或进入后立刻退出，发来的 fullscreenchange 会把刚打开的放大视图秒关。
        // 直接尝试锁横屏；独立窗口里通常不允许非全屏锁方向，锁不上就走 CSS 旋转横排。
        lockLandscape();
        return;
      }
      // 普通网页：先全屏再锁横屏（iOS Safari 不支持这两个 API 时走 CSS 旋转横排）
      const p = document.documentElement.requestFullscreen
        ? document.documentElement.requestFullscreen()
        : null;
      if (p && p.then) {
        p.then(() => {
          // 没有真正进入全屏就不算数（避免把之后收到的 fullscreenchange 误当成「用户退出了全屏」）
          if (!document.fullscreenElement) return;
          fsEntered.current = true;
          lockLandscape();
        }).catch(() => lockLandscape());
      } else {
        lockLandscape();
      }
    } catch {
      lockLandscape();
    }
  }, []);

  const closeZoom = useCallback(() => {
    setZoomed(false);
    fsEntered.current = false;
    if (zoomHistory.current) {
      zoomHistory.current = false;
      try {
        window.history.back();
      } catch {
        /* ignore */
      }
    }
    try {
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    } catch {
      /* ignore */
    }
  }, []);

  // 放大视图打开时：锁住页面滚动，支持 Esc / 系统返回关闭
  useEffect(() => {
    if (!zoomed) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') closeZoom();
    };
    const onFs = () => {
      // 只有确实进过全屏、随后退出全屏（系统返回 / 下拉退出）才关闭；没进过全屏时的 fullscreenchange 一律忽略
      if (fsEntered.current && !document.fullscreenElement) closeZoom();
    };
    const onPop = () => {
      // 历史记录已被浏览器弹掉（返回键 / 后退）：直接关浮层，不再 history.back()
      zoomHistory.current = false;
      closeZoom();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener('popstate', onPop);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFs);
      window.removeEventListener('popstate', onPop);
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

  const unified = scaleMode === 'unified';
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
        <div
          className={`chart-zoom${rotated ? ' is-rotated' : ''}`}
          style={
            rotated
              ? {
                  width: viewport.h,
                  height: viewport.w,
                  transform: `translateX(${viewport.w}px) rotate(90deg)`,
                }
              : undefined
          }
          role="dialog"
          aria-modal="true"
          aria-label="横屏放大查看走势图"
        >
          <div className="chart-zoom-head">
            <span className="chart-zoom-title">同一天的三个时刻</span>
            <ScaleSeg scaleMode={scaleMode} onScaleModeChange={onScaleModeChange} />
            <span className="chart-zoom-hint" aria-hidden="true">
              {landscape ? (exitHintVisible ? '点右上角 ✕ 退出' : '') : '横过来看更宽'}
            </span>
            <button type="button" className="chart-zoom-close" aria-label="关闭放大视图" autoFocus onClick={closeZoom}>
              <CloseIcon />
            </button>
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

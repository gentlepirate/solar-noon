import { memo, useEffect, useRef, useState } from 'react';
import {
  bandScales,
  filterTickLabels,
  findLocalExtrema,
  monthStartIndices,
  monotonePath,
  pickXTicks,
  sampleIndices,
} from '../lib/chart.js';
import { deltaText, durationWords, fmtHM, fmtHMS } from '../lib/format.js';
import { isLongRange, needsYearLabels } from '../lib/range.js';
import { dateShort } from '../lib/time.js';
import { useElementWidth } from '../lib/useElementWidth.js';

/**
 * 合并走势图：日出、真太阳正午、日落三条曲线画在「一张图」里，但纵轴只保留三段
 * 各自的时刻窗口（从下到上按时间顺序：日出 → 真太阳正午 → 日落，三段等高）：
 *  - 纵轴比例尺有两种模式（unified）：
 *      true  = 三段共用同一把尺子（bandScales 的 unified：跨度与刻度步长完全相同），
 *              同样的分钟数在三段里对应同样高度，可以直接比较起伏幅度；
 *      false = 每段按自己的数据范围单独取整放大（bandScales 的 individual，默认）；
 *  - 段与段之间画虚线 + 断轴符号，表示中间的时段被压缩省略（不按时间比例）；
 *  - 横轴共用日期，今天居中并用一条竖线贯穿三段；
 *  - 已发生部分实线 + 面积，今天之后用虚线点 + 淡色（天文推算）；
 *  - 每段各自标最早 / 最晚；悬停或轻触任意一天，浮层一次列出当天三个时刻。
 *
 * props：days —— 升序的窗口数组，每项含 sunriseLocal / noonLocal / sunsetLocal（极昼极夜时为 null）
 * 以及 isToday / isFuture（由 App 注入）；coarse —— 拖动滑块时抽稀路径；unified —— 纵轴是否同比例尺；
 * viewer / availH —— 横屏放大视图：边距与段标题行更紧凑，三段高度按可用高度 availH 平分，一屏看全。
 */
const BANDS = [
  { field: 'sunriseLocal', label: '日出', tone: 'rise', empty: '极昼 / 极夜期间没有日出时刻' },
  { field: 'noonLocal', label: '真太阳正午', tone: 'noon', empty: '这段时间没有正午时刻' },
  { field: 'sunsetLocal', label: '日落', tone: 'set', empty: '极昼 / 极夜期间没有日落时刻' },
];

const TONE_COLOR = { rise: 'var(--sunrise)', noon: 'var(--accent)', set: 'var(--sunset)' };

/** 两个标签外框是否重叠（用于局部极值标签的避让） */
const overlapBox = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** 粗略估算文字宽度（CJK 按 12px，数字/拉丁按 6.6px），用于判断极值标签往哪边对齐不出界 */
function textWidthPx(str) {
  let w = 0;
  for (const ch of str) w += /[\u2e80-\u9fff\uff00-\uffef]/.test(ch) ? 12 : 6.6;
  return w;
}

/** 拖动滑块时（coarse=true）大窗口的采样上限：超过就隔几天下一个点，松手后恢复全精度 */
const COARSE_POINTS = 800;

function SolarBandsChart({ days, coarse = false, unified = false, viewer = false, availH = 0 }) {
  const [hostRef, width] = useElementWidth();
  const [hover, setHover] = useState(null);
  const svgRef = useRef(null);

  // 轻触 / 点击图表外任意地方时关闭浮层（手机上点一下别处浮层就消失）
  const hasHover = hover != null;
  useEffect(() => {
    if (!hasHover) return undefined;
    const onDown = (e) => {
      if (svgRef.current && e.target instanceof Node && svgRef.current.contains(e.target)) return;
      setHover(null);
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [hasHover]);

  const n = days.length;
  const W = Math.max(240, Math.round(width) || 0);
  const compact = W < 560;
  const M = viewer
    ? compact
      ? { top: 20, right: 10, bottom: 22, left: 44 }
      : { top: 22, right: 16, bottom: 24, left: 58 }
    : compact
      ? { top: 28, right: 12, bottom: 30, left: 44 }
      : { top: 34, right: 26, bottom: 34, left: 64 };
  const iw = W - M.left - M.right;
  // 横屏放大视图：三段各放进一张圆角面板（面板顶部一行：色点 + 段名 + 纵轴范围），段与段之间留出间隙
  const panelPadB = viewer ? 7 : 0;
  const panelInsetX = viewer ? 6 : 0;
  const titleH = viewer ? 22 : compact ? 20 : 22;
  const gap = viewer ? (compact ? 6 : 8) : compact ? 10 : 14;
  // 三段基准高度；横屏放大视图按可用高度 availH 平分（夹在 44 与上限之间），保证三条曲线一屏看全
  const bhBase = compact ? 88 : 112;
  const bhCap = viewer ? (compact ? 200 : 112) : bhBase;
  const room =
    availH - M.top - M.bottom - BANDS.length * (titleH + panelPadB) - (BANDS.length - 1) * gap;
  const bh =
    viewer && availH > 0
      ? Math.max(44, Math.min(bhCap, Math.floor(room / BANDS.length)))
      : bhBase;
  const innerH = BANDS.length * (titleH + bh + panelPadB) + (BANDS.length - 1) * gap;
  const H = M.top + innerH + M.bottom;

  // 所有 hooks 已调用完，之后可以条件返回
  if (n < 2) {
    return (
      <div className="chart-inner" ref={hostRef}>
        <div className="chart-empty">时间范围太短，无法绘制走势。</div>
      </div>
    );
  }

  const last = n - 1;
  const todayIdx = Math.max(0, days.findIndex((d) => d.isToday));

  // 十年窗口有 3653 个点，拖动时每帧重画 3×3653 段路径太贵：
  // 拖动期间按步长抽稀（保留首尾与今天），松手后再按全精度重画；坐标轴、极值标签仍用完整数据。
  const sampleIdx = coarse ? sampleIndices(n, { maxPoints: COARSE_POINTS, keep: todayIdx }) : null;

  // 三段几何位置 + 数据点（先算出每段的数据范围）
  let cursor = M.top;
  const bands = BANDS.map((cfg) => {
    const top = cursor;
    const plotTop = top + titleH;
    const base = plotTop + bh;
    cursor = base + panelPadB + gap;

    const pts = [];
    let minV = Infinity;
    let maxV = -Infinity;
    days.forEach((d, i) => {
      const v = d[cfg.field];
      if (v != null) {
        pts.push({ i, v });
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
    });
    return { ...cfg, top, plotTop, base, pts, minV, maxV };
  });

  // 纵向比例尺：unified 时三段共用同一把尺子（同跨度、同步长）；关掉后每段各自放大（旧版行为）
  const scaleList = bandScales(
    bands.map((b) => (b.pts.length >= 2 ? { min: b.minV, max: b.maxV } : null)),
    {
      mode: unified ? 'unified' : 'individual',
      padMin: compact ? 0.5 : 0.8,
      target: compact ? 2.1 : 2.9,
    },
  );
  bands.forEach((b, i) => {
    b.scale = b.pts.length >= 2 ? { minV: b.minV, maxV: b.maxV, ...scaleList[i] } : null;
  });

  const X = (i) => M.left + (i / last) * iw;
  const Y = (b, v) => b.plotTop + (1 - (v - b.scale.yMin) / (b.scale.yMax - b.scale.yMin)) * bh;

  const monthMode = isLongRange(n);
  const longSpan = needsYearLabels(n); // 超过一年（549 / 731 天）：日期带年份，避免两端看起来一样
  const baseTicks = pickXTicks(n, iw, todayIdx, monthMode ? monthStartIndices(days) : null);
  const xLabel = (d) => {
    if (!longSpan) return dateShort(d);
    const yy = String(d.y).slice(2);
    return d.d === 1 ? `${yy}/${d.m}` : `${yy}/${d.m}/${d.d}`;
  };
  // 首尾在窄屏分别 start / end 对齐；标签变长（带年份）时再按实际宽度过滤碰撞
  const xAnchor = (i) =>
    i === last ? (compact ? 'end' : 'middle') : i === 0 && compact ? 'start' : 'middle';
  const labelBox = (i) => {
    const x = X(i);
    const w = textWidthPx(xLabel(days[i]));
    const a = xAnchor(i);
    if (a === 'start') return { left: x, right: x + w };
    if (a === 'end') return { left: x - w, right: x };
    return { left: x - w / 2, right: x + w / 2 };
  };
  const xTicks = filterTickLabels(baseTicks, labelBox, { keep: [todayIdx] });
  const extDate = (d) =>
    longSpan ? `${String(d.y).slice(2)}/${d.m}/${d.d}` : dateShort(d);
  const bottomBase = bands[bands.length - 1].base;
  const noonBand = bands[1];
  const midNoonY = noonBand.plotTop + bh * 0.62;

  const fmtOf = (b, v) => (b.field === 'noonLocal' ? fmtHMS(v) : fmtHM(v));

  const handleMove = (e) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || !rect.width) return;
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const rel = (px - M.left) / iw;
    if (rel < -0.03 || rel > 1.03) {
      setHover(null);
      return;
    }
    setHover(Math.max(0, Math.min(last, Math.round(rel * last))));
  };

  const hd = hover != null ? days[hover] : null;
  // 浮层横向夹在图表内（窄屏上轻触点靠近边缘时不会顶出卡片）
  const TIP_W = compact ? 172 : 190;
  const tipLeft = hover == null ? 0 : Math.max(4, Math.min(W - TIP_W - 4, X(hover) - (compact ? 6 : 10)));
  const tagOf = (d) => (d.isToday ? ' · 今天' : d.isFuture ? ' · 未来' : '');
  const hasSun = hd && hd.sunriseLocal != null && hd.sunsetLocal != null;
  const dayLengthText = hd
    ? hasSun
      ? durationWords(hd.dayLength * 60, { withSeconds: false })
      : hd.polar === 'day'
        ? '极昼'
        : hd.polar === 'night'
          ? '极夜'
          : '—'
    : '';

  return (
    <div className="chart-inner" ref={hostRef} style={{ minHeight: H }}>
      {width > 0 && (
        <>
          <svg
            ref={svgRef}
            className="chart-svg"
            viewBox={`0 0 ${W} ${H}`}
            width={W}
            height={H}
            role="img"
            aria-label={
              unified
                ? '每天的日出、真太阳正午、日落三个钟表时刻走势图：纵轴分三段、三段共用同一把比例尺，段间时段已压缩省略；今天之后为天文推算'
                : '每天的日出、真太阳正午、日落三个钟表时刻走势图：纵轴分三段、每段各自放大，段间时段已压缩省略；今天之后为天文推算'
            }
            onPointerMove={handleMove}
            onPointerDown={handleMove}
            onClick={handleMove}
            onPointerLeave={() => setHover(null)}
          >
            <defs>
              {BANDS.map((cfg) => (
                <linearGradient key={cfg.tone} id={`band-area-${cfg.tone}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" style={{ stopColor: TONE_COLOR[cfg.tone], stopOpacity: 0.16 }} />
                  <stop offset="100%" style={{ stopColor: TONE_COLOR[cfg.tone], stopOpacity: 0 }} />
                </linearGradient>
              ))}
            </defs>

            {/* 未来区域淡底：普通视图横跨三段；放大视图按面板逐段画（不跨面板间隙） */}
            {!viewer && todayIdx < last && (
              <rect
                x={X(todayIdx)}
                y={bands[0].plotTop}
                width={M.left + iw - X(todayIdx)}
                height={bottomBase - bands[0].plotTop}
                className="future-zone"
              />
            )}

            {bands.map((b, bi) => {
              const titleY = b.top + titleH / 2 - 1;
              const headMid = b.top + titleH / 2 - 2; // 面板段头行中线（略上移，和纵轴最上面的刻度错开）
              const grid = b.scale ? b.scale.ticks : [];
              const ptsAll = [];
              if (b.scale) {
                if (sampleIdx) {
                  for (const i of sampleIdx) {
                    const v = days[i][b.field];
                    if (v != null) ptsAll.push({ i, x: X(i), y: Y(b, v) });
                  }
                } else {
                  days.forEach((d, i) => {
                    if (d[b.field] != null) ptsAll.push({ i, x: X(i), y: Y(b, d[b.field]) });
                  });
                }
              }
              const pastPts = ptsAll.filter((p) => p.i <= todayIdx);
              const futurePts = ptsAll.filter((p) => p.i >= todayIdx);
              const pastLine = monotonePath(pastPts);
              const futureLine = monotonePath(futurePts);
              const pastArea =
                pastPts.length >= 2
                  ? `${pastLine} L ${pastPts[pastPts.length - 1].x} ${b.base} L ${pastPts[0].x} ${b.base} Z`
                  : '';
              const hasFuture = futurePts.length >= 2;
              const showExtrema = b.scale && b.scale.maxV - b.scale.minV > 1e-6;
              const extrema = [];
              if (showExtrema) {
                const series = days.map((d) => d[b.field]);
                const minItem = b.pts.find((p) => p.v === b.scale.minV);
                const maxItem = b.pts.find((p) => p.v === b.scale.maxV);
                // 窗口跨多年时，除了全局最早 / 最晚，还标出逐年（局部）的最早 / 最晚
                const { minima, maxima } = findLocalExtrema(series, { window: 30 });
                const seen = new Set();
                const candidates = [];
                const push = (i, kind, global) => {
                  if (i == null || series[i] == null) return;
                  const key = `${kind}${i}`;
                  if (seen.has(key)) return;
                  seen.add(key);
                  candidates.push({ i, v: series[i], kind, global });
                };
                push(minItem.i, 'min', true);
                push(maxItem.i, 'max', true);
                for (const i of minima) push(i, 'min', false);
                for (const i of maxima) push(i, 'max', false);
                // 全局极值最优先，其余按日期从左到右；放不下的局部标签丢弃，避免叠字
                candidates.sort((a, c) => (a.global === c.global ? a.i - c.i : a.global ? -1 : 1));
                const placed = [];
                const plotRight = M.left + iw;
                for (const ex of candidates) {
                  const x = X(ex.i);
                  const y = Y(b, ex.v);
                  // 只显示「时刻 · 日期」，不再写「最早 / 最晚」（最低点标签在下方、最高点在上方）
                  const text = `${fmtOf(b, ex.v)} · ${extDate(days[ex.i])}`;
                  // 按标签估算宽度贴近边界时向内对齐，避免文字出界
                  const tw = textWidthPx(text);

                  // 放大视图里的全局极值：做成小圆角标签（chip），优先放在点的上方 / 下方空白侧，
                  // 并夹在面板内 —— 不压曲线、不顶出边界
                  if (viewer && ex.global) {
                    const chipPad = 6;
                    const cw = tw + chipPad * 2;
                    const ch = 19;
                    let isBelow = ex.kind === 'min';
                    if (isBelow && y + ch + 5 > b.base - 2) isBelow = false;
                    else if (!isBelow && y - ch - 4 < b.plotTop + 2) isBelow = true;
                    const chipTop = Math.max(
                      b.plotTop + 2,
                      Math.min(b.base - 2 - ch, isBelow ? y + 5 : y - ch - 4),
                    );
                    const chipLeft = Math.max(
                      M.left + 2,
                      Math.min(plotRight - cw - 2, x - cw / 2),
                    );
                    placed.push({ left: chipLeft, right: chipLeft + cw, top: chipTop, bottom: chipTop + ch });
                    extrema.push({
                      ...ex,
                      x,
                      y,
                      text,
                      chip: { left: chipLeft, top: chipTop, w: cw, h: ch },
                      tx: chipLeft + chipPad,
                      ty: chipTop + 13.5,
                    });
                    continue;
                  }

                  // 其他（普通视图 / 放大视图里的逐年局部极值）：文字 + 底色描边
                  const below = ex.kind === 'min';
                  let ty = y + (below ? 17 : -9);
                  if (below && ty > b.base - 3) ty = y - 9;
                  if (!below && ty < b.plotTop + 10) ty = y + 17;
                  let anchor = 'middle';
                  let tx = x;
                  if (x + tw / 2 > plotRight) {
                    anchor = 'end';
                    tx = Math.min(x, plotRight) - 2;
                  } else if (x - tw / 2 < M.left) {
                    anchor = 'start';
                    tx = Math.max(x, M.left) + 2;
                  }
                  const left = anchor === 'start' ? tx : anchor === 'end' ? tx - tw : tx - tw / 2;
                  const box = { left: left - 4, right: left + tw + 4, top: ty - 11, bottom: ty + 3 };
                  if (!ex.global && placed.some((k) => overlapBox(box, k))) continue;
                  placed.push(box);
                  extrema.push({ ...ex, x, y, tx, ty, anchor, text, chip: null });
                }
              }

              return (
                <g key={b.field}>
                  {viewer ? (
                    <>
                      {/* 放大视图：每段一张圆角面板 */}
                      <rect
                        x={panelInsetX}
                        y={b.top}
                        width={W - panelInsetX * 2}
                        height={titleH + bh + panelPadB}
                        rx={14}
                        className="band-panel"
                      />
                      {/* 未来区域淡底（按段） */}
                      {todayIdx < last && (
                        <rect
                          x={X(todayIdx)}
                          y={b.plotTop}
                          width={M.left + iw - X(todayIdx)}
                          height={bh}
                          className="future-zone"
                        />
                      )}
                      {/* 段头：色点 + 段名（左）· 纵轴范围（右） */}
                      <circle
                        cx={20}
                        cy={headMid}
                        r={4}
                        className={`band-dot-fill tone-${b.tone}`}
                      />
                      <text x={30} y={headMid} className="band-name">
                        {b.label}
                      </text>
                      {b.scale && (
                        <text
                          x={W - panelInsetX - 14}
                          y={headMid}
                          textAnchor="end"
                          className="band-range"
                        >
                          {fmtHM(b.scale.yMin)} – {fmtHM(b.scale.yMax)}
                        </text>
                      )}
                    </>
                  ) : (
                    <>
                      {/* 段的上下边界 */}
                      <line x1={M.left} x2={M.left + iw} y1={b.plotTop} y2={b.plotTop} className="band-edge" />
                      {bi < BANDS.length - 1 && (
                        <line x1={M.left} x2={M.left + iw} y1={b.base} y2={b.base} className="band-edge" />
                      )}

                      {/* 段标题行只剩右侧纵轴范围（段名由图例给出） */}
                      {!compact && b.scale && (
                        <text x={M.left + iw} y={titleY + 1} textAnchor="end" className="band-range">
                          纵轴 {fmtHM(b.scale.yMin)} – {fmtHM(b.scale.yMax)}
                        </text>
                      )}
                    </>
                  )}

                  {/* 网格与纵轴刻度 */}
                  {grid.map((v) => (
                    <g key={`y${v}`}>
                      <line x1={M.left} x2={M.left + iw} y1={Y(b, v)} y2={Y(b, v)} className="grid" />
                      <text x={M.left - (compact ? 7 : 11)} y={Y(b, v)} className="axis-text y-label">
                        {fmtHM(v)}
                      </text>
                    </g>
                  ))}

                  {!b.scale ? (
                    <text
                      x={M.left + iw / 2}
                      y={b.plotTop + bh / 2}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className="band-empty"
                    >
                      {b.empty}
                    </text>
                  ) : (
                    <>
                      {pastArea && <path d={pastArea} fill={`url(#band-area-${b.tone})`} />}
                      <path d={pastLine} className={`band-line tone-${b.tone}`} />
                      {hasFuture && (
                        <path d={futureLine} className={`band-line band-line-future tone-${b.tone}`} />
                      )}

                      {/* 最早 / 最晚（全局 + 逐年局部） */}
                      {extrema.map((ex) =>
                        ex.chip ? (
                          <g key={`${ex.kind}${ex.i}`}>
                            <circle cx={ex.x} cy={ex.y} r={3} className={`band-dot tone-${b.tone}`} />
                            <rect
                              x={ex.chip.left}
                              y={ex.chip.top}
                              width={ex.chip.w}
                              height={ex.chip.h}
                              rx={6}
                              className="point-chip"
                            />
                            <text x={ex.tx} y={ex.ty} className="point-label is-chip">
                              {ex.text}
                            </text>
                          </g>
                        ) : (
                          <g key={`${ex.kind}${ex.i}`}>
                            <circle
                              cx={ex.x}
                              cy={ex.y}
                              r={ex.global ? 3 : 2.2}
                              className={`band-dot tone-${b.tone}${ex.global ? '' : ' is-local'}`}
                            />
                            <text
                              x={ex.tx}
                              y={ex.ty}
                              textAnchor={ex.anchor}
                              className={`point-label${ex.global ? '' : ' is-local'}`}
                            >
                              {ex.text}
                            </text>
                          </g>
                        ),
                      )}
                    </>
                  )}

                  {/* 段间断轴：虚线 + 双斜线符号（中间的时段被压缩省略）；放大视图用独立面板分隔，不再画 */}
                  {!viewer && bi < BANDS.length - 1 && (
                    <g aria-hidden="true">
                      <line
                        x1={M.left}
                        x2={M.left + iw}
                        y1={b.base + gap / 2}
                        y2={b.base + gap / 2}
                        className="band-sep"
                      />
                      <path
                        d={`M ${M.left - 11} ${b.base + gap / 2 + 3.5} l 5 -7 M ${M.left - 6} ${b.base + gap / 2 + 3.5} l 5 -7`}
                        className="band-break"
                      />
                    </g>
                  )}
                </g>
              );
            })}

            {/* 今天的竖线（贯穿三段） */}
            <line x1={X(todayIdx)} x2={X(todayIdx)} y1={M.top + 2} y2={bottomBase} className="today-vline" />
            {bands.map((b) => {
              const v = days[todayIdx][b.field];
              if (v == null || !b.scale) return null;
              return (
                <g key={`today${b.field}`}>
                  <circle cx={X(todayIdx)} cy={Y(b, v)} r={8} className={`band-today-halo tone-${b.tone}`} />
                  <circle cx={X(todayIdx)} cy={Y(b, v)} r={4} className={`band-today-dot tone-${b.tone}`} />
                </g>
              );
            })}
            <text
              x={X(todayIdx)}
              y={M.top - (viewer ? 7 : 10)}
              textAnchor="middle"
              className="today-tag"
            >
              今天
            </text>

            {/* 横轴（共用日期） */}
            <line x1={M.left} x2={M.left + iw} y1={bottomBase} y2={bottomBase} className="axis-line" />
            {xTicks.map((i) => (
              <g key={`x${i}`}>
                <line
                  x1={X(i)}
                  x2={X(i)}
                  y1={bottomBase}
                  y2={bottomBase + (viewer ? 3 : 4)}
                  className="tick"
                />
                <text
                  x={X(i)}
                  y={bottomBase + (viewer ? 19 : 21)}
                  textAnchor={xAnchor(i)}
                  className={`axis-text x-label${days[i].isToday ? ' is-today' : ''}`}
                >
                  {xLabel(days[i])}
                </text>
              </g>
            ))}

            {/* 悬停：竖线贯穿三段 + 各段圆点 */}
            {hover != null && (
              <g pointerEvents="none">
                <line x1={X(hover)} x2={X(hover)} y1={bands[0].plotTop} y2={bottomBase} className="hover-vline" />
                {bands.map((b) => {
                  const v = hd[b.field];
                  if (v == null || !b.scale) return null;
                  return (
                    <circle
                      key={`hv${b.field}`}
                      cx={X(hover)}
                      cy={Y(b, v)}
                      r={4.5}
                      className={`band-hover-dot tone-${b.tone}`}
                    />
                  );
                })}
              </g>
            )}
          </svg>

          {hover != null && hd && (
            <div
              className="chart-tip"
              style={{
                left: `${(tipLeft / W) * 100}%`,
                top: `${(midNoonY / H) * 100}%`,
              }}
            >
              <div className="tip-date">
                {dateShort(hd)} {hd.weekday}
                {tagOf(hd)}
              </div>
              <div className="tip-row">
                <span>日出</span>
                <b>{hd.sunriseLocal != null ? fmtHM(hd.sunriseLocal) : '—'}</b>
              </div>
              <div className="tip-row">
                <span>真太阳正午</span>
                <b>{fmtHMS(hd.noonLocal)}</b>
              </div>
              <div className="tip-row">
                <span>较 12:00</span>
                <b>{deltaText(hd.noonLocal - 720)}</b>
              </div>
              <div className="tip-row">
                <span>日落</span>
                <b>{hd.sunsetLocal != null ? fmtHM(hd.sunsetLocal) : '—'}</b>
              </div>
              <div className="tip-row">
                <span>昼长</span>
                <b>{dayLengthText}</b>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default memo(SolarBandsChart);

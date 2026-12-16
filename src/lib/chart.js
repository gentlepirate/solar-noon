/**
 * SVG 图表用的小工具（纯函数）
 */

/**
 * 从候选「整齐步长」里挑一个，使刻度数不超过目标值。
 * @param {number} span 数据跨度
 * @param {number} target 期望的刻度段数
 * @param {number[]} candidates 候选步长（升序）
 */
export function niceStep(span, target, candidates = [1, 2, 5, 10, 15, 20, 30, 60, 120]) {
  const raw = span / target;
  for (const c of candidates) if (c >= raw) return c;
  return candidates[candidates.length - 1];
}

/**
 * 单调三次 Hermite 插值（Fritsch–Carlson）→ SVG path。
 * 曲线穿过所有点且不会在两点之间「过冲」。
 * @param {{x:number, y:number}[]} pts
 */
export function monotonePath(pts) {
  const n = pts.length;
  if (n === 0) return '';
  if (n === 1) return `M ${pts[0].x} ${pts[0].y}`;

  const dx = [];
  const slope = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1].x - pts[i].x;
    slope[i] = (pts[i + 1].y - pts[i].y) / dx[i];
  }
  const m = new Array(n);
  m[0] = slope[0];
  m[n - 1] = slope[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (slope[i - 1] * slope[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      m[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i]);
    }
  }

  let d = `M ${round(pts[0].x)} ${round(pts[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    const c1x = pts[i].x + h;
    const c1y = pts[i].y + m[i] * h;
    const c2x = pts[i + 1].x - h;
    const c2y = pts[i + 1].y - m[i + 1] * h;
    d += ` C ${round(c1x)} ${round(c1y)}, ${round(c2x)} ${round(c2y)}, ${round(pts[i + 1].x)} ${round(pts[i + 1].y)}`;
  }
  return d;
}

const round = (v) => Math.round(v * 100) / 100;

/**
 * 横轴刻度下标（适配任意窗口长度）：
 * - 候选刻度（preferred，例如「每月 1 日」）→ 否则每 7 天；总是包含首尾。
 * - 如果候选数量超过绘图区能容纳的上限（每标签至少约 50px）：
 *   1) 有 preferred 时先「按节奏抽稀」（例如每 2 个月一个，保留首尾与今天）；
 *   2) 不够或抽不出来时改为均匀精简（保留首尾与今天）。
 * @param {number} n 数据点数量
 * @param {number} plotWidth 绘图区宽度（CSS px，与 viewBox 单位一致）
 * @param {number|null} anchor 必须出现的下标（可选）
 * @param {number[]|null} preferred 主题刻度候选下标（可选，如每月 1 日）
 */
export function pickXTicks(n, plotWidth, anchor = null, preferred = null) {
  if (n <= 1) return [0];
  const last = n - 1;
  if (last === 1) return [0, last];
  const MIN_GAP = 50;
  const maxLabels = Math.max(2, Math.floor(plotWidth / MIN_GAP));
  const hasAnchor = anchor != null && anchor > 0 && anchor < last;
  const pxGap = (a, b) => (Math.abs(a - b) * plotWidth) / last;

  let theme;
  if (preferred && preferred.length) {
    theme = preferred.filter((i) => i >= 0 && i <= last);
  } else {
    theme = [];
    for (let i = 0; i < n; i += 7) theme.push(i);
  }
  theme = [...new Set([0, last, ...theme])].sort((a, b) => a - b);

  // 候选放得下：直接用；anchor 不在其中且离邻居够远时补上
  if (theme.length <= maxLabels) {
    if (!hasAnchor || theme.includes(anchor)) return theme;
    if (theme.every((i) => pxGap(i, anchor) >= 42)) {
      return [...theme, anchor].sort((a, b) => a - b);
    }
    return theme;
  }

  const count = Math.min(maxLabels, n);
  if (count <= 2) return [0, last];
  if (hasAnchor && count === 3) return [0, anchor, last];

  const must = hasAnchor ? [0, anchor, last] : [0, last];

  // 1) 主题刻度太多：按固定步长抽稀（每 k 个月 / 每 k 周），保留首尾与今天
  const pool = preferred && preferred.length ? preferred.filter((i) => i > 0 && i < last) : null;
  if (pool && pool.length) {
    const slots = count - must.length;
    if (slots > 0) {
      const stride = Math.ceil(pool.length / slots);
      const picked = pool.filter((_, k) => k % stride === 0);
      const out = [...must];
      for (const i of picked) {
        if (out.every((o) => pxGap(i, o) >= 34)) out.push(i);
      }
      // 抽稀后不能太稀（至少 4 个，或等于目标数）；否则退回均匀精简
      if (out.length <= count && out.length >= Math.min(count, 4)) return out.sort((a, b) => a - b);
    }
  }

  // 2) 均匀精简，保留首尾与 anchor
  const out = new Set(must);
  if (hasAnchor) {
    const extra = count - 3;
    const left = Math.round((extra * anchor) / last);
    const right = extra - left;
    for (let k = 1; k <= left; k++) out.add(Math.round((k * anchor) / (left + 1)));
    for (let k = 1; k <= right; k++) out.add(anchor + Math.round((k * (last - anchor)) / (right + 1)));
  } else {
    const extra = count - 2;
    for (let k = 1; k <= extra; k++) out.add(Math.round((k * last) / (extra + 1)));
  }
  return [...out].sort((a, b) => a - b);
}

/**
 * 在 pickXTicks 之后再做一次「按实际标签宽度」的碰撞过滤：
 * 比如窄屏 + 两年窗口，横轴标签是 26/12/16 这种 8 字符日期，固定 50px 间距不够。
 * 首尾与 keep 里的下标（今天）一定保留，其余按从左到右贪心保留；返回升序下标。
 * @param {number[]} ticks 升序下标
 * @param {(i:number)=>{left:number,right:number}} boxOf 下标 → 标签水平外框
 * @param {{gap?:number, keep?:number[]}} opts
 */
export function filterTickLabels(ticks, boxOf, { gap = 6, keep = [] } = {}) {
  if (ticks.length <= 2) return ticks;
  const must = new Set([ticks[0], ticks[ticks.length - 1], ...keep.filter((k) => ticks.includes(k))]);
  const kept = ticks.filter((i) => must.has(i)).map((i) => ({ i, ...boxOf(i) }));
  for (const i of ticks) {
    if (must.has(i)) continue;
    const box = { i, ...boxOf(i) };
    if (kept.every((k) => box.left - k.right >= gap || k.left - box.right >= gap)) kept.push(box);
  }
  return kept.map((k) => k.i).sort((a, b) => a - b);
}

/**
 * 找出一维序列（可含 null 空洞，例如极昼极夜期间的日出日落）里的局部极小 / 极大。
 * - 只看内部点（首尾不算局部极值；全局极值由调用方单独标）；
 * - 判定窗口为前后各 window 个点（日窗口里就是前后各 window 天），只在窗口内有值可比时才判；
 * - 严格极值：窗口内出现相等（平台）或更小 / 更大的值都不算极值，避免重复标注。
 * @param {(number|null)[]} values 按日期升序的数值
 * @param {{window?:number}} opts
 * @returns {{minima:number[], maxima:number[]}} 升序下标
 */
export function findLocalExtrema(values, { window = 30 } = {}) {
  const n = values.length;
  const minima = [];
  const maxima = [];
  for (let i = 1; i < n - 1; i++) {
    const v = values[i];
    if (v == null) continue;
    let hasLeft = false;
    let hasRight = false;
    let isMin = true;
    let isMax = true;
    let tie = false;
    const lo = Math.max(0, i - window);
    const hi = Math.min(n - 1, i + window);
    for (let k = lo; k <= hi; k++) {
      if (k === i) continue;
      const u = values[k];
      if (u == null) continue;
      if (k < i) hasLeft = true;
      else hasRight = true;
      if (u < v) isMin = false;
      if (u > v) isMax = false;
      if (u === v) tie = true;
      if (!isMin && !isMax) break;
    }
    if (!hasLeft || !hasRight) continue;
    if (isMin && !tie) minima.push(i);
    if (isMax && !tie) maxima.push(i);
  }
  return { minima, maxima };
}

/**
 * 大数据量画曲线时的抽稀采样下标：n > maxPoints 时按均匀步长取点，
 * 保留首尾与 keep 指定的下标（通常是今天），保证曲线端点和今天竖线处不断裂。
 * 返回 null 表示不需要抽稀（照常全量画）。
 * @param {number} n 数据点个数
 * @param {{maxPoints?:number, keep?:number}} opts
 * @returns {number[]|null} 升序且不重复的下标
 */
export function sampleIndices(n, { maxPoints = 800, keep = -1 } = {}) {
  if (n <= maxPoints || maxPoints < 2) return null;
  const stride = Math.ceil(n / maxPoints);
  const out = [];
  for (let i = 0; i < n; i += stride) out.push(i);
  if (out[out.length - 1] !== n - 1) out.push(n - 1);
  if (keep > 0 && keep < n - 1 && !out.includes(keep)) {
    const at = out.findIndex((i) => i > keep);
    out.splice(at < 0 ? out.length : at, 0, keep);
  }
  return out;
}

/** dates 中「每月 1 日」的下标；长窗口（≥120 天）把它作为横轴主题刻度 */
export function monthStartIndices(dates) {
  const out = [];
  for (let i = 0; i < dates.length; i++) if (dates[i].d === 1) out.push(i);
  return out;
}

/**
 * 给一维数据挑一个「整齐」的纵轴：返回对齐后的 yMin / yMax、步长 step 与刻度数组 ticks。
 * 合并图的三段（日出、正午、日落）各自传入自己的数据范围与精度。
 */
export function niceScale(minV, maxV, { pad = 0.9, target = 4.2, candidates = [1, 2, 5, 10, 15, 20, 30, 60] } = {}) {
  const step = niceStep(maxV - minV + pad * 2, target, candidates);
  const yMin = Math.floor((minV - pad) / step) * step;
  const yMax = Math.ceil((maxV + pad) / step) * step;
  const ticks = [];
  for (let v = yMin; v <= yMax + 1e-6; v += step) ticks.push(v);
  return { yMin, yMax, step, ticks };
}

/**
 * 多段数据共用同一把纵轴尺子：所有段跨度（yMax − yMin）与刻度步长完全相同，
 * 这样「同样的分钟数」在每段里对应同样的像素高度，可以直接比较起伏幅度。
 * 每段各自把自己数据居中放进窗口（上下至少留 pad/2 空白），起点对齐到 step 的整数倍。
 * @param {({min:number, max:number}|null)[]} ranges 每段数据范围；null 表示该段没有可比数据
 * @param {{padMin?:number, target?:number, candidates?:number[]}} opts
 * @returns {({yMin:number, yMax:number, step:number, ticks:number[]}|null)[]} 与输入同序
 */
export function commonBandScales(ranges, { padMin = 0.8, target = 2.9, candidates = [1, 2, 5, 10, 15, 20, 30, 60, 120] } = {}) {
  const out = ranges.map(() => null);
  const idx = [];
  let spread = 0;
  ranges.forEach((r, i) => {
    if (r && Number.isFinite(r.min) && Number.isFinite(r.max)) {
      idx.push(i);
      spread = Math.max(spread, r.max - r.min);
    }
  });
  if (!idx.length) return out;

  const pad = Math.max(padMin, spread * 0.04);
  const margin = pad * 0.5;
  const step = niceStep(spread + pad * 2, target, candidates);
  let nSteps = Math.max(1, Math.ceil((spread + pad * 2) / step));

  // 找最小跨度，使每段都能把数据居中放进一个起点为 step 整数倍的窗口（两头各留 ≥ margin）
  let span = nSteps * step;
  let picks = null;
  for (let tries = 0; tries < 4; tries += 1) {
    const cand = [];
    let fits = true;
    for (const i of idx) {
      const { min, max } = ranges[i];
      const lo = max + margin - span; // yMin 下界（保证顶部留白）
      const hi = min - margin; // yMin 上界（保证底部留白）
      const kLow = Math.ceil((lo - 1e-9) / step);
      const kHigh = Math.floor((hi + 1e-9) / step);
      if (kLow > kHigh) {
        fits = false;
        break;
      }
      const kMid = Math.round(((min + max) / 2 - span / 2) / step);
      cand.push([i, Math.min(kHigh, Math.max(kLow, kMid))]);
    }
    if (fits) {
      picks = cand;
      break;
    }
    nSteps += 1;
    span = nSteps * step;
  }
  if (!picks) {
    // 兜底：底部对齐（一定放得下，只是上下留白不居中）
    picks = idx.map((i) => [i, Math.floor((ranges[i].min - pad) / step)]);
  }

  for (const [i, k] of picks) {
    const yMin = k * step;
    const yMax = yMin + span;
    const ticks = [];
    for (let v = yMin; v <= yMax + 1e-6; v += step) ticks.push(v);
    out[i] = { yMin, yMax, step, ticks };
  }
  return out;
}

/**
 * 三段纵轴比例尺的两种模式：
 *  - 'unified'（默认）：三段共用同一把尺子（commonBandScales），跨度与步长相同；
 *  - 'individual'：每段按自己的数据范围单独取整（niceScale），旧版行为。
 * 参数 padMin / target 与 candidates 两种模式共用；null 段（极昼 / 极夜）原样返回 null。
 * @param {({min:number, max:number}|null)[]} ranges
 * @param {{mode?:'unified'|'individual', padMin?:number, target?:number, candidates?:number[]}} opts
 */
export function bandScales(ranges, { mode = 'unified', padMin = 0.8, target = 2.9, candidates = [1, 2, 5, 10, 15, 20, 30, 60, 120] } = {}) {
  if (mode !== 'individual') return commonBandScales(ranges, { padMin, target, candidates });
  return ranges.map((r) => {
    if (!r || !Number.isFinite(r.min) || !Number.isFinite(r.max)) return null;
    const pad = Math.max(padMin, (r.max - r.min) * 0.04);
    return niceScale(r.min, r.max, { pad, target, candidates });
  });
}

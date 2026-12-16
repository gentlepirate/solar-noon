import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { deltaText, durationWords, fmtHM, fmtHMS, signedDurationWords } from '../lib/format.js';
import { dateShort } from '../lib/time.js';

/** 固定行高（与 styles.css 里 tbody td 的 height 保持一致）：虚拟滚动按它换算滚动位置 */
const ROW_H = 46;
const OVERSCAN = 8;
/** 表格滚动容器高度（表头 + 7 行，与 styles.css 的 .table-scroll max-height 一致）；量不到时用它兜底 */
const BOX_H = 370;

function computeWin(scrollTop, height, total) {
  const start = Math.max(0, Math.floor(scrollTop / ROW_H) - OVERSCAN);
  const span = Math.ceil((height || BOX_H) / ROW_H) + OVERSCAN * 2;
  const end = Math.min(total, start + span);
  return { start, end };
}

/**
 * 03 逐日数据表：当前时间窗口（今天居中，行数 = 2N+1）按日期正序排列。
 * - 今天行高亮（accent 色条 + 徽标）
 * - 未来行颜色变浅，并带「未来」小标签（天文推算）
 * - 打开、切换范围或日期滚动时，自动把今天那一行滚到表格可视区靠上的位置
 * - 只渲染可视区附近的行（上下用占位行撑出高度）：十年窗口 3653 行也保持轻快
 */
function DataTable({ days }) {
  const scrollRef = useRef(null);
  const firstKey = `${days[0].y}-${days[0].m}-${days[0].d}`;
  const total = days.length;
  const todayIdx = Math.max(0, days.findIndex((d) => d.isToday));
  const [win, setWin] = useState(() => computeWin(Math.max(0, todayIdx * ROW_H - 100), BOX_H, total));
  const rafRef = useRef(0);

  // 表头高度与容器高度只量一次：拖动滑块时范围每帧都在变，effect 里再读几何会强制同步布局
  const headHRef = useRef(0);
  const boxHRef = useRef(0);
  useLayoutEffect(() => {
    const sc = scrollRef.current;
    if (!sc) return;
    const head = sc.querySelector('thead');
    headHRef.current = head ? head.getBoundingClientRect().height : 46;
    boxHRef.current = sc.clientHeight || BOX_H;
  }, []);

  // 切换范围 / 跨日：把今天行滚到可视区第 2 行（与行高对齐，避免上下各露半行），并同步渲染窗口
  useLayoutEffect(() => {
    const sc = scrollRef.current;
    if (!sc) return;
    const headH = headHRef.current || 46;
    const boxH = boxHRef.current || BOX_H;
    const maxS = Math.max(0, total * ROW_H + headH - boxH);
    const next = Math.min(Math.max(0, (todayIdx - 1) * ROW_H), maxS);
    sc.scrollTop = next;
    setWin(computeWin(next, boxH, total));
  }, [firstKey, todayIdx, total]);

  useEffect(
    () => () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  const handleScroll = () => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const sc = scrollRef.current;
      if (!sc) return;
      setWin(computeWin(sc.scrollTop, sc.clientHeight || 620, total));
    });
  };

  // 窗口天数骤减（十年 → 4 周）时，旧的渲染窗口可能越界：渲染前先夹回合法范围，effect 会再同步
  const renderStart = Math.max(0, Math.min(win.start, total - 1));
  const renderEnd = Math.min(total, Math.max(renderStart + 1, win.end));
  const rows = [];
  for (let i = renderStart; i < renderEnd; i++) {
    const d = days[i];
    if (!d) continue;
    const isToday = !!d.isToday;
    const isFuture = !!d.isFuture;
    const hasSun = d.sunriseLocal != null && d.sunsetLocal != null;
    const dayLength = hasSun
      ? durationWords(d.dayLength * 60, { withSeconds: false })
      : d.polar === 'day'
        ? '极昼'
        : d.polar === 'night'
          ? '极夜'
          : '—';
    const cls = [isToday ? 'is-today' : '', isFuture ? 'is-future' : '', i === total - 1 ? 'is-last' : '']
      .filter(Boolean)
      .join(' ') || undefined;
    rows.push(
      <tr key={`${d.y}-${d.m}-${d.d}`} className={cls}>
        <td>
          <span className="cell-date">
            <b>{dateShort(d)}</b>
            <span>{d.weekday}</span>
            {isToday && <em className="badge-today">今天</em>}
            {isFuture && <em className="badge-future">未来</em>}
          </span>
        </td>
        <td className="noon-cell">{fmtHMS(d.noonLocal)}</td>
        <td className="delta-cell">{deltaText(d.noonLocal - 720)}</td>
        <td>{signedDurationWords(d.eqTime)}</td>
        <td>{hasSun ? fmtHM(d.sunriseLocal) : '—'}</td>
        <td>{hasSun ? fmtHM(d.sunsetLocal) : '—'}</td>
        <td>{dayLength}</td>
      </tr>,
    );
  }

  return (
    <div className="card table-card">
      <p className="table-hint">左右滑动看全部列 · 上下滑动看完整 {total} 天</p>
      <div
        className="table-scroll"
        ref={scrollRef}
        onScroll={handleScroll}
        tabIndex={0}
        role="region"
        aria-label={`逐日数据表，共 ${total} 天，可上下滚动`}
      >
        <table>
          <thead>
            <tr>
              <th scope="col">日期</th>
              <th scope="col">真太阳正午</th>
              <th scope="col">较 12:00</th>
              <th scope="col">均时差</th>
              <th scope="col">日出</th>
              <th scope="col">日落</th>
              <th scope="col">昼长</th>
            </tr>
          </thead>
          <tbody>
            {renderStart > 0 && (
              <tr className="row-spacer" aria-hidden="true" style={{ height: renderStart * ROW_H }}>
                <td colSpan={7} />
              </tr>
            )}
            {rows}
            {renderEnd < total && (
              <tr className="row-spacer" aria-hidden="true" style={{ height: (total - renderEnd) * ROW_H }}>
                <td colSpan={7} />
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default memo(DataTable);

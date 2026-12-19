import { memo, useEffect, useRef, useState } from 'react';
import {
  MAX_SIDE_DAYS,
  MIN_SIDE_DAYS,
  RANGE_PRESETS,
  SLIDER_MAX,
  daysToSlider,
  sliderToDays,
} from '../lib/range.js';
import Fold from './Fold.jsx';

/**
 * 时间范围控件（走势图与逐日数据各用一份，互相独立）：
 * - 收起时只有一行摘要：时间范围 · 今天居中 · 前后各 N 天 · 共 M 天 · 调整；
 * - 展开后：14 个预设按钮（3 天 … 5 年，今天居中）+ 对数滑块（前后 3 天 ↔ 1826 天）。
 * 拖动时先动本地位置（rAF 节流）再回调 onSideDaysChange(n)；
 * onDragChange(true / false) 在开始拖动与停手 160ms 后触发（走势图用它切到抽稀路径）。
 */
function RangeBar({ sideDays, presetId, onPresetChange, onSideDaysChange, onDragChange, label = '时间范围', groupLabel }) {
  const [pos, setPos] = useState(() => daysToSlider(sideDays));
  const sideRef = useRef(sideDays);
  sideRef.current = sideDays;
  const rafRef = useRef(0);
  const stopRef = useRef(0);
  const draggingRef = useRef(false);

  // 点预设（sideDays 从外部变化）时把滑块同步过去；拖动中的本地位置不动
  useEffect(() => {
    if (sliderToDays(pos) !== sideDays) setPos(daysToSlider(sideDays));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sideDays]);

  useEffect(
    () => () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (stopRef.current) clearTimeout(stopRef.current);
    },
    [],
  );

  const handleSlider = (value) => {
    setPos(value);
    if (!draggingRef.current) {
      draggingRef.current = true;
      onDragChange?.(true);
    }
    if (stopRef.current) clearTimeout(stopRef.current);
    stopRef.current = setTimeout(() => {
      stopRef.current = 0;
      draggingRef.current = false;
      onDragChange?.(false);
    }, 160);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const d = sliderToDays(value);
      if (d !== sideRef.current) onSideDaysChange(d);
    });
  };

  const total = sideDays * 2 + 1;
  const group = groupLabel || label + '（今天居中）';
  const summary = (
    <>
      <span className="range-label">{label}</span>
      <span className="range-meta">
        <span className="range-meta-lead">今天居中 · </span>
        前后各 {sideDays} 天 · 共 {total} 天
      </span>
    </>
  );
  return (
    <div className="range-bar" role="group" aria-label={group}>
      <Fold className="range-fold" summary={summary} hint>
        <div className="range-row">
          <div className="range-btns">
            {RANGE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={'range-btn' + (p.before === sideDays && presetId === p.id ? ' is-on' : '')}
                aria-pressed={presetId === p.id}
                title={'前后各 ' + p.before + ' 天，共 ' + (p.before + p.after + 1) + ' 天'}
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
            aria-label={group + '：对数滑块（前后 ' + MIN_SIDE_DAYS + ' 天到 ' + MAX_SIDE_DAYS + ' 天）'}
            aria-valuetext={'前后各 ' + sideDays + ' 天，共 ' + total + ' 天'}
            title="对数刻度滑块：小范围更好调；最长前后各 5 年，共 3653 天（约十年）"
          />
          <span className="range-end">前后 5 年</span>
        </div>
      </Fold>
    </div>
  );
}

export default memo(RangeBar);

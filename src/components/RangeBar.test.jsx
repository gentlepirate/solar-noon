// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import RangeBar from './RangeBar.jsx';
import { RANGE_PRESETS, SLIDER_MAX, daysToSlider, sliderToDays } from '../lib/range.js';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('RangeBar · 时间范围控件（走势图 / 逐日数据各自一份）', () => {
  const open = (container) => fireEvent.click(container.querySelector('.fold-btn'));

  const baseProps = (over = {}) => ({
    sideDays: 28,
    presetId: '4w',
    onPresetChange: vi.fn(),
    onSideDaysChange: vi.fn(),
    ...over,
  });

  it('默认收起：只有一行摘要（前后各 N 天 · 共 M 天），展开后才有 14 个预设按钮', () => {
    const { container } = render(<RangeBar {...baseProps()} />);
    const toggle = container.querySelector('.fold-btn');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(container.querySelector('.range-meta')).toHaveTextContent('今天居中 · 前后各 28 天 · 共 57 天');
    expect(container.querySelectorAll('.range-btn')).toHaveLength(0);
    expect(container.querySelector('.range-slider')).toBeNull();
    open(container);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(container.querySelectorAll('.range-btn')).toHaveLength(RANGE_PRESETS.length);
    expect(container.querySelector('.range-slider')).toBeTruthy();
    open(container);
    expect(container.querySelectorAll('.range-btn')).toHaveLength(0);
  });

  it('14 个预设按钮（3 天 … 5 年），当前档 aria-pressed + is-on，点击回调 onPresetChange', () => {
    const onPresetChange = vi.fn();
    const { container } = render(<RangeBar {...baseProps({ onPresetChange })} />);
    open(container);
    const btns = [...container.querySelectorAll('.range-btn')];
    expect(btns.map((b) => b.textContent)).toEqual(RANGE_PRESETS.map((p) => p.label));
    const on = container.querySelector('.range-btn.is-on');
    expect(on).toHaveTextContent('4 周');
    expect(on).toHaveAttribute('aria-pressed', 'true');
    expect(btns.filter((b) => b.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
    fireEvent.click(btns[0]);
    expect(onPresetChange).toHaveBeenCalledWith('3d');
  });

  it('自定义天数（presetId=null）时没有按钮高亮，说明文案与滑块 aria-valuetext 同步', () => {
    const { container } = render(<RangeBar {...baseProps({ sideDays: 35, presetId: null })} />);
    open(container);
    expect(container.querySelectorAll('.range-btn.is-on')).toHaveLength(0);
    const slider = container.querySelector('.range-slider');
    expect(slider).toHaveAttribute('min', '0');
    expect(slider).toHaveAttribute('max', String(SLIDER_MAX));
    expect(slider).toHaveAttribute('aria-valuetext', '前后各 35 天，共 71 天');
    expect(container.querySelector('.range-meta')).toHaveTextContent('今天居中 · 前后各 35 天 · 共 71 天');
  });

  it('滑块是对数映射：拖到两端分别等于最小 / 最大天数，并发 onDragChange(true→false)', () => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', (cb) => {
      cb(0);
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const onDragChange = vi.fn();
    const onSideDaysChange = vi.fn();
    const { container, rerender } = render(<RangeBar {...baseProps({ onDragChange, onSideDaysChange })} />);
    open(container);
    const slider = container.querySelector('.range-slider');
    expect(Number(slider.value)).toBe(daysToSlider(28));

    // 拖到最右端 → 1826 天（5 年）
    fireEvent.change(slider, { target: { value: String(SLIDER_MAX) } });
    expect(onDragChange).toHaveBeenCalledWith(true);
    expect(onSideDaysChange).toHaveBeenLastCalledWith(1826);
    expect(onDragChange).not.toHaveBeenCalledWith(false);
    vi.advanceTimersByTime(200);
    expect(onDragChange).toHaveBeenLastCalledWith(false);

    // 拖到最左端 → 3 天
    fireEvent.change(slider, { target: { value: '0' } });
    expect(onSideDaysChange).toHaveBeenLastCalledWith(3);

    // 中间值落在 3…1826 之间
    fireEvent.change(slider, { target: { value: '5000' } });
    expect(onSideDaysChange).toHaveBeenLastCalledWith(sliderToDays(5000));

    // 外部切换档位 → 滑块位置同步
    rerender(<RangeBar {...baseProps({ sideDays: 7, presetId: '1w', onDragChange, onSideDaysChange })} />);
    expect(Number(slider.value)).toBe(daysToSlider(7));
  });

  it('groupLabel 透传到 role=group 与滑块 aria-label', () => {
    const { container } = render(<RangeBar {...baseProps({ label: '时间范围', groupLabel: '逐日数据的时间范围（今天居中）' })} />);
    open(container);
    expect(container.querySelector('.range-bar')).toHaveAttribute('aria-label', '逐日数据的时间范围（今天居中）');
    expect(container.querySelector('.range-slider').getAttribute('aria-label')).toContain('逐日数据的时间范围（今天居中）');
  });
});

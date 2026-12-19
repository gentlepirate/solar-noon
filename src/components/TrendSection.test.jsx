// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const mockHook = vi.hoisted(() => ({ width: 900, bodyW: 820, bodyH: 338 }));
vi.mock('../lib/useElementWidth.js', () => ({
  useElementWidth: () => [() => {}, mockHook.width],
  useElementSize: () => [() => {}, mockHook.bodyW, mockHook.bodyH],
}));

import TrendSection from './TrendSection.jsx';
import { makeDays, installMatchMedia } from '../test/helpers.js';

const days = makeDays(57);

function setViewport(w, h) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: w });
  Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: h });
}

let mm;
let fullscreenEl = null;
let lockImpl;

beforeEach(() => {
  localStorage.clear();
  mockHook.width = 900;
  mockHook.bodyW = 820;
  mockHook.bodyH = 338;
  setViewport(390, 844);
  mm = installMatchMedia({ '(pointer: coarse)': true });
  fullscreenEl = null;
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreenEl });
  document.documentElement.requestFullscreen = vi.fn(() => Promise.resolve());
  document.exitFullscreen = vi.fn(() => Promise.resolve());
  lockImpl = vi.fn(() => Promise.reject(new Error('not allowed')));
  Object.defineProperty(window.screen, 'orientation', { configurable: true, value: { lock: lockImpl } });
  vi.spyOn(window.history, 'pushState').mockImplementation(() => {});
  vi.spyOn(window.history, 'back').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  mm.restore();
});

function renderTrend(props = {}) {
  const onScaleModeChange = vi.fn();
  const onPresetChange = vi.fn();
  const onSideDaysChange = vi.fn();
  const utils = render(
    <TrendSection
      days={days}
      sideDays={28}
      presetId="4w"
      onPresetChange={onPresetChange}
      onSideDaysChange={onSideDaysChange}
      scaleMode={props.scaleMode || 'individual'}
      onScaleModeChange={onScaleModeChange}
      {...props}
    />,
  );
  return { ...utils, onScaleModeChange, onPresetChange, onSideDaysChange };
}

const openZoom = () => fireEvent.click(screen.getByRole('button', { name: '横屏放大查看走势图' }));

describe('TrendSection · 标题、比例尺切换与范围控件', () => {
  it('默认「各自放大」在前；切换按钮回调与 meta / aria-label 同步', () => {
    const { container, onScaleModeChange } = renderTrend();
    const segBtns = [...container.querySelectorAll('.scale-seg .scale-btn')].map((b) => b.textContent);
    expect(segBtns).toEqual(['各自放大', '同比例尺']);
    expect(screen.getByRole('button', { name: '各自放大' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '同比例尺' })).toHaveAttribute('aria-pressed', 'false');
    expect(container.querySelector('.sec-meta')).toHaveTextContent('纵轴：三段各自放大 · 横轴：日期');
    expect(container.querySelector('svg.chart-svg').getAttribute('aria-label')).toContain('每段各自放大');

    fireEvent.click(screen.getByRole('button', { name: '同比例尺' }));
    expect(onScaleModeChange).toHaveBeenCalledWith('unified');

    fireEvent.click(screen.getByRole('button', { name: '各自放大' }));
    expect(onScaleModeChange).toHaveBeenCalledWith('individual');
  });

  it('scaleMode=unified 时 meta 与图表 aria-label 都切到同比例尺', () => {
    const { container } = renderTrend({ scaleMode: 'unified' });
    expect(container.querySelector('.sec-meta')).toHaveTextContent('纵轴：三段同比例尺 · 横轴：日期');
    expect(container.querySelector('svg.chart-svg').getAttribute('aria-label')).toContain('共用同一把比例尺');
    expect(screen.getByRole('button', { name: '同比例尺' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('范围控件：默认收起只有摘要行，展开后 14 个预设按钮，当前档高亮，点击回调 onPresetChange', () => {
    const { container, onPresetChange } = renderTrend();
    expect(container.querySelectorAll('.range-btns .range-btn')).toHaveLength(0);
    expect(container.querySelector('.range-meta')).toHaveTextContent('前后各 28 天 · 共 57 天');
    fireEvent.click(container.querySelector('.range-fold .fold-btn'));
    const btns = [...container.querySelectorAll('.range-btns .range-btn')];
    expect(btns).toHaveLength(14);
    expect(btns[0]).toHaveTextContent('3 天');
    expect(btns[13]).toHaveTextContent('5 年');
    expect(container.querySelector('.range-btn.is-on')).toHaveTextContent('4 周');
    fireEvent.click(btns[0]);
    expect(onPresetChange).toHaveBeenCalledWith('3d');
  });
});

describe('TrendSection · 放大视图开关与横屏兜底', () => {
  it('点「放大」挂载 dialog、压历史记录、锁住页面滚动；独立窗口里不请求全屏', async () => {
    mm.set('(display-mode: standalone)', true);
    const { container } = renderTrend();
    expect(screen.queryByRole('dialog')).toBeNull();
    openZoom();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    expect(document.body.style.overflow).toBe('hidden');
    expect(window.history.pushState).toHaveBeenCalledWith({ solarNoonZoom: true }, '');
    // 独立窗口（PWA）不调 requestFullscreen：调用会被拒并导致浮层被 fullscreenchange 秒关
    expect(document.documentElement.requestFullscreen).not.toHaveBeenCalled();
    expect(lockImpl).toHaveBeenCalledWith('landscape');
    await waitFor(() => expect(container.querySelector('.chart-zoom').classList.contains('is-rotated')).toBe(true));
    const overlay = container.querySelector('.chart-zoom');
    expect(overlay.style.width).toBe('844px');
    expect(overlay.style.height).toBe('390px');
    expect(overlay.style.transform).toBe('translateX(390px) rotate(90deg)');
  });

  it('普通网页里会请求全屏；未真正进入全屏时到来的 fullscreenchange 不会把浮层关掉', async () => {
    mm.set('(display-mode: standalone)', false);
    mm.set('(pointer: coarse)', false);
    const { container } = renderTrend();
    openZoom();
    expect(document.documentElement.requestFullscreen).toHaveBeenCalledTimes(1);
    // 模拟 requestFullscreen resolve 但 fullscreenElement 仍为空
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await act(async () => {
      document.dispatchEvent(new Event('fullscreenchange'));
    });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(container.querySelector('.chart-zoom')).toBeTruthy();
  });

  it('确实进入过全屏后退出全屏会关闭浮层（并弹掉自己压入的历史记录）', async () => {
    mm.set('(display-mode: standalone)', false);
    mm.set('(pointer: coarse)', false);
    document.documentElement.requestFullscreen = vi.fn(() => {
      fullscreenEl = document.documentElement;
      return Promise.resolve();
    });
    renderTrend();
    openZoom();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await act(async () => {
      fullscreenEl = null;
      document.dispatchEvent(new Event('fullscreenchange'));
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(window.history.back).toHaveBeenCalledTimes(1);
  });

  it('✕ 关闭：卸载 dialog、恢复滚动、history.back 只调一次', () => {
    const { container } = renderTrend();
    openZoom();
    fireEvent.click(screen.getByRole('button', { name: '关闭放大视图' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.style.overflow).not.toBe('hidden');
    expect(window.history.back).toHaveBeenCalledTimes(1);
    expect(container.querySelector('.chart-zoom')).toBeNull();
  });

  it('Esc 关闭', () => {
    renderTrend();
    openZoom();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(window.history.back).toHaveBeenCalledTimes(1);
  });

  it('系统返回（popstate）只关浮层，不再重复 history.back', () => {
    renderTrend();
    openZoom();
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(window.history.back).not.toHaveBeenCalled();
  });

  it('锁横屏成功时不做 CSS 旋转；把手机物理转成横屏后旋转自动取消', async () => {
    lockImpl = vi.fn(() => Promise.resolve());
    Object.defineProperty(window.screen, 'orientation', { configurable: true, value: { lock: lockImpl } });
    mm.set('(pointer: coarse)', true);
    const { container } = renderTrend();
    openZoom();
    await act(async () => {
      await Promise.resolve();
    });
    expect(container.querySelector('.chart-zoom').classList.contains('is-rotated')).toBe(false);

    // 换成独立窗口 + 锁横屏失败 → 竖屏时旋转
    cleanup();
    mm.set('(display-mode: standalone)', true);
    lockImpl = vi.fn(() => Promise.reject(new Error('no')));
    Object.defineProperty(window.screen, 'orientation', { configurable: true, value: { lock: lockImpl } });
    const { container: c2 } = renderTrend();
    fireEvent.click(screen.getByRole('button', { name: '横屏放大查看走势图' }));
    await waitFor(() => expect(c2.querySelector('.chart-zoom').classList.contains('is-rotated')).toBe(true));

    // 物理横屏：视口变 844×390，旋转自动取消
    await act(async () => {
      setViewport(844, 390);
      window.dispatchEvent(new Event('resize'));
    });
    expect(c2.querySelector('.chart-zoom').classList.contains('is-rotated')).toBe(false);
    expect(c2.querySelector('.chart-zoom').style.transform).toBe('');
  });

  it('放大的图表渲染 viewer 版式：三张圆角面板 + 段名 + 胶囊极值，不是普通图', async () => {
    const { container } = renderTrend();
    openZoom();
    await waitFor(() => expect(container.querySelector('.chart-zoom .band-panel')).toBeTruthy());
    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelectorAll('.band-panel')).toHaveLength(3);
    expect([...dialog.querySelectorAll('.band-name')].map((n) => n.textContent)).toEqual(['日出', '真太阳正午', '日落']);
    expect(dialog.querySelectorAll('.point-chip').length).toBe(6);
    expect(dialog.querySelectorAll('.band-sep')).toHaveLength(0);
    // 普通视图仍在背景里（未受影响）
    expect(container.querySelectorAll('.trend-card .band-panel')).toHaveLength(0);
  });
});

describe('TrendSection · 放大视图提示（只提示一次）', () => {
  it('横屏第一次进入显示「点右上角 ✕ 退出」，4.5 秒后消失并记住；重开不再出现', async () => {
    vi.useFakeTimers();
    const { container } = renderTrend();
    openZoom();
    const hint = () => container.querySelector('.chart-zoom-hint').textContent;
    await act(async () => {
      await Promise.resolve();
    });
    expect(hint()).toBe('点右上角 ✕ 退出');
    expect(localStorage.getItem('solar-noon-zoom-hint-v1')).toBe('1');
    await act(async () => {
      vi.advanceTimersByTime(4600);
    });
    expect(hint()).toBe('');
    // 关闭再打开：同一会话内不再提示
    fireEvent.click(screen.getByRole('button', { name: '关闭放大视图' }));
    openZoom();
    await act(async () => {
      await Promise.resolve();
    });
    expect(hint()).toBe('');
  });

  it('竖屏（未横屏排版）显示「横过来看更宽」', async () => {
    mockHook.bodyW = 370;
    mockHook.bodyH = 700;
    mm.set('(pointer: coarse)', false);
    const { container } = renderTrend();
    openZoom();
    await waitFor(() => expect(container.querySelector('.chart-zoom-hint')).toBeTruthy());
    expect(container.querySelector('.chart-zoom-hint').textContent).toBe('横过来看更宽');
  });

  it('标题行是单行：标题、比例尺切换、提示、✕ 都在同一行（结构顺序固定）', () => {
    renderTrend();
    openZoom();
    const head = document.querySelector('.chart-zoom-head');
    expect([...head.children].map((el) => el.className)).toEqual([
      'chart-zoom-title',
      'scale-seg',
      'chart-zoom-hint',
      'chart-zoom-close',
    ]);
    expect(window.getComputedStyle(head).flexWrap).toBe('nowrap');
  });
});

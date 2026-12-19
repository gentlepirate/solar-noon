// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const mockHook = vi.hoisted(() => ({ width: 900, bodyW: 820, bodyH: 338 }));
vi.mock('./lib/useElementWidth.js', () => ({
  useElementWidth: () => [() => {}, mockHook.width],
  useElementSize: () => [() => {}, mockHook.bodyW, mockHook.bodyH],
}));

import App from './App.jsx';
import { installMatchMedia } from './test/helpers.js';
import { geoStatusText, SRC_LABEL } from './lib/geoStatus.js';
import { CITIES } from './lib/cities.js';
import { fmtHMS } from './lib/format.js';

let mm;
let geo;

beforeEach(() => {
  localStorage.clear();
  mm = installMatchMedia();
  mockHook.width = 900;
  mockHook.bodyW = 820;
  mockHook.bodyH = 338;
  geo = { getCurrentPosition: vi.fn() };
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: geo });
  globalThis.fetch = vi.fn(() => Promise.reject(new Error('offline')));
});

afterEach(() => {
  cleanup();
  mm.restore();
});

const seedManualCity = (name = '沈阳') => localStorage.setItem('solar-noon-city-v1', name);

function mockFetchJson(data) {
  globalThis.fetch = vi.fn(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(data) }));
  return globalThis.fetch;
}
const IPWHO_WULUMUQI = {
  success: true,
  latitude: 43.825,
  longitude: 87.616,
  city: '乌鲁木齐',
  timezone: { id: 'Asia/Shanghai' },
};

const noonMinutes = (container) => {
  const [h, m, s] = container.querySelector('.hero-time').textContent.split(':').map(Number);
  return h * 60 + m + s / 60;
};

describe('App · 页面集成（手动城市，离线可算）', () => {
  it('首屏渲染：大号时刻、地点栏、合并图、逐日表；有手动城市时不自动定位也不联网', () => {
    seedManualCity();
    const { container } = render(<App />);
    expect(container.querySelector('.hero-time').textContent).toMatch(/^\d{2}:\d{2}:\d{2}$/);
    expect(container.querySelector('.locbar-name strong')).toHaveTextContent('沈阳');
    expect(container.querySelector('.src-badge')).toHaveTextContent(SRC_LABEL.manual);
    // 两个区块各自一组时间范围控件
    expect(container.querySelectorAll('.range-bar')).toHaveLength(2);
    // 合并图（唯一一张图）+ 放大入口
    expect(container.querySelectorAll('#trend .chart-svg')).toHaveLength(1);
    expect(screen.getByRole('button', { name: '横屏放大查看走势图' })).toBeTruthy();
    // 表格默认 4 周 = 57 天
    expect(container.querySelector('.table-scroll').getAttribute('aria-label')).toContain('共 57 天');
    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();
  });

  it('切换城市为乌鲁木齐后正午约 14 点（比沈阳晚约 2 小时 20 分），并记住选择', () => {
    seedManualCity();
    const { container, unmount } = render(<App />);
    const before = noonMinutes(container);
    fireEvent.change(screen.getByRole('combobox', { name: '切换城市' }), { target: { value: '乌鲁木齐' } });
    const after = noonMinutes(container);
    expect(after).toBeGreaterThan(13 * 60 + 50);
    expect(after).toBeLessThan(14 * 60 + 30);
    expect(before).toBeGreaterThan(11 * 60 + 40);
    expect(before).toBeLessThan(12 * 60 + 5);
    expect(localStorage.getItem('solar-noon-city-v1')).toBe('乌鲁木齐');
    expect(container.querySelector('.locbar-name strong')).toHaveTextContent('乌鲁木齐');
    unmount();
    const { container: c2 } = render(<App />);
    expect(c2.querySelector('.locbar-name strong')).toHaveTextContent('乌鲁木齐');
  });
});

describe('App · 主题三档：跟随系统（默认）/ 白天 / 黑夜', () => {
  it('默认跟随系统：系统深色 → data-theme=dark；系统浅色 → light；不写 localStorage', () => {
    seedManualCity();
    mm.set('(prefers-color-scheme: dark)', true);
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('solar-noon-theme-v2')).toBeNull();
    expect(screen.getByRole('button', { name: '跟随系统' })).toHaveAttribute('aria-pressed', 'true');
    cleanup();
    mm.set('(prefers-color-scheme: dark)', false);
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('solar-noon-theme-v2')).toBeNull();
  });

  it('跟随系统时，系统深浅色变化实时跟随', () => {
    seedManualCity();
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe('light');
    act(() => mm.set('(prefers-color-scheme: dark)', true));
    expect(document.documentElement.dataset.theme).toBe('dark');
    act(() => mm.set('(prefers-color-scheme: dark)', false));
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('点「黑夜」/「白天」：写入 v2 并固定，刷新后保持，不再被系统覆盖', () => {
    seedManualCity();
    const { unmount } = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '黑夜' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('solar-noon-theme-v2')).toBe('dark');
    expect(screen.getByRole('button', { name: '黑夜' })).toHaveAttribute('aria-pressed', 'true');
    // 手动选过之后系统变化不再覆盖
    act(() => mm.set('(prefers-color-scheme: dark)', false));
    expect(document.documentElement.dataset.theme).toBe('dark');
    unmount();
    // 新会话：系统是浅色，但存了 dark → 仍用 dark
    mm.set('(prefers-color-scheme: dark)', false);
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(screen.getByRole('button', { name: '黑夜' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: '白天' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('solar-noon-theme-v2')).toBe('light');
    expect(screen.getByRole('button', { name: '白天' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('点「跟随系统」：删掉 v2，立刻回到跟随系统并继续随系统变化', () => {
    seedManualCity();
    mm.set('(prefers-color-scheme: dark)', true);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '白天' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('solar-noon-theme-v2')).toBe('light');
    // 系统此时是深色，切回跟随系统 → 立刻变深色
    fireEvent.click(screen.getByRole('button', { name: '跟随系统' }));
    expect(localStorage.getItem('solar-noon-theme-v2')).toBeNull();
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(screen.getByRole('button', { name: '跟随系统' })).toHaveAttribute('aria-pressed', 'true');
    act(() => mm.set('(prefers-color-scheme: dark)', false));
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});

describe('App · 走势图与逐日数据的时间范围各自独立', () => {
  it('切换走势图档位不影响表格；切换表格档位不影响走势图；各自记住', () => {
    seedManualCity();
    const { container, unmount } = render(<App />);
    const trend = container.querySelector('#trend');
    const table = container.querySelector('#table');
    // 两套时间范围默认收起，摘要行仍可见
    expect(trend.querySelectorAll('.range-btn')).toHaveLength(0);
    expect(within(trend).getByText(/前后各 28 天 · 共 57 天/)).toBeTruthy();
    fireEvent.click(trend.querySelector('.range-fold .fold-btn'));
    fireEvent.click(table.querySelector('.range-fold .fold-btn'));

    fireEvent.click(within(trend).getByRole('button', { name: '3 天' }));
    expect(within(trend).getByText(/前后各 3 天 · 共 7 天/)).toBeTruthy();
    expect(localStorage.getItem('solar-noon-range-v1')).toBe('3d');
    expect(within(table).getByText(/前后各 28 天 · 共 57 天/)).toBeTruthy();
    expect(localStorage.getItem('solar-noon-table-range-v1')).toBeNull();

    fireEvent.click(within(table).getByRole('button', { name: '1 周' }));
    expect(within(table).getByText(/前后各 7 天 · 共 15 天/)).toBeTruthy();
    expect(localStorage.getItem('solar-noon-table-range-v1')).toBe('1w');
    expect(table.querySelector('.table-scroll').getAttribute('aria-label')).toContain('共 15 天');
    expect(within(trend).getByText(/前后各 3 天 · 共 7 天/)).toBeTruthy();
    expect(trend.querySelector('svg.chart-svg')).toBeTruthy();

    // 刷新（重新挂载）后两套范围各自恢复
    unmount();
    const { container: c2 } = render(<App />);
    expect(within(c2.querySelector('#trend')).getByText(/前后各 3 天 · 共 7 天/)).toBeTruthy();
    expect(within(c2.querySelector('#table')).getByText(/前后各 7 天 · 共 15 天/)).toBeTruthy();
  });

  it('纵轴比例尺切换会记住；默认「各自放大」', () => {
    seedManualCity();
    const { container, unmount } = render(<App />);
    const trend = container.querySelector('#trend');
    expect(trend.querySelector('svg.chart-svg').getAttribute('aria-label')).toContain('每段各自放大');
    fireEvent.click(within(trend).getByRole('button', { name: '同比例尺' }));
    expect(trend.querySelector('svg.chart-svg').getAttribute('aria-label')).toContain('共用同一把比例尺');
    expect(localStorage.getItem('solar-noon-band-scale-v1')).toBe('unified');
    expect(trend.querySelector('.sec-meta')).toHaveTextContent('纵轴：三段同比例尺');
    unmount();
    const { container: c2 } = render(<App />);
    expect(c2.querySelector('#trend svg.chart-svg').getAttribute('aria-label')).toContain('共用同一把比例尺');
  });
});

describe('App · 定位策略（PC 一律 IP；手机浏览器定位优先，失败再 IP；手动城市不被覆盖）', () => {
  it('PC：走 IP 推测（不调浏览器定位），成功后有缓存、刷新不再联网', async () => {
    mockFetchJson(IPWHO_WULUMUQI);
    const { container, unmount } = render(<App />);
    await waitFor(() => expect(container.querySelector('.src-badge')).toHaveTextContent(SRC_LABEL.ip));
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();
    expect(globalThis.fetch).toHaveBeenCalledWith('https://ipwho.is/?lang=zh-CN', expect.anything());
    expect(container.querySelector('.locbar-name strong')).toHaveTextContent('乌鲁木齐');
    expect(container.querySelector('.locbar-status')).toBeNull();
    expect(container.querySelector('.locbar-caveat').textContent).toContain('城市级，可能不准');
    expect(localStorage.getItem('solar-noon-loc-v1')).toBeTruthy();
    unmount();

    // 7 天定位缓存命中：不再联网
    globalThis.fetch.mockClear();
    const { container: c2 } = render(<App />);
    await waitFor(() => expect(c2.querySelector('.src-badge')).toHaveTextContent(SRC_LABEL.ip));
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('PC：IP 也失败 → 回退默认沈阳 +「PC 版按 IP 推测也未成功」文案', async () => {
    const { container } = render(<App />);
    const loc = { source: 'default' };
    await waitFor(() =>
      expect(container.querySelector('.locbar-status')).toHaveTextContent(geoStatusText(loc, 'pc-failed').text),
    );
    expect(container.querySelector('.locbar-name strong')).toHaveTextContent('沈阳');
    expect(container.querySelector('.src-badge')).toHaveTextContent(SRC_LABEL.default);
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();
  });

  it('手机：浏览器定位成功 → 浏览器定位徽标，不请求 IP', async () => {
    mm.set('(hover: hover) and (pointer: fine)', false);
    mm.set('(pointer: coarse)', true);
    geo.getCurrentPosition = vi.fn((ok) => ok({ coords: { latitude: 39.9042, longitude: 116.4074 } }));
    const { container } = render(<App />);
    await waitFor(() => expect(container.querySelector('.src-badge')).toHaveTextContent(SRC_LABEL.geo));
    expect(container.querySelector('.locbar-name strong')).toHaveTextContent('北京');
    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(geo.getCurrentPosition).toHaveBeenCalledTimes(1);
    const opts = geo.getCurrentPosition.mock.calls[0][2];
    expect(opts).toMatchObject({ timeout: 9000, maximumAge: 600000 });
  });

  it('手机：浏览器定位被拒 → IP 兜底（文案「浏览器定位不可用，按 IP 推测…」）', async () => {
    mm.set('(hover: hover) and (pointer: fine)', false);
    mm.set('(pointer: coarse)', true);
    mockFetchJson({ ...IPWHO_WULUMUQI, latitude: 31.2304, longitude: 121.4737, city: '上海' });
    geo.getCurrentPosition = vi.fn((_ok, fail) => fail({ code: 1 }));
    const { container } = render(<App />);
    await waitFor(() => expect(container.querySelector('.src-badge')).toHaveTextContent(SRC_LABEL.ip));
    expect(container.querySelector('.locbar-name strong')).toHaveTextContent('上海');
    expect(container.querySelector('.locbar-status')).toBeNull();
    expect(container.querySelector('.locbar-caveat').textContent).toContain('城市级，可能不准');
  });

  it('手机：浏览器定位被拒且 IP 也失败 → 默认沈阳 + failed 文案', async () => {
    mm.set('(hover: hover) and (pointer: fine)', false);
    mm.set('(pointer: coarse)', true);
    geo.getCurrentPosition = vi.fn((_ok, fail) => fail({ code: 2 }));
    const { container } = render(<App />);
    await waitFor(() =>
      expect(container.querySelector('.locbar-status')).toHaveTextContent(geoStatusText({ source: 'default' }, 'failed').text),
    );
    expect(container.querySelector('.locbar-name strong')).toHaveTextContent('沈阳');
  });

  it('手动城市永不自动覆盖；点定位失败后仍保留城市并提示', async () => {
    seedManualCity('乌鲁木齐');
    const { container } = render(<App />);
    expect(globalThis.fetch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /使用我的定位/ }));
    await waitFor(() =>
      expect(container.querySelector('.locbar-status')).toHaveTextContent('定位未成功，仍按手动选择的城市计算'),
    );
    expect(container.querySelector('.locbar-name strong')).toHaveTextContent('乌鲁木齐');
    expect(container.querySelector('.src-badge')).toHaveTextContent(SRC_LABEL.manual);
    expect(localStorage.getItem('solar-noon-city-v1')).toBe('乌鲁木齐');
  });

  it('所有内置城市都能在页面里选中并更新正午时间', () => {
    seedManualCity();
    const { container } = render(<App />);
    const select = screen.getByRole('combobox', { name: '切换城市' });
    expect(select.options).toHaveLength(CITIES.length);
    const target = CITIES.find((c) => c.name === '拉萨');
    fireEvent.change(select, { target: { value: target.name } });
    const mins = noonMinutes(container);
    // 拉萨经度约 91.17°E：正午约 13:4x–14:0x
    expect(mins).toBeGreaterThan(13 * 60 + 30);
    expect(mins).toBeLessThan(14 * 60 + 30);
    expect(container.querySelector('.hero-time').textContent).toBe(fmtHMS(mins));
  });
});

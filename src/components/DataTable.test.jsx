// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import DataTable from './DataTable.jsx';
import { makeDays, makeSyntheticDays } from '../test/helpers.js';
import { dateShort } from '../lib/time.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('DataTable · 逐日数据表', () => {
  it('表头 7 列都有 scope=col；滚动区可聚焦并带 aria-label', () => {
    const days = makeDays(57);
    const { container } = render(<DataTable days={days} />);
    const ths = [...container.querySelectorAll('thead th')];
    expect(ths).toHaveLength(7);
    expect(ths.every((th) => th.getAttribute('scope') === 'col')).toBe(true);
    expect(ths.map((th) => th.textContent)).toEqual([
      '日期', '真太阳正午', '较 12:00', '均时差', '日出', '日落', '昼长',
    ]);
    const region = container.querySelector('.table-scroll');
    expect(region).toHaveAttribute('role', 'region');
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region.getAttribute('aria-label')).toContain('共 57 天');
    expect(container.querySelector('.table-hint')).toHaveTextContent('完整 57 天');
  });

  it('今天行高亮带「今天」徽标，未来行带「未来」徽标并变浅', () => {
    const days = makeDays(57);
    const { container } = render(<DataTable days={days} />);
    const todayRow = container.querySelector('tr.is-today');
    expect(todayRow).toBeTruthy();
    expect(todayRow).toHaveTextContent('今天');
    expect(todayRow).toHaveTextContent(dateShort(days[28]));
    const futureRows = container.querySelectorAll('tr.is-future');
    expect(futureRows.length).toBeGreaterThan(0);
    for (const r of [...futureRows].slice(0, 3)) expect(r).toHaveTextContent('未来');
    // 今天行在默认渲染窗口里（自动滚到今天附近）
    expect(container.querySelectorAll('tr.is-past')).toHaveLength(0);
  });

  it('虚拟滚动：57 行只渲染可视区附近的行，上下用占位行撑出高度', () => {
    const days = makeDays(57);
    const { container } = render(<DataTable days={days} />);
    const dataRows = container.querySelectorAll('tbody tr:not(.row-spacer)');
    const spacers = container.querySelectorAll('tbody tr.row-spacer');
    expect(dataRows.length).toBeGreaterThan(5);
    expect(dataRows.length).toBeLessThanOrEqual(30);
    expect(spacers.length).toBe(2);
    const totalH = [...dataRows].length * 46 + [...spacers].reduce((s, tr) => s + parseFloat(tr.style.height), 0);
    expect(Math.round(totalH)).toBe(57 * 46);
  });

  it('十年窗口（3653 天）也保持轻快：只挂几十个 tr，占位总高与总天数一致', () => {
    const days = makeSyntheticDays(3653, () => ({ noonLocal: 720 }));
    const { container } = render(<DataTable days={days} />);
    const dataRows = container.querySelectorAll('tbody tr:not(.row-spacer)');
    expect(dataRows.length).toBeLessThanOrEqual(30);
    expect(container.querySelector('.table-scroll').getAttribute('aria-label')).toContain('共 3653 天');
    const spacers = [...container.querySelectorAll('tbody tr.row-spacer')];
    const totalH = dataRows.length * 46 + spacers.reduce((s, tr) => s + parseFloat(tr.style.height), 0);
    expect(Math.round(totalH)).toBe(3653 * 46);
  });

  it('极昼 / 极夜：日出日落显示「—」，昼长显示极昼 / 极夜', () => {
    const days = makeSyntheticDays(5, () => ({ sunriseLocal: null, sunsetLocal: null, noonLocal: 720, polar: 'day' }));
    const { container } = render(<DataTable days={days} />);
    const rows = [...container.querySelectorAll('tbody tr:not(.row-spacer)')];
    expect(rows.length).toBe(5);
    for (const r of rows) {
      const tds = [...r.querySelectorAll('td')].map((td) => td.textContent);
      expect(tds[4]).toBe('—');
      expect(tds[5]).toBe('—');
      expect(tds[6]).toBe('极昼');
    }
  });

  it('滚动后重新计算渲染窗口（rAF 节流）', () => {
    vi.stubGlobal('requestAnimationFrame', (cb) => {
      cb(0);
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const days = makeDays(57);
    const { container } = render(<DataTable days={days} />);
    const region = container.querySelector('.table-scroll');
    region.scrollTop = 2000;
    fireEvent.scroll(region);
    const rows = [...container.querySelectorAll('tbody tr:not(.row-spacer)')];
    // 2000 / 46 ≈ 43 天附近
    expect(rows.some((r) => r.textContent.includes(dateShort(days[50])))).toBe(true);
  });
});

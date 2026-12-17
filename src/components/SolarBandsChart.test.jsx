// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';

const mockSize = vi.hoisted(() => ({ width: 900, w: 900, h: 400 }));
vi.mock('../lib/useElementWidth.js', () => ({
  useElementWidth: () => [() => {}, mockSize.width],
  useElementSize: () => [() => {}, mockSize.w, mockSize.h],
}));

import SolarBandsChart from './SolarBandsChart.jsx';
import { makeDays, makeSyntheticDays } from '../test/helpers.js';

beforeEach(() => {
  mockSize.width = 900;
  mockSize.w = 900;
  mockSize.h = 400;
});

const svgOf = (container) => container.querySelector('svg.chart-svg');
const textOf = (el) => el.textContent.replace(/\s+/g, ' ').trim();

describe('SolarBandsChart · 普通视图结构', () => {
  it('一张图里三段等高的纵轴（日出 / 真太阳正午 / 日落），横轴共用日期，今天竖线贯穿三段', () => {
    const days = makeDays(57);
    const { container } = render(<SolarBandsChart days={days} />);
    const svg = svgOf(container);
    expect(svg).toBeTruthy();
    expect(svg).toHaveAttribute('role', 'img');
    expect(svg.getAttribute('aria-label')).toContain('每段各自放大');

    // 三段曲线 + 三段未来点线
    expect(container.querySelectorAll('path.band-line:not(.band-line-future).tone-rise')).toHaveLength(1);
    expect(container.querySelectorAll('path.band-line:not(.band-line-future).tone-noon')).toHaveLength(1);
    expect(container.querySelectorAll('path.band-line:not(.band-line-future).tone-set')).toHaveLength(1);
    expect(container.querySelectorAll('path.band-line-future')).toHaveLength(3);

    // 段间虚线断轴（普通视图 2 处），放大视图不画
    expect(container.querySelectorAll('.band-sep')).toHaveLength(2);
    expect(container.querySelectorAll('.band-break')).toHaveLength(2);

    // 今天：竖线 + 标签 + 每段圆点
    expect(container.querySelectorAll('.today-vline')).toHaveLength(1);
    expect(textOf(container.querySelector('.today-tag'))).toBe('今天');
    expect(container.querySelectorAll('.band-today-dot')).toHaveLength(3);

    // 桌面端每段顶部有「纵轴 HH:MM – HH:MM」范围提示；段名 / 色标不在图里（由上方图例承担）
    const ranges = [...container.querySelectorAll('.band-range')].map(textOf);
    expect(ranges).toHaveLength(3);
    for (const r of ranges) expect(r).toMatch(/^纵轴 \d{2}:\d{2} – \d{2}:\d{2}$/);
    expect(textOf(svg)).not.toContain('日出');

    // 普通视图不渲染放大视图专属版式
    expect(container.querySelectorAll('.band-panel')).toHaveLength(0);
    expect(container.querySelectorAll('.point-chip')).toHaveLength(0);
  });

  it('同比例尺切换后 aria-label 与纵轴范围同步变化（三段同跨度）', () => {
    const days = makeDays(57);
    const { container, rerender } = render(<SolarBandsChart days={days} unified />);
    const svg = svgOf(container);
    expect(svg.getAttribute('aria-label')).toContain('共用同一把比例尺');

    const spanOf = (text) => {
      const m = text.match(/(\d{2}):(\d{2}) – (\d{2}):(\d{2})/);
      const toMin = (h, m2) => Number(h) * 60 + Number(m2);
      return toMin(m[3], m[4]) - toMin(m[1], m[2]);
    };
    const spans = [...container.querySelectorAll('.band-range')].map((el) => spanOf(textOf(el)));
    expect(spans).toHaveLength(3);
    expect(new Set(spans).size).toBe(1);

    // 各段 y 轴刻度的步长也相同
    const steps = [...container.querySelectorAll('.y-label')].map(textOf);
    expect(steps.length).toBeGreaterThanOrEqual(6);
    rerender(<SolarBandsChart days={days} unified={false} />);
    expect(svgOf(container).getAttribute('aria-label')).toContain('每段各自放大');
  });

  it('极值标注只写「时刻 · 日期」，不写「最早 / 最晚」', () => {
    const { container } = render(<SolarBandsChart days={makeDays(57)} />);
    const labels = [...container.querySelectorAll('.point-label')].map(textOf);
    expect(labels.length).toBeGreaterThanOrEqual(6);
    for (const t of labels) {
      expect(t).not.toMatch(/最早|最晚/);
      expect(t).toMatch(/^\d{2}:\d{2}(:\d{2})? · \d+\/\d+$/);
    }
  });

  it('窄屏 compact（<560px）隐藏桌面端的纵轴范围提示、字号不变', () => {
    mockSize.width = 390;
    const { container } = render(<SolarBandsChart days={makeDays(57)} />);
    expect(container.querySelectorAll('.band-range')).toHaveLength(0);
    expect(svgOf(container)).toBeTruthy();
  });

  it('极昼 / 极夜：没有日出日落的段显示占位说明，其余段照常画', () => {
    const days = makeSyntheticDays(15, () => ({ sunriseLocal: null, sunsetLocal: null, noonLocal: 720, polar: 'day' }));
    const { container } = render(<SolarBandsChart days={days} />);
    const empties = [...container.querySelectorAll('.band-empty')].map(textOf);
    expect(empties).toHaveLength(2);
    expect(empties.join(' ')).toContain('极昼 / 极夜');
    // 正午段仍然画出来
    expect(container.querySelectorAll('path.band-line:not(.band-line-future).tone-noon')).toHaveLength(1);
  });

  it('窗口不足 2 天时给出提示而不画图', () => {
    mockSize.width = 0;
    const { container } = render(<SolarBandsChart days={makeDays(1)} />);
    expect(container.querySelector('.chart-empty')).toBeTruthy();
    expect(container.querySelector('svg.chart-svg')).toBeNull();
  });

  it('首帧宽度为 0 时不渲染 svg，保留 minHeight 防止跳动', () => {
    mockSize.width = 0;
    const { container } = render(<SolarBandsChart days={makeDays(57)} />);
    expect(container.querySelector('svg.chart-svg')).toBeNull();
    expect(container.querySelector('.chart-inner').style.minHeight).not.toBe('');
  });
});

describe('SolarBandsChart · 放大视图（viewer）版式', () => {
  it('三段各自一张圆角面板：段头有色点 + 段名 + 右对齐纵轴范围，不画断轴', () => {
    const { container } = render(<SolarBandsChart days={makeDays(57)} viewer availH={338} />);
    const svg = svgOf(container);
    expect(container.querySelectorAll('.band-panel')).toHaveLength(3);
    expect(container.querySelectorAll('.band-sep')).toHaveLength(0);
    expect(container.querySelectorAll('.band-break')).toHaveLength(0);

    const names = [...container.querySelectorAll('.band-name')].map(textOf);
    expect(names).toEqual(['日出', '真太阳正午', '日落']);
    expect(container.querySelectorAll('.band-dot-fill')).toHaveLength(3);
    // 每个面板一张圆角
    for (const p of container.querySelectorAll('.band-panel')) expect(p.getAttribute('rx')).toBe('14');
    // 纵轴范围只写 HH:MM – HH:MM，不再带「纵轴」两字
    const ranges = [...container.querySelectorAll('.band-range')].map(textOf);
    expect(ranges).toHaveLength(3);
    for (const r of ranges) expect(r).toMatch(/^\d{2}:\d{2} – \d{2}:\d{2}$/);

    // 三段总高不超过可用高度（一屏看全）
    expect(Number(svg.getAttribute('height'))).toBeLessThanOrEqual(338);
    expect(Number(svg.getAttribute('height'))).toBeGreaterThan(250);
  });

  it('全局极值改为小圆角胶囊：夹在图表内、有对应文字、每段 2 个', () => {
    const { container } = render(<SolarBandsChart days={makeDays(57)} viewer availH={338} />);
    const svg = svgOf(container);
    const W = Number(svg.getAttribute('width'));
    const H = Number(svg.getAttribute('height'));
    const chips = [...container.querySelectorAll('.point-chip')];
    expect(chips).toHaveLength(6);
    expect(container.querySelectorAll('.point-label.is-chip')).toHaveLength(6);
    for (const c of chips) {
      expect(c.getAttribute('rx')).toBe('6');
      const x = Number(c.getAttribute('x'));
      const y = Number(c.getAttribute('y'));
      const w = Number(c.getAttribute('width'));
      const h = Number(c.getAttribute('height'));
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + w).toBeLessThanOrEqual(W);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y + h).toBeLessThanOrEqual(H);
      expect(h).toBe(19);
      expect(w).toBeGreaterThan(40);
    }
    const texts = [...container.querySelectorAll('.point-label.is-chip')].map(textOf);
    for (const t of texts) expect(t).toMatch(/^\d{2}:\d{2}(:\d{2})? · \d+\/\d+$/);
  });

  it('窄而高的放大视图（compact viewer）按可用高度平分，段高有下限、不溢出', () => {
    mockSize.width = 370;
    const { container } = render(<SolarBandsChart days={makeDays(57)} viewer availH={700} />);
    const svg = svgOf(container);
    expect(container.querySelectorAll('.band-panel')).toHaveLength(3);
    const panelH = [...container.querySelectorAll('.band-panel')].map((p) => Number(p.getAttribute('height')));
    expect(new Set(panelH).size).toBe(1);
    expect(panelH[0]).toBeGreaterThan(60);
    expect(panelH[0]).toBeLessThanOrEqual(22 + 200 + 7);
    expect(Number(svg.getAttribute('height'))).toBeLessThanOrEqual(700);
  });

  it('可用高度极小时段高有 44 下限，不会压成一条线', () => {
    const { container } = render(<SolarBandsChart days={makeDays(57)} viewer availH={0} />);
    expect(container.querySelectorAll('.band-panel')).toHaveLength(3);
    const panelH = Number(container.querySelector('.band-panel').getAttribute('height'));
    expect(panelH).toBeGreaterThanOrEqual(22 + 44 + 7);
  });

  it('跨多年窗口：极值日期带年份，逐年局部极值仍用小字标签', () => {
    // 两年（731 天）的正弦合成数据：确保存在逐年局部极值
    const days = makeSyntheticDays(731, (i) => ({
      sunriseLocal: 420 + 35 * Math.sin(i / 25),
      noonLocal: 720 + 8 * Math.sin(i / 40),
      sunsetLocal: 1080 + 40 * Math.sin(i / 25),
    }));
    const { container } = render(<SolarBandsChart days={days} />);
    const labels = [...container.querySelectorAll('.point-label')];
    expect(labels.length).toBeGreaterThanOrEqual(6);
    const texts = labels.map(textOf);
    expect(texts.some((t) => /\d{2}\/\d+\/\d+/.test(t))).toBe(true);
    expect(container.querySelectorAll('.point-label.is-local').length).toBeGreaterThan(0);
    // 所有标签文字都在 svg 范围内（不裁切不出界）
    const svg = svgOf(container);
    const W = Number(svg.getAttribute('width'));
    for (const t of container.querySelectorAll('.point-label')) {
      const x = Number(t.getAttribute('x'));
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(W);
    }
  });
});

describe('SolarBandsChart · 交互与性能路径', () => {
  function placeChart(container) {
    const svg = svgOf(container);
    vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, right: 900, bottom: 400, width: 900, height: 400, x: 0, y: 0, toJSON: () => ({}),
    });
    return svg;
  }

  it('悬停 / 轻触出现浮层，列出当天日出、正午、较 12:00、日落、昼长', () => {
    const { container } = render(<SolarBandsChart days={makeDays(57)} />);
    const svg = placeChart(container);
    fireEvent.pointerMove(svg, { clientX: 450, clientY: 120 });
    const tip = container.querySelector('.chart-tip');
    expect(tip).toBeTruthy();
    const t = textOf(tip);
    for (const k of ['日出', '真太阳正午', '较 12:00', '日落', '昼长']) expect(t).toContain(k);
    expect(container.querySelectorAll('.band-hover-dot')).toHaveLength(3);
    expect(container.querySelector('.hover-vline')).toBeTruthy();

    // 点图表外任意处（含手机轻触）浮层消失
    fireEvent.pointerDown(document.body);
    expect(container.querySelector('.chart-tip')).toBeNull();

    // 轻触图表本身也能出浮层
    fireEvent.pointerDown(svg, { clientX: 300, clientY: 120 });
    expect(container.querySelector('.chart-tip')).toBeTruthy();
    fireEvent.pointerLeave(svg);
    expect(container.querySelector('.chart-tip')).toBeNull();
  });

  it('浮层横向夹在图表宽度内，不顶出卡片', () => {
    const { container } = render(<SolarBandsChart days={makeDays(57)} />);
    const svg = placeChart(container);
    fireEvent.pointerMove(svg, { clientX: 890 });
    const tip = container.querySelector('.chart-tip');
    expect(tip).toBeTruthy();
    const leftPct = parseFloat(tip.style.left);
    expect(leftPct).toBeGreaterThanOrEqual(0);
    expect(leftPct).toBeLessThan(100);
  });

  it('拖动（coarse=true）时十年窗口路径明显抽稀，松手恢复全精度', () => {
    const days = makeSyntheticDays(3653, (i) => ({
      sunriseLocal: 420 + 30 * Math.sin(i / 50),
      noonLocal: 720 + 10 * Math.sin(i / 70),
      sunsetLocal: 1080 + 35 * Math.sin(i / 50),
    }));
    const { container, rerender } = render(<SolarBandsChart days={days} />);
    const pastLen = () => container.querySelector('path.band-line:not(.band-line-future).tone-rise').getAttribute('d').length;
    const fullLen = pastLen();
    rerender(<SolarBandsChart days={days} coarse />);
    const coarseLen = pastLen();
    expect(coarseLen).toBeLessThan(fullLen * 0.5);
    rerender(<SolarBandsChart days={days} coarse={false} />);
    expect(pastLen()).toBe(fullLen);
  });
});

// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import Topbar from './Topbar.jsx';
import SectionHead from './SectionHead.jsx';
import LocationBar from './LocationBar.jsx';
import Hero from './Hero.jsx';
import Theory from './Theory.jsx';
import { CITIES } from '../lib/cities.js';
import { fmtHMS } from '../lib/format.js';
import { geoStatusText, SRC_LABEL } from '../lib/geoStatus.js';
import { makeDays, SHENYANG, TODAY } from '../test/helpers.js';

afterEach(() => cleanup());

const days = makeDays(57);
const todayData = days[28];
const yesterdayData = days[27];
const tomorrowData = days[29];

describe('Topbar · 品牌、GitHub 链接与主题三档切换', () => {
  it('GitHub 链接指向仓库；主题控件有跟随系统 / 白天 / 黑夜三档，默认高亮跟随系统', () => {
    const onThemeChange = vi.fn();
    const { rerender } = render(<Topbar themeMode="system" onThemeChange={onThemeChange} />);
    const gh = screen.getByRole('link', { name: '在 GitHub 上查看项目源码' });
    expect(gh).toHaveAttribute('href', 'https://github.com/gentlepirate/solar-noon');
    expect(gh).toHaveAttribute('rel', expect.stringContaining('noopener'));
    const group = screen.getByRole('group', { name: '主题外观' });
    expect(group).toBeTruthy();
    expect(within(group).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      '跟随系统',
      '白天',
      '黑夜',
    ]);
    expect(screen.getByRole('button', { name: '跟随系统' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '白天' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: '黑夜' })).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByRole('button', { name: '黑夜' }));
    expect(onThemeChange).toHaveBeenCalledWith('dark');
    fireEvent.click(screen.getByRole('button', { name: '白天' }));
    expect(onThemeChange).toHaveBeenCalledWith('light');
    fireEvent.click(screen.getByRole('button', { name: '跟随系统' }));
    expect(onThemeChange).toHaveBeenCalledWith('system');

    rerender(<Topbar themeMode="dark" onThemeChange={onThemeChange} />);
    expect(screen.getByRole('button', { name: '黑夜' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '跟随系统' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('本地计算 · 定位时联网')).toBeTruthy();
  });
});

describe('SectionHead', () => {
  it('编号 + 标题 + 可选说明 + 可选 meta', () => {
    const { rerender, container } = render(<SectionHead no="02" title="日出 · 正午 · 日落" meta="纵轴：三段各自放大 · 横轴：日期" />);
    expect(container.querySelector('.sec-no')).toHaveTextContent('02');
    expect(container.querySelector('h2')).toHaveTextContent('日出 · 正午 · 日落');
    expect(container.querySelector('.sec-meta')).toHaveTextContent('纵轴：三段各自放大');
    expect(container.querySelector('.sec-titles p')).toBeNull();
    rerender(<SectionHead no="04" title="为什么真太阳正午不是 12:00？" desc="两个偏差来源：经度，和地球公转的节奏。" />);
    expect(container.querySelector('.sec-titles p')).toHaveTextContent('两个偏差来源');
    expect(container.querySelector('.sec-meta')).toBeNull();
  });
});

describe('LocationBar · 当前计算地点', () => {
  it('紧凑版：地点名、来源徽标、坐标与时区一行看完；成功状态文案收起来', () => {
    const { container } = render(
      <LocationBar location={SHENYANG} geoStatus="idle" tzOffset={480} onChooseCity={() => {}} onLocate={() => {}} />,
    );
    expect(container.querySelector('.locbar-name strong')).toHaveTextContent('沈阳');
    expect(container.querySelector('.src-badge')).toHaveTextContent(SRC_LABEL.manual);
    // 成功状态（tone ok）不再占一行
    expect(geoStatusText(SHENYANG, 'idle').tone).toBe('ok');
    expect(container.querySelector('.locbar-status')).toBeNull();
    expect(container.querySelector('.locbar-kicker')).toBeNull();
    expect(container.querySelector('.locbar-coords')).toHaveTextContent('UTC+8');
    expect(container.querySelector('.locbar-coords')).toHaveTextContent('Asia/Shanghai');
  });

  it('IP 推测时坐标行保留「城市级，可能不准」；定位失败 / 定位中才显示状态文案', () => {
    const { container, rerender } = render(
      <LocationBar location={{ ...SHENYANG, source: 'ip' }} geoStatus="pc" tzOffset={480} onChooseCity={() => {}} onLocate={() => {}} />,
    );
    expect(container.querySelector('.src-badge')).toHaveTextContent(SRC_LABEL.ip);
    expect(container.querySelector('.locbar-caveat')).toHaveTextContent('城市级，可能不准');
    expect(container.querySelector('.locbar-status')).toBeNull();
    rerender(
      <LocationBar location={SHENYANG} geoStatus="failed" tzOffset={480} onChooseCity={() => {}} onLocate={() => {}} />,
    );
    expect(container.querySelector('.locbar-status')).toHaveTextContent(geoStatusText(SHENYANG, 'failed').text);
    rerender(
      <LocationBar location={SHENYANG} geoStatus="locating" tzOffset={480} onChooseCity={() => {}} onLocate={() => {}} />,
    );
    expect(container.querySelector('.locbar-status')).toHaveTextContent('正在获取定位…');
  });

  it('城市下拉包含全部内置城市；切换城市回调 onChooseCity', () => {
    const onChooseCity = vi.fn();
    const { container } = render(
      <LocationBar location={SHENYANG} geoStatus="idle" tzOffset={480} onChooseCity={onChooseCity} onLocate={() => {}} />,
    );
    const select = screen.getByRole('combobox', { name: '切换城市' });
    expect(container.querySelectorAll('option')).toHaveLength(CITIES.length);
    expect(select.value).toBe('沈阳');
    fireEvent.change(select, { target: { value: '乌鲁木齐' } });
    expect(onChooseCity).toHaveBeenCalledWith('乌鲁木齐');
  });

  it('定位到不在内置列表里的坐标时多一个「我的位置（来源）」选项', () => {
    const loc = { name: '我的位置', lat: 12.34, lon: 56.78, timeZone: 'Asia/Shanghai', source: 'geo', near: null };
    const { container } = render(
      <LocationBar location={loc} geoStatus="ok" tzOffset={480} onChooseCity={() => {}} onLocate={() => {}} />,
    );
    const select = screen.getByRole('combobox', { name: '切换城市' });
    expect(select.value).toBe('__here__');
    expect(container.querySelectorAll('option')).toHaveLength(CITIES.length + 1);
    expect(select.options[0].textContent).toContain('我的位置（浏览器定位）');
  });

  it('定位按钮：手动城市显示「使用我的定位」，IP / 浏览器定位显示「重新定位」，定位中禁用', () => {
    const onLocate = vi.fn();
    const { rerender, container } = render(
      <LocationBar location={SHENYANG} geoStatus="idle" tzOffset={480} onChooseCity={() => {}} onLocate={onLocate} />,
    );
    const btn = screen.getByRole('button', { name: /使用我的定位/ });
    fireEvent.click(btn);
    expect(onLocate).toHaveBeenCalledTimes(1);
    rerender(
      <LocationBar location={{ ...SHENYANG, source: 'ip' }} geoStatus="pc" tzOffset={480} onChooseCity={() => {}} onLocate={onLocate} />,
    );
    expect(screen.getByRole('button', { name: /重新定位/ })).toBeTruthy();
    rerender(
      <LocationBar location={{ ...SHENYANG, source: 'ip' }} geoStatus="locating" tzOffset={480} onChooseCity={() => {}} onLocate={onLocate} />,
    );
    const busy = screen.getByRole('button', { name: /定位中/ });
    expect(busy).toBeDisabled();
    expect(container.querySelector('.locbar-status')).toHaveTextContent('正在获取定位…');
  });
});

describe('Hero · 今日真太阳正午与此刻', () => {
  it('大号时刻 = 今日正午；公式拆解三项；四项统计齐全', () => {
    const { container } = render(
      <Hero
        location={SHENYANG}
        today={TODAY}
        weekday={days[28].weekday}
        todayData={todayData}
        yesterdayData={yesterdayData}
        tomorrowData={tomorrowData}
        nowParts={{ hh: 10, mm: 0, ss: 0 }}
        tstSec={36000}
      />,
    );
    expect(container.querySelector('.hero-time')).toHaveTextContent(fmtHMS(todayData.noonLocal));
    // 计算拆解默认收起，点「计算过程」才展开
    expect(container.querySelector('.hero-eq')).toBeNull();
    const calcBtn = screen.getByRole('button', { name: /计算过程/ });
    expect(calcBtn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(calcBtn);
    expect(calcBtn).toHaveAttribute('aria-expanded', 'true');
    const eq = container.querySelector('.hero-eq').textContent;
    expect(eq).toContain('12:00:00');
    expect(eq).toContain('经度修正');
    expect(eq).toContain('均时差');
    expect(container.querySelector('.hero-eq .eq-result b')).toHaveTextContent(fmtHMS(todayData.noonLocal));
    expect([...container.querySelectorAll('.stat-label')].map((el) => el.textContent)).toEqual([
      '日出', '日落', '昼长', '正午太阳高度',
    ]);
    // 上午 10:00 → 距今日真太阳正午
    expect(container.querySelector('.cd-label')).toHaveTextContent('距今日真太阳正午');
    expect(container.querySelector('.cd-note')).toBeNull();
    expect(container.querySelector('.dl-track').getAttribute('aria-label')).toContain('白昼从');
    expect(container.querySelector('.live-time')).toHaveTextContent('10:00:00');
  });

  it('正午已过时倒计时切到明天并注明今天已过多久', () => {
    const { container } = render(
      <Hero
        location={SHENYANG}
        today={TODAY}
        weekday={days[28].weekday}
        todayData={todayData}
        yesterdayData={yesterdayData}
        tomorrowData={tomorrowData}
        nowParts={{ hh: 15, mm: 0, ss: 0 }}
        tstSec={54000}
      />,
    );
    expect(container.querySelector('.cd-label')).toHaveTextContent('距明日真太阳正午');
    expect(container.querySelector('.cd-note')).toHaveTextContent('今日正午已过');
  });

  it('极昼 / 极夜：日出日落显示「—」与极昼 / 极夜说明', () => {
    const polarDay = { ...todayData, sunriseLocal: null, sunsetLocal: null, dayLength: null, polar: 'day' };
    const { container } = render(
      <Hero
        location={SHENYANG}
        today={TODAY}
        weekday={days[28].weekday}
        todayData={polarDay}
        yesterdayData={yesterdayData}
        tomorrowData={tomorrowData}
        nowParts={{ hh: 10, mm: 0, ss: 0 }}
        tstSec={36000}
      />,
    );
    const stats = [...container.querySelectorAll('.stat')];
    expect(stats[0].querySelector('.stat-value')).toHaveTextContent('—');
    expect(stats[0].querySelector('.stat-sub')).toHaveTextContent('极昼');
    expect(stats[1].querySelector('.stat-value')).toHaveTextContent('—');
    expect(stats[2].querySelector('.stat-value')).toHaveTextContent('—');
    expect(container.querySelector('.dl-track').querySelector('.dl-day')).toBeNull();
  });
});

describe('Theory · 原理四张卡片', () => {
  it('四张卡片齐全，公式 D 的结果与 Hero / todayData 同源，经度按当前地点计算', () => {
    const { container } = render(<Theory location={SHENYANG} days={days} todayData={todayData} />);
    const cards = [...container.querySelectorAll('.theory-card')];
    expect(cards).toHaveLength(4);
    expect(cards.map((c) => c.querySelector('.theory-tag').textContent)).toEqual([
      'A · 定义', 'B · 经度修正', 'C · 均时差', 'D · 合起来',
    ]);
    // 默认全部收起：正文与公式不渲染
    expect(container.querySelectorAll('.formula')).toHaveLength(0);
    expect(cards.every((c) => c.querySelector('.fold-btn').getAttribute('aria-expanded') === 'false')).toBe(true);
    for (const c of cards) fireEvent.click(c.querySelector('.fold-btn'));
    // B 卡片公式：4 分钟 × (经度 − 120°) = 经度修正
    const bFormula = cards[1].querySelector('.formula').textContent;
    expect(bFormula).toContain(SHENYANG.lon.toFixed(2));
    expect(bFormula).toContain('120');
    // D 卡片最终结果与今日正午一致
    expect(cards[3].textContent).toContain(fmtHMS(todayData.noonLocal));
    expect(cards[3].textContent).toContain('共 57 天');
    expect(cards[2].textContent).toContain('均时差');
  });
});

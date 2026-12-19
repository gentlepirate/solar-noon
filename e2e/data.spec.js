import { test, expect } from '@playwright/test';
import { prepare, ready } from './helpers.js';

test.describe('数据交互：时间范围、比例尺、城市、悬停浮层', () => {
  test('走势图与逐日数据的时间范围各自独立、分别记住，行数随档位变化', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await prepare(page);
    await page.goto('/');
    await ready(page);

    const trend = page.locator('#trend');
    const table = page.locator('#table');
    // 默认收起：只有一行摘要，展开后才有 14 个预设
    await expect(trend.locator('.range-btn')).toHaveCount(0);
    await expect(trend.locator('.range-meta')).toContainText('共 57 天');
    await trend.locator('.range-fold .fold-btn').click();
    await table.locator('.range-fold .fold-btn').click();
    await expect(trend.locator('.range-btn')).toHaveCount(14);
    await expect(table.locator('.table-scroll')).toHaveAttribute('aria-label', /共 57 天/);

    // 切走势图到 3 天 → 表格不变
    await trend.getByRole('button', { name: '3 天', exact: true }).click();
    await expect(trend.locator('.range-meta')).toContainText('前后各 3 天 · 共 7 天');
    await expect(table.locator('.table-scroll')).toHaveAttribute('aria-label', /共 57 天/);
    expect(await page.evaluate(() => localStorage.getItem('solar-noon-range-v1'))).toBe('3d');

    // 切表格到 1 周 → 走势图不变；表格挂载的行数有限
    await table.getByRole('button', { name: '1 周', exact: true }).click();
    await expect(table.locator('.table-scroll')).toHaveAttribute('aria-label', /共 15 天/);
    await expect(trend.locator('.range-meta')).toContainText('共 7 天');
    expect(await page.evaluate(() => localStorage.getItem('solar-noon-table-range-v1'))).toBe('1w');

    // 表格切到 5 年（3653 天）：虚拟滚动只挂几十行，占位撑出总高度
    await table.getByRole('button', { name: '5 年', exact: true }).click();
    await expect(table.locator('.table-scroll')).toHaveAttribute('aria-label', /共 3653 天/, { timeout: 15000 });
    const rows = await table.locator('tbody tr:not(.row-spacer)').count();
    expect(rows).toBeLessThanOrEqual(35);
    const height = await page.evaluate(() => {
      const box = document.querySelector('#table .table-scroll');
      const bodyRows = [...box.querySelectorAll('tbody tr')];
      return bodyRows.reduce((s, tr) => s + tr.getBoundingClientRect().height, 0);
    });
    expect(height).toBeGreaterThan(3653 * 46 * 0.9);
    // 走势图仍是 7 天
    await expect(trend.locator('.range-meta')).toContainText('共 7 天');
    await expect(trend.locator('.chart-svg')).toBeVisible();

    // 刷新后两套范围各自恢复
    await page.reload();
    await ready(page);
    await expect(page.locator('#trend .range-meta')).toContainText('共 7 天');
    await expect(page.locator('#table .table-scroll')).toHaveAttribute('aria-label', /共 3653 天/, { timeout: 15000 });
  });

  test('滑块拖到两端等于「3 天」/「5 年」；中间值无按钮高亮并记住 d<天数>', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await prepare(page);
    await page.goto('/');
    await ready(page);
    const trend = page.locator('#trend');
    await trend.locator('.range-fold .fold-btn').click();
    const slider = trend.locator('.range-slider');
    const setSlider = (v) =>
      slider.evaluate((el, val) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(el, String(val));
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }, v);

    await setSlider(0);
    await expect(trend.locator('.range-meta')).toContainText('前后各 3 天 · 共 7 天');
    await expect(trend.getByRole('button', { name: '3 天', exact: true })).toHaveAttribute('aria-pressed', 'true');

    await setSlider(10000);
    await expect(trend.locator('.range-meta')).toContainText('前后各 1826 天 · 共 3653 天', { timeout: 15000 });
    await expect(trend.getByRole('button', { name: '5 年', exact: true })).toHaveAttribute('aria-pressed', 'true');
    // 十年窗口仍能渲染出三条曲线（拖动抽稀路径可读）
    await expect(trend.locator('.chart-svg')).toBeVisible();

    await setSlider(5000);
    await expect(trend.locator('.range-btn.is-on')).toHaveCount(0);
    const saved = await page.evaluate(() => localStorage.getItem('solar-noon-range-v1'));
    expect(saved).toMatch(/^d\d+$/);
    const meta = await trend.locator('.range-meta').textContent();
    expect(meta).toContain(await page.evaluate(() => '共 ' + document.querySelector('#trend .range-meta').textContent.match(/共 (\d+) 天/)[1] + ' 天'));
    await expect(trend.locator('.range-slider')).toHaveAttribute('aria-valuetext', /前后各 \d+ 天，共 \d+ 天/);
  });

  test('纵轴比例尺默认各自放大；切到同比例尺后三段同跨度并记住', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await prepare(page, { 'solar-noon-range-v1': 'd109' });
    await page.goto('/');
    await ready(page);
    const trend = page.locator('#trend');
    await expect(trend.locator('.scale-seg .scale-btn')).toHaveText(['各自放大', '同比例尺']);
    await expect(trend.getByRole('button', { name: '各自放大' })).toHaveAttribute('aria-pressed', 'true');
    await expect(trend.locator('.sec-meta')).toHaveText('纵轴：三段各自放大 · 横轴：日期');
    await expect(trend.locator('.chart-svg')).toHaveAttribute('aria-label', /每段各自放大/);

    const spans = async () =>
      page.evaluate(() =>
        [...document.querySelectorAll('#trend .band-range')].map((el) => {
          const m = el.textContent.match(/(\d{2}):(\d{2}) – (\d{2}):(\d{2})/);
          return Number(m[3]) * 60 + Number(m[4]) - (Number(m[1]) * 60 + Number(m[2]));
        }),
      );
    const individualSpans = await spans();
    expect(new Set(individualSpans).size).toBeGreaterThan(1);

    await trend.getByRole('button', { name: '同比例尺' }).click();
    await expect(trend.locator('.sec-meta')).toHaveText('纵轴：三段同比例尺 · 横轴：日期');
    await expect(trend.locator('.chart-svg')).toHaveAttribute('aria-label', /共用同一把比例尺/);
    const unifiedSpans = await spans();
    expect(new Set(unifiedSpans).size).toBe(1);
    expect(await page.evaluate(() => localStorage.getItem('solar-noon-band-scale-v1'))).toBe('unified');

    await page.reload();
    await ready(page);
    await expect(page.locator('#trend .chart-svg')).toHaveAttribute('aria-label', /共用同一把比例尺/);
  });

  test('切换城市为乌鲁木齐：正午约 14 点，标记「手动选择」并记住', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await prepare(page);
    await page.goto('/');
    await ready(page);
    const before = await page.locator('.hero-time').textContent();
    await page.getByRole('combobox', { name: '切换城市' }).selectOption('乌鲁木齐');
    await expect(page.locator('.locbar-name strong')).toHaveText('乌鲁木齐');
    await expect(page.locator('.src-badge')).toHaveText('手动选择');
    const after = await page.locator('.hero-time').textContent();
    expect(before).not.toBe(after);
    const [h, m] = after.split(':').map(Number);
    const mins = h * 60 + m;
    expect(mins).toBeGreaterThan(13 * 60 + 50);
    expect(mins).toBeLessThan(14 * 60 + 30);
    expect(await page.evaluate(() => localStorage.getItem('solar-noon-city-v1'))).toBe('乌鲁木齐');
    await page.reload();
    await ready(page);
    await expect(page.locator('.locbar-name strong')).toHaveText('乌鲁木齐');
  });

  test('悬停图表出现浮层（列出当天五个值）；点击图表外消失', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await prepare(page);
    await page.goto('/');
    await ready(page);
    const svg = page.locator('#trend .chart-svg');
    await svg.scrollIntoViewIfNeeded();
    const box = await svg.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const tip = page.locator('#trend .chart-tip');
    await expect(tip).toBeVisible();
    for (const k of ['日出', '真太阳正午', '较 12:00', '日落', '昼长']) await expect(tip).toContainText(k);
    await expect(page.locator('#trend .hover-vline')).toHaveCount(1);
    // 点图表外任意处浮层消失
    await page.mouse.click(20, 20);
    await expect(tip).toBeHidden();
  });
});

import { test, expect } from '@playwright/test';
import { prepare, ready, expectNoHorizontalScroll } from './helpers.js';

test.describe('布局与响应式（1440 / 900 / 720 / 390 / 320）', () => {
  for (const width of [1440, 900, 720, 390, 320]) {
    test(`${width}px 宽：无横向滚动，图表宽度贴合容器`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
      await prepare(page);
      await page.goto('/');
      await ready(page);
      await expectNoHorizontalScroll(page);

      const geo = await page.evaluate(() => {
        const svg = document.querySelector('#trend .chart-svg');
        const inner = svg.closest('.chart-inner');
        return {
          svgW: Number(svg.getAttribute('width')),
          innerW: inner.clientWidth,
          viewBox: svg.getAttribute('viewBox'),
        };
      });
      // viewBox 宽度 = 容器实测宽度（1 SVG 单位 = 1 CSS px），误差 2px 以内
      expect(Math.abs(geo.svgW - geo.innerW)).toBeLessThanOrEqual(2);
      expect(geo.viewBox.startsWith(`0 0 ${geo.svgW} `)).toBe(true);
      if (width >= 400) expect(geo.svgW).toBeGreaterThanOrEqual(240);
    });
  }

  test('「放大」按钮只在 ≤720px 显示；桌面（1440）不显示', async ({ page }) => {
    await prepare(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    await expect(page.locator('.chart-zoom-btn')).toBeHidden();

    await page.setViewportSize({ width: 720, height: 900 });
    await expect(page.locator('.chart-zoom-btn')).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.chart-zoom-btn')).toBeVisible();
  });

  test('窄屏（390）隐藏桌面端的纵轴范围文字，桌面端显示「纵轴 HH:MM – HH:MM」', async ({ page }) => {
    await prepare(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    await expect(page.locator('#trend .band-range')).toHaveCount(3);
    await expect(page.locator('#trend .band-range').first()).toHaveText(/^纵轴 \d{2}:\d{2} – \d{2}:\d{2}$/);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('#trend .band-range')).toHaveCount(0);
    await expectNoHorizontalScroll(page);
  });

  test('四块内容（今日 / 走势 / 逐日数据 / 原理）与页脚都在', async ({ page }) => {
    await prepare(page);
    await page.goto('/');
    await ready(page);
    for (const id of ['#trend', '#table', '#theory']) await expect(page.locator(id)).toBeVisible();
    await expect(page.locator('.hero-time')).toBeVisible();
    await expect(page.locator('.footer')).toBeVisible();
    // 次要内容默认收起：原理四张卡片只剩标题行，计算说明与时间范围预设不占地方
    await expect(page.locator('.theory-card')).toHaveCount(4);
    await expect(page.locator('.theory-card .formula')).toHaveCount(0);
    await expect(page.locator('.notes')).toHaveCount(0);
    await expect(page.locator('.range-btn')).toHaveCount(0);
    await expect(page.locator('.hero-eq')).toHaveCount(0);
    await expect(page.locator('.locbar-kicker')).toHaveCount(0);
  });
});

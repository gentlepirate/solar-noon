import { test, expect } from '@playwright/test';
import { prepare, ready, mockStandalone, parseRgb, contrast, computed } from './helpers.js';

test.describe('主题：默认跟随系统，手动切换后固定', () => {
  test('系统深色 / 浅色都能正确初始化（含主题色 meta 与 CSS 变量）', async ({ browser }) => {
    for (const scheme of ['dark', 'light']) {
      const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 1280, height: 900 } });
      const page = await ctx.newPage();
      await prepare(page);
      await page.goto('/');
      await ready(page);
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
      const bg = scheme === 'dark' ? '#0b111b' : '#f6f4ef';
      expect(await computed(page, 'html', '--bg')).toBe(bg);
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', bg);
      expect(await page.evaluate(() => localStorage.getItem('solar-noon-theme-v2'))).toBeNull();
      // 正文文字与页面底色对比足够
      const bodyColor = parseRgb(await computed(page, 'body', 'color'));
      const bodyBg = parseRgb(await computed(page, 'body', 'backgroundColor'));
      expect(contrast(bodyColor, bodyBg)).toBeGreaterThan(10);
      await ctx.close();
    }
  });

  test('三档主题：默认跟随系统，选白天/黑夜后写入 v2 固定，选跟随系统后恢复实时跟随', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await prepare(page);
    await page.goto('/');
    await ready(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    // 三档控件齐全，默认高亮跟随系统
    await expect(page.locator('.theme-toggle .tt-opt')).toHaveCount(3);
    await expect(page.getByRole('button', { name: '跟随系统' })).toHaveAttribute('aria-pressed', 'true');

    // 系统切深色 → 实时跟随，不写 localStorage
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => localStorage.getItem('solar-noon-theme-v2'))).toBeNull();

    // 选「白天」→ 写入 v2 并固定
    await page.getByRole('button', { name: '白天' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await page.evaluate(() => localStorage.getItem('solar-noon-theme-v2'))).toBe('light');
    await expect(page.getByRole('button', { name: '白天' })).toHaveAttribute('aria-pressed', 'true');

    // 之后系统怎么变都不覆盖手动选择，刷新后保持
    await page.emulateMedia({ colorScheme: 'light' });
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.reload();
    await ready(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.getByRole('button', { name: '白天' })).toHaveAttribute('aria-pressed', 'true');

    // 选「黑夜」→ 写入 dark
    await page.getByRole('button', { name: '黑夜' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => localStorage.getItem('solar-noon-theme-v2'))).toBe('dark');

    // 选「跟随系统」→ 删掉 v2，立刻跟随当前系统（此时系统是深色）
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.getByRole('button', { name: '跟随系统' }).click();
    expect(await page.evaluate(() => localStorage.getItem('solar-noon-theme-v2'))).toBeNull();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('button', { name: '跟随系统' })).toHaveAttribute('aria-pressed', 'true');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
});

test.describe('放大视图配色校验（深色 / 浅色两套）', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

  for (const scheme of ['dark', 'light']) {
    test(`${scheme}：面板、段头、刻度、胶囊文字对比度达标，深色面板不是白色`, async ({ browser }) => {
      const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      await prepare(page, { 'solar-noon-range-v1': 'd109', 'solar-noon-zoom-hint-v1': '1' });
      await mockStandalone(page, { lockRejects: true });
      await page.goto('/');
      await ready(page);
      await page.locator('.chart-zoom-btn').scrollIntoViewIfNeeded();
      await page.locator('.chart-zoom-btn').click();
      await expect(page.locator('.chart-zoom')).toHaveClass(/is-rotated/);
      await expect(page.locator('.chart-zoom .band-panel')).toHaveCount(3);

      const c = await page.evaluate(() => {
        const get = (sel, prop) => {
          const el = document.querySelector(sel);
          return el ? getComputedStyle(el)[prop] : null;
        };
        const root = getComputedStyle(document.documentElement);
        const v = (name) => root.getPropertyValue(name).trim();
        return {
          tokens: { bg: v('--bg'), bgElev: v('--bg-elev'), ink: v('--ink'), ink2: v('--ink-2'), sunrise: v('--sunrise'), sunset: v('--sunset'), accent: v('--accent') },
          panelFill: get('.chart-zoom .band-panel', 'fill'),
          nameFill: get('.chart-zoom .band-name', 'fill'),
          rangeFill: get('.chart-zoom .band-range', 'fill'),
          yLabelFill: get('.chart-zoom .y-label', 'fill'),
          chipFill: get('.chart-zoom .point-chip', 'fill'),
          chipTextFill: get('.chart-zoom .point-label.is-chip', 'fill'),
          lineStroke: get('.chart-zoom .band-line.tone-rise', 'stroke'),
          todayFill: get('.chart-zoom .today-tag', 'fill'),
        };
      });

      const panel = parseRgb(c.panelFill);
      expect(panel, '面板底色应等于当前主题的 --bg-elev').toEqual(parseRgb(c.tokens.bgElev));
      if (scheme === 'dark') {
        // 深色模式下绝不能是白面板（晃眼 + 文字看不清的回归点）
        expect(panel[0] + panel[1] + panel[2]).toBeLessThan(150);
      }
      // 文字对比度（WCAG 小字 ≥ 4.5:1）
      expect(contrast(parseRgb(c.nameFill), panel), '段名 / 面板').toBeGreaterThanOrEqual(4.5);
      expect(contrast(parseRgb(c.rangeFill), panel), '纵轴范围 / 面板').toBeGreaterThanOrEqual(4.5);
      expect(contrast(parseRgb(c.yLabelFill), panel), '纵轴刻度 / 面板').toBeGreaterThanOrEqual(4.5);
      expect(contrast(parseRgb(c.chipTextFill), parseRgb(c.chipFill)), '胶囊文字 / 胶囊底').toBeGreaterThanOrEqual(4.5);
      // 曲线与今天标签（图形元素 ≥ 3:1）
      expect(contrast(parseRgb(c.lineStroke), panel), '日出曲线 / 面板').toBeGreaterThanOrEqual(3);
      expect(contrast(parseRgb(c.todayFill), parseRgb(c.tokens.bg)), '今天标签 / 浮层底').toBeGreaterThanOrEqual(3);
      // 面板与浮层底有可见层次
      expect(panel).not.toEqual(parseRgb(c.tokens.bg));
      expect(panel).not.toEqual(parseRgb(c.tokens.ink));
      await ctx.close();
    });
  }
});

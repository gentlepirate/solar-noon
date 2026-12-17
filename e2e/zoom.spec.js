import { test, expect } from '@playwright/test';
import { prepare, ready, mockStandalone, mockFullscreenDenied } from './helpers.js';

async function openZoom(page) {
  await page.locator('.chart-zoom-btn').scrollIntoViewIfNeeded();
  await page.locator('.chart-zoom-btn').click();
  await expect(page.getByRole('dialog', { name: '横屏放大查看走势图' })).toBeVisible();
}

test.describe('放大视图（手机 390×844，已安装 PWA 独立窗口）', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

  test('独立窗口里能打开：不请求全屏，锁横屏被拒时自动 CSS 旋转成横屏排版', async ({ page }) => {
    await prepare(page, { 'solar-noon-range-v1': 'd109', 'solar-noon-zoom-hint-v1': '1' });
    await mockStandalone(page, { lockRejects: true });
    await page.goto('/');
    await ready(page);
    await openZoom(page);

    const overlay = page.locator('.chart-zoom');
    await expect(overlay).toHaveClass(/is-rotated/);
    const info = await page.evaluate(() => {
      const z = document.querySelector('.chart-zoom');
      const body = document.querySelector('.chart-zoom-body');
      const svg = document.querySelector('.chart-zoom .chart-svg');
      const panels = [...document.querySelectorAll('.chart-zoom .band-panel')];
      return {
        fsCalls: window.__fsCalls,
        style: { w: z.style.width, h: z.style.height, transform: z.style.transform },
        body: [body.clientWidth, body.clientHeight],
        svg: [svg.getAttribute('width'), svg.getAttribute('height')],
        panels: panels.length,
        names: [...document.querySelectorAll('.chart-zoom .band-name')].map((n) => n.textContent),
        ranges: [...document.querySelectorAll('.chart-zoom .band-range')].map((n) => n.textContent),
        chips: document.querySelectorAll('.chart-zoom .point-chip').length,
        seps: document.querySelectorAll('.chart-zoom .band-sep').length,
        lineW: getComputedStyle(document.querySelector('.chart-zoom .band-line')).strokeWidth,
      };
    });
    // PWA 独立窗口里不能调 requestFullscreen（会被拒并把浮层秒关）
    expect(info.fsCalls).toBe(0);
    expect(info.style).toEqual({ w: '844px', h: '390px', transform: 'translateX(390px) rotate(90deg)' });
    expect(info.body).toEqual([824, 338]);
    expect(Number(info.svg[0])).toBe(824);
    expect(Number(info.svg[1])).toBeLessThanOrEqual(info.body[1]);
    expect(info.panels).toBe(3);
    expect(info.names).toEqual(['日出', '真太阳正午', '日落']);
    for (const r of info.ranges) expect(r.trim()).toMatch(/^\d{2}:\d{2} – \d{2}:\d{2}$/);
    expect(info.chips).toBe(6);
    expect(info.seps).toBe(0);
    // 放大视图曲线比普通图细一档（2px）
    expect(info.lineW).toBe('2px');
  });

  test('横屏 844×390：标题、比例尺切换、提示、✕ 并成一行；面板紧跟其后，不浪费顶部空白', async ({ page }) => {
    await prepare(page, { 'solar-noon-range-v1': 'd109', 'solar-noon-zoom-hint-v1': '1' });
    await mockStandalone(page, { lockRejects: true });
    await page.goto('/');
    await ready(page);
    await openZoom(page);
    await page.setViewportSize({ width: 844, height: 390 });
    // 物理横屏后旋转自动取消
    await expect(page.locator('.chart-zoom')).not.toHaveClass(/is-rotated/);
    await page.waitForTimeout(400);

    const geo = await page.evaluate(() => {
      const z = document.querySelector('.chart-zoom').getBoundingClientRect();
      const head = document.querySelector('.chart-zoom-head').getBoundingClientRect();
      const kids = [...document.querySelector('.chart-zoom-head').children].map((el) => {
        const r = el.getBoundingClientRect();
        return { cls: el.className, top: r.top, bottom: r.bottom, cy: r.top + r.height / 2, left: r.left, right: r.right, h: r.height };
      });
      const body = document.querySelector('.chart-zoom-body').getBoundingClientRect();
      const panel = document.querySelector('.chart-zoom .band-panel').getBoundingClientRect();
      const svg = document.querySelector('.chart-zoom .chart-svg').getBoundingClientRect();
      return {
        overlay: { top: z.top, bottom: z.bottom, left: z.left, right: z.right },
        head: { top: head.top, bottom: head.bottom, h: head.height },
        kids,
        bodyH: body.height,
        panelTopFromOverlay: panel.top - z.top,
        panelTopFromBody: panel.top - body.top,
        svgBottom: svg.bottom,
        bodyBottom: body.bottom,
      };
    });
    // 四个子项都在同一行（垂直中心一致，整行高度 ≤ 34）
    for (const k of geo.kids) expect(Math.abs(k.cy - geo.kids[0].cy)).toBeLessThanOrEqual(3);
    expect(geo.head.h).toBeLessThanOrEqual(34);
    expect(geo.kids.map((k) => k.cls)).toEqual(['chart-zoom-title', 'scale-seg', 'chart-zoom-hint', 'chart-zoom-close']);
    // ✕ 贴在右上角，标题在左侧
    const close = geo.kids[3];
    expect(geo.overlay.right - close.right).toBeLessThanOrEqual(14);
    expect(close.right - close.right).toBe(0);
    expect(Math.abs(close.h - 30)).toBeLessThanOrEqual(1);
    expect(geo.kids[0].left - geo.overlay.left).toBeLessThanOrEqual(14);
    expect(geo.kids[0].right).toBeLessThan(geo.kids[1].left);
    // 没有独立的提示行：面板顶部距浮层顶 ≤ 75px（旧版约 89px+），几乎贴着标题行
    expect(geo.head.bottom).toBeLessThanOrEqual(geo.overlay.top + 46);
    expect(geo.panelTopFromOverlay).toBeLessThanOrEqual(75);
    // 图表不溢出
    expect(geo.svgBottom).toBeLessThanOrEqual(geo.bodyBottom + 1);
  });
});

test.describe('放大视图 · 关闭方式与普通视图保护', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

  test('✕ 与系统返回键（浏览器后退）都只关浮层：不离开页面，关闭后普通走势图完好', async ({ page }) => {
    await prepare(page, { 'solar-noon-range-v1': 'd109', 'solar-noon-zoom-hint-v1': '1' });
    await mockStandalone(page, { lockRejects: true });
    await page.goto('/');
    await ready(page);
    await openZoom(page);
    await expect(page.locator('.chart-zoom .band-panel')).toHaveCount(3);
    // 关闭按钮
    await page.getByRole('button', { name: '关闭放大视图' }).click();
    await expect(page.locator('.chart-zoom')).toHaveCount(0);
    await expect(page.locator('.hero-time')).toBeVisible();
    // 普通图没有 viewer 版式残留
    await expect(page.locator('.trend-card .band-panel')).toHaveCount(0);
    await expect(page.locator('#trend .chart-svg')).toBeVisible();
    await expect(page.locator('#trend .band-sep')).toHaveCount(2);

    // 重新打开，再用系统返回键关闭
    await openZoom(page);
    await page.goBack();
    await expect(page.locator('.chart-zoom')).toHaveCount(0);
    await expect(page.locator('.hero-time')).toBeVisible();
    expect(page.url()).toContain('127.0.0.1:4173');
  });

  test('横屏首次进入提示「点右上角 ✕ 退出」，4.5 秒后消失并只提示一次', async ({ page }) => {
    await prepare(page, { 'solar-noon-range-v1': 'd109' });
    await mockStandalone(page, { lockRejects: true });
    await page.goto('/');
    await ready(page);
    await openZoom(page);
    const hint = page.locator('.chart-zoom-hint');
    await expect(hint).toHaveText('点右上角 ✕ 退出');
    expect(await page.evaluate(() => localStorage.getItem('solar-noon-zoom-hint-v1'))).toBe('1');
    await expect(hint).toHaveText('', { timeout: 6500 });
    await page.getByRole('button', { name: '关闭放大视图' }).click();
    await openZoom(page);
    await expect(page.locator('.chart-zoom-hint')).toHaveText('');
  });

  test('普通网页（非独立窗口）也会尝试全屏，但被拒时浮层照常打开', async ({ page }) => {
    await prepare(page, { 'solar-noon-range-v1': 'd109', 'solar-noon-zoom-hint-v1': '1' });
    await mockFullscreenDenied(page);
    await page.goto('/');
    await ready(page);
    await openZoom(page);
    expect(await page.evaluate(() => window.__fsCalls)).toBeGreaterThanOrEqual(1);
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: '关闭放大视图' }).click();
    await expect(page.locator('.chart-zoom')).toHaveCount(0);
  });
});

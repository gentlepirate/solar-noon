import { test, expect } from '@playwright/test';
import { prepare, ready } from './helpers.js';

test.describe('PWA：manifest / Service Worker / 离线可用 / 可安装性', () => {
  test('manifest 内容与图标齐全；sw.js 已生成并预缓存产物；SW 注册并控制页面', async ({ page, request, context }) => {
    await prepare(page);
    await page.goto('/');
    await ready(page);

    // manifest
    const manifestRes = await request.get('/manifest.webmanifest');
    expect(manifestRes.status()).toBe(200);
    const manifest = await manifestRes.json();
    expect(manifest.name).toContain('真太阳正午');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
    const sizes = manifest.icons.map((i) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    expect(manifest.icons.some((i) => /maskable/.test(i.purpose || ''))).toBe(true);
    for (const icon of manifest.icons) {
      const res = await request.get('/' + icon.src.replace(/^\.\//, ''));
      expect(res.status(), icon.src).toBe(200);
    }
    // 页面里声明了 manifest 与 apple-touch-icon
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', /manifest\.webmanifest$/);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);

    // sw.js
    const swRes = await request.get('/sw.js');
    expect(swRes.status()).toBe(200);
    const swText = await swRes.text();
    expect(swText).toContain("solar-noon-'");
    expect(swText).toContain("'./'");
    expect(swText).toContain('manifest.webmanifest');
    expect(swText).toContain('icons/icon-512.png');

    // SW 注册并接管页面
    const swUrl = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      return reg.active ? reg.active.scriptURL : null;
    });
    expect(swUrl).toMatch(/\/sw\.js$/);
    await page.reload();
    await ready(page);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

    // 缓存名带内容哈希；缓存里包含首页与 manifest
    const cacheInfo = await page.evaluate(async () => {
      const keys = await caches.keys();
      const name = keys.find((k) => k.startsWith('solar-noon-'));
      const cache = await caches.open(name);
      const reqs = await cache.keys();
      return { keys, name, urls: reqs.map((r) => r.url) };
    });
    expect(cacheInfo.name).toMatch(/^solar-noon-[0-9a-f]{12}$/);
    expect(cacheInfo.urls.some((u) => /\/$/.test(u))).toBe(true);
    expect(cacheInfo.urls.some((u) => u.endsWith('/manifest.webmanifest'))).toBe(true);

    // 可安装性：无 manifest / 图标 / SW 错误
    const client = await context.newCDPSession(page);
    const { installabilityErrors } = await client.send('Page.getInstallabilityErrors');
    expect(installabilityErrors).toEqual([]);
  });

  test('断网后刷新仍能打开（导航网络优先、断网回退缓存首页；静态资源缓存优先）', async ({ page, context }) => {
    await prepare(page);
    await page.goto('/');
    await ready(page);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // 第二次导航由 SW 控制并填充导航缓存
    await page.reload();
    await ready(page);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

    await context.setOffline(true);
    await page.reload();
    await ready(page);
    // 离线也能算出今日时刻、画出图表、渲染表格
    await expect(page.locator('.hero-time')).toHaveText(/^\d{2}:\d{2}:\d{2}$/);
    await expect(page.locator('#trend .chart-svg')).toBeVisible();
    await expect(page.locator('#table .table-scroll')).toHaveAttribute('aria-label', /共 57 天/);
    await expect(page.locator('.locbar-name strong')).toHaveText('沈阳');
    await context.setOffline(false);
  });
});

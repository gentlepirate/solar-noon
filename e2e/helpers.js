import { expect } from '@playwright/test';

export const ORIGIN = 'http://127.0.0.1:4173';

/**
 * 种子 localStorage（每次导航前执行）+ 拦截外部网络请求，保证 E2E 不依赖外网、结果可复现。
 * seed 里的键值会原样写入 localStorage（值一律字符串）。
 */
export async function prepare(page, seed = {}) {
  const merged = {
    // 默认锁定沈阳（手动城市）→ 不触发定位联网，结果确定；范围用应用默认档（4 周 = 57 天）
    'solar-noon-city-v1': '沈阳',
    ...seed,
  };
  await page.addInitScript((data) => {
    for (const [k, v] of Object.entries(data)) {
      if (v === null) continue;
      try {
        // 只补缺省值：刷新 / 二次导航时不覆盖用户在页面里改过的选择
        if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
      } catch {
        /* ignore */
      }
    }
  }, merged);
  await page.route('**/*', (route) => {
    const url = route.request().url();
    // 允许本地服务与 data: / blob:，其余一律拦掉（定位接口等外部请求）
    if (url.startsWith(ORIGIN) || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    return route.abort();
  });
}

/** 等页面首屏渲染完成 */
export async function ready(page) {
  await page.waitForSelector('.hero-time');
  await expect(page.locator('.hero-time')).toHaveText(/^\d{2}:\d{2}:\d{2}$/);
  await page.waitForSelector('#trend .chart-svg');
}

/** 移动端 + 已安装独立窗口（standalone）模拟：不请求全屏、锁横屏会被拒 */
export async function mockStandalone(page, { lockRejects = true } = {}) {
  await page.addInitScript((rejects) => {
    const orig = window.matchMedia.bind(window);
    window.matchMedia = (q) => {
      if (String(q).includes('display-mode: standalone')) {
        return { matches: true, media: String(q), addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} };
      }
      return orig(q);
    };
    window.__fsCalls = 0;
    try {
      // 挂到 Element.prototype：addInitScript 执行时 document.documentElement 可能还不存在
      Element.prototype.requestFullscreen = function () {
        window.__fsCalls += 1;
        return Promise.reject(new Error('standalone blocks fullscreen'));
      };
    } catch {
      /* ignore */
    }
    try {
      Object.defineProperty(window.screen.orientation, 'lock', {
        configurable: true,
        value: rejects ? () => Promise.reject(new Error('not allowed')) : () => Promise.resolve(),
      });
    } catch {
      /* ignore */
    }
  }, lockRejects);
}

/** 普通网页环境：记录 requestFullscreen 调用次数并一律拒绝（模拟浏览器/权限拒绝） */
export async function mockFullscreenDenied(page) {
  await page.addInitScript(() => {
    window.__fsCalls = 0;
    try {
      Element.prototype.requestFullscreen = function () {
        window.__fsCalls += 1;
        return Promise.reject(new Error('denied by test'));
      };
    } catch {
      /* ignore */
    }
  });
}

/** 解析 rgb(a) 字符串 → [r,g,b]（0-255） */
export function parseRgb(str) {
  const s = String(str).trim();
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (m) return m[1].split(',').slice(0, 3).map((n) => Number(n.trim()));
  const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    let x = hex[1];
    if (x.length === 3) x = x.split('').map((c) => c + c).join('');
    return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16));
  }
  throw new Error('not a color: ' + str);
}

/** WCAG 相对亮度与对比度 */
export function contrast(fg, bg) {
  const lum = ([r, g, b]) => {
    const f = (c) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const a = lum(fg);
  const b2 = lum(bg);
  const [hi, lo] = a > b2 ? [a, b2] : [b2, a];
  return (hi + 0.05) / (lo + 0.05);
}

/** 无横向滚动：文档宽度不超过视口宽度 */
export async function expectNoHorizontalScroll(page) {
  const { scrollW, innerW } = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
  }));
  expect(scrollW, '页面不应出现横向滚动').toBeLessThanOrEqual(innerW);
}

/** 在页面里读取某个元素的计算样式 */
export async function computed(page, selector, prop) {
  return page.evaluate(
    ({ sel, p }) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      return getComputedStyle(el)[p] || getComputedStyle(el).getPropertyValue(p);
    },
    { sel: selector, p: prop },
  );
}

import '@testing-library/jest-dom/vitest';

// 只在 jsdom 环境（组件测试）里补浏览器 API 的最小实现；node 环境的纯函数测试不受影响
if (typeof window !== 'undefined') {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      constructor(cb) {
        this.cb = cb;
      }
      observe(el) {
        if (typeof this.cb === 'function') this.cb([{ target: el, contentRect: el.getBoundingClientRect() }], this);
      }
      unobserve() {}
      disconnect() {}
    };
  }
  if (typeof globalThis.requestAnimationFrame === 'undefined') {
    globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
    globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
  }
  if (typeof window.scrollTo === 'undefined' || !window.scrollTo.length) {
    // jsdom 的 scrollTo 未实现会打印错误，测试里用不到滚动位置
    window.scrollTo = () => {};
  }
  if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};
  if (!Element.prototype.animate) Element.prototype.animate = () => ({ cancel() {}, finished: Promise.resolve() });
}

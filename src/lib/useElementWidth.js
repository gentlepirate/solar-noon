import { useEffect, useRef, useState } from 'react';

/**
 * 观察某个元素的渲染宽度（CSS px）。图表用它把 viewBox 宽度设成真实像素宽，
 * 这样 SVG 里的字号在手机和桌面都是 12–13px，不需要横向滚动。
 * @returns {[React.RefObject<HTMLElement>, number]}
 */
export function useElementWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setWidth(el.clientWidth);
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return [ref, width];
}

/**
 * 同时观察元素宽高（CSS px）。横屏放大视图用它按可用高度决定三段曲线的高度；
 * 返回的 setter 可直接当 ref 用（元素条件挂载时也能重新开始观察）。
 * @returns {[(el: HTMLElement|null) => void, number, number]}
 */
export function useElementSize() {
  const [el, setEl] = useState(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!el) return undefined;
    const update = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);

  return [setEl, size.width, size.height];
}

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

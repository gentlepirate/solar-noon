/** 页面用到的内联 SVG 图标（颜色跟随 currentColor / CSS 变量） */

export function BrandMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true" className="brand-mark">
      <circle cx="16" cy="15" r="5.6" fill="var(--accent)" />
      <g stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" fill="none">
        <path d="M16 3v3.2M5.2 15h3.2M23.6 15h3.2M8.4 7.4l2.3 2.3M21.3 20.3l2.3 2.3M23.6 7.4l-2.3 2.3M10.7 20.3l-2.3 2.3" />
      </g>
      <path d="M4 25.6h24" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function SunIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" />
      <path d="M12 2.6v2.1M12 19.3v2.1M2.6 12h2.1M19.3 12h2.1M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M18.6 5.4l-1.5 1.5M6.9 17.1l-1.5 1.5" />
    </svg>
  );
}

export function MoonIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a.6.6 0 0 0-.77-.77A9.8 9.8 0 1 0 20.97 15.37a.6.6 0 0 0-.77-.77Z" />
    </svg>
  );
}

export function PinIcon({ size = 19 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21.5s6.8-6.1 6.8-11.4a6.8 6.8 0 1 0-13.6 0c0 5.3 6.8 11.4 6.8 11.4Z" />
      <circle cx="12" cy="10" r="2.4" />
    </svg>
  );
}

export function CrosshairIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="6.4" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <path d="M12 2.5v3.4M12 18.1v3.4M2.5 12h3.4M18.1 12h3.4" />
    </svg>
  );
}

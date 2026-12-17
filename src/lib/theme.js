/**
 * 主题（浅色 / 深色）解析与持久化：纯逻辑，不依赖 React，可在 Node 里测试。
 *
 * 规则：手动切换过（localStorage 里有 'dark' / 'light'）就用存的；
 *       否则跟随系统 prefers-color-scheme（手机深色模式下自动深色，避免白面板晃眼）。
 * 存储键 solar-noon-theme-v2：只有手动切换才写入——v1 曾把默认值也写进去，无法区分是否手动选择，故升级。
 */
export const THEME_KEY = 'solar-noon-theme-v2';

function safeLocalStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** 读手动保存的主题；没有 / 非法值返回 null */
export function readStoredTheme(storage = safeLocalStorage()) {
  try {
    const v = storage && storage.getItem(THEME_KEY);
    return v === 'dark' || v === 'light' ? v : null;
  } catch {
    return null;
  }
}

/** 写手动选择的主题；不可用（隐私模式等）时不抛错，返回是否写入成功 */
export function writeStoredTheme(theme, storage = safeLocalStorage()) {
  if (theme !== 'dark' && theme !== 'light') return false;
  try {
    if (!storage) return false;
    storage.setItem(THEME_KEY, theme);
    return true;
  } catch {
    return false;
  }
}

/** 系统是否偏好深色（不支持 matchMedia 时按浅色处理） */
export function prefersDarkScheme(
  matchMediaImpl = typeof window !== 'undefined' && window.matchMedia
    ? (q) => window.matchMedia(q)
    : null,
) {
  try {
    return !!(matchMediaImpl && matchMediaImpl('(prefers-color-scheme: dark)').matches);
  } catch {
    return false;
  }
}

/** 纯函数：已存主题优先，否则跟随系统 */
export function resolveTheme(saved, systemPrefersDark) {
  if (saved === 'dark' || saved === 'light') return saved;
  return systemPrefersDark ? 'dark' : 'light';
}

/** 首屏主题（index.html 内联脚本同逻辑）：手动选择 > 系统深浅色 */
export function initialTheme({
  storage = safeLocalStorage(),
  matchMediaImpl = typeof window !== 'undefined' && window.matchMedia
    ? (q) => window.matchMedia(q)
    : null,
} = {}) {
  return resolveTheme(readStoredTheme(storage), prefersDarkScheme(matchMediaImpl));
}

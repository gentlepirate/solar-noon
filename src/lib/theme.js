/**
 * 主题（跟随系统 / 白天 / 黑夜）解析与持久化：纯逻辑，不依赖 React，可在 Node 里测试。
 *
 * 规则：
 *   - 三档模式 themeMode：'system'（默认，跟随系统）| 'light'（白天）| 'dark'（黑夜）；
 *   - 手动选过白天 / 黑夜就存进 localStorage；选「跟随系统」= 删掉这个键（缺省即跟随系统）；
 *   - 跟随系统时监听 prefers-color-scheme 实时变化（手机深色模式下自动深色，避免白面板晃眼）。
 * 存储键 solar-noon-theme-v2：只有手动选白天 / 黑夜才写入——v1 曾把默认值也写进去，无法区分是否手动选择，故升级。
 */
export const THEME_KEY = 'solar-noon-theme-v2';
export const THEME_MODES = ['system', 'light', 'dark'];

function safeLocalStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** 读手动保存的白天 / 黑夜；没有 / 非法值返回 null（= 跟随系统） */
export function readStoredTheme(storage = safeLocalStorage()) {
  try {
    const v = storage && storage.getItem(THEME_KEY);
    return v === 'dark' || v === 'light' ? v : null;
  } catch {
    return null;
  }
}

/** 读主题模式：'system' | 'light' | 'dark'（缺省 'system'） */
export function readThemeMode(storage = safeLocalStorage()) {
  return readStoredTheme(storage) || 'system';
}

/**
 * 写主题模式：'light' / 'dark' 写入存储；'system' 删掉存储键（回到默认跟随系统）。
 * 不可用（隐私模式等）时不抛错，返回是否成功。
 */
export function writeStoredTheme(mode, storage = safeLocalStorage()) {
  if (mode !== 'dark' && mode !== 'light' && mode !== 'system') return false;
  try {
    if (!storage) return false;
    if (mode === 'system') storage.removeItem(THEME_KEY);
    else storage.setItem(THEME_KEY, mode);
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

/** 纯函数：已选的白天 / 黑夜优先；'system' / null / 其它非法值 → 跟随系统 */
export function resolveTheme(mode, systemPrefersDark) {
  if (mode === 'dark' || mode === 'light') return mode;
  return systemPrefersDark ? 'dark' : 'light';
}

/** 首屏主题（index.html 内联脚本同逻辑）：白天 / 黑夜 > 系统深浅色 */
export function initialTheme({
  storage = safeLocalStorage(),
  matchMediaImpl = typeof window !== 'undefined' && window.matchMedia
    ? (q) => window.matchMedia(q)
    : null,
} = {}) {
  return resolveTheme(readStoredTheme(storage), prefersDarkScheme(matchMediaImpl));
}

import { describe, expect, it } from 'vitest';
import {
  THEME_KEY,
  initialTheme,
  prefersDarkScheme,
  readStoredTheme,
  resolveTheme,
  writeStoredTheme,
} from './theme.js';

function fakeStorage(init = {}) {
  const data = new Map(Object.entries(init));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    data,
  };
}

describe('主题解析（无 React 纯函数）', () => {
  it('已存 dark / light 优先于系统偏好', () => {
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('没有手动选择时跟随系统深浅色', () => {
    expect(resolveTheme(null, true)).toBe('dark');
    expect(resolveTheme(null, false)).toBe('light');
    expect(resolveTheme('bogus', true)).toBe('dark');
  });

  it('存储键是 v2；v1 里旧的自动写入值不再影响主题', () => {
    expect(THEME_KEY).toBe('solar-noon-theme-v2');
    const storage = fakeStorage({ 'solar-noon-theme-v1': 'light' });
    expect(readStoredTheme(storage)).toBeNull();
    expect(initialTheme({ storage, matchMediaImpl: () => ({ matches: true }) })).toBe('dark');
  });

  it('读 / 写 / 非法值', () => {
    const storage = fakeStorage();
    expect(readStoredTheme(storage)).toBeNull();
    expect(writeStoredTheme('dark', storage)).toBe(true);
    expect(readStoredTheme(storage)).toBe('dark');
    expect(writeStoredTheme('light', storage)).toBe(true);
    expect(readStoredTheme(storage)).toBe('light');
    expect(writeStoredTheme('blue', storage)).toBe(false);
    expect(readStoredTheme(storage)).toBe('light');
  });

  it('localStorage / matchMedia 抛错或缺失时不崩溃（回退浅色）', () => {
    const throwing = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('blocked');
      },
    };
    expect(readStoredTheme(throwing)).toBeNull();
    expect(writeStoredTheme('dark', throwing)).toBe(false);
    expect(prefersDarkScheme(() => { throw new Error('nope'); })).toBe(false);
    expect(prefersDarkScheme(null)).toBe(false);
    expect(initialTheme({ storage: throwing, matchMediaImpl: null })).toBe('light');
  });

  it('prefersDarkScheme 读取 (prefers-color-scheme: dark)', () => {
    const calls = [];
    const mm = (q) => {
      calls.push(q);
      return { matches: true };
    };
    expect(prefersDarkScheme(mm)).toBe(true);
    expect(calls).toEqual(['(prefers-color-scheme: dark)']);
  });
});

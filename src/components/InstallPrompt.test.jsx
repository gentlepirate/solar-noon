// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import InstallPrompt from './InstallPrompt.jsx';
import { installMatchMedia } from '../test/helpers.js';

let mm;
beforeEach(() => {
  localStorage.clear();
  mm = installMatchMedia();
});
afterEach(() => {
  cleanup();
  mm.restore();
});

function fireInstallPrompt({ outcome = 'accepted' } = {}) {
  const ev = new Event('beforeinstallprompt', { cancelable: true });
  const prompt = vi.fn(() => Promise.resolve());
  Object.defineProperty(ev, 'prompt', { value: prompt });
  Object.defineProperty(ev, 'userChoice', { value: Promise.resolve({ outcome }) });
  act(() => {
    window.dispatchEvent(ev);
  });
  return { ev, prompt };
}

describe('InstallPrompt · 「装到桌面」悬浮条', () => {
  it('未触发 beforeinstallprompt 时不显示（不要常驻按钮）', () => {
    render(<InstallPrompt />);
    expect(screen.queryByRole('region', { name: '安装到桌面' })).toBeNull();
  });

  it('可安装时出现悬浮条；点「安装」调起浏览器安装确认，接受后消失', async () => {
    render(<InstallPrompt />);
    const { ev, prompt } = fireInstallPrompt({ outcome: 'accepted' });
    expect(ev.defaultPrevented).toBe(true);
    const bar = await screen.findByRole('region', { name: '安装到桌面' });
    expect(bar).toHaveTextContent('装到桌面');
    expect(bar).toHaveTextContent('像 App 一样打开，断网也能用');
    fireEvent.click(screen.getByRole('button', { name: '安装' }));
    expect(prompt).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('region', { name: '安装到桌面' })).toBeNull());
  });

  it('点「安装」后先收起；用户取消（dismissed）时再次触发 beforeinstallprompt 仍会出现', async () => {
    render(<InstallPrompt />);
    fireInstallPrompt({ outcome: 'dismissed' });
    await screen.findByRole('region', { name: '安装到桌面' });
    fireEvent.click(screen.getByRole('button', { name: '安装' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: '安装到桌面' })).toBeNull());
    fireInstallPrompt({ outcome: 'dismissed' });
    expect(await screen.findByRole('region', { name: '安装到桌面' })).toBeTruthy();
  });

  it('点 ✕ 后写入 solar-noon-install-dismiss-v1 并不再提示', async () => {
    const { unmount } = render(<InstallPrompt />);
    fireInstallPrompt();
    await screen.findByRole('region', { name: '安装到桌面' });
    fireEvent.click(screen.getByRole('button', { name: '不再提示' }));
    expect(screen.queryByRole('region', { name: '安装到桌面' })).toBeNull();
    expect(localStorage.getItem('solar-noon-install-dismiss-v1')).toBe('1');
    unmount();
    render(<InstallPrompt />);
    fireInstallPrompt();
    expect(screen.queryByRole('region', { name: '安装到桌面' })).toBeNull();
  });

  it('已安装 / 独立窗口（display-mode: standalone）里不显示', () => {
    mm.set('(display-mode: standalone)', true);
    render(<InstallPrompt />);
    fireInstallPrompt();
    expect(screen.queryByRole('region', { name: '安装到桌面' })).toBeNull();
  });

  it('appinstalled 事件后隐藏', async () => {
    render(<InstallPrompt />);
    fireInstallPrompt();
    await screen.findByRole('region', { name: '安装到桌面' });
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(screen.queryByRole('region', { name: '安装到桌面' })).toBeNull();
  });
});

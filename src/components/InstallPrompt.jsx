import { useEffect, useState } from 'react';
import { InstallIcon } from './Icons.jsx';

const DISMISS_KEY = 'solar-noon-install-dismiss-v1';

/** 是否已经在独立窗口里运行（已安装的 PWA / iOS 主屏幕应用） */
function isStandalone() {
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  } catch {
    return false;
  }
}

/**
 * 「装到桌面」悬浮条：只在浏览器判定站点可安装（beforeinstallprompt 触发）时出现。
 * 点「安装」调起浏览器自带的安装确认；点 ✕ 之后不再提示（localStorage 记住）。
 * 已安装 / 独立窗口 / iOS Safari（无此事件）都不显示。
 */
export default function InstallPrompt() {
  const [deferred, setDeferred] = useState(null);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (dismissed || isStandalone()) return undefined;
    const onPrompt = (event) => {
      event.preventDefault();
      setDeferred(event);
    };
    const onInstalled = () => {
      setDeferred(null);
      setDismissed(true);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [dismissed]);

  if (!deferred || dismissed) return null;

  const install = async () => {
    const promptEvent = deferred;
    setDeferred(null);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice && choice.outcome === 'accepted') setDismissed(true);
    } catch {
      /* 用户关掉安装弹窗或浏览器不支持，忽略 */
    }
  };

  const close = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* localStorage 不可用时只在本页隐藏 */
    }
  };

  return (
    <div className="install-bar" role="region" aria-label="安装到桌面">
      <span className="install-badge" aria-hidden="true">
        <InstallIcon size={18} />
      </span>
      <span className="install-text">
        <strong>装到桌面</strong>
        <span className="install-sub">像 App 一样打开，断网也能用</span>
      </span>
      <button className="install-btn" type="button" onClick={install}>
        安装
      </button>
      <button className="install-close" type="button" onClick={close} aria-label="不再提示">
        ✕
      </button>
    </div>
  );
}

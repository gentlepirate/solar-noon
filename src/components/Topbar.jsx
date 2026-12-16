import { BrandMark, GitHubIcon, MoonIcon, SunIcon } from './Icons.jsx';

const REPO_URL = 'https://github.com/gentlepirate/solar-noon';

/** 顶栏：品牌 + 主题切换（浅色为默认，深色通过 data-theme 切换） */
export default function Topbar({ theme, onToggleTheme }) {
  const next = theme === 'light' ? '深色' : '浅色';
  return (
    <header className="topbar">
      <div className="wrap topbar-inner">
        <a className="brand" href="#top" aria-label="真太阳正午，回到顶部">
          <BrandMark />
          <span className="brand-name">真太阳时 · 正午</span>
          <span className="brand-sub">TRUE SOLAR NOON</span>
        </a>
        <div className="topbar-right">
          <span className="topbar-hint">本地计算 · 定位时联网</span>
          <a
            className="gh-link"
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="在 GitHub 上查看项目源码"
            title="GitHub 仓库：gentlepirate/solar-noon"
          >
            <GitHubIcon size={15} />
            <span>GitHub</span>
          </a>
          <button
            className="theme-toggle"
            type="button"
            onClick={onToggleTheme}
            aria-label={`切换到${next}主题`}
            title={`切换到${next}主题`}
          >
            <span className={`tt-opt ${theme === 'light' ? 'is-on' : ''}`}><SunIcon size={15} /></span>
            <span className={`tt-opt ${theme === 'dark' ? 'is-on' : ''}`}><MoonIcon size={14} /></span>
          </button>
        </div>
      </div>
    </header>
  );
}

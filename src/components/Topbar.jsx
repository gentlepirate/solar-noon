import { BrandMark, GitHubIcon, MoonIcon, SunIcon, SystemIcon } from './Icons.jsx';

const REPO_URL = 'https://github.com/gentlepirate/solar-noon';

/** 主题三档：跟随系统（默认）/ 白天 / 黑夜 */
const THEME_OPTIONS = [
  { mode: 'system', label: '跟随系统', title: '跟随系统：外观随手机 / 电脑的深浅色设置自动切换（默认）', Icon: SystemIcon, size: 15 },
  { mode: 'light', label: '白天', title: '白天：浅色主题', Icon: SunIcon, size: 15 },
  { mode: 'dark', label: '黑夜', title: '黑夜：深色主题', Icon: MoonIcon, size: 14 },
];

/** 顶栏：品牌 + 主题三档切换（跟随系统 / 白天 / 黑夜） */
export default function Topbar({ themeMode = 'system', onThemeChange }) {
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
          <div className="theme-toggle" role="group" aria-label="主题外观">
            {THEME_OPTIONS.map(({ mode, label, title, Icon, size }) => (
              <button
                key={mode}
                type="button"
                className={`tt-opt${themeMode === mode ? ' is-on' : ''}`}
                aria-pressed={themeMode === mode}
                aria-label={label}
                title={title}
                onClick={() => onThemeChange && onThemeChange(mode)}
              >
                <Icon size={size} />
                <span className="tt-label">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}

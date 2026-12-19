# 真太阳正午 · 日出 · 正午 · 日落

一个 **React 19 + Vite 8** 的单页应用：按当前地点，算出每天的**日出、真太阳时 12:00（太阳上中天）、日落**对应的**钟表时间**，用一张「日出 / 正午 / 日落三段合并」的走势图（纵轴默认各自放大，也可切换同比例尺）、逐日数据表和原理卡片讲清楚它们为什么不是简单的 6:00 / 12:00 / 18:00。

时间范围可选 **3 天 / 1 周 / 2 周 / 4 周 / 1 个月 / 2 个月 / 3 个月 / 4 个月 / 6 个月 / 9 个月 / 1 年 / 2 年 / 3 年 / 5 年** 共 14 个预设，还可以用一条**对数滑块**在「前后 3 天 ↔ 前后 5 年」之间连续调（最长前后各 5 年，共 3653 天 ≈ 十年）；今天始终居中，默认前后 4 周，选择会记住。今天之后的日期用同一套公式做天文推算（不是天气预报）。

无后端、无图表库；所有天文计算都在浏览器本地完成，断网也能正常算历史与推算。定位会联网：**PC 版一律用 IP 定位服务**（ipwho.is → geojs.io）推测城市级位置；**手机版先请求浏览器定位，不可用时再按 IP 推测**；两次都失败才回退默认地点沈阳。地点、主题、时间范围、最近一次定位与 IP 结果都记在 localStorage。

在线版本（固定网址，GitHub Pages）：<https://gentlepirate.github.io/solar-noon/>　·　源码仓库：[gentlepirate/solar-noon](https://github.com/gentlepirate/solar-noon)（部署步骤见 [docs/GITHUB_PAGES.md](docs/GITHUB_PAGES.md)）。

![浅色主题 · 桌面端整页](docs/screenshots/desktop-light.png)

## 快速开始

要求 Node.js ≥ 22（Vite 8 需要 ≥ 20.19 / 22.12；开发时使用 22.19）。

```bash
npm install
npm run dev        # 本地开发 → http://localhost:5173
npm run build      # 构建 → dist/
npm run preview    # 预览构建产物 → http://localhost:4173
npm test           # 单测：纯函数 + 组件/集成（Vitest，16 个文件 / 178 个用例）
npm run test:e2e   # E2E（Playwright，chromium，5 个文件 / 24 个用例；自动 build + preview 4173）
npm run test:all   # 单测 + E2E 全跑
```

首次跑 E2E 前需要安装浏览器：`npx playwright install chromium`（Linux 上可加 `--with-deps`）。构建产物使用相对路径（`base: './'`），`dist/` 可以放到任意静态目录或子路径下。

## 测试

测试分三层，全部在本地跑、不依赖外网（E2E 用 `page.route` 拦掉外部请求并种子 localStorage，组件测试用 jsdom）：

- **纯函数单测**（`src/lib/*.test.js`）：天文公式（含与 sunrise-sunset.org 的独立参考值对照）、时间/时区、格式化、图表路径与刻度/比例尺、范围档位、城市、定位状态文案、IP 定位解析、主题规则。
- **组件 / 集成测试**（`src/components/*.test.jsx`、`src/App.test.jsx`，jsdom + React Testing Library）：三段图与放大视图（面板/胶囊/比例尺/浮层/返回键/提示一次）、范围滑块、虚拟滚动表格、安装条、主题三档（跟随系统 / 白天 / 黑夜）与手动固定、折叠面板默认收起与展开、两套范围独立、PC/手机定位策略与手动城市优先。
- **E2E**（`e2e/*.spec.js`，Playwright 对生产构建跑）：多宽度无横向滚动、数据与范围交互、手机放大视图（独立窗口不调全屏 + CSS 旋转横屏 + 头部单行 + 线宽）、深浅主题初始化与对比度、PWA（manifest / SW 接管 / 缓存名 / 可安装性 / 断网刷新）。

细节与踩坑见 [AGENTS.md](AGENTS.md) §7。

## 装到手机桌面（PWA）

在线版是一个**可安装的 PWA**：用安卓 Chrome（或 Edge 等支持 PWA 的浏览器）打开 <https://gentlepirate.github.io/solar-noon/>，页面底部会出现「装到桌面 · 安装」悬浮条，点一下再确认即可；也可以从浏览器菜单选「安装应用 / 添加到主屏幕」。装好后桌面多出太阳图标，点开是全屏窗口（没有地址栏），用在应用切换器里就像一个普通 App。首次打开时全部静态资源已由 Service Worker 缓存，**之后断网也能打开和计算**（只有定位会联网）。iOS Safari 没有安装提示条，可用「分享 → 添加到主屏幕」得到类似效果。

实现不依赖第三方库：

- `public/manifest.webmanifest` + `public/icons/`（192 / 512 与 maskable 各两档、apple-touch-icon 180，源文件 `icon.svg`）：应用名、图标、`display: standalone`、主题色。
- `vite.config.js` 的 `serviceWorker()` 插件：`npm run build` 时按产物内容哈希生成 `dist/sw.js`，预缓存首页、JS / CSS、manifest 与图标；页面导航联网优先、断网回退缓存，同源静态资源缓存优先，跨域请求（IP 定位）不拦截；站点更新后缓存名变化，旧缓存自动清理。
- `src/main.jsx` 仅生产构建注册 Service Worker（`./sw.js`）。
- `src/components/InstallPrompt.jsx`：监听 `beforeinstallprompt` 显示底部「装到桌面」悬浮条；点 ✕ 后不再提示（`solar-noon-install-dismiss-v1`）；独立窗口里不显示。

## 功能

- **01 今日**：今天真太阳正午的钟表时刻（到秒）与计算拆解；「此刻真太阳时」实时秒表、白昼进度条、距下一次真太阳正午的倒计时；日出、日落、昼长、正午太阳高度。
- **02 走势**：上方「时间范围」控件（**默认收起成一行摘要**「前后各 N 天 · 共 M 天」，点「调整」才展开 14 档：3 天 … 1 年 / 2 年 / 3 年 / 5 年，与一条对数滑块（前后 3 天 ↔ 前后 5 年，最长 3653 天））；**这组控件只影响走势图，与逐日数据各自独立**；选择会记住（预设存档位 id，滑块自定义存天数）。下方一张合并图：从上到下三段等高小坐标——日出 → 真太阳正午 → 日落，每段只画该时刻附近的时间，纵轴默认**各自放大**（每段按自己的数据范围单独取刻度）；也可切换为三段**共用同一把纵轴比例尺**（跨度与刻度步长完全相同，同样的分钟数在三段里对应同样的像素高度，所以三段的起伏幅度能直接比高低），段与段之间用虚线 + 断轴符号把无关时段压缩省略（所以段间不按时间比例，段内几十秒的变化也看得出来）；横轴共用日期，今天竖线贯穿三段，每段标出全局极值**并带日期**（如「07:32 · 11/18」；窗口超过一年时带年份「04:11 · 26/6/15」，不再写「最早 / 最晚」字样），**窗口跨多年时还会用较淡的小字标出逐年的局部极值**（窄屏放不下时只保留全局极值）；已发生部分实线 + 淡面积，今天之后虚线点 + 淡底。悬停/轻触任意一天，浮层一次列出当天日出、正午、较 12:00、日落和昼长。拖动滑块时大窗口的曲线会自动抽稀到约 800 点（松手立刻恢复全精度），十年档拖动也跟手。卡片右上角还有「各自放大 / 同比例尺」切换：默认**各自放大**（每段按自己的数据范围单独取刻度，起伏拉得更开）；切到**同比例尺**后三段共用一把纵轴尺子（跨度与步长相同），选择会记住。手机端卡片右侧还有「放大」按钮：点了进入整屏放大视图（普通网页里会尝试全屏 + 锁横屏，自动转成横屏；装成 PWA 的独立窗口里不请求全屏，只尝试锁横屏；锁不上时（独立窗口 / iOS 等）自动把整屏浮层转 90° 按横屏排版，把手机横过来（或系统自动旋转）就恢复正常横屏；转成横屏后第一次会提示「点右上角 ✕ 退出」，4.5 秒后自动消失、只提示一次），放大视图里三段各是一张独立的圆角面板——段头是「色点 + 段名 + 右侧时间范围」，全局极值是小圆角标签，不画断轴；顶部标题、比例尺切换、提示与 ✕ 并成一行，把高度尽量留给曲线；三段高度按可用高度自适应，一屏看全三条曲线；右上角 ✕、Esc 或系统返回退出。
- **03 逐日数据**：自带一组时间范围控件（同样默认收起成一行摘要，点「调整」展开预设与滑块；与走势图各自独立、分别记住；行数 = 2N+1，默认 57 行、最小 7 行、最大 3653 行；表格只渲染可视区附近的行，长窗口滚动依然顺滑）的逐日明细（正午、较 12:00、均时差、日出、日落、昼长），按日期正序、今天居中高亮、未来变浅并带「未来」标签；表头吸顶，打开或切换范围时自动滚到今天附近。
- **04 原理**：定义、经度修正、均时差、以及用当前地点与当天数据实时算出的完整公式——四张卡片**默认收起**，点标题展开；页脚的「计算说明」也默认收起。
- **地点**：顶部一条紧凑的地点栏（地点名 + 来源徽标 + 经纬度 / 时区 + 城市下拉 + 定位按钮；定位说明只在定位中 / 失败时出现）；默认**沈阳**；**PC 版一律用 IP 推测**（来源徽标「IP 推测」用虚线描边，注明城市级、可能不准），**手机版先请求浏览器定位，被拒 / 失败 / 浏览器不支持时再按 IP 推测**，IP 也失败才回退沈阳；定位结果缓存 7 天（IP 结果单独缓存 12 小时），下次打开直接复用，点「重新定位」强制刷新；顶部地点栏始终醒目显示**地点名 + 来源 + 经纬度 + 时区**；可手动切换 38 个内置城市，手动选过的城市始终优先、不会被自动定位覆盖。
- **主题**：右上角三档切换——**跟随系统 / 白天 / 黑夜**，默认「跟随系统」（随手机 / 电脑深浅色实时切换）；手动选白天或黑夜后记住选择，选回「跟随系统」即恢复跟随。
- **响应式**：桌面与手机（含 390px、320px）均无页面级横向滚动；图表字号随容器宽度自适应，窄屏横轴自动精简但始终保留今天的日期（长窗口改用每月 1 日做刻度，标签带年份时按实际宽度再过滤一次碰撞）。

![深色主题](docs/screenshots/desktop-dark.png)
![十年档 · 3653 天（逐年标出局部最早 / 最晚）](docs/screenshots/desktop-year.png)
![移动端](docs/screenshots/mobile-top.png)
![手机横屏放大视图](docs/screenshots/mobile-zoom.png)

## 目录结构

```text
solar-noon/
├─ index.html                 # 入口 HTML；首帧前内联恢复主题 + PWA meta（manifest / apple-touch-icon / theme-color）
├─ vite.config.js             # base: './' + react() + serviceWorker()（构建时生成 sw.js 预缓存全部产物）
├─ public/                    # 原样进 dist 的 PWA 静态资源：manifest.webmanifest、icons/（192/512 + maskable + apple-touch-icon，icon.svg 为源文件）
├─ .github/workflows/deploy.yml # GitHub Pages 自动部署（push main → 单测 → build → E2E → Pages）
├─ e2e/                       # Playwright E2E：layout / data / zoom / theme / pwa + helpers.js
├─ vitest.config.js           # Vitest 配置（node 默认，组件测试用 `// @vitest-environment jsdom`）
├─ playwright.config.js       # Playwright 配置（chromium，webServer = build + preview 4173）
├─ docs/
│  ├─ ASTRONOMY.md            # 天文公式、单位约定、精度验证记录
│  ├─ DESIGN.md               # 页面结构、设计变量、图表与交互细节
│  ├─ GITHUB_PAGES.md         # 部署到 GitHub Pages（建仓库、开 Pages、验收）
│  └─ screenshots/            # 文档用截图
├─ src/
│  ├─ main.jsx                # React 挂载 + 生产环境注册 Service Worker
│  ├─ test/                   # 单测公共设施：setup.js、helpers.js
│  ├─ App.jsx                 # 唯一的状态持有者 + 数据流编排（+ App.test.jsx 集成测试）
│  ├─ styles.css              # 全部样式；配色只在顶部 CSS 变量里
│  ├─ components/
│  │  ├─ Topbar.jsx           # 品牌 + GitHub 仓库链接 + 主题三档（跟随系统 / 白天 / 黑夜）
│  │  ├─ Fold.jsx             # 通用折叠面板（次要内容默认收起）
│  │  ├─ LocationBar.jsx      # 地点栏（城市下拉 / 定位按钮）
│  │  ├─ SectionHead.jsx      # 区块标题行
│  │  ├─ Hero.jsx             # 01 今日 + 实时卡片 + 四格数据条
│  │  ├─ RangeBar.jsx         # 时间范围控件（14 预设 + 对数滑块），走势图与逐日数据各用一份
│  │  ├─ TrendSection.jsx     # 02 走势：时间范围控件 + 合并图卡片
│  │  ├─ SolarBandsChart.jsx  # 合并走势图：三段纵轴（日出 / 正午 / 日落），手写 SVG
│  │  ├─ DataTable.jsx        # 03 逐日数据表（固定行高虚拟滚动）
│  │  ├─ Theory.jsx           # 04 原理四卡片
│  │  ├─ InstallPrompt.jsx    # 「装到桌面」悬浮条（PWA，仅浏览器判定可安装时出现）
│  │  └─ Icons.jsx            # 内联 SVG 图标
│  └─ lib/                    # 纯函数库 + 对应单元测试（*.test.js）
│     ├─ astro.js             # 太阳位置 / 均时差 / 正午 / 日出日落
│     ├─ time.js              # 时区、日期工具（含 rangeAround 居中窗口）
│     ├─ format.js            # 时间、时长、经纬度文案格式化
│     ├─ chart.js             # 单调三次插值路径、坐标轴步长、纵轴取整（niceScale）、三段比例尺（bandScales：同比例尺 / 各自放大）、横轴刻度（含每月 1 日）、标签碰撞过滤、局部极值
│     ├─ range.js             # 时间范围档位（3 天 … 5 年）、对数滑块映射与存档编码
│     ├─ ipGeo.js             # IP 定位兜底（ipwho.is → geojs.io，6 s 超时、12 h 缓存）
│     ├─ theme.js            # 主题规则纯函数（跟随系统 / 白天 / 黑夜三档，读/写 solar-noon-theme-v2）
│     ├─ cities.js            # 内置城市、球面距离、最近城市
│     ├─ geoStatus.js         # 地点来源/定位状态文案
│     └─ useElementWidth.js   # 测量容器宽度的 React Hook
└─ AGENTS.md                  # 给 AI 协作者的工程说明
```

## 口径与精度

- **真太阳时 12:00** = 太阳上中天（太阳时角为 0°、影子最短）的瞬间。只与日期、经纬度、时区有关，与海拔、天气无关。
- 公式：`钟表正午 = 12:00 − 4 × (经度 − 时区中央经线) − 均时差`；东八区中央经线为 120°E。
- 太阳位置采用 NOAA Solar Calculator 方程组（源自 Meeus《Astronomical Algorithms》）。正午时刻误差约在半分钟以内，日出/日落取太阳上缘、含 −0.833° 大气折射，误差约 ±1 分钟。展示精确到秒只是四舍五入，不代表秒级精度。
- 与独立数据源对照（sunrise-sunset.org，2026-12-16 抓取）：沈阳 2026-12-16 正午相差 +2 秒，2026-11-19 相差 −1 秒；详见 [docs/ASTRONOMY.md](docs/ASTRONOMY.md)。
- 时区用 IANA 名称与 `Intl` 换算；定位到国外时使用设备时区，未做经纬度→时区的反查。IP 推测只给城市级坐标（通常偏差几到几十公里，城市内的正午时刻差可忽略到秒级，但跨时区/边境可能算错），所以界面会明确标注「IP 推测 · 城市级，可能不准」。
- **今天之后**（未来部分）与过去用完全相同的方程组推算，只依赖日期与经纬度，不需要气象数据，因此同样满足上面的精度；界面上用虚线、淡色与「未来 / 推算」文案与已发生的日子区分。时间窗口最长约十年（前后各 5 年），仍在 NOAA 方程组适用的 1900–2100 年区间内，精度不变。

## 文档索引

| 文档 | 给谁看 | 内容 |
| --- | --- | --- |
| [AGENTS.md](AGENTS.md) | AI 协作者 / 新加入的工程师 | 架构、单向数据流、必须遵守的不变量、常见改动怎么做、测试要求、已知坑 |
| [docs/ASTRONOMY.md](docs/ASTRONOMY.md) | 要改算法或核对数值的人 | 公式推导、NOAA 方程组、迭代步骤、精度验证表、年内规律 |
| [docs/DESIGN.md](docs/DESIGN.md) | 要改界面/交互的人 | 页面结构、组件树、设计变量、图表实现、响应式与可访问性 |
| [docs/GITHUB_PAGES.md](docs/GITHUB_PAGES.md) | 要把站点发布成固定网址的人 | GitHub 建仓库、上传（Desktop / 命令行）、开启 GitHub Actions Pages、验收清单、常见问题、可选 token |

## 修改前请先看

- 改算法或公式 → 同步更新 `src/lib/astro.test.js` 与 `docs/ASTRONOMY.md`；`npm test` 必须全绿。
- 改界面 / 交互 / PWA → 同步更新对应组件测试与 E2E（`e2e/*.spec.js`），交付前跑 `npm test && npm run build && npm run test:e2e`。
- 改配色 → 只改 `src/styles.css` 顶部两套 CSS 变量，浅色与深色都要检查。
- 改时间范围档位 → `src/lib/range.js` 的 `RANGE_PRESETS`（每档 `before` 与 `after` 必须相等，今天居中）；滑块范围由 `MIN_SIDE_DAYS` / `MAX_SIDE_DAYS` / `SLIDER_MAX` 决定，其余文案会跟随档位与 `days.length` 自动更新。
- 更完整的约定与避坑清单见 [AGENTS.md](AGENTS.md)。

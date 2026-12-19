# AGENTS.md — 给 AI 协作者的工程说明

先读完这一页再改代码。读完后你应该清楚：数据从哪来、什么不能改坏、改某个东西要动哪些文件、怎么验证。

## 1. 这是什么

React 19 + Vite 8 的单页应用（`type: module`，无后端、无图表库；天文计算全部在浏览器本地完成）。
输入：**地点 + 当前时间 + 时间范围**；输出：以今天为中心、前后各 N 天（14 个预设 `3 天 / 1 周 / 2 周 / 4 周 / 1 个月 / 2 个月 / 3 个月 / 4 个月 / 6 个月 / 9 个月 / 1 年 / 2 年 / 3 年 / 5 年`，或用对数滑块在前后 3 天–1826 天间连续选；默认 4 周 = 57 天，最长 3653 天 ≈ 十年）每天的日出、真太阳正午、日落钟表时刻，以及一张「三段共用同一把纵轴比例尺」的合并走势图、逐日表、原理说明。今天之后与过去用同一套 NOAA 方程组推算（天文外推，不是天气预报）。外部请求只有定位：PC 版一律用 IP 定位（ipwho.is → geojs.io），手机版浏览器定位不可用时才用 IP 兜底（见 §5.9）。

## 2. 常用命令

| 命令 | 作用 |
| --- | --- |
| `npm install` | 安装依赖 |
| `npm run dev` | 开发服务器 http://localhost:5173 |
| `npm run build` | 构建到 `dist/` |
| `npm run preview` | 预览 `dist/`（http://localhost:4173） |
| `npm test` | Vitest 跑全部单测（纯函数 + jsdom 组件/集成测试，`src/**/*.test.{js,jsx}`） |
| `npx vitest run src/lib/astro.test.js` | 只跑某一个单测文件 |
| `npm run test:e2e` | Playwright 跑 E2E（先自动 `build` 再 `preview` 在 4173，只测 chromium） |
| `npx playwright test e2e/zoom.spec.js` | 只跑某一个 E2E 文件 |
| `npm run test:all` | 单测 + E2E 全跑 |

改完代码，交付前至少跑：`npm test && npm run build`（改了 UI / 交互 / PWA 还要 `npm run test:e2e`）。

## 3. 目录与职责

```text
src/lib/                    纯函数层（无 React、无 DOM，全部有单元测试；theme.js 是主题规则纯函数）
  astro.js                  太阳位置、均时差、正午、日出日落（唯一的天文计算入口）
  time.js                   IANA 时区 ↔ 日期/偏移、lastNDates / rangeAround、星期、日期文案
  format.js                 HH:MM:SS / 时长 / 早于或晚于 12:00 的偏差文案 / 经纬度格式化
  chart.js                  monotonePath、sampleIndices（拖动抽稀）、niceStep、niceScale（单段纵轴取整）、
                            commonBandScales（三段共用同一把纵轴比例尺）、bandScales（同比例尺 / 各自放大切换）、
                            pickXTicks（横轴刻度）、filterTickLabels（按标签宽度过滤碰撞）、
                            findLocalExtrema（局部极值）、monthStartIndices（每月 1 日下标）
  range.js                  时间范围档位 RANGE_PRESETS（3 天 … 5 年）、DEFAULT_RANGE_ID、getPreset、
                            matchPreset、clampSideDays、sliderToDays / daysToSlider（对数映射，3…1826）、
                            parseSavedRange / encodeSavedRange
  ipGeo.js                  IP 定位：IP_GEO_PROVIDERS（ipwho.is → geojs.io）、fetchIpLocation（6 s 超时、不抛错）、isFreshIpCache
  cities.js                 38 个内置城市、haversineKm、nearestCity、NEAR_CITY_KM
  geoStatus.js              地点来源徽标 SRC_LABEL、geoStatusText()（含 ip 文案）
  useElementWidth.js        唯一带 React 的 lib：ResizeObserver 量容器宽度
src/App.jsx                 唯一的状态持有者：theme / location / geoStatus / range / tableRange / now
src/components/             纯展示组件，只接收 props，不取当前时间、不算天文（同级 *.test.jsx 是 jsdom 组件测试）；Fold.jsx 是通用折叠面板（默认收起）
src/test/                   单测公共设施：setup.js（jest-dom + ResizeObserver / rAF 兜底）、helpers.js（固定日期/城市、合成 days、matchMedia 模拟）
e2e/                        Playwright E2E（helpers.js + layout / data / zoom / theme / pwa 五个 spec）
vitest.config.js            Vitest：默认 node 环境，组件测试文件首行 `// @vitest-environment jsdom`
playwright.config.js        E2E：chromium、baseURL 127.0.0.1:4173、webServer = build + preview
src/styles.css              全部样式。颜色、阴影、字体只在顶部 CSS 变量里定义
public/                     PWA 静态资源（不打包，原样进 dist）：manifest.webmanifest、icons/（192/512 + maskable + apple-touch-icon，icon.svg 为源文件）
vite.config.js              base './' + react() + serviceWorker()（构建时按内容哈希生成 dist/sw.js，预缓存全部产物）
docs/                       标签手册：ASTRONOMY.md / DESIGN.md / screenshots/
index.html                  内联脚本在首帧前恢复 data-theme 与 theme-color（避免闪白）；声明 manifest / apple-touch-icon 等 PWA meta
```

组件树：

```text
App
├─ Topbar(themeMode, onThemeChange) # 品牌 + GitHub 仓库链接（常量 REPO_URL）+ 主题三档（跟随系统 / 白天 / 黑夜）
├─ LocationBar(location, geoStatus, tzOffset, onChooseCity, onLocate)  # 紧凑条：地点名 + 来源徽标 + 坐标/时区；状态文案只在定位中 / 失败时出现
├─ Hero(location, today, weekday, todayData, yesterdayData, tomorrowData, nowParts, tstSec)  # 大号时刻 + 比昨天对比；拆解等式收在「计算过程」按钮里
├─ TrendSection(days, sideDays, presetId, onPresetChange, onSideDaysChange, scaleMode, onScaleModeChange)
│  ├─ SectionHead
│  ├─ RangeBar(sideDays, presetId, onPresetChange, onSideDaysChange, onDragChange)
│  │     ← 默认收起只留一行摘要（时间范围 · 今天居中 · 前后各 N 天 · 共 M 天 · 调整）；点开才是 14 个档位按钮（aria-pressed 标当前档）+ 对数滑块（位置 0–10000 ↔ 3…1826 天）；本区块独立
│  ├─ .chart-head（h3 + .scale-seg + 图例 .chart-zoom-btn「放大」，按钮仅 ≤720px）
│  ├─ SolarBandsChart(days, coarse, unified)        ← 唯一的一张走势图：三段纵轴（日出 / 正午 / 日落）
│  └─ .chart-zoom（zoomed 时挂载，role=dialog）：放大视图，内含 SolarBandsChart(days, unified, viewer, availH)
├─ section#table → SectionHead(no, title, meta) + RangeBar(表格自己的一套，无 onDragChange) + DataTable(tableDays)
├─ section#theory → SectionHead + Theory(location, days, todayData)   # 四张卡片默认收起，点标题展开
├─ footer（计算说明：默认收起的 Fold）+ 品牌行
└─ InstallPrompt()                  # 底部「装到桌面」悬浮条（自管状态：只监听 beforeinstallprompt / appinstalled，不接 props）
```

## 4. 数据流（单向）

```text
now（每秒对齐整秒跳动）──┐
location（默认沈阳 / 浏览器定位 / IP 推测 / 手动选城市）
range = { before, after, presetId }（走势图窗口，localStorage 键 solar-noon-range-v1，默认 4w；滑块自定义时 presetId=null 并存 d<天数>）
tableRange = { before, after, presetId }（逐日数据窗口，solar-noon-table-range-v1，独立设置、分别记住）
        │
        ├─ tzParts(location.timeZone, now) → today {y,m,d}
        ├─ buildDays(b, a)：rangeAround(today, b, a) → 每天 solarDay(date, location)（结果按日期缓存在 Map 里）
        │    → days[2N+1] / tableDays[2M+1]（含 weekday / isToday / isFuture；今天在下标 before）
        ├─ solarDay(days[before + 1] 的日期, location) → tomorrowData（跨零点倒计时用）
        └─ solarParams(now) + tzOffsetMinutes(tz, now) → tstSec（此刻真太阳时，秒）
        ↓
Hero / TrendSection / 03 区块（RangeBar + DataTable）/ Theory 只消费上面算好的值
```

- **App 是唯一计算 `days` / `tstSec` 的地方**；子组件不做天文运算，也不调用 `new Date()`（`now` 由 App 传入）。
- `days` 的 `useMemo` 依赖 `[ty, tm, td, location, before, after]`：跨过当地午夜、切换地点或切换范围都会自动重算。
- `TrendSection` / `RangeBar` / `SolarBandsChart` / `DataTable` 都用了 `React.memo`：`days`、`tableDays` 只在依赖变化时才换新引用，所以每秒跳动不会让长表格（最多 3653 行）和三段曲线重复渲染。
- **走势图与逐日数据各有独立的时间范围**：`range` 给 02 区块；`tableRange` 给 03 区块的 `RangeBar` + `DataTable`（`tableDays` 再包一层 `useDeferredValue` 放到低优先级渲染）。两者共用 `dayCache`，改一边不影响另一边，也分别写入 localStorage。
- 拖滑块时 `RangeBar` 先动本地位置（rAF 节流）再回调 `onSideDaysChange`，App 用 `startTransition` 更新对应的 range；停手 160 ms 后 `RangeBar` 通过 `onDragChange(false)` 通知外部。表格只渲染可视区附近的行（固定行高 46 px 虚拟滚动），3653 行也只挂几十个 `<tr>`。
- `SolarBandsChart` 用 `React.memo`：滑块本地位置变化不会连带重画整张图（`days` 未变）。拖动期间 `TrendSection` 收到 `onDragChange(true)` 后把 `coarse` 传给图表，图表用 `sampleIndices(n, { maxPoints: 800, keep: todayIdx })` 把 3653 点抽到约 800 点画路径（保留首尾与今天），停手后自动恢复全精度；坐标轴、极值标签始终用完整 `days` 计算，浮层数据不受抽稀影响。
- `DataTable` 只在挂载时量一次表头高度与容器高度（`headHRef` / `boxHRef`）：范围变化时若在 `useLayoutEffect` 里读 `getBoundingClientRect()` / `clientHeight`，拖动时会每帧强制同步布局。
- `App` 里还有一个按日期为键的 `Map` 缓存 `solarDay` 结果（地点签名变化时整表清空）：拖滑块时相邻窗口的日期大量重叠，十年档也不必每次重算 3653 天。
- 切换档位 / 滑块会改变 `days` 的长度和 `days[0]`（`firstKey`），`DataTable` 的 effect 随之把今天行重新滚到可视区靠上位置。

### `days[i]` 的字段（各组件共同契约）

| 字段 | 含义 |
| --- | --- |
| `y, m, d` | 日期（m 为 1–12） |
| `weekday` | '周一'…'周日'（App 注入） |
| `off` | 当天时区偏移（分钟，东为正；沈阳 480） |
| `noonLocal` | 真太阳正午 → 当地钟表分钟（0 点起算，小数） |
| `eqTime` | 正午时均时差（分钟，真太阳时 − 平太阳时） |
| `decl` | 正午时太阳赤纬（度） |
| `sunriseLocal / sunsetLocal` | 日出 / 日落钟表分钟；极昼极夜为 `null` |
| `dayLength` | 白昼分钟数或 `null` |
| `polar` | `null` 或 `'day'` / `'night'` |
| `isToday` | 是否当地今天（App 注入；恒为 `days[before]`，默认下标 28） |
| `isFuture` | 是否今天之后（App 注入；末尾 `after` 项为 `true`） |

`days` 恒为**升序**（最早 → 今天 → 最晚），今天固定在中间下标 `before`（= 档位的天数），长度 `before + after + 1`。
- 合并图和表格都直接按 `days` 正序渲染，**不要再反转**；未来段由 `isFuture` 决定线型 / 淡色 / 「未来」徽标。

## 5. 必须遵守的不变量

1. **单位**：经纬度是度（东经/北纬为正）；`noonLocal` 等是「当地钟表分钟（0 点起算）」；时区偏移是分钟、东为正；均时差是分钟、真太阳时 − 平太阳时。
2. **核心公式**（改符号前先读 `docs/ASTRONOMY.md`）：
   `TST = 钟表分钟 + 4×经度 − 时区偏移 + 均时差`；
   正午 ⇒ `noonLocal = 720 − (4×经度 − 时区偏移) − 均时差`。
3. **定义**：真太阳正午 = 太阳上中天（时角 0°）。日出/日落 = 太阳上缘过地平线，太阳中心高度 `SUNRISE_ALTITUDE = −0.833°`。
4. **「今天」按地点时区算**（`tzParts(location.timeZone, now)`），不能用 `new Date()` 的本机日期。
5. **公式同源**：`Hero` 的拆解（经度项 `off − 4×lon`、均时差项 `−eqTime`）与 `Theory` 卡片 D 必须和 `solarDay` 一致；改一处要同步另一处与测试。
6. **颜色只写在 CSS 变量里**：`styles.css` 顶部 `:root` 与 `:root[data-theme='dark']` 两套。SVG 通过 className 取变量（三段的 `--tone` 在 CSS 里映射到 `--sunrise` / `--accent` / `--sunset`）；渐变 stop 用 `style={{ stopColor: 'var(--sunrise)' }}`（不要写在 SVG 属性字符串里）。
7. **主题**写在 `<html data-theme="light|dark">`；主题**模式**有三档 `themeMode`：`system`（跟随系统，默认）| `light`（白天）| `dark`（黑夜），实际 `data-theme` = `resolveTheme(themeMode, 系统深浅色)`；`index.html` 内联脚本首帧前读 localStorage（只认 `light` / `dark`，缺省按系统深浅色算）。UI 在顶栏 `.theme-toggle`（`role="group"` + 三个 `.tt-opt` 按钮，`aria-pressed` 标当前档；桌面显示「跟随系统 / 白天 / 黑夜」文字，≤720px 只留图标）。App 始终监听 `prefers-color-scheme`（`systemDark` state），只有 `themeMode==='system'` 时生效。
8. **localStorage keys**：`solar-noon-city-v1`（只存手动选择的城市名；存在它时打开页面**不**自动定位）、`solar-noon-theme-v2`（手动选了**白天 / 黑夜**才写入 `'light'` / `'dark'`；选「跟随系统」= 删掉这个键；缺省/无键即跟随系统 `prefers-color-scheme` 并实时监听变化）、`solar-noon-range-v1`（走势图窗口）与 `solar-noon-table-range-v1`（逐日数据窗口，格式相同、独立记住）、`solar-noon-band-scale-v1`（合并图纵轴比例尺 `'individual'` | `'unified'`，缺省 `individual`）、`solar-noon-zoom-hint-v1`（`'1'` = 横屏放大视图的「点右上角 ✕ 退出」提示已展示过一次）、`solar-noon-loc-v1`（最近一次定位结果 `{name, lat, lon, timeZone, source, reason, ts}`，7 天内直接复用；PC 上忽略 `source='geo'` 的缓存）、`solar-noon-ip-v1`（IP 坐标缓存 `{lat, lon, city, timeZone, provider, ts}`，12 小时内复用）、`solar-noon-install-dismiss-v1`（`'1'` = 点过「装到桌面」悬浮条的 ✕，不再提示）。
9. **定位策略**（PC / 手机不同入口，统一落盘缓存）：
   - **PC（`isDesktop()` = `matchMedia('(hover: hover) and (pointer: fine)')`）→ 一律用 IP 推测**，根本不调用 `navigator.geolocation`；成功 `geoStatus='pc'`（文案「PC 版按 IP 推测…」），失败无手动城市时 `'pc-failed'`；
   - **手机 / 平板 → `getCurrentPosition`**（`timeout` 9 s、`maximumAge` 10 分钟）：成功 `applyCoords(..., 'geo')`（`source='geo'`、`geoStatus='ok'`，60 km 内用内置城市名，否则 `'我的位置'`）；被拒 / 失败 / 不支持再走 `locateByIp({ reason: 'fallback' })`，成功 `geoStatus='ok'`（文案「浏览器定位不可用，按 IP 推测…」），全失败 `'failed'` / `'unsupported'`；
   - **手动城市永远优先**：`readSavedCity()` 存在时挂载不自动定位；定位失败也**绝不覆盖**手动城市（只把 `geoStatus` 变成 `failed`，文案保留「仍按手动选择的城市计算」）；用户主动点「重新定位」成功时才清掉手动城市；
   - **IP 请求**（`src/lib/ipGeo.js`）：先读 `solar-noon-ip-v1`（12 h 内有效，`force=false` 时命中就不联网），否则 `fetchIpLocation()` 依次试 `https://ipwho.is/?lang=zh-CN`（中文城市名）与 `https://get.geojs.io/v1/ip/geo.json`，每个 6 s 超时、绝不抛错；60 km 内有内置城市用内置城市名，否则用 IP 给的城市名，再否则 `'我的位置'`；`timeZone` 始终取设备 IANA 时区；
   - **定位缓存 `solar-noon-loc-v1`**：每次 `applyCoords` 写入（7 天有效）；启动时 `initialBoot()` 按「手动城市 → 7 天定位缓存 → 默认沈阳」决定初始状态，命中缓存则 `cached=true` 不再自动定位；PC 上若缓存 `source='geo'` 则忽略并改用 IP；
   - 点「重新定位」= `requestLocate({ force: true })`：强制跳过 IP 缓存重新请求；`locating` 状态文案为「正在获取定位…」；
   - 任何分支都不能抛异常；文案（顶栏「本地计算 · 定位时联网」、页脚第 6 条）必须与上述行为一致。
10. **图表（`SolarBandsChart` 是唯一的图）**：`viewBox` 宽度 = 容器实测像素宽（`useElementWidth`），1 SVG 单位 = 1 CSS px，字号 12px 左右。容器宽度 < 560 时走 compact 分支。
    - **三段纵轴**：`BANDS` 常量定义顺序（日出 → 真太阳正午 → 日落）与字段，三段**等高**（desktop `bh=112` / compact `88`），段间 `gap` 里画虚线 `.band-sep` + 双斜线 `.band-break`，表示中间时段被压缩省略。纵轴比例尺有两种模式，由 `bandScales(ranges, { mode })` 统一切换（`TrendSection` 卡片标题右侧的 `.scale-seg` 分段按钮，选择存在 `App.scaleMode` / `solar-noon-band-scale-v1`）：默认 `individual`（每段各自放大：`niceScale(min, max, { pad: max(0.5|0.8, 跨度×4%), target: 2.1|2.9, candidates: [1,2,5,10,15,20,30,60,120] })`，4 周档为 `06:30–07:30` / `11:30–12:00` / `16:10–16:40`），此时段间高度不可比；切到 `unified`（`commonBandScales`）后所有有效段跨度（`yMax − yMin`）与刻度步长**完全相同**，各段数据居中放进自己的窗口，同样的分钟数在三段里对应同样高度，某个窗口放不下就 `nSteps + 1` 加一个步长，仍放不下才堆底对齐。比例尺只由 ≥2 个有效点的段参与（极昼 / 极夜段为 `null`，显示占位说明）；普通视图段名与色标已去掉（由上方的图例给出），每段顶部只保留（桌面端）右侧的纵轴范围（`纵轴 06:30 – 07:30`）；放大视图（`viewer`）例外：每段是独立圆角面板，段头有「色点 + 段名 + 右侧 `HH:MM – HH:MM`」，详见第 11 条。`SectionHead` 的 meta 与 `svg` 的 `aria-label` 随模式切换（「纵轴：三段同比例尺 · 横轴：日期」↔「纵轴：三段各自放大 · 横轴：日期」）。
    - **不要**把三段并回一根连续时间轴，也不要在段间画真实比例间隔——这是用户明确要求的效果（和旧版两张小图 / 一张 06:00–17:00 大轴的方案不同）。
    - **横轴刻度**统一用 `pickXTicks(n, iw, todayIdx, preferred)`：`preferred` 为 `null` 时每 7 天 + 首尾；`isLongRange(n)`（≥120 天）时传 `monthStartIndices(days)`（每月 1 日）作主题刻度。候选放不下时按 50px/标签精简，并**尽量保留 todayIdx**。之后再过一遍 `filterTickLabels(baseTicks, labelBox, { keep: [todayIdx] })`：按标签实际估算宽度（`textWidthPx`，首尾分别 start/end 对齐）过滤碰撞，首尾与今天一定保留（窄屏 + 两年窗口下 8 字符日期标签靠它减到 3 个）。**不要**在组件里另写固定间隔。
    - **不要**在 CSS 里给 `.x-label` 写 `text-anchor` —— CSS 会覆盖 SVG 的 `text-anchor` 属性，导致首尾标签被裁切（踩过的坑）。
    - **不要**再给 `.chart-inner` 加 `min-width` 或横向滚动（旧方案，已废弃）；`viewBox` 宽度 `W` 下限 240（`Math.max(240, …)`）。
    - 视觉约定：过去（含今天）实线 `.band-line` + 淡面积；未来加 `.band-line-future`（`stroke-dasharray: 1 7`、opacity 0.62）；今天竖线 `.today-vline` 贯穿三段 + 顶部「今天」标签 + 每段今天圆点；右侧 `.future-zone` 淡底。
    - **极值标注**：每段标出全局最早 / 最晚（`.point-label`，12px，带日期 `最早 HH:MM · M/D`；`needsYearLabels(n)` 即超过 366 天时用 `yy/m/d`，横轴刻度同步带年份，月初刻度用 `yy/m`）；再用 `findLocalExtrema(series, { window: 30 })` 找出逐年（局部）极值，标成 `.point-label.is-local`（11px、`--ink-3`、小圆点 `.band-dot.is-local`）。全局极值永远保留，局部标签按日期顺序做外框碰撞检测（`overlapBox`），放不下就丢弃——窄屏只看全局。`viewer` 放大视图里全局极值改为圆角胶囊（`.point-chip` rx 6 + `--line-strong` 描边 + `.point-label.is-chip` 11.5px，宽 = 文字宽 + 12、高 19，夹在面板内）。**不要**只标全局：跨年窗口里每年的最早 / 最晚都要能看到（用户明确要求）。
    - 颜色用 `tone-rise` / `tone-noon` / `tone-set` 类把 `--tone` 映射到三段颜色，新增图形直接复用 `var(--tone)`。
11. **横屏放大视图**（手机端）：`.chart-zoom-btn`（`title` / `aria-label` 都是「横屏放大查看走势图」，≤720px 才显示）→ `zoomed=true` 挂载 `.chart-zoom`（`role="dialog"` + `aria-modal`），并 `history.pushState({ solarNoonZoom: true })` 压一条历史记录；普通网页里请求全屏 + `screen.orientation.lock('landscape')`；**已安装的独立窗口（`display-mode: standalone`）里不调用 `requestFullscreen`**（WebAPK 窗口里它可能被拒或进入后立刻退出，发来的 `fullscreenchange` 会把刚打开的浮层秒关），只尝试锁横屏；锁横屏失败 / 不支持 / 500ms 内没锁上 → `rotateFallback`：手机 / 平板（`(pointer: coarse)`）在视口仍是竖屏时给 `.chart-zoom` 加 `.is-rotated` 并内联 `width=viewport.h`、`height=viewport.w`、`transform: translateX(viewport.w) rotate(90deg)`（CSS `inset: auto; left: 0; top: 0; transform-origin: top left`），内容按横屏排版（宽 844 / 高 390）；用户把手机转过去（视口变横屏）`rotated` 自动变 false 回到正常排版；只有确实进入过全屏（`fsEntered`）后的退出全屏事件才关浮层；图表传 `viewer` + `availH`（`useElementSize` 量 `.chart-zoom-body` 高度）：`M` 更紧凑（compact `{14,10,22,40}` / 非 compact `{14,14,22,50}`，顶部只给「今天」标签留 14px：`today-tag` 在 viewer 里画在 `M.top − 4`）、`titleH=22`、`panelPadB=7`、`panelInsetX=6`、`gap = compact?6:8`、`bh = clamp(44, compact?200:112, floor((availH − 上下边距 − 3×(titleH+panelPadB) − 2×gap) / 3))`，确保 `svg.bottom ≤ body.bottom`；**视觉版式**：每段一张圆角面板 `.band-panel`（`--bg-elev` 底 + `--line` 描边，rx 14，左右内缩 6，高 = titleH + bh + panelPadB），段头左侧色点 `.band-dot-fill` + 段名 `.band-name`（x=30）、右侧 `.band-range` 只写 `HH:MM – HH:MM`（右端 `W − 6 − 14`），不画 `.band-sep` / `.band-break`，未来底按面板逐段画 `.future-zone`；全局极值走胶囊分支（`.point-chip` + `.point-label.is-chip`，宽 = 文字宽 + 12、高 19，优先 min 下方 / max 上方、越界翻转、夹在面板内）；**这些面板 / 段头 / 胶囊只在 `viewer` 下渲染，普通图表结构不要跟着变**；关闭走 ✕ / Esc（`history.back()` 弹掉压入的记录）/ 系统返回（`popstate` 关浮层，不退出应用）/ 退出全屏（`fullscreenchange`）。✕ 与 Esc 不要重复 back（`zoomHistory` 标记）。浮层头部只有一行 `.chart-zoom-head`（`flex-wrap: nowrap`，最小高 30；标题 + `.scale-seg` + `.chart-zoom-hint` + 30px ✕；浮层 `padding: 8px 10px 10px`、`gap: 4px`），**不要**再加回独立的提示行占高度；`.chart-zoom-hint` 用 `margin-left: auto; min-width: 0; text-overflow: ellipsis` 放在标题行右端，空字符串时宽度为 0 且 ✕ 仍贴右。按 `bodyW > bodyH` 判方向（CSS 旋转时 body 实测也是横屏，显示退出提示）：竖屏「横过来看更宽」；横屏首次显示「点右上角 ✕ 退出」，4.5 s 后清空并写 `solar-noon-zoom-hint-v1` 只提示一次。**放大视图专属样式**（只写在 `.chart-zoom .chart-svg` 下，普通图不动）：`.band-line` 2px、`.band-line-future` `stroke-dasharray: 1 6`、`.band-dot` 1.7px，`.y-label` / `.band-range` / `.x-label:not(.is-today)` 改用 `--ink-2`；深浅两套主题都要截图核对对比度（首次打开跟随系统深浅色）。
12. **图表交互**：`onPointerMove`、`onPointerDown`、`onClick` 都绑定 `handleMove`（轻触也要能出浮层）；`onPointerLeave` 清除；浮层打开时监听 `document` 的 `pointerdown`（捕获阶段），点在 `svg` 以外就 `setHover(null)`（手机上点一下别处浮层就消失，桌面点外面也一样）。浮层横向位置由组件夹在图表宽度内（`tipLeft`），CSS 只负责竖直到锚点上方（`translateY(calc(-100% - 14px))`），**不要**再恢复 `.is-left` 翻转或让浮层顶出卡片。
13. **无障碍基线**：svg 有 `role="img"` + `aria-label`；档位按钮有 `aria-pressed`；滑块有 `aria-label` 与随当前天数变化的 `aria-valuetext`（「前后各 N 天，共 M 天」）；按钮有可读文字或 `aria-label`；表格 `th scope="col"`；滚动容器 `tabIndex={0}` + `role="region"`；焦点样式用 `:focus-visible`；支持 `prefers-reduced-motion`。
14. **文案与格式**：中文；时间 24 小时制 `HH:MM:SS`；数字用 `font-variant-numeric: tabular-nums`。`null` 的日出日落在表格/统计里显示「—」，不要拿它做算术。文案里不要写死「前 4 周 / 57 天」，一律用 `days.length` / `before` 或档位名。

15. **PWA / 离线**：`public/manifest.webmanifest` + `public/icons/`（`start_url` / `scope` 都是 `./`，相对 manifest 解析，子路径部署自动正确；`display: standalone`；图标含 192/512 与 maskable 各两档，内容必须留在中心 80% 安全区内）。`sw.js` **不入库**，由 `vite.config.js` 的 `serviceWorker()` 插件在 `npm run build` 时按产物内容哈希生成：预缓存 `./` + `SW_STATIC`（manifest 与图标）+ 全部带哈希的 JS/CSS；缓存名 `solar-noon-<hash>` 变化即自动清旧缓存；导航请求联网优先、断网回退缓存首页，同源静态资源缓存优先，**跨域请求（IP 定位）一律不拦截**。新增 `public/` 下需要离线可用的文件时必须同步加进 `SW_STATIC`。`src/main.jsx` 只在 `import.meta.env.PROD` 下注册 `./sw.js`（dev 不注册，避免缓存干扰热更新）。`InstallPrompt` 只在 `beforeinstallprompt` 触发后出现，独立窗口（`display-mode: standalone`）与已点 ✕ 时都不显示；不要改为常驻按钮。App 的 `theme` effect 会同步更新 `<meta name="theme-color">`（浅 `#f6f4ef` / 深 `#0b111b`）。

16. **紧凑与折叠**（次要内容默认收起，关键信息优先）：统一用 `src/components/Fold.jsx`（`.fold-btn` + `aria-expanded` / `aria-controls`，收起时不渲染内容，展开状态只在组件内部）。已折叠的地方：Hero 的「计算过程」拆解等式、两套 `RangeBar` 的预设按钮与滑块、原理四张卡片的正文与公式、页脚「计算说明」。地点栏只留 地点名 + 来源徽标 + 坐标/时区 + 城市下拉 + 定位按钮；状态文案只在 `tone` 不是 `ok`（定位中 / 失败）时出现，IP 推测的「城市级，可能不准」保留在坐标行（`.locbar-caveat`）。**不要**把关键信息（今日正午时刻、日出日落、走势图、逐日表）收起来；新增说明性长内容时先考虑放进 `Fold`。

## 6. 常见改动怎么下手

| 想改什么 | 改哪里 | 注意 |
| --- | --- | --- |
| 时间范围档位（前后 N 天） | `src/lib/range.js` 的 `RANGE_PRESETS`（id / label / before / after） | `before` 必须等于 `after`（今天居中）；改完同步 `range.test.js`、`App.jsx` 页脚与文档；默认档用 `DEFAULT_RANGE_ID` |
| 滑块范围 / 对数映射 | `range.js` 的 `MIN_SIDE_DAYS` / `MAX_SIDE_DAYS` / `SLIDER_MAX` 与 `sliderToDays` / `daysToSlider` | 映射是对数刻度，`SLIDER_MAX = 10000` 才够让 14 个预设都能精确往返（1000 档在 1826 天附近精度不够）；改完同步 `range.test.js`、`RangeBar` 两端标签与 `App` 页脚说明 |
| IP 定位 | `ipGeo.js` 的 `IP_GEO_PROVIDERS`（顺序、URL）、`IP_CACHE_TTL_MS`（12 h）；`App.jsx` 的 `isDesktop()` / `LOC_KEY` / `LOC_TTL_MS`（7 天） | 接口必须支持 CORS 且免 key；失败返回 `null` 不抛错；PC 一律 IP、手机浏览器定位优先；同步 `ipGeo.test.js` / `geoStatus.test.js` 与顶栏 / 页脚的联网说明 |
| 局部极值标注 | `chart.js` 的 `findLocalExtrema`（window 默认 30 天）+ `SolarBandsChart` 的标签避让（`overlapBox`） | 全局极值永远保留；局部标签按日期顺序、碰撞就丢弃；同步 `chart.test.js` 与 DESIGN.md |
| 数据表行高 / 虚拟滚动 | `DataTable.jsx` 的 `ROW_H` 与 `styles.css` 里 `.table-scroll tbody td` 的 `height` | 两处必须一致（当前 46px），否则滚动条与今天行定位会漂；改动作需检查 7 行 / 57 行 / 3653 行三种窗口 |
| 默认地点 | `cities.js`：`DEFAULT_CITY` 取 `CITIES[0]` | 沈阳必须保持第一位；相关测试断言 `CITIES[0].name === '沈阳'` |
| 内置城市 | `cities.js` 的 `CITIES` | 名称唯一、坐标在 [18,54]×[73,136] 内（测试会检查）；全部默认 Asia/Shanghai（`cityToLocation`） |
| 定位阈值 | `cities.js` 的 `NEAR_CITY_KM` | 同步改 `geoStatus.test.js` 的边界用例（geo 与 ip 两种来源都用到它） |
| 配色 / 字体 / 圆角 | `styles.css` 顶部变量 + 对应规则 | 浅色与深色两套都要看一眼截图；不要写死颜色进组件 |
| 手机端横屏放大 | `TrendSection` 的 `.chart-zoom-btn` / `.chart-zoom` / `ScaleSeg`；`SolarBandsChart` 的 `viewer` / `availH`；`useElementWidth.js` 的 `useElementSize` | 浮层里 `bh` 由 `availH` 决定，必须满足 `svg` 底边 ≤ `.chart-zoom-body` 底部；`viewer` 版式（`.band-panel` 圆角面板、`.band-name`/`.band-dot-fill` 段头、`.point-chip` 胶囊极值）只在 `viewer` 下渲染，别影响普通图表；改完在 844×390 横屏、390×844 竖屏（含旋转视图）与普通 390px 页面各验一次，别用 `#trend svg` 做选择器（会命中按钮图标） |
| 合并图的段高 / 边距 / 段数 | `SolarBandsChart.jsx` 顶部的 `BANDS`、`M`、`bh`、`titleH`、`gap` | `H` 由这些量算出来；改完检查 1440 / 390 / 320 三档；三段等高是用户确认过的选择 |
| 三段纵轴比例尺 | `chart.js` 的 `bandScales`（`mode: 'individual' | 'unified'`，默认 individual → 每段 `niceScale`，unified → `commonBandScales`）；`TrendSection` 的 `.scale-seg` 分段按钮；`App` 的 `scaleMode` + `solar-noon-band-scale-v1` | 默认「各自放大」复现旧版 `niceScale(min, max, { pad: max(0.5|0.8, 跨度×4%), target: 2.1|2.9, candidates: [1,2,5,10,15,20,30,60,120] })`；「同比例尺」时三段必须**同跨度、同步长**；改完同步 `chart.test.js`、DESIGN.md、ASTRONOMY.md 与 `docs/screenshots` |
| 横轴刻度密度 | `chart.js` 的 `MIN_GAP`、`pickXTicks` 或 `filterTickLabels` | 同步改 `chart.test.js`（里面写死了各宽度的期望刻度） |
| 算法 / 精度 | `astro.js` | 必须同步 `astro.test.js` 基准值，并在 `docs/ASTRONOMY.md` 的验证表更新记录；独立参考值容差（15 s / 60 s）不能放宽 |
| 地点状态文案 | `geoStatus.js` | 有 7 个用例的测试；徽标文字在 `SRC_LABEL`（含 `ip: 'IP 推测'`）；新增来源记得补 `.src-badge.src-*` 样式 |
| 新增页面区块 | 组件放 `src/components/`，`App.jsx` 里加 `<section className="section">` + `<SectionHead no="05" …>` | 区块编号 01–04 已占用，新块顺序递增 |
| 新的格式化需求 | `format.js` + `format.test.js` | 不要在各组件里散写 padStart / toFixed |

## 7. 测试

测试分三层，三层都跑在本地、都不依赖外网（数量以命令输出为准，增删测试请同步本段和 README）：

1. **纯函数单测**（Vitest，node 环境，`src/lib/*.test.js`）：astro / time / format / chart / range / cities / geoStatus / ipGeo / theme。
   - 独立参考值（`astro.test.js`「独立参考值对照」）：与 sunrise-sunset.org 的 UTC 时刻比较，正午容差 15 秒、日出日落 60 秒；改算法时这组不能放宽。
   - 自身基准值回归（沈阳 2026-12-16 的 noonLocal/eqTime/decl/日出日落）；算法有意改变时按新结果更新，并在 `docs/ASTRONOMY.md` 记录。
2. **组件 / 集成测试**（Vitest + jsdom + React Testing Library，`src/components/*.test.jsx` + `src/App.test.jsx`）：文件首行写 `// @vitest-environment jsdom`；`useElementWidth.js` 用 `vi.mock` 换成可控宽高；`src/test/helpers.js` 提供固定今天（2026-12-16）、沈阳地点、合成 `days`、可切换的 `matchMedia`。覆盖：三段图的坐标/面板/胶囊/比例尺/浮层/极值标签（`SolarBandsChart`）、放大视图打开-锁横屏失败旋转-头部单行-提示一次-返回键只关浮层（`TrendSection`）、范围档位与滑块（`RangeBar`：**默认收起，先点 `.fold-btn` 展开再断言预设按钮 / 滑块**）、虚拟滚动与未来行（`DataTable`）、安装条（`InstallPrompt`）、Topbar / LocationBar（成功状态文案不渲染，定位失败才出现）/ Hero（点「计算过程」才出 `.hero-eq`）/ Theory（点卡片标题才出正文与公式）（`Sections`）、以及 `App` 的主题三档、两套范围独立（同样先展开）、定位策略（PC 仅 IP / 手机 geo→IP 兜底 / 手动城市不被覆盖）、切城市乌鲁木齐。
3. **E2E**（Playwright，chromium，`e2e/*.spec.js`，对生产构建跑）：`webServer` 自动 `npm run build` + `vite preview --port 4173`；`e2e/helpers.js` 的 `prepare()` 用 `addInitScript` 种子 localStorage（默认锁沈阳，**只补缺省值，不覆盖已改过的键**）并 `page.route` 拦掉所有外部请求；`mockStandalone()` 模拟已安装独立窗口 + 锁横屏被拒 + 记录全屏调用（打到 `Element.prototype.requestFullscreen`，不要挂 `document.documentElement`——init script 执行时它可能还不存在）；`mockFullscreenDenied()` 模拟普通网页全屏被拒。五个文件：
   - `layout.spec.js`：1440 / 390 / 320 / 844×390 等宽度无横向滚动、图表宽度贴容器、放大按钮 ≤720 显示、四区块与页脚；
   - `data.spec.js`：走势图与逐日数据两套范围独立并分别记住、滑块两端与中间值、比例尺切换并记住、切城市乌鲁木齐、悬停浮层；
   - `zoom.spec.js`：独立窗口打开放大视图（不调全屏、CSS 旋转 844×390、body 824×338、3 面板 / 段名 / 范围 / 6 胶囊 / 无 `.band-sep` / 线宽 2px）、横屏头行四子项同一行且面板距顶 ≤75px、✕ 与返回键只关浮层、横屏首次提示 4.5s 消失且只一次、普通网页尝试全屏被拒仍能打开；
   - `theme.spec.js`：系统深/浅初始化 + `theme-color` + `--bg`、未手动选择跟随系统切换实时变化、手动切换写 `solar-noon-theme-v2` 后固定、深浅两套放大视图文字对比度 ≥4.5 / 图形 ≥3、深色面板不是白色；
   - `pwa.spec.js`：manifest 内容与图标、`sw.js` 预缓存、SW 接管、缓存名 `solar-noon-<hash>`、CDP `Page.getInstallabilityErrors` 为空、断网刷新仍可用。

**写测试的约定 / 陷阱**：图表选择器一律 `#trend .chart-svg`（`#trend svg` 会命中放大按钮的图标）；`path.band-line` 也包含未来虚线，选已发生的曲线用 `.band-line:not(.band-line-future)`；生产构建会把 `#ffffff` 压成 `#fff`，E2E 颜色解析要同时支持 `rgb()` 与 3 / 6 位 hex；`playwright test` 中途被强杀会在 `node_modules/.vite/lock` 留下 preview 锁，删掉再跑；组件测试里 `requestFullscreen` / `screen.orientation.lock` / `matchMedia` 都要手动 mock（见 `TrendSection.test.jsx`）。

**额外手动核对**（自动化覆盖不到的真机项，发版前过一遍）：定位权限弹窗真机路径、装成 PWA 后从桌面启动、断网打开、手机横竖屏切换。

## 8. 已知边界与坑

- **精度**：NOAA 方程组对 1900–2100 年有效；正午误差约半分钟、日出日落约 ±1 分钟。界面显示到秒是四舍五入结果，文案不要承诺秒级精度。
- **极昼/极夜**：`sunriseLocal/sunsetLocal/dayLength` 为 `null`、`polar='day'|'night'`。`Hero` 显示「—」与「极昼/极夜」，`DataTable` 显示「极昼/极夜」；`SolarBandsChart` 按段判空：某段有效点不足 2 个时该段显示「极昼 / 极夜期间没有日出（日落）时刻」，其余段照常绘制。写新组件时先判空。
- **长窗口（最长十年）**：5 年档与滑块上限是前后各 1826 天 = 3653 天（每天一个点），曲线用 `monotonePath` 一次画完 3652 段；表格用固定行高 46px 的虚拟滚动（只渲染可视区及上下各 8 行，另外用 `.row-spacer` 占位行撑出总高度），因此 3653 行也只挂几十个 `<tr>`，仍是真实 `<table>` 布局（表头 sticky 不受影响）。窗口超过 366 天时横轴与极值标签带年份（`needsYearLabels`），`filterTickLabels` 按标签宽度过滤横轴碰撞；`findLocalExtrema` 把逐年极值标成较淡的小字（标签只写「时刻 · 日期」，不写「最早 / 最晚」），若同段标签外框碰撞就丢弃局部（全局永远保留）。拖动滑块时图表用 `sampleIndices` 把路径抽稀到约 800 点（松手 160 ms 后恢复全精度），`d` 字符串从约 83 KB 降到约 14 KB；若要把上限继续放大，需要重新评估虚拟滚动、曲线点数（`pickXTicks` / 月刻度抽稀 / 拖动抽稀）与 `RANGE_PRESETS` 文案。
- **全屏与横屏锁（手机放大视图）**：`requestFullscreen` / `screen.orientation.lock` 在 iOS Safari 都不支持，必须 `try/catch` 并静默吞掉 rejection，浮层（`position: fixed; inset: 0`）不能依赖它们；退出全屏（含系统返回）要监听 `fullscreenchange` 同步关掉浮层；打开时 `document.body.style.overflow = "hidden"`，关闭恢复。**测试陷阱**：`#trend svg` 现在会先命中放大按钮里的 13px 图标（桌面 `display:none`），Playwright 里图表选择器一律用 `#trend .chart-svg`。
- **时区锚点**：`solarDay` 用当天 UTC 04:00 求时区偏移（对中国恒为 +480；纽约 7 月 −240 / 1 月 −300）。夏令时切换日前后几小时可能有 ±1 小时级边界误差，目前对显示无影响；若要做「历史任意时刻回放」需改成按事件时刻求偏移。
- **定位到国外**：`timeZone` 取设备 IANA 时区（`Intl.DateTimeFormat().resolvedOptions().timeZone`），没有做「经纬度 → 时区」反查；若设备时区与定位地不符，钟表时刻会按设备时区计算（地点栏会显示所用时区）。
- **IP 推测的精度**：两个接口都是免 key 的公开服务，只给到城市级坐标（可能偏差几十公里，VPN / 代理 / 移动网络出口会让它指向机房城市）。经纬度偏差 1° 会让正午偏 4 分钟，所以文案必须保留「城市级，可能不准」；接口失败、超时、返回非 JSON 都必须静默走下一级，不能抛错或卡住页面。免 key 接口随时可能限流或改字段，改 `ipGeo.js` 前先用 `curl -H 'Origin: https://example.com' -D -` 确认 CORS 与字段。PC 版没有浏览器定位兜底，IP 失败就是「PC 版按 IP 推测也未成功」。
- **定位与缓存**：`solar-noon-loc-v1`（7 天）与 `solar-noon-ip-v1`（12 小时）是两层缓存——定位缓存决定启动时直接用什么地点，IP 缓存决定要不要联网。要测「首次打开」需清掉这两个 key 与 `solar-noon-city-v1`；要测「重新定位」直接点按钮（`force=true` 跳过 IP 缓存）。
- **非安全上下文**：`http://` 非 localhost 下浏览器不提供 geolocation → `unsupported` 分支 → 先试 IP 兜底，IP 也失败才回退默认沈阳（PC 版本来就是 IP，不受影响）。
- **跨午夜**：页面一直开着时，`now` 的跳动会让 `today` 变化，`useMemo` 自动重算当前档位的窗口（表格也会随 `firstKey` 重新滚到今天），无需刷新。
- **未来日期**：今天之后与过去走同一套 `solarDay` 计算，没有单独的「预报」逻辑；界面上的虚线 / 淡色 / 「未来」徽标都由 `isFuture` 派生，文案必须保留「推算」提示，不能写成「预报」。
- **React StrictMode**：开发模式下 effect 会执行两次，`requestLocate` 可能被调用两次（IP 请求由 `ipTask` ref 去重合并；手机浏览器定位会触发两次 `getCurrentPosition`，无副作用；localStorage 的读写都在回调里）。不要往 effect 里加不可重入的逻辑。
- **格式化**：`signedDurationWords` 用 U+2212「−」而不是 ASCII 连字符，测试与文案都按这个字符比较。
- **`useElementWidth`**：首帧宽度为 0，图表此时不渲染 svg（容器保留 `minHeight` 防跳动）；SSR 场景不适用（本项目纯客户端渲染）。

- **PWA 安装与离线**：安装条件 = HTTPS（GitHub Pages 满足）+ manifest（name / 192 + 512 图标 / standalone / start_url）+ 带 fetch 处理器的 Service Worker + 用户与页面的互动；无痕模式不触发安装，国产自带浏览器可能只给普通快捷方式（推荐引导用 Chrome / Edge）。Service Worker 只在安全上下文注册，**测离线必须用 `http://localhost` 或 https**（`vite preview` 算 localhost），不能直接用 `file://` 或局域网 http。站点更新后 `sw.js` 哈希变化 → 新 SW `skipWaiting` + `clients.claim`，旧缓存自动删；导航走网络优先，所以在线用户刷新就能拿到新版。线上验收可查 `/manifest.webmanifest`、`/sw.js` 与 `/icons/icon-512.png` 是否 200，并用 `Page.getInstallabilityErrors`（CDP）确认无报错。

- **装成 PWA 后放大视图点不开**：独立窗口里 `requestFullscreen()` 可能被拒或进入后立刻退出，随后 `fullscreenchange`（`fullscreenElement === null`）把刚 `setZoomed(true)` 的浮层关掉，看起来就是「点了没反应」；修复是 standalone 模式下不请求全屏（只尝试锁横屏），并用 `fsEntered` 忽略没进过全屏时的 `fullscreenchange`。**锁横屏在独立窗口 / iOS 里通常被拒**（`screen.orientation.lock` 需要全屏），所以锁失败会走 `rotateFallback` 用 CSS 把浮层转 90°；不要删掉这条兜底，也不要用 manifest 的 `orientation: landscape`（会把整个 App 锁成横屏）。另外放大视图打开时压了一条 history 记录，系统返回只关浮层，不要退回直接退出应用。

## 9. 提交前自查

- [ ] `npm test` 全绿、`npm run build` 成功；改了 UI / 交互 / PWA 再跑 `npm run test:e2e` 全绿
- [ ] 改了行为 → 同步改了测试与对应文档（本文件 / ASTRONOMY.md / DESIGN.md / README.md）
- [ ] 没有把颜色、时区名、城市坐标写死在组件里
- [ ] 浅色/深色、桌面/移动端都检查过
- [ ] 档位与滑块切换后：图表、表格、范围文案、页脚说明一致（含极值日期、长窗口年份标签、逐年局部极值）
- [ ] 定位：PC 一律 IP（不调浏览器定位）、手机浏览器定位 → IP 兜底、定位缓存 7 天复用、手动城市不被覆盖；文案与请求行为一致
- [ ] PWA：`npm run build` 后 `dist/` 里有 `sw.js`（PRECACHE 含 `./` 与全部 assets）、`manifest.webmanifest`、`icons/`；新增 `public/` 离线文件已加入 `SW_STATIC`；装到桌面 / 离线打开实测通过

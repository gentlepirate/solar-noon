# 页面与交互设计

本文说明界面结构、设计变量、图表实现和交互规则。改界面之前先看这里，避免破坏已有的响应式与无障碍约定。

## 1. 页面结构（自上而下）

| 区块 | 组件 | 内容 |
| --- | --- | --- |
| 顶栏 | `Topbar` | 品牌（太阳/地平线标记 + 「真太阳时 · 正午」+ 英文副标题）；右侧依次为提示「本地计算 · 定位时联网」、GitHub 仓库链接（`gh-link`，指向 https://github.com/gentlepirate/solar-noon ，窄屏只显示图标）与主题三档切换（`.theme-toggle`：跟随系统 / 白天 / 黑夜，桌面带文字、≤720px 只留图标，当前档 `aria-pressed` + `.is-on`）。sticky、半透明模糊、底边框 |
| 地点栏 | `LocationBar` | 紧凑条：定位图标 + **地点名** + 来源徽标（默认地点 / 浏览器定位 / IP 推测 / 手动选择；IP 推测用虚线描边）；第二行经纬度、UTC 偏移、IANA 时区（IP 推测时带「城市级，可能不准」）；右侧城市下拉（38 城）与「使用我的定位 / 重新定位」按钮。状态文案只在定位中 / 定位失败时出现，成功状态不占地方 |
| 01 今日 | `Hero` | 左：日期、大号真太阳正午（`clamp(64px, 8.6vw, 118px)`）、与昨天对比 + 「计算过程」按钮（点开才显示拆解等式）。右：实时卡片（此刻真太阳时、太阳时角、白昼进度条、倒计时）。下方四格数据条：日出 / 日落 / 昼长 / 正午太阳高度 |
| 02 走势 | `TrendSection` | 标题行只有编号 + 标题 + 右侧 meta（说明段 `desc` 已按用户要求去掉）；下面一组时间范围控件（`RangeBar`，**独立于逐日数据**、分别记住）：**默认收起成一行摘要**（「时间范围 · 今天居中 · 前后各 N 天 · 共 M 天 · 调整」），点「调整」才展开第一行 14 个预设按钮（3 天 … 9 个月 / 1 年 / 2 年 / 3 年 / 5 年，今天居中，选择会记住，`title` 显示前后各 N 天与共多少天）+ 第二行**对数滑块**（左端「前后 3 天」、右端「前后 5 年」，位置 0–10000 对数映射到 3–1826 天，右侧显示「今天居中 · 前后各 N 天 · 共 M 天」）；下方一张卡片只有**一张合并图**（`SolarBandsChart`）：纵向三段等高小坐标，从上到下 日出 → 真太阳正午 → 日落，每段只画该时刻附近的时间，纵轴比例尺默认**各自放大**（也可切回三段共用同一把纵轴比例尺：跨度与步长相同），普通视图段间用虚线 + 双斜线断开表示中间时段被压缩省略（放大视图改为三张圆角面板）。卡片标题行右侧有「同比例尺 / 各自放大」分段切换（选择会记住）：同比例尺 = 三段共用一把尺子；各自放大 = 每段按自己的数据范围单独取刻度；横轴共用日期，今天竖线贯穿三段。已发生实线 + 淡面积，今天之后虚线点 + 淡底（天文推算）；每段标出全局最早 / 最晚并带日期，窗口跨多年时再用较淡的小字标出逐年局部极值（窄屏碰撞即省略局部）；手机端（≤720px）卡片标题行右侧有「放大」按钮，打开整屏横屏放大视图（见 §4「横屏放大视图」） |
| 03 逐日数据 | `DataTable` | 区块标题行只有编号 + 标题 + 右侧日期范围（`desc` 已按用户要求去掉），下面挂一套自己的 `RangeBar`（同样默认收起成摘要行，点「调整」展开 14 预设 + 滑块，**与走势图各自独立、分别记住**）；表格为 `2N+1` 行**正序**（默认 57 行，最小 7 行，最大 3653 行；固定行高 46px 虚拟滚动，只渲染可视区附近的行）：日期(星期/今天/未来)、真太阳正午、较 12:00、均时差、日出、日落、昼长。容器高 371px（表头约 48.5 + 7 行 × 46）可滚动，默认正好完整显示 7 行，表头 sticky，今天行 accent 高亮 + 左侧 3px 色条，未来行变浅 + 「未来」徽标；打开/切换范围/日期变化时自动把今天行滚到可视区第 2 行（按整行对齐，避免半行）；≤860px 显示「左右滑动看全部列」提示 |
| 04 原理 | `Theory` | 2×2 折叠卡片（默认只显示「标签 + 标题」，点标题展开）：A 定义、B 经度修正、C 均时差、D 合起来。数字全部按当前地点与今天的数据实时生成 |
| 页脚 | `App` 内联 | 默认收起的「计算说明」（6 条：定义、算法与精度、日出日落口径、时区与地点、数据窗口与滑块/预设、本地计算与 IP 兜底联网说明）+ 底部品牌行 |
| 安装提示条 | `InstallPrompt` | 底部居中悬浮条（`position: fixed; z-index: 60`，宽度 `min(440px, 100vw − 24px)`）：下载图标徽标 +「装到桌面 / 像 App 一样打开，断网也能用」+「安装」主按钮（accent 胶囊）+「✕」。**仅当浏览器触发 `beforeinstallprompt`（站点可安装）且未安装、未点过 ✕ 时出现**；点「安装」调起浏览器安装确认，点 ✕ 写 `solar-noon-install-dismiss-v1` 不再提示；独立窗口（`display-mode: standalone`）中不显示 |

## 2. 组件树与 props

```text
App
├─ Topbar(themeMode, onThemeChange)
├─ LocationBar(location, geoStatus, tzOffset, onChooseCity, onLocate)
├─ Hero(location, today, weekday, todayData, yesterdayData, tomorrowData, nowParts, tstSec)
├─ TrendSection(days, sideDays, presetId, onPresetChange, onSideDaysChange, scaleMode, onScaleModeChange)
│  ├─ SectionHead(no, title, desc, meta)
│  ├─ RangeBar(sideDays, presetId, onPresetChange, onSideDaysChange, onDragChange)
│  │     └─ .range-bar → Fold：.fold-btn（.range-label + .range-meta 摘要 + 「调整 / 收起」）
│  │                  展开后 .range-row（14 个 .range-btn，aria-pressed 标当前档）
│  │                  + .range-row-slider（.range-end ×2 + input.range-slider）
│  ├─ .chart-head：.chart-head-title（h3「同一天的三个时刻」+ .scale-seg 各自放大 / 同比例尺）+ .chart-head-meta（.legend + .chart-zoom-btn「放大」，仅 ≤720px）
│  ├─ SolarBandsChart(days, coarse, unified)
│  │  └─ 三段 `BANDS`：sunriseLocal(日出/rise) · noonLocal(真太阳正午/noon) · sunsetLocal(日落/set)
│  └─ .chart-zoom（zoomed 时挂载的整屏浮层，role="dialog"）：.chart-zoom-head（标题 + .scale-seg + .chart-zoom-hint + ✕，全部并成一行）+ .chart-zoom-body → SolarBandsChart(days, unified, viewer, availH)
├─ section#table → SectionHead(no, title, meta) + RangeBar(逐日数据自己的范围) + DataTable(tableDays)
├─ section#theory → SectionHead + Theory(location, days, todayData)
└─ footer
```

状态全部在 `App`：`theme`、`location`、`geoStatus`、`range`、`tableRange`（各 `{ before, after, presetId }`，分别对应走势图与逐日数据）、`scaleMode`（`'individual' | 'unified'`，合并图纵轴比例尺，默认 `individual`）、`now`。子组件只读 props；`TrendSection`、`RangeBar`、`SolarBandsChart`、`DataTable` 用 `React.memo`，避免每秒跳动重渲染长表格与曲线。
`SectionHead` 的 `no` 是两位字符串（"01"…"04"），新块顺序递增。

## 3. 设计变量（`src/styles.css` 顶部）

| 变量 | 浅色（默认） | 深色 | 用途 |
| --- | --- | --- | --- |
| `--bg` | `#f6f4ef` | `#0b111b` | 页面底色（浅色是偏暖的纸白） |
| `--bg-elev` | `#ffffff` | `#111927` | 卡片 / 地点栏 / 浮层以外的底色 |
| `--ink` / `--ink-2` / `--ink-3` | `#151a22` / `#454f5e` / `#6f7989` | `#edf1f7` / `#a9b3c4` / `#7e8a9e` | 主文字 / 次要文字 / 辅助文字 |
| `--line` / `--line-strong` / `--grid` | `#e6e2d9` / `#cfc9bb` / `#eae6dd` | `#1d283a` / `#2e3c54` / `#1a2434` | 分隔线 / 强分隔线 / 图表网格 |
| `--accent` / `--accent-ink` / `--accent-soft` | `#d95f2b` / `#b4471a` / 10% 橙 | `#ff8e52` / `#ffa36e` / 12% 橙 | 太阳/曲线/强调。图形与大字用 `--accent`，小号文字用 `--accent-ink` 保证对比度 |
| `--sunrise` / `--sunset` | `#3f6fa8` / `#c97b2a` | `#7ba6e0` / `#f0a257` | 日出曲线 / 日落曲线 |
| `--tip-bg` / `--tip-ink` | 深色浮层 `#1b2330` / `#f4f6fa` | 浅色浮层 `#f2f5fa` / `#131a26` | 图表浮层（与主题反色，保证可读） |
| `--formula-bg` / `--row-hover` | `#f7f4ee` / `#faf8f4` | `#0d1522` / `#141d2d` | 公式块 / 表格悬停行 |
| `--shadow-card` / `--shadow-pop` | 浅灰双层阴影 | 深色投影 | 卡片 / 浮层 |

其它约定：
- 字体：`--font-sans`（Inter → PingFang SC → HarmonyOS Sans SC → Noto Sans SC → Noto Sans CJK SC → 微软雅黑 → system-ui）、`--font-mono`（公式与 IANA 时区名）。
- 所有数字使用 `font-variant-numeric: tabular-nums`；大标题 `letter-spacing: -0.045em`。
- 圆角：卡片 22px、地点栏 18px、按钮/下拉/公式块/浮层 12px、徽标 999px。
- 容器：`.wrap` max-width 1120px，左右 padding 28px（≤640px 为 18px）；区块间距 76px（≤640px 为 56px）。
- 主题切换只改 `<html data-theme>`，颜色全部走变量；过渡 0.25s。

## 4. 图表（手写 SVG，无图表库）

只有一张图：`SolarBandsChart`。它由 `useElementWidth` 量出容器实际 CSS 宽度作为 `viewBox` 宽度（1 SVG 单位 = 1 CSS px）：
- 因此 SVG 内文字固定 11.5–12.5px，在手机和桌面上字号一致，**不需要也不允许横向滚动**。
- 首帧宽度为 0：不渲染 svg，仅保留 `minHeight` 防止布局跳动。
- 容器宽度 < 560px 进入 **compact** 分支。

| | 桌面（≥560px） | compact（<560px） |
| --- | --- | --- |
| 整体高度 | 498（M.top 34 + 3×134 + 2×14 + M.bottom 34） | 402（M.top 28 + 3×108 + 2×10 + M.bottom 30） |
| 左右边距 | left 64 / right 26 | left 44 / right 12 |
| 每段：标题行 / 画布高 | 22 / 112 | 20 / 88 |
| 段间距（断轴） | 14 | 10 |
| 纵轴刻度目标段数（传给 `commonBandScales` 的 `target`） | 2.9 | 2.1 |
| 纵轴垫高 `padMin` / 数据跨度 4% 取大 | 0.8 分钟 | 0.5 分钟 |
| 段标题右侧范围提示 | 显示「纵轴 06:30 – 07:30」 | 隐藏（省宽度） |
| 纵轴比例尺切换（`.scale-seg`） | 标题右侧：各自放大 / 同比例尺，按钮 4px 11px、字号 11.5px | 同左，按钮 4px 9px、字号 11px |
| 横屏放大视图（`viewer`） | 外边距 top 14 / bottom 22 / left 50 / right 14，标题行 22，面板下内边距 7，面板左右内缩 6，段间距 8，段高 `bh = clamp(44, 112, (availH − 固定) / 3)` | top 14 / bottom 22 / left 40 / right 10，标题行 22，面板下内边距 7，面板左右内缩 6，段间距 6，上限 200 |

**三段纵轴**是这张图的核心约定（用户明确要求）：`BANDS` 数组决定段顺序与字段，三段**等高**；纵轴比例尺两种模式，由 `bandScales(ranges, { mode })` 决定（`Scalar` 之外的纯函数，有单元测试）：

- **同比例尺**（`unified`；`commonBandScales`）：所有有效段取同一个跨度（`yMax − yMin`）与同一个步长，各段数据居中放进自己的窗口，因此同样的分钟数在三段里对应同样的像素高度，三段起伏能直接比高低。窗口放不下时自动多加一个步长，仍放不下才堆底对齐。实例（沈阳，桌面端）：4 周档三段步长均 15 分，范围 `06:30–07:15` / `11:15–12:00` / `16:00–16:45`（各 4 个刻度）；1 年档与 5 年档步长均 120 分，范围 `04:00–08:00` / `10:00–14:00` / `16:00–20:00`（各 3 个刻度）；compact（390px）4 周档步长 20 分（如 `06:20–07:20`）。
- **各自放大**（`individual`，默认；每段 `niceScale`）：`pad = max(0.8|0.5, 跨度 × 4%)`、`target = 2.9|2.1`，各段单独取整刻度。实例：4 周档 `06:30–07:30`（步长 15）/ `11:30–12:00`（步长 10）/ `16:10–16:40`（步长 10）；1 年档 `04:00–08:00` / `11:15–12:15` / `16:00–20:00`。此时段间高度不可比。

切换控件在卡片标题行 `.scale-seg`（`TrendSection` 的 `SCALE_MODES`）：两枚按钮「各自放大 / 同比例尺」（默认各自放大），`aria-pressed` 标当前项，`title` 给出解释；状态存在 `App` 的 `scaleMode` 并写入 `solar-noon-band-scale-v1`。`SectionHead` 的 meta 与 `svg` 的 `aria-label` 随模式变化（「纵轴：三段同比例尺 · 横轴：日期」/「纵轴：三段各自放大 · 横轴：日期」）。比例尺只由 ≥2 个有效点的段参与，极昼 / 极夜段仍画占位说明。普通视图段与段之间画 `.band-sep` 虚线 + 左轴处两笔斜线 `.band-break`，表示中间的时段被压缩省略，**不按时间比例**；放大视图（`viewer`）不画这两样，改为每段一张独立圆角面板（见下）。普通视图每段顶部标题行只剩（桌面端）右侧的纵轴范围：段名与色标已按用户要求去掉，由卡片顶部的 `chart-head` 图例承担（颜色来自 `.tone-rise/.tone-noon/.tone-set` 映射的 `--tone`）；卡片里不再放 `.chart-sub` 说明段，02 的 `SectionHead` 说明段（`desc`）也按用户要求去掉了（区块里只有标题 + meta + 范围控件 + 图）。（移动端标题行不显示文字，只留间距。）

**横屏放大视图**（`TrendSection` 的 `.chart-zoom-btn`，仅 ≤720px 显示）：点击后挂载整屏浮层 `.chart-zoom`（`position: fixed; inset: 0; z-index: 70`，背景 `--bg`，`body.style.overflow = hidden`），并 `history.pushState({ solarNoonZoom: true })` 压一条历史记录（系统返回 / 后退只关浮层，不退出应用）。普通网页里尝试 `document.documentElement.requestFullscreen()` + `screen.orientation.lock('landscape')`（都包 `try/catch` 且吞掉 rejection——iOS Safari 不支持这两个 API，此时浮层照样铺满视口）；**已安装的独立窗口（`display-mode: standalone`）里不调用 `requestFullscreen`**（WebAPK 窗口里它可能被拒或进入后立刻退出，`fullscreenchange` 会把刚打开的浮层秒关），只尝试 `screen.orientation.lock('landscape')`。锁横屏失败 / 不支持 / 500ms 内没锁上（独立窗口通常不允许非全屏锁方向，iOS Safari 也没有这两个 API）→ `rotateFallback`：手机 / 平板（`(pointer: coarse)`）且视口仍是竖屏时，给 `.chart-zoom` 加 `.is-rotated` 并内联 `width=viewport.h`、`height=viewport.w`、`transform: translateX(viewport.w) rotate(90deg)`（`transform-origin: top left`），浮层变成宽 844 / 高 390 的横屏排版铺满竖屏；用户把手机物理转成横屏后视口变成 844×390，`rotated` 自动变 false、去掉旋转回到正常排版（`resize` / `orientationchange` 维护 `viewport` 状态）。方向由 `.chart-zoom-body` 的实测宽高判断（`bodyW > bodyH` 即横屏），**不要**用 `@media (orientation)` 藏文字（内嵌浏览器会判错）。浮层头只有一行：`.chart-zoom-head`（`flex-wrap: nowrap`，最小高 30，标题 + `.scale-seg` + `.chart-zoom-hint` + 30px ✕ 按钮），浮层 `padding: 8px 10px 10px`、`gap: 4px`，不再有独立的提示行；`.chart-zoom-hint` 是标题行里右对齐的一项（`margin-left: auto`、`min-width: 0`、单行截断），空字符串时宽度为 0、✕ 仍靠右，不再占高度——竖屏提示「横过来看更宽」；横屏**第一次**进入显示「点右上角 ✕ 退出」，4.5 秒后自动清空并写入 `solar-noon-zoom-hint-v1`，之后不再提示（重开、刷新都不出现）。浮层里的图表传 `viewer` + `availH`（`useElementSize` 量 `.chart-zoom-body` 实测高度，旋转屏幕自动重算），三段高度按可用高度平分并夹在 44–上限之间。实测（Playwright，844×390 横屏 / 竖屏旋转视图）：`.chart-zoom-body` 824×338，图宽 824、图高 337，段高 `bh` 66（面板高 95），第一张面板距浮层顶部约 55px，`svg.bottom ≤ body.bottom`。关闭：✕ 按钮 / Esc（`history.back()` 弹掉压入的记录）/ 系统返回（`popstate` 关浮层）/ 退出全屏（`fullscreenchange`：只有确实进入过全屏 `fsEntered` 且现在 `fullscreenElement` 为空才关，避免独立窗口里没进过全屏的杂散事件把浮层秒关）。

**放大视图版式（`viewer`）**：三段各是一张圆角面板 `.band-panel`（`--bg-elev` 底 + `--line` 1px 描边、圆角 14，左右各内缩 6，高度 = 段头 22 + 画布 `bh` + 底部内边距 7；段间留 6 / 8px 间隙，不画断轴）。段头行左侧是色点 `.band-dot-fill`（`--tone`，x≈24）+ 段名 `.band-name`（12px、600、`--ink-2`），右侧 `.band-range` 只写 `HH:MM – HH:MM`（不再写「纵轴」两字，右端距面板 14px）。未来区域的淡底在 `viewer` 下按面板逐段画 `.future-zone`（不横跨三段）。全局极值改为小圆角胶囊：`.point-chip`（rx 6，宽 = 文字宽 + 12、高 19，`--bg` 底 + `--line-strong` 描边）+ `.point-label.is-chip`（11.5px、`--ink`），min 优先放点下方、max 优先放点上方，越界翻转，左右夹在 `[M.left+2, 绘图区右 − 宽 − 2]`、上下夹在面板画布内；局部极值在 `viewer` 下仍是原来的文字标签。放大视图专属的线条 / 文字微调（只在 `.chart-zoom .chart-svg` 下生效，普通图不变）：曲线 `.band-line` 2px（普通 2.4）、未来点线 `stroke-dasharray: 1 6`、极值点 `.band-dot` 1.7px、纵轴刻度 `.y-label`、段头纵轴范围 `.band-range`、横轴日期 `.x-label:not(.is-today)` 都改用 `--ink-2`（对比度 ≥ 8:1）。

横轴（共用日期）：
- 刻度统一由 `pickXTicks(n, iw, todayIdx, preferred)` 决定：短于 120 天的窗口用「每 7 天 + 首尾」；`isLongRange(n)`（≥120 天）传入 `monthStartIndices(days)` 作为主题刻度（每月 1 日 + 首尾）。候选数量超过绘图区可容纳上限（每标签约 50px）时改为均匀精简，并尽量保留今天。
  - 4 周档：桌面 9 个周刻度（含 12/16）；390px 宽 → 11/18、12/2、12/16、12/30、1/13；320px 宽 → 11/18、12/16、1/13。
  - 1 年档（731 天）：`needsYearLabels(n)`（n−1 > 366）为真，横轴与极值标签带年份；桌面首尾 `25/12/16` 与 `27/12/16`、今天 `26/12/16`，中间为每 2 个月的 1 日（`26/3`、`26/5` … `27/11`），共 13 个；390px 与 320px 宽下经过 `filterTickLabels` 过滤只剩 `25/12/16`、`26/12/16`、`27/12/16`。
  - 5 年档（3653 天）：桌面 15 个刻度（首尾 `21/12/16`、`31/12/16`、今天 `26/12/16` + 按节奏抽稀的月初 `yy/m`）；390px / 320px 宽只剩首、今天、尾三个带年份日期。
- 横轴首尾标签对齐：桌面居中；compact 下首 = start、尾 = end（避免被裁切）。标签变长后由 `filterTickLabels(ticks, labelBox, { keep: [todayIdx] })` 按 `textWidthPx` 估算的标签外框再过滤一次碰撞，首尾与今天一定保留。
- 视口极窄时 `W` 下限为 240（`320` 宽屏幕下实际宽度 254px，不会缩放字号）。

每段内容：
- 曲线用 `monotonePath`（单调三次 Hermite 插值，不会过冲）。已发生（含今天）画 `.band-line.tone-*` 实线 + 淡面积渐变（`#band-area-rise|noon|set`，stop 用 inline style 传 CSS 变量）；未来段加 `.band-line-future`（`stroke-dasharray: 1 7`、opacity 0.62）。
- 今天：一条 `.today-vline` 从第一段画到第三段底部 + 顶部「今天」标签（`.today-tag`）+ 每段今天圆点（`.band-today-halo` / `.band-today-dot`）；横轴今天日期用 `.x-label.is-today` 标强调色。
- 极值标注：每段各标一次全局极值（`.band-dot` + `.point-label`，正午到秒、日出日落到分），**并带日期**：`07:32 · 11/18`，长窗口为 `04:11 · 26/6/15`；按用户要求不写「最早 / 最晚」字样，最低点（min）标签放下方、最高点（max）标签放上方；宽度按 `textWidthPx` 估算，贴边时把 `textAnchor` 改成 start / end 并向内夹住，避免出界。
- 局部极值（逐年最早 / 最晚）：`findLocalExtrema(series, { window: 30 })` 找内部局部极小 / 极大（含 null 空洞处理，严格极值），用 `.point-label.is-local`（11px、`--ink-3`）+ `.band-dot.is-local`（r 2.2、细描边）标出；候选排序为「全局极值优先，其次按日期」，逐个做外框碰撞检测（`overlapBox`，含 y 区间，min 在下 / max 在上互不冲突），碰撞就丢弃局部标签。390 / 320 宽下通常只剩全局 2 个标签，避免叠字。
- 拖动降采样：滑块输入时 `RangeBar` 触发 `onDragChange(true)`，`TrendSection` 把 `coarse=true` 传给图表并经 `startTransition` 调度；`SolarBandsChart` 用 `sampleIndices(n, { maxPoints: 800, keep: todayIdx })` 抽稀路径（十年档 3653 点 → 约 730 点，`d` 长度约 83 KB → 14 KB，保留首尾与今天），停手 160 ms 后恢复全精度。坐标轴、极值标签与浮层仍用完整 `days`。图表外层是 `React.memo`，拖动时滑块本地位置变化不会重画图。
- 今天之后的整块区域铺 `.future-zone` 淡底（横跨三段）。
- 某段有效点不足 2 个（极昼 / 极夜）：该段不画曲线，只在段中间显示 `.band-empty` 文案，其余段照常。

交互：
- `onPointerMove` / `onPointerDown` / `onClick` 都调用 `handleMove`（所以桌面悬停、拖动、手机轻触都能出浮层）；`onPointerLeave` 清除；浮层打开期间监听 `document` 的 `pointerdown`（捕获阶段），落在 `svg` 以外的点击 / 轻触立即 `setHover(null)`——手机上点一下其他地方浮层就消失。
- `handleMove` 把 `clientX` 换算成 viewBox 坐标，按 `Math.round(rel × (n−1))` 吸附到最近日期；悬停竖线 `.hover-vline` 贯穿三段，各段在对应值处画 `.band-hover-dot`。
- 浮层是 HTML 绝对定位，`left` / `top` 用百分比（跟随宽度），但 `left` 由组件按 `tipLeft = clamp(X − 10, 4, W − 浮层宽 − 4)` 夹在图表内，**不再用 `.is-left` 翻转**；CSS 只用 `translateY(calc(-100% - 14px))` 把浮层放在正午段锚点上方。
- 浮层内容：日期 + 星期 +（今天 / 未来）标签；日出、真太阳正午、较 12:00、日落、昼长。
- SVG 设置 `touch-action: pan-y`，竖直滑动仍可滚动页面。

> 踩坑记录：`.x-label` 曾经在 CSS 里写了 `text-anchor: middle`，CSS 规则优先级高于 SVG 的 `text-anchor` 属性，导致 compact 下首尾标签的 start/end 对齐失效、`12/16` 被裁切。现在 CSS 里不再设置 text-anchor。

## 5. 响应式断点

| 断点 | 变化 |
| --- | --- |
| ≤960px | Hero 单列（实时卡片 max-width 560）；四格数据条变 2×2；Theory 单列；`.sec-meta` 换到标题下方独占一行 |
| ≤860px | 表格开始横向溢出，显示 `.table-hint`（「左右滑动看全部列 · 上下滑动看完整 N 天」） |
| ≤720px | 隐藏顶栏提示小字与英文副标题 |
| ≤640px | `.wrap` padding 18px；地点栏纵向排布、按钮行占满宽度；大号正午字 `clamp(52px, 16vw, 88px)`；公式字号 12px，卡片 D 的公式第一行允许折行（`.formula-multi .fm-rhs` 恢复 normal 换行，配合 `.fm-tok` 不让词组中间断开）；`.range-btn` 收紧到 padding 6×10 / 12px（390px 宽 14 个档位排成三行，320px 排成四行）；`.range-row-slider` 内边距收紧、`.range-slider` 高度 28px 方便手指拖；摘要行里的「今天居中 · 」前缀隐藏（`.range-meta-lead`）；`.chart-tip` 压窄到 min-width 166px / 12px |

验证基线：1440×900、390×844 与 320×720 下 `document.documentElement.scrollWidth === window.innerWidth`（无页面级横向滚动）；表格 `min-width: 780px` 在卡片内部横向滚动，滚动到今天时表头仍吸顶。

## 6. 地点、定位与持久化

| 项 | 规则 |
| --- | --- |
| 默认地点 | 沈阳（cities.js 第一项），来源 `default` |
| 首次打开 | 若 localStorage 没有 `solar-noon-city-v1` → 自动 `getCurrentPosition`（超时 9s，`maximumAge` 10 分钟） |
| PC（精确指针） | **一律用 IP 推测**，不调用浏览器定位；成功 `source='ip'`、`geoStatus='pc'` → 「PC 版按 IP 推测为{城市}附近（城市级，可能不准）」；失败且无手动城市 `'pc-failed'` → 「PC 版按 IP 推测也未成功，按默认地点计算」 |
| 手机浏览器定位成功 | 取最近城市（haversine）；≤ 60 km 用城市名，否则 `我的位置`；使用定位点的真实经纬度，`source='geo'`、`geoStatus='ok'`；时区取设备 IANA 时区；清除手动城市记录 |
| 手机定位失败 / 被拒 | 没有手动城市 → 走 IP 推测（见下）；有手动城市 → 保持手动城市，`geoStatus='failed'` → 「定位未成功，仍按手动选择的城市计算」 |
| 手机浏览器不支持定位 | 同样先走 IP 推测；IP 也失败时 `geoStatus='unsupported'` → 「浏览器不支持定位，IP 推测也未成功，按默认地点计算」 |
| IP 定位 | `ipGeo.js`：先读 `solar-noon-ip-v1`（12 h 缓存，`force=false` 时命中不联网），否则依次请求 ipwho.is → geojs.io（各 6 s 超时，失败静默）；成功则 `source='ip'`、徽标「IP 推测」（虚线描边），状态文案含「城市级，可能不准」；60 km 内有内置城市用内置城市名，否则用 IP 城市名 / 我的位置 |
| IP 也失败（手机） | 回退默认沈阳，`geoStatus='failed'` → 「未获得定位权限，IP 推测也未成功，按默认地点计算」 |
| 定位缓存 | `solar-noon-loc-v1` 存最近一次定位（7 天有效）；启动时命中就直接用（PC 上忽略 `source='geo'` 的缓存并重新走 IP），点「重新定位」强制刷新 |
| 手动切换城市 | 写入 localStorage，`source='manual'`，坐标取城市中心，`geoStatus='idle'`；之后打开页面直接用该城市、不再自动定位 |
| 重新定位 | 点击按钮再次定位；成功则转为 `geo`，失败保留手动城市并提示「定位未成功，仍按手动选择的城市计算」 |
| 主题 | `solar-noon-theme-v2`：只有手动选了白天 / 黑夜才写入（`'light'` / `'dark'`），选「跟随系统」会删除该键；无键时**跟随系统** `prefers-color-scheme`（`index.html` 内联脚本首帧前算好，避免闪白），并监听系统深浅色变化实时跟随。顶栏三档：跟随系统 / 白天 / 黑夜（默认跟随系统） |
| 时间范围（走势图） | `solar-noon-range-v1` 存预设 id（3d / 1w / 2w / 4w / 1m / 2m / 3m / 4m / 6m / 9m / 1y / 2y / 3y / 5y）或滑块自定义的 `d<天数>`（3–1826），默认 4w；值非法回退 4w |
| 时间范围（逐日数据） | `solar-noon-table-range-v1` 格式同上，独立于走势图、分别记住 |
| 合并图纵轴比例尺 | `solar-noon-band-scale-v1` 存 `'individual'`（默认，缺省值）或 `'unified'` |
| 放大视图退出提示 | `solar-noon-zoom-hint-v1` 存 `'1'` 表示横屏退出提示已经展示过一次，不再提示 |
| 安装提示 | `solar-noon-install-dismiss-v1` 存 `'1'` 表示点过悬浮条 ✕，不再提示（浏览器菜单里仍可随时手动安装） |
| 刷新恢复 | 主题、手动城市、时间范围与最近一次定位（7 天）都会记住；「今天」与窗口日期不存储，每次实时计算，跨午夜自动滚动；表格每次打开或切换范围都会自动滚到今天附近 |

状态文案由 `src/lib/geoStatus.js` 的 `geoStatusText(location, geoStatus)` 统一生成（有单元测试），`LocationBar` 只负责渲染。

## 7. 文案与格式

- 时间一律 24 小时制：主数值 `HH:MM:SS`，表格日出/日落 `HH:MM`；缺数据为「—」。
- 偏差列写「早 18分16秒 / 晚 … / 刚好 12:00」；与昨天对比写「比昨天晚 29秒」；符号用 U+2212「−」。
- 正午拆解等式：`12:00:00 区时正午  −13分44秒 经度修正  −4分33秒 均时差  = 11:41:44 真太阳正午`；等号与结果用 `.eq-tail` 绑成不可拆分的整体，换行时不会把 "=" 留在行尾。
- 卡片 D 的公式用三行网格（`.fm-row`：左侧标签列 + 右侧公式列）让等号对齐。
- 文案中的动态数字（差值、最早最晚、年际规律那段的公式）全部来自 `days` 或 `todayData`，不要在 JSX 里写死。

## 8. 可访问性

- 语义化：`header / main / section / aside / footer`；每个 section 有 `aria-label` 或标题。
- 表格：`th scope="col"`；滚动容器 `tabIndex={0}` + `role="region"` + `aria-label`。
- 图表：`svg role="img"` + `aria-label`；悬停浮层里的数值在数据表中有完整对应（不依赖指针交互）。
- 按钮：主题三档控件外层 `role="group" aria-label="主题外观"`，每个按钮有 `aria-label`（跟随系统 / 白天 / 黑夜）、`title` 与 `aria-pressed`；城市下拉有 `aria-label`；当前档用 `.is-on` 标出。
- 焦点：`:focus-visible` 2px `--accent` 描边、2px 偏移。
- 动效：`prefers-reduced-motion: reduce` 时关闭脉冲与所有过渡。
- 对比度：正文 `--ink` 与底色对比度很高；辅助文字用 `--ink-3`；橙色小字统一用 `--accent-ink` 而不是 `--accent`。

## 9. 验收清单（UI 改动后）

1. 1440×900 / 390×844：无横向滚动、无控制台报错；首屏大号时刻、地点栏、实时卡片完整可见。
2. 合并图三段纵轴等高、默认**各自放大**（4 周档 06:30–07:30 / 11:30–12:00 / 16:10–16:40 这类各段独立刻度）、段间断轴清晰；标题右侧「各自放大 / 同比例尺」可一键切换（切到同比例尺时三段纵轴比例尺一致：每段 `.band-range` 的跨度与 `.y-label` 的步长都相同，同样的分钟数在三段里高度一样；meta 与 aria-label 同步变，刷新后记住）；手机点「放大」能进整屏（844×390 一屏看全三段、无裁切、✕ / Esc / 系统返回可关、竖屏有横过来提示、桌面无此按钮；**装成 PWA 独立窗口后同样能打开**，锁横屏被拒时浮层自动 CSS 旋转 90° 按横屏排版，物理横屏后自动取消旋转）；普通视图普通视图段内不再有段名 / 色标（只有桌面端的纵轴范围），卡片里没有 `.chart-sub` 说明段；放大视图改为三张圆角面板（段头是「色点 + 段名 + 右对齐的 `HH:MM – HH:MM` 纵轴范围」），顶部「标题 + 比例尺切换 + 提示 + ✕」并成一行、不浪费上方空白，曲线线条更细，全局极值是圆角胶囊标签且不压曲线、不出界；悬停 / 轻触有浮层且不顶出卡片，**点图表外任意处（含手机轻触）浮层消失**；移动端横轴含今天日期且首尾标签完整；跨多年窗口能看到逐年局部极值（小字），窄屏标签不碰撞、不出界。
3. **走势图与逐日数据各有一套** 14 个预设与滑块（两处互不影响、刷新后各自保持），02 与 03 的标题行都没有 desc：3 天 = 7 行、1 周 = 15、2 周 = 29、4 周 = 57、1 个月 = 61、2 个月 = 121、3 个月 = 183、4 个月 = 243、6 个月 = 365、9 个月 = 549、1 年 = 731、2 年 = 1463、3 年 = 2193、5 年 = 3653；滑块拖到两端与对应档一致（位置 0 / 10000），中间值无按钮高亮；十年档连续拖动时路径抽稀（约 800 点）、松手后恢复全精度，浮层数值与极值标签不受影响；各自区块的图表 / 表格行数 / 范围说明同步；表格默认视口完整显示 7 行、正序、今天高亮且自动定位到第 2 行（表头仍在），长窗口只渲染可视区附近的行且滚动条长度正确；未来行带「未来」标签且颜色变浅；刷新后（含自定义天数）保持。
4. 浅色 / 深色两套都要检查（首次打开未手动选择时跟随系统 `prefers-color-scheme`，系统切换时实时跟随）：文字、图表、放大视图的面板 / 段头 / 胶囊都可读、对比度足够；手动选白天 / 黑夜后刷新保持且不再被系统覆盖；选回「跟随系统」立即恢复跟随。
5. 定位状态文案与徽标正确（见第 6 节表格）：PC 一律「IP 推测 / PC 版按 IP 推测…」且不触发浏览器定位；手机「浏览器定位」/ IP 兜底 / 全部失败；手动城市不被覆盖；每段最早 / 最晚带日期，长窗口带年份并带逐年局部极值。
6. 页面缩到 320px 宽时仍不出现页面级横向滚动（图表与标题会进一步收缩，表格卡片内滚动）。

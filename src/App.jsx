import { startTransition, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { CITIES, DEFAULT_CITY, NEAR_CITY_KM, cityToLocation, nearestCity } from './lib/cities.js';
import {
  dateLong,
  dateSpan,
  formatUtcOffset,
  rangeAround,
  tzOffsetMinutes,
  tzParts,
  weekdayCN,
} from './lib/time.js';
import { julianDayFromMs, mod, solarDay, solarParams } from './lib/astro.js';
import { fmtLat, fmtLon } from './lib/format.js';
import {
  RANGE_PRESETS,
  clampSideDays,
  encodeSavedRange,
  getPreset,
  matchPreset,
  parseSavedRange,
} from './lib/range.js';
import { IP_CACHE_KEY, fetchIpLocation, isFreshIpCache } from './lib/ipGeo.js';
import Topbar from './components/Topbar.jsx';
import InstallPrompt from './components/InstallPrompt.jsx';
import LocationBar from './components/LocationBar.jsx';
import Hero from './components/Hero.jsx';
import TrendSection from './components/TrendSection.jsx';
import RangeBar from './components/RangeBar.jsx';
import DataTable from './components/DataTable.jsx';
import Theory from './components/Theory.jsx';
import SectionHead from './components/SectionHead.jsx';

const CITY_KEY = 'solar-noon-city-v1';
const THEME_KEY = 'solar-noon-theme-v2';
const RANGE_KEY = 'solar-noon-range-v1';
const TABLE_RANGE_KEY = 'solar-noon-table-range-v1';
const SCALE_KEY = 'solar-noon-band-scale-v1';
const LOC_KEY = 'solar-noon-loc-v1';
const LOC_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function readSavedRange(key = RANGE_KEY) {
  try {
    return parseSavedRange(localStorage.getItem(key));
  } catch {
    return parseSavedRange(null);
  }
}

function saveRange(next, key = RANGE_KEY) {
  try {
    localStorage.setItem(key, encodeSavedRange(next));
  } catch {
    /* ignore */
  }
}

/** 合并图纵轴比例尺：'individual'（各段各自放大，默认）| 'unified'（三段同比例尺） */
function readScaleMode() {
  try {
    return localStorage.getItem(SCALE_KEY) === 'unified' ? 'unified' : 'individual';
  } catch {
    return 'individual';
  }
}

function readIpCache() {
  try {
    const raw = localStorage.getItem(IP_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isFreshIpCache(parsed, Date.now()) ? parsed : null;
  } catch {
    return null;
  }
}

function readSavedCity() {
  try {
    const name = localStorage.getItem(CITY_KEY);
    return CITIES.find((c) => c.name === name) || null;
  } catch {
    return null;
  }
}

/** 上一次的定位结果（浏览器定位或 IP 推测），7 天内复用，避免每次打开都重新定位 / 弹权限框 */
function readLocCache() {
  try {
    const raw = localStorage.getItem(LOC_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) return null;
    if (Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180) return null;
    if (!p.ts || Date.now() - p.ts > LOC_TTL_MS) return null;
    return p;
  } catch {
    return null;
  }
}

function deviceTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai';
  } catch {
    return 'Asia/Shanghai';
  }
}

/** PC（有精确指针 / 悬停能力）一律走 IP 推测；手机、平板先请求浏览器定位 */
function isDesktop() {
  try {
    return typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  } catch {
    return false;
  }
}

function storedTheme() {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'dark' || v === 'light' ? v : null;
  } catch {
    return null;
  }
}

function systemTheme() {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/** 主题：手动切换过就用存的（solar-noon-theme-v2），否则跟随系统深浅色（index.html 首帧脚本同逻辑） */
function initialTheme() {
  const saved = storedTheme();
  if (saved) return saved;
  if (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark') return 'dark';
  return systemTheme();
}

/**
 * 初始地点，优先级：
 *   1) 手动选择的城市（solar-noon-city-v1）—— 永不自动覆盖；
 *   2) 7 天内的定位缓存（solar-noon-loc-v1）：PC 上若缓存是浏览器定位则忽略（PC 一律用 IP 推测）；
 *   3) 默认沈阳（随后挂载时自动定位：PC 走 IP，手机走浏览器定位 → IP 兜底）。
 */
function initialBoot() {
  const saved = readSavedCity();
  if (saved) return { location: cityToLocation(saved, 'manual'), geoStatus: 'idle', cached: true };

  const cached = readLocCache();
  const desk = isDesktop();
  if (cached && !(desk && cached.source === 'geo')) {
    const timeZone = cached.timeZone || deviceTimeZone();
    const near = nearestCity(cached.lat, cached.lon);
    return {
      location: {
        name: cached.name || '我的位置',
        lat: cached.lat,
        lon: cached.lon,
        timeZone,
        source: cached.source === 'geo' ? 'geo' : 'ip',
        near,
      },
      geoStatus: cached.source === 'ip' && (desk || cached.reason === 'pc') ? 'pc' : 'ok',
      cached: true,
    };
  }
  return { location: cityToLocation(DEFAULT_CITY, 'default'), geoStatus: 'idle', cached: false };
}

/**
 * 状态与数据流：
 *   location（默认沈阳 / 浏览器定位 / IP 推测 / 手动城市）
 *   + range（时间窗口：前后各 N 天，预设 3 天 … 5 年，或对数滑块自定义，存在 localStorage）
 *   + now（每秒跳动的当前瞬间）
 *     → tzParts(tz, now) 得到「当地今天」
 *     → model = rangeAround(今天, before, after) → 2N+1 个 solarDay(...)（含 isToday / isFuture 标记）
 *     → Hero / TrendSection / DataTable / Theory 只消费计算结果，不再自己算天文
 *
 * 定位策略：
 *   - 有手动城市 → 不自动定位；
 *   - PC（精确指针）→ 一律用 IP 定位服务推测（未命中 12 小时 IP 缓存才联网）；
 *   - 手机 → 浏览器定位，被拒 / 失败 / 不支持再走 IP 推测；
 *   - IP 也失败 → 保持手动城市，否则回退默认地点沈阳；
 *   - 结果写入 solar-noon-loc-v1 保存 7 天，下次打开直接复用；点「重新定位」强制刷新。
 */
export default function App() {
  const [theme, setTheme] = useState(initialTheme);
  const [boot] = useState(initialBoot);
  const [location, setLocation] = useState(boot.location);
  const [geoStatus, setGeoStatus] = useState(boot.geoStatus);
  const [range, setRange] = useState(readSavedRange);
  const [tableRange, setTableRange] = useState(() => readSavedRange(TABLE_RANGE_KEY));
  const [scaleMode, setScaleMode] = useState(readScaleMode);
  const [now, setNow] = useState(() => new Date());
  const ipTask = useRef(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    // 浏览器地址栏 / 安装后的安卓状态栏配色跟随主题
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', theme === 'dark' ? '#0b111b' : '#f6f4ef');
  }, [theme]);

  // 没有手动选过主题时跟随系统深浅色切换（手动选过就固定，不再被系统覆盖）
  useEffect(() => {
    let mq;
    try {
      mq = window.matchMedia('(prefers-color-scheme: dark)');
    } catch {
      return undefined;
    }
    const onChange = (e) => {
      if (storedTheme()) return;
      setTheme(e.matches ? 'dark' : 'light');
    };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', onChange);
      else if (mq.removeListener) mq.removeListener(onChange);
    };
  }, []);

  // 对齐整秒跳动，避免 setInterval 漂移导致秒数重复/跳过
  useEffect(() => {
    let timer;
    const tick = () => {
      setNow(new Date());
      timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 8);
    };
    timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 8);
    return () => clearTimeout(timer);
  }, []);

  /**
   * 把一组坐标落到地点状态并缓存：
   * - 60 km 内有内置城市 → 用城市名；IP 推测时退而用 IP 给的城市名；再否则「我的位置」；
   * - 时区取设备 IANA 时区；
   * - reason：'pc'（PC 版 IP）| 'fallback'（手机浏览器定位不可用后的 IP 兜底）| ''（浏览器定位 / 其他）。
   */
  const applyCoords = useCallback((lat, lon, city, source, reason = '') => {
    const near = nearestCity(lat, lon);
    const timeZone = deviceTimeZone();
    let name = '我的位置';
    if (near && near.km <= NEAR_CITY_KM) name = near.city.name;
    else if (source === 'ip' && city) name = city;
    try {
      localStorage.removeItem(CITY_KEY);
    } catch {
      /* ignore */
    }
    try {
      localStorage.setItem(
        LOC_KEY,
        JSON.stringify({ name, lat, lon, timeZone, source, reason, ts: Date.now() }),
      );
    } catch {
      /* ignore */
    }
    setLocation({ name, lat, lon, timeZone, source, near });
    setGeoStatus(source === 'ip' && reason === 'pc' ? 'pc' : 'ok');
  }, []);

  /** IP 定位：先看 12 小时缓存（force 时跳过），否则依次请求两个公开接口；全部失败返回 false */

  const locateByIp = useCallback(
    ({ force = false, reason = 'fallback' } = {}) => {
      if (ipTask.current) return ipTask.current;
      const task = (async () => {
        if (!force) {
          const cached = readIpCache();
          if (cached) {
            applyCoords(cached.lat, cached.lon, cached.city, 'ip', reason);
            return true;
          }
        }
        const res = await fetchIpLocation();
        if (!res) return false;
        try {
          localStorage.setItem(IP_CACHE_KEY, JSON.stringify({ ...res, ts: Date.now() }));
        } catch {
          /* ignore */
        }
        applyCoords(res.lat, res.lon, res.city, 'ip', reason);
        return true;
      })();
      ipTask.current = task;
      const clear = () => {
        if (ipTask.current === task) ipTask.current = null;
      };
      task.then(clear, clear);
      return task;
    },
    [applyCoords],
  );

  /** 定位入口：PC 一律 IP；手机 浏览器定位 → IP 兜底；失败时保留手动城市或提示回退默认 */
  const requestLocate = useCallback(
    ({ force = true } = {}) => {
      setGeoStatus('locating');
      const savedManual = readSavedCity();
      const failWith = (state) => setGeoStatus(savedManual ? 'failed' : state);

      if (isDesktop()) {
        locateByIp({ force, reason: 'pc' }).then((ok) => {
          if (!ok) failWith('pc-failed');
        });
        return;
      }
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        locateByIp({ force, reason: 'fallback' }).then((ok) => {
          if (!ok) failWith('unsupported');
        });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => applyCoords(pos.coords.latitude, pos.coords.longitude, '', 'geo'),
        () => {
          locateByIp({ force, reason: 'fallback' }).then((ok) => {
            if (!ok) failWith('failed');
          });
        },
        { enableHighAccuracy: false, timeout: 9000, maximumAge: 600000 },
      );
    },
    [applyCoords, locateByIp],
  );

  // 首次打开：没有手动城市、也没有可用缓存 → 自动定位
  useEffect(() => {
    if (!boot.cached) requestLocate({ force: false });
  }, [boot, requestLocate]);

  const chooseCity = useCallback((name) => {
    const city = CITIES.find((c) => c.name === name);
    if (!city) return;
    try {
      localStorage.setItem(CITY_KEY, city.name);
    } catch {
      /* ignore */
    }
    setLocation(cityToLocation(city, 'manual'));
    setGeoStatus('idle');
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((t) => {
      const next = t === 'light' ? 'dark' : 'light';
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        /* localStorage 不可用（隐私模式等）时忽略持久化 */
      }
      return next;
    });
  }, []);

  /** 合并图纵轴比例尺模式：各自放大 ↔ 三段同比例尺（记住选择） */
  const changeScaleMode = useCallback((mode) => {
    const next = mode === 'unified' ? 'unified' : 'individual';
    setScaleMode(next);
    try {
      localStorage.setItem(SCALE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  const changePreset = useCallback((id) => {
    if (!RANGE_PRESETS.some((p) => p.id === id)) return;
    const p = getPreset(id);
    const next = { before: p.before, after: p.after, presetId: p.id };
    setRange(next);
    saveRange(next);
  }, []);

  /** 滑块自定义：用 startTransition 让拖动保持跟手，大窗口（十年）也优先响应输入 */
  const changeSideDays = useCallback((n) => {
    const d = clampSideDays(n);
    const next = { before: d, after: d, presetId: matchPreset(d) };
    startTransition(() => setRange(next));
    saveRange(next);
  }, []);

  /** 逐日数据的时间范围：与走势图各自独立、分别记住（solar-noon-table-range-v1） */
  const changeTablePreset = useCallback((id) => {
    if (!RANGE_PRESETS.some((p) => p.id === id)) return;
    const p = getPreset(id);
    const next = { before: p.before, after: p.after, presetId: p.id };
    setTableRange(next);
    saveRange(next, TABLE_RANGE_KEY);
  }, []);

  const changeTableSideDays = useCallback((n) => {
    const d = clampSideDays(n);
    const next = { before: d, after: d, presetId: matchPreset(d) };
    startTransition(() => setTableRange(next));
    saveRange(next, TABLE_RANGE_KEY);
  }, []);

  // ---- 当前时刻（按地点时区）----
  const parts = tzParts(location.timeZone, now);
  const today = { y: parts.y, m: parts.m, d: parts.d };
  const { y: ty, m: tm, d: td } = today;

  // ---- 时间窗口：今天居中，前后各 before / after 天 ----
  // 走势图与逐日数据各有一套独立的时间范围（各自记住），共用下面这个按日期为键的缓存：
  // 地点变了整表清空；拖滑块时相邻窗口大量日期重叠，十年档也不用整段重算。
  const { before, after, presetId } = range;
  const { before: tableBefore, after: tableAfter, presetId: tablePresetId } = tableRange;
  const dayCache = useRef(new Map());
  const dayCacheSig = useRef('');
  const locSig = `${location.lat}|${location.lon}|${location.timeZone}`;

  const buildDays = (b, a) => {
    if (dayCacheSig.current !== locSig) {
      dayCache.current.clear();
      dayCacheSig.current = locSig;
    }
    const cache = dayCache.current;
    const dates = rangeAround({ y: ty, m: tm, d: td }, b, a);
    return dates.map((dt, i) => {
      const key = `${dt.y}-${dt.m}-${dt.d}`;
      let sun = cache.get(key);
      if (!sun) {
        sun = solarDay(dt, location);
        cache.set(key, sun);
      }
      return {
        ...dt,
        weekday: weekdayCN(dt),
        ...sun,
        isToday: i === b,
        isFuture: i > b,
      };
    });
  };

  const model = useMemo(() => {
    const days = buildDays(before, after);
    return { days, todayIdx: before, tomorrow: days[before + 1] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ty, tm, td, locSig, location, before, after]);

  const days = model.days;
  const todayData = days[model.todayIdx];
  const yesterdayData = days[model.todayIdx - 1];
  const lastDay = days[days.length - 1];

  // 逐日数据：自己的窗口；行数随天数增长（最多 3653 行），放到低优先级渲染里，拖滑块时输入先响应
  const tableModel = useMemo(() => {
    return buildDays(tableBefore, tableAfter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ty, tm, td, locSig, location, tableBefore, tableAfter]);
  const tableDays = useDeferredValue(tableModel);
  const tableFirst = tableDays[0];
  const tableLast = tableDays[tableDays.length - 1];

  // ---- 实时真太阳时（秒）----
  const offsetNow = tzOffsetMinutes(location.timeZone, now);
  const nowSolar = solarParams(julianDayFromMs(now.getTime()));
  const nowSec = parts.hh * 3600 + parts.mm * 60 + parts.ss;
  const tstSec = mod(nowSec + Math.round((4 * location.lon - offsetNow + nowSolar.eqTime) * 60), 86400);

  return (
    <div className="app" id="top">
      <Topbar theme={theme} onToggleTheme={toggleTheme} />

      <main className="wrap">
        <LocationBar
          location={location}
          geoStatus={geoStatus}
          tzOffset={offsetNow}
          onChooseCity={chooseCity}
          onLocate={requestLocate}
        />

        <Hero
          location={location}
          today={today}
          weekday={weekdayCN(today)}
          todayData={todayData}
          yesterdayData={yesterdayData}
          tomorrowData={model.tomorrow}
          nowParts={parts}
          tstSec={tstSec}
        />

        <TrendSection
          days={days}
          sideDays={before}
          presetId={presetId}
          onPresetChange={changePreset}
          onSideDaysChange={changeSideDays}
          scaleMode={scaleMode}
          onScaleModeChange={changeScaleMode}
        />

        <section className="section" id="table">
          <SectionHead no="03" title="逐日数据" meta={dateSpan(tableFirst, tableLast, tableDays.length)} />
          <RangeBar
            sideDays={tableBefore}
            presetId={tablePresetId}
            onPresetChange={changeTablePreset}
            onSideDaysChange={changeTableSideDays}
            groupLabel="逐日数据的时间范围（今天居中）"
          />
          <DataTable days={tableDays} />
        </section>

        <section className="section" id="theory">
          <SectionHead
            no="04"
            title="为什么真太阳正午不是 12:00？"
            desc="两个偏差来源：经度，和地球公转的节奏。下面用当前地点和今天的数据算一遍。"
            meta="真太阳时 = 平太阳时 + 均时差"
          />
          <Theory location={location} days={days} todayData={todayData} />
        </section>

        <footer className="footer">
          <div className="footer-title">计算说明</div>
          <ul className="notes">
            <li>真太阳时 12:00 指太阳上中天（太阳时角为 0°）的瞬间，只取决于日期、经纬度和时区。</li>
            <li>太阳位置采用 NOAA Solar Calculator 方程组（源自 Meeus《Astronomical Algorithms》）；时刻四舍五入到秒，误差约在半分钟以内。</li>
            <li>日出 / 日落取太阳上缘与地平线相切，含 −0.833° 标准大气折射，误差约 ±1 分钟。</li>
            <li>
              时区按 {location.timeZone}（{formatUtcOffset(offsetNow)}）的 IANA 规则换算；当前地点：{location.name} ·{' '}
              {fmtLat(location.lat)} {fmtLon(location.lon)}。
            </li>
            <li>
              走势图与逐日数据各自有一组时间范围（14 个预设 3 天 … 5 年 + 对数滑块，最长前后各 5 年 = 3653 天 ≈ 十年），互不影响、分别记住；都以今天为中心，窗口每天自动滚动。走势窗口当前为前后各 {before} 天（{days.length} 天，{dateSpan(days[0], lastDay, days.length)}
              ），超过一年时会同时标出逐年的局部最早 / 最晚。合并图三段的纵轴可在卡片右上角切换「同比例尺」（三段共用一把尺子，同样的分钟数对应同样高度）与「各自放大」（每段单独取刻度），选择会记住。今天之后是用同一套公式做的天文推算，不是天气预报。
            </li>
            <li>
              天文计算全部在浏览器本地完成。定位会联网：PC 版一律用 IP 定位服务（ipwho.is / geojs.io）推测城市级位置；手机版先请求浏览器定位，不可用时再按 IP 推测。结果缓存在本地（IP 位置 12 小时、最近一次定位 7 天），失败时保持手动选择的城市或回退默认地点沈阳。
            </li>
          </ul>
          <div className="footer-base">
            <span>真太阳时 · 正午</span>
            <span>本地计算 · {dateLong(today)}</span>
          </div>
        </footer>
      </main>

      <InstallPrompt />
    </div>
  );
}

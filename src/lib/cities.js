/**
 * 内置城市（用于手动切换与「最近城市」匹配）。
 * 坐标取各城市市中心近似值；时区对中国城市一律为 Asia/Shanghai。
 * 沈阳排在第一位，是未定位时的 DEFAULT_CITY。
 */
export const CITIES = [
  { name: '沈阳', lat: 41.8057, lon: 123.4315 },
  { name: '大连', lat: 38.914, lon: 121.6147 },
  { name: '长春', lat: 43.8171, lon: 125.3235 },
  { name: '哈尔滨', lat: 45.8038, lon: 126.5349 },
  { name: '北京', lat: 39.9042, lon: 116.4074 },
  { name: '天津', lat: 39.0842, lon: 117.2009 },
  { name: '石家庄', lat: 38.0428, lon: 114.5149 },
  { name: '太原', lat: 37.8706, lon: 112.5489 },
  { name: '呼和浩特', lat: 40.8424, lon: 111.749 },
  { name: '济南', lat: 36.6512, lon: 117.1201 },
  { name: '青岛', lat: 36.0671, lon: 120.3826 },
  { name: '郑州', lat: 34.7466, lon: 113.6253 },
  { name: '西安', lat: 34.3416, lon: 108.9398 },
  { name: '兰州', lat: 36.0611, lon: 103.8343 },
  { name: '西宁', lat: 36.6171, lon: 101.7782 },
  { name: '银川', lat: 38.4872, lon: 106.2309 },
  { name: '乌鲁木齐', lat: 43.8256, lon: 87.6168 },
  { name: '拉萨', lat: 29.652, lon: 91.1721 },
  { name: '成都', lat: 30.5728, lon: 104.0668 },
  { name: '重庆', lat: 29.563, lon: 106.5516 },
  { name: '昆明', lat: 25.0389, lon: 102.7183 },
  { name: '贵阳', lat: 26.647, lon: 106.6302 },
  { name: '南宁', lat: 22.817, lon: 108.3665 },
  { name: '上海', lat: 31.2304, lon: 121.4737 },
  { name: '南京', lat: 32.0603, lon: 118.7969 },
  { name: '杭州', lat: 30.2741, lon: 120.1551 },
  { name: '合肥', lat: 31.8206, lon: 117.2272 },
  { name: '武汉', lat: 30.5928, lon: 114.3055 },
  { name: '长沙', lat: 28.2282, lon: 112.9388 },
  { name: '南昌', lat: 28.682, lon: 115.8579 },
  { name: '福州', lat: 26.0745, lon: 119.2965 },
  { name: '厦门', lat: 24.4798, lon: 118.0894 },
  { name: '广州', lat: 23.1291, lon: 113.2644 },
  { name: '深圳', lat: 22.5431, lon: 114.0579 },
  { name: '海口', lat: 20.044, lon: 110.1999 },
  { name: '香港', lat: 22.3193, lon: 114.1694 },
  { name: '澳门', lat: 22.1987, lon: 113.5439 },
  { name: '台北', lat: 25.033, lon: 121.5654 },
];

export const DEFAULT_CITY = CITIES[0];
export const CHINA_TIME_ZONE = 'Asia/Shanghai';

/** 把城市条目补全成统一的 location 对象 */
export function cityToLocation(city, source = 'manual') {
  return { ...city, timeZone: CHINA_TIME_ZONE, source };
}

/** 两点球面距离（km） */
export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371.0088;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** 距给定坐标最近的内置城市；返回 { city, km } */
export function nearestCity(lat, lon) {
  let best = null;
  for (const city of CITIES) {
    const km = haversineKm(lat, lon, city.lat, city.lon);
    if (!best || km < best.km) best = { city, km };
  }
  return best;
}

/** 定位点距内置城市中心多少 km 以内时，直接用该城市名作为地点名 */
export const NEAR_CITY_KM = 60;

/**
 * Погода и воздух: Open-Meteo, без ключа.
 * Место человека округляем до 0,1° (около 10 км). Центр города из поиска не секрет, поэтому он точнее:
 * в Алматы сдвиг на 5 км меняет высоту и температуру на несколько градусов.
 */
export type Place = [name: string, lat: number, lon: number];
export interface Air { aqi: number; pm25: number | null; pm10: number | null; no2: number | null; o3: number | null; hours: { time: string; aqi: number }[]; pollen: Record<string, number | null> }
export interface Weather {
  at: number; // когда загружено, мс
  key: string;
  date: string; // дата в этом месте
  temp: number; feels: number; humidity: number; pressure: number; wind: number; gust: number; code: number; day: boolean;
  min: number; max: number; uv: number; rain: number | null;
  air: Air | null;
}

const STORE = 'planner_weather_v1';
export const FRESH = 30 * 60_000;
export const round1 = (v: number) => Math.round(v * 10) / 10;
export const placeKey = ([, lat, lon]: Place) => `${lat},${lon}`;

export function parse(w: any, a: any, place: Place, at: number): Weather {
  const c = w.current;
  const hour = (t: string) => `${t.slice(0, 13)}:00`;
  const from = Math.max(0, w.hourly.time.indexOf(hour(c.time)));
  const chance = (w.hourly.precipitation_probability as (number | null)[]).slice(from, from + 12).filter((v) => v !== null);
  let air: Air | null = null;
  if (typeof a?.current?.us_aqi === 'number') {
    const i = Math.max(0, a.hourly.time.indexOf(hour(a.current.time)));
    const hours = (a.hourly.time as string[]).map((time, n) => ({ time, aqi: a.hourly.us_aqi[n] as number | null })).slice(i, i + 25).filter((h): h is { time: string; aqi: number } => h.aqi !== null);
    air = {
      aqi: Math.round(a.current.us_aqi), pm25: a.current.pm2_5, pm10: a.current.pm10, no2: a.current.nitrogen_dioxide, o3: a.current.ozone, hours,
      pollen: { birch: a.current.birch_pollen, ragweed: a.current.ragweed_pollen, mugwort: a.current.mugwort_pollen, grass: a.current.grass_pollen },
    };
  }
  return {
    at, key: placeKey(place), date: c.time.slice(0, 10),
    temp: c.temperature_2m, feels: c.apparent_temperature, humidity: c.relative_humidity_2m, pressure: c.surface_pressure, wind: c.wind_speed_10m, gust: c.wind_gusts_10m, code: c.weather_code, day: c.is_day === 1,
    min: w.daily.temperature_2m_min[0], max: w.daily.temperature_2m_max[0], uv: w.daily.uv_index_max[0] ?? 0, rain: chance.length ? Math.max(...chance as number[]) : null,
    air,
  };
}

export const get = async (url: string) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(12_000), referrerPolicy: 'no-referrer' });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};

export async function load(place: Place): Promise<Weather> {
  const at = `latitude=${place[1]}&longitude=${place[2]}&timezone=auto`;
  const [w, a] = await Promise.all([
    get(`https://api.open-meteo.com/v1/forecast?${at}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_gusts_10m,is_day,surface_pressure&hourly=precipitation_probability&daily=temperature_2m_max,temperature_2m_min,uv_index_max&wind_speed_unit=ms&forecast_days=2`),
    // Без данных о воздухе погода всё равно полезна.
    get(`https://air-quality-api.open-meteo.com/v1/air-quality?${at}&current=us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide,birch_pollen,ragweed_pollen,mugwort_pollen,grass_pollen&hourly=us_aqi&forecast_days=3`).catch(() => null),
  ]);
  const out = parse(w, a, place, Date.now());
  try { localStorage.setItem(STORE, JSON.stringify(out)); } catch { /* память браузера полна: обойдёмся без копии */ }
  return out;
}

export function saved(place?: Place): Weather | null {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Weather | null;
    return v && place && v.key === placeKey(place) ? v : null;
  } catch { return null; }
}

/** Индекс воздуха для отметки дня: только если данные свежие и за сегодня. */
export function airNow(place: Place | undefined, today: string): number | undefined {
  const v = saved(place);
  return v?.air && v.date === today && Date.now() - v.at < 3 * 3600_000 ? v.air.aqi : undefined;
}

export async function findCity(name: string): Promise<{ place: Place; where: string }[]> {
  const r = await get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=6&language=ru`);
  return (r.results ?? []).map((c: any) => ({ place: [c.name, Number(c.latitude.toFixed(2)), Number(c.longitude.toFixed(2))] as Place, where: [c.admin1 !== c.name && c.admin1, c.country].filter(Boolean).join(', ') }));
}

export function sky(code: number): { text: string; kind: 'clear' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm' } {
  if (code === 0) return { text: 'Ясно', kind: 'clear' };
  if (code <= 2) return { text: 'Переменная облачность', kind: 'clear' };
  if (code === 3) return { text: 'Пасмурно', kind: 'cloud' };
  if (code <= 48) return { text: 'Туман', kind: 'fog' };
  if (code <= 57) return { text: 'Морось', kind: 'rain' };
  if (code <= 67) return { text: 'Дождь', kind: 'rain' };
  if (code <= 77) return { text: 'Снег', kind: 'snow' };
  if (code <= 82) return { text: 'Ливень', kind: 'rain' };
  if (code <= 86) return { text: 'Снегопад', kind: 'snow' };
  return { text: 'Гроза', kind: 'storm' };
}

/** Ступени и советы по шкале US AQI. */
export const LEVELS = [
  { to: 50, color: '#6FA37A', title: 'Воздух хороший', advice: 'Можно гулять, заниматься спортом и проветривать.' },
  { to: 100, color: '#D9B44A', title: 'Воздух приемлемый', advice: 'Гулять можно. При чувствительности к загрязнению следи за самочувствием.' },
  { to: 150, color: '#D98A45', title: 'Вредно чувствительным', advice: 'При астме, аллергии и болезнях сердца лучше сократить нагрузку на улице.' },
  { to: 200, color: '#C24F4A', title: 'Воздух вредный', advice: 'Окна лучше держать закрытыми, пробежку перенести. На улицу надень респиратор.' },
  { to: 300, color: '#7B4A80', title: 'Воздух очень вредный', advice: 'По возможности оставайся дома с закрытыми окнами. На улицу только в респираторе.' },
  { to: 500, color: '#5E2833', title: 'Воздух опасный', advice: 'Лучше не выходить. Окна закрой, на улицу только в респираторе и ненадолго.' },
];
export const levelOf = (aqi: number) => { const i = LEVELS.findIndex((l) => aqi <= l.to); return i < 0 ? LEVELS.length - 1 : i; };
/** Место на шкале из шести равных ступеней, от 0 до 1. */
export function scaleAt(aqi: number) {
  const i = levelOf(aqi), low = i ? LEVELS[i - 1].to : 0;
  return Math.min(1, (i + (aqi - low) / (LEVELS[i].to - low)) / LEVELS.length);
}

export function trend(hours: Air['hours']): string {
  if (hours.length < 2) return '';
  const now = hours[0].aqi, worst = hours.reduce((a, b) => (b.aqi > a.aqi ? b : a)), best = hours.reduce((a, b) => (b.aqi < a.aqi ? b : a));
  if (now - best.aqi >= 15 && now - best.aqi >= worst.aqi - now) return `чище всего в ${best.time.slice(11)}`;
  if (worst.aqi - now >= 15) return `хуже всего в ${worst.time.slice(11)}`;
  return 'почти без изменений';
}

export const ALLERGENS: Record<string, { name: string; pollen?: string; season?: [last: number, text: string] }> = {
  mugwort: { name: 'Полынь', pollen: 'mugwort', season: [11, 'июль – начало ноября'] }, ragweed: { name: 'Амброзия', pollen: 'ragweed', season: [10, 'июль–октябрь'] },
  grass: { name: 'Злаки', pollen: 'grass' }, birch: { name: 'Берёза', pollen: 'birch' }, dust: { name: 'Пыль' },
};
export const POLLEN_SOURCE = 'https://virtual.eaaci.org/media/9392';
const nearAlmaty = ([, lat, lon]: Place) => Math.abs(lat - 43.25) < 0.8 && Math.abs(lon - 76.9) < 1;

/** Только то, что известно: измерение модели, если оно есть, или наблюдения в Алматы. Индекс не придумываем. */
export function allergyInfo(id: string, place: Place, air: Air | null, month: number): { value: string; note: string; season?: boolean } {
  const a = ALLERGENS[id];
  if (!a.pollen) return { value: 'Нет данных', note: 'домашняя пыль не измеряется' };
  const v = air?.pollen[a.pollen];
  if (typeof v === 'number') return { value: `${Math.round(v)} на м³`, note: 'пыльцы сейчас, по модели' };
  if (a.season && nearAlmaty(place)) return month >= 7 && month <= a.season[0] ? { value: 'Сезон', note: `${a.season[1]}, количество неизвестно`, season: true } : { value: 'Вне сезона', note: `в Алматы ${a.season[1]}` };
  return { value: 'Нет данных', note: 'о пыльце для этого места' };
}

export const METRICS: Record<string, string> = { wind: 'Ветер', allergy: 'Аллергия', humidity: 'Влажность', uv: 'УФ-индекс', rain: 'Осадки', pressure: 'Давление', pm10: 'PM10', no2: 'Диоксид азота', o3: 'Озон' };
export const DEFAULT_METRICS = ['wind', 'allergy', 'humidity', 'uv'];
const ru = (v: number) => String(round1(v)).replace('.', ',').replace('-', '−');
export const degrees = (v: number) => `${Math.round(v) || 0}°`.replace('-', '−');

export function metric(id: string, w: Weather, place: Place, allergens: string[]): { value: string; note: string } {
  const gas = (v: number | null | undefined) => (typeof v === 'number' ? { value: String(Math.round(v)), note: 'мкг/м³' } : { value: 'Нет данных', note: '' });
  switch (id) {
    case 'wind': return { value: `${ru(w.wind)} м/с`, note: w.wind < 1.5 && (w.air?.aqi ?? 0) > 100 ? 'смог почти не выдувает' : `порывы до ${ru(w.gust)} м/с` };
    case 'humidity': return { value: `${w.humidity}%`, note: w.humidity < 30 ? 'сухо' : w.humidity > 80 ? 'сыро' : 'обычная' };
    case 'uv': return { value: ru(w.uv), note: w.uv < 3 ? 'максимум дня, защита не нужна' : 'максимум дня, нужен крем' };
    case 'rain': return w.rain === null ? { value: 'Нет данных', note: '' } : { value: `${w.rain}%`, note: 'вероятность за 12 часов' };
    case 'pressure': return { value: `${Math.round(w.pressure * 0.750062)}`, note: 'мм рт. ст., у земли' };
    case 'pm10': return gas(w.air?.pm10);
    case 'no2': return gas(w.air?.no2);
    case 'o3': return gas(w.air?.o3);
    default: {
      if (!allergens.length) return { value: 'Не выбрано', note: 'отметь аллергены в «Настроить»' };
      const all = allergens.map((a) => ({ a, i: allergyInfo(a, place, w.air, Number(w.date.slice(5, 7))) }));
      const top = all.find((x) => x.i.season) ?? all.find((x) => x.i.value !== 'Нет данных') ?? all[0];
      return { value: top.i.value, note: `${ALLERGENS[top.a].name.toLowerCase()}: ${top.i.note}` };
    }
  }
}

/** Погода и воздух прошедших дней рядом с отметками настроения. Сами отметки никуда не отправляются. */
import type { DiaryEntry } from '../types';
import { BAD_AIR, type Mood } from './moods';
import { degrees, get, placeKey, type Place } from './weather';

export interface PastDay { date: string; temp: number | null; rain: number | null; sun: number | null; aqi: number | null }

const STORE = 'planner_weather_past_v1';
const PAST = 92; // больше источник не отдаёт
export const ENOUGH = 14;
export const PER_SIDE = 5;
const GOOD = new Set<Mood>(['joy', 'calm', 'love', 'inspired', 'proud']);

/** Сегодняшний день ещё не закончился, поэтому его не берём. */
export function parsePast(w: any, a: any, today: string): PastDay[] {
  const air = new Map<string, number[]>();
  ((a?.hourly?.time ?? []) as string[]).forEach((t, i) => {
    const v = a.hourly.us_aqi[i];
    if (typeof v === 'number') air.set(t.slice(0, 10), [...(air.get(t.slice(0, 10)) ?? []), v]);
  });
  const num = (v: unknown) => (typeof v === 'number' ? v : null);
  return (w.daily.time as string[]).flatMap((date, i) => {
    if (date >= today) return [];
    const light = num(w.daily.daylight_duration[i]), sun = num(w.daily.sunshine_duration[i]), h = air.get(date) ?? [];
    return [{ date, temp: num(w.daily.temperature_2m_mean[i]), rain: num(w.daily.precipitation_sum[i]), sun: light && sun !== null ? sun / light : null, aqi: h.length >= 12 ? h.reduce((x, y) => x + y, 0) / h.length : null }];
  });
}

/** Прошлое не меняется, поэтому одного запроса в день хватает. */
export async function loadPast(place: Place, today: string): Promise<PastDay[]> {
  const key = `${placeKey(place)}|${today}`;
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? 'null');
    if (v?.key === key) return v.days;
  } catch { /* копия испорчена: загрузим заново */ }
  const at = `latitude=${place[1]}&longitude=${place[2]}&timezone=auto&past_days=${PAST}&forecast_days=1`;
  const [w, a] = await Promise.all([
    get(`https://api.open-meteo.com/v1/forecast?${at}&daily=temperature_2m_mean,precipitation_sum,sunshine_duration,daylight_duration`),
    get(`https://air-quality-api.open-meteo.com/v1/air-quality?${at}&hourly=us_aqi`).catch(() => null),
  ]);
  const days = parsePast(w, a, today);
  // Без воздуха копию не храним: в следующий раз попробуем ещё раз.
  if (a) try { localStorage.setItem(STORE, JSON.stringify({ key, days })); } catch { /* память браузера полна */ }
  return days;
}

/** Точный критерий Фишера: насколько вероятна такая или более сильная разница, если связи нет. */
export function chance(a: number, n: number, b: number, m: number): number {
  const log = [0];
  for (let i = 1; i <= n + m; i++) log[i] = log[i - 1] + Math.log(i);
  const choose = (x: number, y: number) => log[x] - log[y] - log[x - y];
  const k = a + b, p = (x: number) => Math.exp(choose(n, x) + choose(m, k - x) - choose(n + m, k));
  const seen = p(a) * (1 + 1e-9);
  let sum = 0;
  for (let x = Math.max(0, k - m); x <= Math.min(n, k); x++) if (p(x) <= seen) sum += p(x);
  return Math.min(1, sum);
}

export interface Side { name: string; good: number; days: number }
export interface Factor { id: string; title: string; sides: [Side, Side]; few: string | null; found: string | null }

/** Отмеченные прошедшие дни, которые попадают в доступные три месяца. */
export const markedDays = (entries: DiaryEntry[], from: string, today: string) => entries.filter((e) => e.mood && e.date >= from && e.date < today);

export function compare(entries: DiaryEntry[], past: PastDay[]): Factor[] {
  const byDate = new Map(past.map((d) => [d.date, d]));
  const days = entries.flatMap((e) => { const d = e.mood && byDate.get(e.date); return d ? [{ ...d, good: GOOD.has(e.mood!) }] : []; });
  const temps = days.flatMap((d) => (d.temp === null ? [] : [d.temp])).sort((a, b) => a - b);
  // Граница тепла своя у каждого сезона: половина отмеченных дней теплее, половина холоднее.
  const middle = Math.round(temps[Math.floor(temps.length / 2)] ?? 0);
  const rules: [id: string, title: string, yes: string, no: string, when: string, test: (d: PastDay) => boolean | null][] = [
    ['sun', 'Солнце', 'Солнечные', 'Пасмурные', 'солнечные дни', (d) => d.sun === null ? null : d.sun >= 0.5],
    ['rain', 'Осадки', 'Без осадков', 'Дождь или снег', 'дни без осадков', (d) => d.rain === null ? null : d.rain < 1],
    ['air', 'Воздух', `Индекс до ${BAD_AIR}`, `Выше ${BAD_AIR}`, 'дни, когда воздух чище', (d) => d.aqi === null ? null : d.aqi <= BAD_AIR],
    ['temp', 'Температура', `От ${degrees(middle)}`, `Ниже ${degrees(middle)}`, 'дни потеплее', (d) => d.temp === null ? null : d.temp >= middle],
  ];
  const opposite: Record<string, string> = { sun: 'пасмурные дни', rain: 'дни с дождём или снегом', air: 'дни с грязным воздухом', temp: 'дни похолоднее' };
  const out = rules.map(([id, title, yes, no, when, test]) => {
    const side = (name: string, want: boolean): Side => { const l = days.filter((d) => test(d) === want); return { name, good: l.filter((d) => d.good).length, days: l.length }; };
    const sides: [Side, Side] = [side(yes, true), side(no, false)];
    const small = sides.filter((s) => s.days < PER_SIDE);
    return { id, title, sides, when, few: !small.length ? null : small.length === 2 ? 'Пока мало данных.' : `Для сравнения мало дней: «${small[0].name}».`, found: null as string | null };
  });
  // Чем больше сравнений, тем легче найти случайную связь, поэтому порог делим на их число.
  const checked = out.filter((f) => !f.few).length;
  return out.map(({ when, ...f }) => {
    const [x, y] = f.sides;
    if (f.few || chance(x.good, x.days, y.good, y.days) >= 0.05 / checked) return f;
    return { ...f, found: `Приятное настроение чаще приходилось на ${x.good / x.days > y.good / y.days ? when : opposite[f.id]}.` };
  });
}

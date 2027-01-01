import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeData } from '../sync/merge';
import type { DiaryEntry } from '../types';
import { daysText, dropReport, hasReport, monthMoods, patchDay } from './moods';
import { chance, compare, markedDays, parsePast, type PastDay } from './history';
import { allergyInfo, levelOf, metric, parse, scaleAt, sky, trend, type Place } from './weather';

const ALMATY: Place = ['Алматы', 43.3, 76.9];
const report: DiaryEntry = { id: 'r', date: '2026-12-10', answers: { gratitude: { text: 'спасибо' } }, overallMood: 4 };

test('отметка дня не трогает отчёт, и в дне остаётся одна запись', () => {
  const l = patchDay([report], '2026-12-10', { mood: 'joy' }, 'x');
  assert.deepEqual(l, [{ ...report, mood: 'joy' }]);
  assert.deepEqual(patchDay(l, '2026-12-10', { mood: undefined }, 'x').map((e) => [e.id, hasReport(e)]), [['r', true]]);
});
test('отметка без отчёта создаётся, снимается и не считается отчётом', () => {
  const l = patchDay([], '2026-12-11', { mood: 'sad' }, 'x');
  assert.equal(hasReport(l[0]), false);
  assert.deepEqual(patchDay(l, '2026-12-11', { mood: undefined }, 'y'), []);
});
test('удаление отчёта оставляет настроение', () => {
  assert.deepEqual(dropReport([{ ...report, mood: 'calm' }], 'r'), [{ id: 'r', date: '2026-12-10', answers: {}, mood: 'calm' }]);
  assert.deepEqual(dropReport([report], 'r'), []);
});
test('разные настроения с двух устройств не склеиваются в строку, а заметки сохраняются обе', () => {
  const base = { id: 'a', date: '2026-12-10', answers: {}, mood: 'joy', moodNote: '' };
  const m = mergeData('diaryEntries', base, { ...base, mood: 'sad', moodNote: 'один' }, { ...base, mood: 'calm', moodNote: 'два' });
  assert.equal(m.mood, 'sad');
  assert.match(m.moodNote, /один[\s\S]*два/);
});
test('место берётся целиком с одного устройства', () => {
  const m = mergeData('settings', { place: ['А', 1, 2] }, { place: ['Б', 3, 2] }, { place: ['В', 1, 9] });
  assert.deepEqual(m.place, ['Б', 3, 2]);
});
test('статистика месяца', () => {
  const e = (d: number, mood: any, aqi?: number): DiaryEntry => ({ id: `${d}`, date: `2026-12-${String(d).padStart(2, '0')}`, answers: {}, mood, aqi });
  assert.deepEqual(monthMoods([e(1, 'joy'), e(2, 'sad'), e(3, 'sad'), { ...e(4, 'joy'), date: '2026-11-04' }], '2026-12'), [{ mood: 'sad', days: 2 }, { mood: 'joy', days: 1 }]);
  assert.deepEqual([1, 2, 5, 11, 21, 22].map(daysText), ['1 день', '2 дня', '5 дней', '11 дней', '21 день', '22 дня']);
});
test('границы шкалы воздуха', () => {
  assert.deepEqual([0, 50, 51, 100, 150, 151, 200, 300, 301, 700].map(levelOf), [0, 0, 1, 1, 2, 3, 3, 4, 5, 5]);
  assert.equal(scaleAt(0), 0); assert.equal(scaleAt(150), 0.5); assert.equal(scaleAt(900), 1);
});
test('коды погоды', () => assert.deepEqual([0, 2, 3, 45, 55, 65, 75, 81, 86, 95].map((c) => sky(c).kind), ['clear', 'clear', 'cloud', 'fog', 'rain', 'rain', 'snow', 'rain', 'snow', 'storm']));

const hours = Array.from({ length: 48 }, (_, i) => `2026-12-${29 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`);
const W = { current: { time: '2026-12-29T20:30', temperature_2m: -7.6, apparent_temperature: -11, relative_humidity_2m: 72, weather_code: 3, wind_speed_10m: 0.21, wind_gusts_10m: 1.1, is_day: 0, surface_pressure: 912.4 }, hourly: { time: hours, precipitation_probability: hours.map((_, i) => (i === 25 ? 60 : i === 5 ? 90 : 0)) }, daily: { temperature_2m_max: [-3], temperature_2m_min: [-12], uv_index_max: [1.9] } };
const A = { current: { time: '2026-12-29T20:00', us_aqi: 151, pm2_5: 111.3, pm10: 115.7, ozone: 44, nitrogen_dioxide: 56.5, birch_pollen: null, mugwort_pollen: null }, hourly: { time: hours, us_aqi: hours.map((_, i) => (i > 45 ? null : 100 + i)) } };
test('разбор ответа: сутки вперёд, пропуски, воздух недоступен', () => {
  const w = parse(W, A, ALMATY, 1);
  assert.equal(w.rain, 60, 'прошедшие часы не учитываются');
  assert.deepEqual([w.air!.aqi, w.air!.hours[0], w.air!.hours.at(-1)!.aqi], [151, { time: hours[20], aqi: 120 }, 144]);
  assert.equal(w.date, '2026-12-29');
  assert.equal(parse(W, null, ALMATY, 1).air, null);
  assert.equal(metric('pm10', parse(W, null, ALMATY, 1), ALMATY, []).value, 'Нет данных');
  assert.equal(metric('wind', w, ALMATY, []).note, 'смог почти не выдувает');
});
test('прогноз словами', () => {
  const h = (...v: number[]) => v.map((aqi, i) => ({ time: hours[i], aqi }));
  assert.equal(trend(h(100, 105, 98)), 'почти без изменений');
  assert.equal(trend(h(100, 150, 98)), 'хуже всего в 01:00');
  assert.equal(trend(h(100, 100, 60)), 'чище всего в 02:00');
});
test('пыльца: число только если его дала модель', () => {
  const air = parse(W, A, ALMATY, 1).air;
  assert.equal(allergyInfo('mugwort', ALMATY, air, 12).value, 'Вне сезона');
  assert.deepEqual([7, 9, 11].map((m) => allergyInfo('mugwort', ALMATY, air, m).value), ['Сезон', 'Сезон', 'Сезон']);
  assert.equal(allergyInfo('ragweed', ALMATY, air, 11).value, 'Вне сезона');
  assert.equal(allergyInfo('mugwort', ['Астана', 51.2, 71.4], air, 9).value, 'Нет данных');
  assert.equal(allergyInfo('birch', ALMATY, air, 4).value, 'Нет данных');
  assert.equal(allergyInfo('birch', ['Берлин', 52.5, 13.4], { ...air!, pollen: { birch: 12.4 } }, 4).value, '12 на м³');
});

const D = (n: number) => new Date(Date.UTC(2026, 9, 1 + n)).toISOString().slice(0, 10);
const past = (n: number, p: Partial<PastDay> = {}): PastDay => ({ date: D(n), temp: n, rain: 0, sun: 1, aqi: 40, ...p });
const mark = (n: number, mood: any): DiaryEntry => ({ id: `m${n}`, date: D(n), answers: {}, mood });
test('погода прошлых дней: без сегодняшнего, воздух только при данных за полдня', () => {
  const time = ['2026-12-30', '2026-12-31', '2027-01-01'], h = time.flatMap((d) => Array.from({ length: 24 }, (_, i) => `${d}T${String(i).padStart(2, '0')}:00`));
  const w = { daily: { time, temperature_2m_mean: [1, null, 3], precipitation_sum: [0, 2, 0], sunshine_duration: [15000, 0, 0], daylight_duration: [30000, 30000, 30000] } };
  const a = { hourly: { time: h, us_aqi: h.map((_, i) => (i < 24 ? 100 + i : i < 34 ? 90 : null)) } };
  assert.deepEqual(parsePast(w, a, '2027-01-01'), [{ date: '2026-12-30', temp: 1, rain: 0, sun: 0.5, aqi: 111.5 }, { date: '2026-12-31', temp: null, rain: 2, sun: 0, aqi: null }]);
  assert.equal(parsePast(w, null, '2027-01-01')[0].aqi, null);
});
test('вероятность случайной разницы совпадает с известными значениями критерия Фишера', () => {
  assert.ok(Math.abs(chance(8, 10, 1, 6) - 0.0349650) < 1e-6);
  assert.ok(Math.abs(chance(3, 4, 1, 4) - 0.4857143) < 1e-6);
  assert.equal(chance(5, 10, 5, 10), 1);
});
test('связь с погодой называем только при явной разнице', () => {
  const days = Array.from({ length: 20 }, (_, i) => past(i, { sun: i % 2 ? 0.9 : 0.1 }));
  const clear = compare(days.map((_, i) => mark(i, i % 2 ? 'joy' : 'sad')), days);
  assert.deepEqual(clear[0].sides, [{ name: 'Солнечные', good: 10, days: 10 }, { name: 'Пасмурные', good: 0, days: 10 }]);
  assert.equal(clear[0].found, 'Приятное настроение чаще приходилось на солнечные дни.');
  assert.deepEqual(clear.slice(1).map((f) => f.found), [null, null, null]);
  assert.match(clear[1].few!, /Дождь или снег/);
  assert.equal(compare(days.map((_, i) => mark(i, i % 2 ? 'tired' : 'calm')), days)[0].found, 'Приятное настроение чаще приходилось на пасмурные дни.');
  assert.equal(compare(days.map((_, i) => mark(i, i % 4 < 2 ? 'joy' : 'sad')), days)[0].found, null, 'поровну');
});
test('случайное настроение почти никогда не даёт связи', () => {
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let found = 0;
  for (let n = 0; n < 1000; n++) {
    const days = Array.from({ length: 45 }, (_, i) => past(i, { sun: rnd(), rain: rnd() < 0.3 ? 3 : 0, aqi: 60 + rnd() * 80, temp: rnd() * 20 }));
    if (compare(days.map((_, i) => mark(i, rnd() < 0.6 ? 'joy' : 'sad')), days).some((f) => f.found)) found++;
  }
  assert.ok(found <= 50, `ложных связей ${found} из 1000`);
});
test('в счёт идут прошедшие дни с настроением', () => {
  const l = [mark(0, 'joy'), mark(1, undefined), mark(2, 'sad'), mark(3, 'joy')];
  assert.deepEqual(markedDays(l, D(1), D(3)).map((e) => e.date), [D(2)]);
});

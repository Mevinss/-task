import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeData } from '../sync/merge';
import type { DiaryEntry } from '../types';
import { airMatch, daysText, dropReport, hasReport, monthMoods, patchDay } from './moods';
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
  const clean = Array.from({ length: 12 }, (_, i) => e(i + 1, 'calm', 40));
  const tired = [e(20, 'tired', 160), e(21, 'tired', 170), e(22, 'tired', 155), e(23, 'tired', 60)];
  assert.deepEqual(airMatch([...clean, ...tired], '2026-12'), { mood: 'tired', bad: 3, days: 4 });
  assert.equal(airMatch([...clean.map((x) => ({ ...x, aqi: 160 })), ...tired], '2026-12'), null, 'если грязно всегда, совпадения нет');
  assert.equal(airMatch(tired, '2026-12'), null, 'мало дней');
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

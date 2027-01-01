/**
 * Придуманные данные для скриншотов: один вымышленный месяц и вымышленная погода.
 * Запуск: npx tsx docs/showcase/seed.ts > .showcase/seed.json
 */
import { addDays, format, parseISO } from 'date-fns';
import { emptyState, withDemo } from '../../src/finance/defaults';
import type { Habit, HabitLog, Task } from '../../src/types';

export const NOW = '2026-12-18T10:20:00';
const today = NOW.slice(0, 10), now = parseISO(NOW);
const day = (by: number) => format(addDays(now, by), 'yyyy-MM-dd');
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Погода: 92 прошедших дня и сегодня.
const past = Array.from({ length: 93 }, (_, i) => {
  const sunny = rnd() < 0.62;
  return { date: day(i - 92), sunny, rain: sunny ? 0 : rnd() < 0.5 ? 3 : 0, temp: 14 - i * 0.22 + (rnd() - 0.5) * 6, aqi: 45 + i * 0.5 + (rnd() - 0.5) * 50 };
});
const hours = (from: number, n: number) => Array.from({ length: n * 24 }, (_, i) => `${day(from + Math.floor(i / 24))}T${String(i % 24).padStart(2, '0')}:00`);
const ahead = hours(0, 3);
const weather = {
  now: {
    current: { time: `${today}T10:15`, temperature_2m: -3.4, apparent_temperature: -6.8, relative_humidity_2m: 64, weather_code: 1, wind_speed_10m: 1.8, wind_gusts_10m: 4.2, is_day: 1, surface_pressure: 918 },
    hourly: { time: ahead.slice(0, 48), precipitation_probability: ahead.slice(0, 48).map(() => 10) },
    daily: { temperature_2m_max: [1, 2], temperature_2m_min: [-8, -7], uv_index_max: [1.8, 1.9] },
  },
  past: { daily: {
    time: past.map((d) => d.date), temperature_2m_mean: past.map((d) => Math.round(d.temp * 10) / 10), precipitation_sum: past.map((d) => d.rain),
    sunshine_duration: past.map((d) => (d.sunny ? 25000 : 6000)), daylight_duration: past.map(() => 33000),
  } },
  air: {
    current: { time: `${today}T10:00`, us_aqi: 78, pm2_5: 24.6, pm10: 38, ozone: 41, nitrogen_dioxide: 33, birch_pollen: null, ragweed_pollen: null, mugwort_pollen: null, grass_pollen: null },
    hourly: { time: ahead, us_aqi: ahead.map((_, i) => Math.round(82 + 26 * Math.sin((i - 13) / 3.8))) },
  },
  airPast: { hourly: { time: hours(-92, 93), us_aqi: past.flatMap((d) => Array.from({ length: 24 }, () => Math.round(d.aqi))) } },
};

const good = ['joy', 'calm', 'inspired', 'calm', 'love', 'proud'], hard = ['tired', 'sad', 'anxious', 'tired', 'bored'];
const diaryEntries = past.slice(32, 92).filter(() => rnd() > 0.1).map((d, i) => {
  const list = rnd() < (d.sunny ? 0.9 : 0.3) ? good : hard;
  return { id: `de${i}`, date: d.date, answers: i % 2 ? {} : { dq2: { text: 'Закрыла план на день' } }, mood: list[Math.floor(rnd() * list.length)], aqi: Math.round(d.aqi) };
}).reverse();

const task = (id: string, title: string, by: number, startTime: string, endTime: string, more: Partial<Task> = {}): Task => ({
  id, title, type: 'calendar', date: day(by), startTime, endTime, reminderAt: null, repeatRule: 'none', goalId: null, note: '', status: by < 0 ? 'done' : 'todo', source: 'native', createdAt: NOW, ...more,
});
const tasks = [
  task('a1', 'Зарядка', -11, '08:00', '08:20', { repeatRule: 'weekly', repeatDays: [1, 3, 5], status: 'todo', goalId: 'g1' }),
  task('a1@' + today, 'Зарядка', 0, '08:00', '08:20', { status: 'done', goalId: 'g1' }),
  ...[-11, -9, -7, -4, -2].map((d) => task('a1@' + day(d), 'Зарядка', d, '08:00', '08:20', { goalId: 'g1' })),
  task('a2', 'Созвон по проекту', 0, '11:30', '12:15', { goalId: 'g2' }), task('a3', 'Курсовая: глава 2', 0, '15:00', '17:00', { goalId: 'g3' }), task('a4', 'Кино с друзьями', 0, '19:30', '21:30'),
  task('a5', 'Стоматолог', 3, '12:00', '13:00'), task('a6', 'Сдать проект', 5, '10:00', '11:00', { goalId: 'g2' }), task('a7', 'Английский', 1, '11:00', '12:00'), task('a8', 'Купить подарки', 2, '16:00', '18:00'),
  ...[-16, -14, -12, -10, -8, -6, -5, -3, -1].map((d, i) => task(`b${i}`, ['Лекция', 'Отчёт по практике', 'Английский', 'Библиотека'][i % 4], d, '13:00', '14:30', { status: i === 4 ? 'todo' : 'done', goalId: i % 2 ? 'g3' : 'g2' })),
];
const habits: Habit[] = [
  { id: 'h1', title: 'Вода, 8 стаканов', frequency: 'daily', color: '#4F7CAC' }, { id: 'h2', title: 'Чтение 30 минут', frequency: 'daily', color: '#8B7BD8' },
  { id: 'h3', title: 'Тренировка', frequency: '3x_week', color: '#6FA37A' }, { id: 'h4', title: 'Звонок родителям', frequency: 'weekly', color: '#C98A5B' },
];
const habitLogs: HabitLog[] = habits.flatMap((h, n) => Array.from({ length: 36 }, (_, i) => -i)
  .filter((d) => (n < 2 ? d > -9 || rnd() < 0.75 : n === 2 ? [1, 3, 6].includes((addDays(now, d).getDay() + 6) % 7 + 1) : addDays(now, d).getDay() === 0))
  .filter((d) => d < 0 || n === 0).map((d) => ({ id: `hl_${h.id}_${day(d)}`, habitId: h.id, date: day(d), done: true })));

const { demo: _demo, ...money } = withDemo(emptyState(), now);
const clean = <T extends { demo?: boolean }>(l: T[]) => l.map(({ demo: _d, ...x }) => x);
const app = {
  tasks, habits, habitLogs, diaryEntries, diaryQuestions: [{ id: 'dq2', text: 'Главная победа дня', type: 'text', order: 1, active: true }],
  goals: [{ id: 'g1', title: 'Здоровье', color: '#6FA37A' }, { id: 'g2', title: 'Запустить проект', color: '#4F7CAC' }, { id: 'g3', title: 'Закончить семестр', color: '#8B7BD8' }],
  contacts: [], holidays: [], notes: [], settings: { theme: 'light', quickNote: '', userCountry: 'KZ', place: ['Алматы', 43.25, 76.95], metrics: ['wind', 'humidity', 'uv', 'rain'] },
  finance: { ...money, operations: clean(money.operations), subscriptions: clean(money.subscriptions) },
};
console.log(JSON.stringify({ now: NOW, app, weather }));

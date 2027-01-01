import assert from 'node:assert/strict';
import { test } from 'node:test';
import { starter } from '../../context/starter';
import { withDemo, emptyState } from '../../finance/defaults';
import type { Operation } from '../../finance/types';
import { samples } from '../../sync/records';
import type { DiaryEntry, Habit, HabitLog, Task } from '../../types';
import { goalProgress, habitStreak, ownRecords, statistics, streaks, type Records } from './stats';

const T = '2027-01-10';
const d = (n: number) => `2027-01-${String(n).padStart(2, '0')}`;
const none: Records = { tasks: [], habits: [], habitLogs: [], diaryEntries: [], operations: [] };
const task = (date: string | null, status: Task['status'] = 'todo') => ({ id: `${date}${status}${Math.random()}`, date, status }) as Task;
const habit = (id: string, frequency: Habit['frequency'] = 'daily') => ({ id, title: id, frequency, color: '' }) as Habit;
const log = (habitId: string, date: string): HabitLog => ({ id: `${habitId}${date}`, habitId, date, done: true });
const op = (date: string, amount: number, kind: Operation['kind'] = 'expense') => ({ id: date + amount, date, amount, kind, accountId: 'card', note: '', via: 'manual', createdAt: '' }) as Operation;
const report = (date: string, mood?: DiaryEntry['mood']): DiaryEntry => ({ id: date, date, answers: { q: { text: 'да' } }, mood });

test('нетронутые примеры и придуманные траты в статистику не попадают', () => {
  const now = new Date(2027, 0, 10, 12), s = starter(now);
  const all = { ...s, operations: withDemo(emptyState(), now).operations };
  assert.ok(all.operations.length > 20);
  for (const span of [7, 30, 365] as const) {
    const r = statistics(ownRecords(all, samples({ ...s, finance: emptyState(), settings: {} } as never, now)), T, span);
    assert.equal(r.empty, true); assert.equal(r.habitShare, null); assert.equal(r.money.any, false);
  }
});
test('пример, который человек выполнил, уже считается', () => {
  const now = new Date(2027, 0, 10, 12), s = starter(now);
  s.tasks[1].status = 'done';
  const r = ownRecords({ ...s, operations: [] }, samples({ ...s, finance: emptyState(), settings: {} } as never, now));
  assert.deepEqual(r.tasks.map((t) => t.id), ['t2']);
});
test('дела: сегодняшние несделанные, будущие и без даты не портят счёт', () => {
  const r = statistics({ ...none, tasks: [task(d(9), 'done'), task(d(8)), task(d(7), 'rescheduled'), task(T, 'done'), task(T), task(d(12)), task(null), task(d(3), 'done')] }, T, 7);
  assert.deepEqual(r.tasks, { done: 2, all: 4, before: null });
});
test('сравнение только с отрезком, за который есть записи', () => {
  const now = [4, 5, 6, 7, 8].map((n) => task(d(n), 'done'));
  const was = ['2026-12-29', '2026-12-30', '2026-12-31', d(1), d(2)].map((x) => task(x));
  assert.equal(statistics({ ...none, tasks: [...now, ...was] }, T, 7).tasks.before, null, 'записи начались в середине прошлого отрезка');
  assert.deepEqual(statistics({ ...none, tasks: [...now, ...was, task('2026-12-28', 'done')] }, T, 7).tasks.before, { done: 1, all: 6 });
});
test('привычки: с первой отметки, с учётом частоты, не больше 100%', () => {
  const r = statistics({ ...none, habits: [habit('a'), habit('b', '3x_week'), habit('пустая')], habitLogs: [log('a', d(7)), log('a', d(9)), ...[4, 5, 6, 7, 8].map((n) => log('b', d(n)))] }, T, 7);
  assert.deepEqual(r.habits.map((h) => [h.habit.id, h.done, h.planned, h.streak]), [['b', 3, 3, null], ['a', 2, 3, 1]]);
  assert.equal(r.habitShare, 5 / 6);
});
test('привычка, отмеченная впервые сегодня', () => {
  const r = statistics({ ...none, habits: [habit('a')], habitLogs: [log('a', T)] }, T, 30);
  assert.deepEqual([r.habits[0].done, r.habits[0].planned, r.habits[0].streak], [1, 1, 1]);
});
test('давно заброшенная привычка показывает ноль, а не исчезает', () => {
  const r = statistics({ ...none, habits: [habit('a')], habitLogs: [log('a', '2026-11-01')] }, T, 7);
  assert.deepEqual([r.habits[0].done, r.habits[0].planned, r.habits[0].streak], [0, 6, 0]);
});
test('серия дней через Новый год, сегодня ещё не отмечено', () => {
  assert.deepEqual(streaks(['2026-12-30', '2026-12-31', d(1), d(2), d(8), d(9)], T), { now: 2, best: 4 });
  assert.deepEqual(streaks([d(8)], T), { now: 0, best: 1 });
  assert.deepEqual(streaks([], T), { now: 0, best: 0 });
});
test('деньги: возврат уменьшает, доход и перевод не считаются', () => {
  const r = statistics({ ...none, operations: [op(d(5), 1000), op(d(6), 300, 'refund'), op(d(6), 9000, 'income'), op(d(7), 5000, 'transfer'), op('2026-12-28', 400), op(d(11), 7777)] }, T, 7);
  assert.deepEqual(r.money, { spent: 700, any: true, before: 400 });
});
test('столбики: сумма частей, год по месяцам и совпадает с итогом', () => {
  const r = { ...none, tasks: [task(d(9), 'done')], diaryEntries: [report(d(9), 'joy'), report('2026-02-01', 'sad'), report('2026-01-31', 'sad')], operations: [op(d(9), 100)] };
  const week = statistics(r, T, 7), year = statistics(r, T, 365);
  assert.equal(week.columns.length, 7);
  assert.deepEqual(week.columns[5], { key: d(9), tasks: 1, habits: 0, diary: 1, moods: 1, operations: 1, total: 4 });
  assert.equal(statistics(r, T, 30).columns.length, 30);
  assert.deepEqual([year.columns.length, year.columns[0].key, year.columns[0].total, year.columns[11].total, year.from], [12, '2026-02', 2, 4, '2026-02-01']);
  assert.deepEqual(year.moods.map((m) => [m.mood, m.days]), [['joy', 1], ['sad', 1]]);
});
test('прогресс цели: только свои дела, без дел его нет', () => {
  const t = (goalId: string | null, status: Task['status'], date: string | null = null) => ({ ...task(date, status), goalId });
  const list = [t('a', 'done'), t('a', 'todo', d(20)), t('a', 'rescheduled'), t('b', 'done'), t(null, 'done')];
  assert.deepEqual(goalProgress('a', list), { done: 1, all: 3 });
  assert.equal(goalProgress('c', list), null);
});
test('серия привычки: пропуск обнуляет, а не копит отметки', () => {
  const logs = [1, 2, 3, 4, 5, 8, 9].map((n) => log('a', d(n)));
  assert.deepEqual(habitStreak(habit('a'), logs, T), { count: 2, unit: 'day' });
  assert.deepEqual(habitStreak(habit('a'), [...logs, { ...log('a', T), done: false }], T), { count: 2, unit: 'day' });
  assert.equal(habitStreak(habit('a'), [log('a', d(7))], T).count, 0);
});
test('серия привычки не на каждый день: недели с выполненной нормой', () => {
  // 10 января 2027 года воскресенье: текущая неделя 4–10 января.
  const h = habit('b', '3x_week'), on = (...list: string[]) => list.map((x) => log('b', x));
  const last = on('2026-12-28', '2026-12-30', d(2)), before = on('2026-12-21', '2026-12-22', '2026-12-23');
  assert.deepEqual(habitStreak(h, [...before, ...last, ...on(d(5))], T), { count: 2, unit: 'week' });
  assert.equal(habitStreak(h, [...before, ...last, ...on(d(4), d(5), d(6))], T).count, 3);
  assert.equal(habitStreak(h, [...before, ...on(d(4), d(5), d(6))], T).count, 1);
});

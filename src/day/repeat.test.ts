import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Task } from '../types';
import { align, changeNext, changeOne, expand, removeNext, removeOne, repeatsOn, tasksOn, touch } from './repeat';

const rule = (repeatRule: Task['repeatRule'], date = '2027-01-01', x: Partial<Task> = {}): Task => ({ id: 'r', title: 'Бег', type: 'calendar', date, startTime: '09:00', endTime: '10:00', reminderAt: null, repeatRule, goalId: null, note: '', status: 'todo', source: 'native', createdAt: '', ...x });
const ids = (l: Task[], d: string) => tasksOn(l, d).map((t) => `${t.id} ${t.status}`);

test('каждый день, каждую неделю, каждый месяц', () => {
  assert.equal(repeatsOn(rule('daily'), '2026-12-31'), false);
  assert.equal(repeatsOn(rule('daily'), '2027-03-01'), true);
  assert.deepEqual(['2027-01-01', '2027-01-07', '2027-01-08', '2027-04-02'].map((d) => repeatsOn(rule('weekly'), d)), [true, false, true, true]);
  const m = rule('monthly', '2026-12-31');
  assert.deepEqual(['2027-01-31', '2027-02-28', '2027-02-27', '2027-03-28', '2027-04-30', '2028-02-28', '2028-02-29'].map((d) => repeatsOn(m, d)), [true, true, false, false, true, false, true]);
  assert.equal(repeatsOn(rule('none'), '2027-01-01'), false);
  assert.equal(repeatsOn({ ...rule('daily'), date: null }, '2027-01-01'), false);
});
test('отметка одного дня не трогает остальные', () => {
  const id = 'r@2027-01-02', l = touch([rule('daily')], id).map((t) => (t.id === id ? { ...t, status: 'done' as const } : t));
  assert.deepEqual(['2027-01-01', '2027-01-02', '2027-01-03'].map((d) => ids(l, d)), [['r@2027-01-01 todo'], ['r@2027-01-02 done'], ['r@2027-01-03 todo']]);
  assert.equal(touch(l, id).length, 2);
  assert.deepEqual(touch(l, 'r@2026-01-01'), l);
});
test('перенос на завтра: сегодня пусто, завтра два дела', () => {
  const id = 'r@2027-01-02', l = touch([rule('daily')], id).map((t) => (t.id === id ? { ...t, date: '2027-01-03' } : t));
  assert.deepEqual([ids(l, '2027-01-02').length, ids(l, '2027-01-03').length], [0, 2]);
});
test('напоминание и отметка первого дня', () => {
  const [a] = tasksOn([rule('daily', '2027-01-01', { type: 'quick', startTime: null, reminderAt: '2027-01-01 18:30', status: 'done' })], '2027-01-05');
  assert.deepEqual([a.reminderAt, a.status, a.repeatRule], ['2027-01-05 18:30', 'todo', 'none']);
  assert.deepEqual(ids([rule('daily', '2027-01-01', { status: 'done' })], '2027-01-01'), ['r@2027-01-01 done']);
});
test('удалить один день и удалить со следующими', () => {
  const one = removeOne([rule('daily')], 'r@2027-01-02');
  assert.deepEqual(['2027-01-01', '2027-01-02', '2027-01-03'].map((d) => ids(one, d).length), [1, 0, 1]);
  const next = removeNext([rule('daily')], 'r@2027-01-02');
  assert.deepEqual(['2027-01-01', '2027-01-02', '2027-01-03'].map((d) => ids(next, d).length), [1, 0, 0]);
  assert.deepEqual(removeNext([rule('daily')], 'r@2027-01-01'), []);
});
test('удаление следующих хранит сделанное', () => {
  const l = touch([rule('daily')], 'r@2027-01-04').map((t) => (t.id.includes('@') ? { ...t, status: 'done' as const } : t));
  assert.deepEqual(ids(removeNext(l, 'r@2027-01-01'), '2027-01-04'), ['r@2027-01-04 done']);
  assert.deepEqual(ids(removeNext([rule('daily', '2027-01-01', { status: 'done' })], 'r@2027-01-03'), '2027-01-01'), ['r@2027-01-01 done']);
});
test('изменить этот и следующие', () => {
  const l = changeNext(removeOne([rule('daily')], 'r@2027-01-05'), 'r@2027-01-03', { title: 'Плавание', date: '2027-01-03', repeatRule: 'daily' }, 'n');
  assert.deepEqual(['2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05'].map((d) => tasksOn(l, d).map((t) => t.title)), [['Бег'], ['Плавание'], ['Плавание'], []]);
});
test('изменить сделанный день и следующие: дня-двойника нет', () => {
  const id = 'r@2027-01-03', done = touch([rule('daily')], id).map((t) => (t.id === id ? { ...t, status: 'done' as const } : t));
  const l = changeNext(done, id, { title: 'Плавание', date: '2027-01-03', repeatRule: 'daily' }, 'n');
  assert.deepEqual(tasksOn(l, '2027-01-03').map((t) => [t.title, t.status]), [['Плавание', 'done']]);
  assert.deepEqual(ids(l, '2027-01-04'), ['n@2027-01-04 todo']);
});
test('убрать повторение: этот день остаётся обычным делом', () => {
  const l = changeNext([rule('daily')], 'r@2027-01-03', { date: '2027-01-03', repeatRule: 'none' }, 'n');
  assert.deepEqual(['2027-01-02', '2027-01-03', '2027-01-04'].map((d) => ids(l, d)), [['r@2027-01-02 todo'], ['n todo'], []]);
});
test('для подсчётов правило превращается в прошедшие дни', () => {
  const l = expand([rule('weekly'), rule('none', '2027-01-03', { id: 'x' })], '2027-01-15');
  assert.deepEqual(l.map((t) => t.id), ['r@2027-01-01', 'r@2027-01-08', 'r@2027-01-15', 'x']);
  assert.deepEqual(expand([rule('daily', '2027-02-01')], '2027-01-15'), []);
});

// 1 января 2027 – пятница.
const week = (l: Task[], from = 1, to = 15) => Array.from({ length: to - from + 1 }, (_, i) => `2027-01-${String(from + i).padStart(2, '0')}`).filter((d) => tasksOn(l, d).length).map((d) => +d.slice(8));
test('по дням недели: пн, ср, пт', () => {
  assert.deepEqual(week([rule('weekly', '2027-01-01', { repeatDays: [1, 3, 5] })]), [1, 4, 6, 8, 11, 13, 15]);
  assert.deepEqual(week([rule('weekly', '2027-01-01', { repeatDays: [7] })]), [3, 10]);
  assert.deepEqual(week([rule('weekly', '2027-01-01', { repeatDays: [] })]), [1, 8, 15]);
  assert.equal(tasksOn([rule('weekly', '2027-01-01', { repeatDays: [5] })], '2027-01-01')[0].repeatDays, undefined);
});
test('начало сдвигается на первый выбранный день', () => {
  assert.equal(align(rule('weekly', '2027-01-01', { repeatDays: [1, 3] })).date, '2027-01-04');
  assert.equal(align(rule('weekly', '2027-01-01', { repeatDays: [5] })).date, '2027-01-01');
  assert.equal(align(rule('daily', '2027-01-01', { repeatDays: [1] })).date, '2027-01-01');
});
test('обычное сделанное дело стало повторяться в другие дни: отметка остаётся', () => {
  const l = changeOne([rule('none', '2027-01-01', { status: 'done' })], 'r', { repeatRule: 'weekly', repeatDays: [1] }, 'n');
  assert.deepEqual([ids(l, '2027-01-01'), ids(l, '2027-01-04'), ids(l, '2027-01-08')], [['r done'], ['n@2027-01-04 todo'], []]);
});
test('другие дни с этого раза и дальше', () => {
  const base = rule('weekly', '2027-01-01', { repeatDays: [1, 3, 5] }), up = { date: '2027-01-06', repeatRule: 'weekly' as const, repeatDays: [2, 4] };
  assert.deepEqual(week(changeNext([base], 'r@2027-01-06', up, 'n')), [1, 4, 7, 12, 14]);
  const done = touch([base], 'r@2027-01-06').map((t) => (t.id === 'r' ? t : { ...t, status: 'done' as const })), l = changeNext(done, 'r@2027-01-06', up, 'n');
  assert.deepEqual([week(l), ids(l, '2027-01-06'), ids(l, '2027-01-07')], [[1, 4, 6, 7, 12, 14], ['r@2027-01-06 done'], ['n@2027-01-07 todo']]);
  assert.deepEqual(week(changeNext([base], 'r@2027-01-06', { date: '2027-01-06', repeatRule: 'daily', repeatDays: undefined }, 'n'), 1, 9), [1, 4, 6, 7, 8, 9]);
});

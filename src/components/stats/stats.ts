import { addDays, differenceInCalendarDays, parseISO, startOfWeek } from 'date-fns';
import { MOODS, hasReport, type Mood } from '../../day/moods';
import { dayKey, monthOf, shiftMonth, spentBy } from '../../finance/calc';
import type { Operation } from '../../finance/types';
import type { DiaryEntry, Habit, HabitLog, Task } from '../../types';

export type Span = 7 | 30 | 365;
export interface Records { tasks: Task[]; habits: Habit[]; habitLogs: HabitLog[]; diaryEntries: DiaryEntry[]; operations: Operation[] }

const shift = (date: string, by: number) => dayKey(addDays(parseISO(date), by));
const between = (a: string, b: string) => differenceInCalendarDays(parseISO(b), parseISO(a)) + 1;
export const PER_WEEK: Record<Habit['frequency'], number> = { daily: 7, '5x_week': 5, '3x_week': 3, weekly: 1 };

/** Убирает нетронутые примеры первого запуска и придуманные траты: в статистике только записи человека. */
export function ownRecords(all: Records, samples: string[]): Records {
  const skip = new Set(samples);
  return {
    habits: all.habits,
    tasks: all.tasks.filter((t) => !skip.has(`tasks/${t.id}`)),
    habitLogs: all.habitLogs.filter((l) => l.done && !skip.has(`habitLogs/${l.id}`)),
    diaryEntries: all.diaryEntries.filter((e) => !skip.has(`diaryEntries/${e.id}`)),
    operations: all.operations.filter((o) => !o.demo),
  };
}

/** Подряд идущие дни. Сегодняшний день ещё не закончился, поэтому его пропуск серию не рвёт. */
export function streaks(dates: Iterable<string>, today: string): { now: number; best: number } {
  const days = new Set([...dates].filter((d) => d <= today));
  let now = 0;
  for (let d = days.has(today) ? today : shift(today, -1); days.has(d); d = shift(d, -1)) now++;
  let best = 0, run = 0, last = '';
  for (const d of [...days].sort()) { run = last && shift(last, 1) === d ? run + 1 : 1; best = Math.max(best, run); last = d; }
  return { now, best };
}

/** Сегодняшнее несделанное дело ещё не пропущено, поэтому в счёт не идёт. */
function tasksIn(tasks: Task[], from: string, to: string, today: string) {
  const due = tasks.filter((t) => t.date && t.date >= from && t.date <= to && (t.status === 'done' || t.date < today));
  return { done: due.filter((t) => t.status === 'done').length, all: due.length };
}

export interface HabitStat { habit: Habit; done: number; planned: number; streak: number | null }
/** Даты создания у привычки нет, поэтому считаем с первой отметки. */
function habitsIn({ habits, habitLogs }: Records, from: string, today: string): HabitStat[] {
  return habits.flatMap((habit) => {
    const days = new Set(habitLogs.filter((l) => l.habitId === habit.id && l.date <= today).map((l) => l.date));
    if (!days.size) return [];
    const first = [...days].sort()[0], start = first > from ? first : from;
    const end = days.has(today) ? today : shift(today, -1);
    const perWeek = PER_WEEK[habit.frequency] ?? 7;
    const planned = Math.max(1, Math.round((between(start, end) * perWeek) / 7));
    const done = Math.min(planned, [...days].filter((d) => d >= start).length);
    return [{ habit, done, planned, streak: perWeek === 7 ? streaks(days, today).now : null }];
  }).sort((a, b) => b.done / b.planned - a.done / a.planned);
}

export const weekOf = (date: string) => dayKey(startOfWeek(parseISO(date), { weekStartsOn: 1 }));
export const weekDays = (monday: string) => Array.from({ length: 7 }, (_, i) => shift(monday, i));

/** Ежедневная привычка считается днями подряд, остальные неделями, в которых норма выполнена. Текущая неделя ещё не закончилась и серию не рвёт. */
export function habitStreak(habit: Habit, logs: HabitLog[], today: string): { count: number; unit: 'day' | 'week' } {
  const days = new Set(logs.filter((l) => l.habitId === habit.id && l.done && l.date <= today).map((l) => l.date));
  const norm = PER_WEEK[habit.frequency] ?? 7;
  if (norm === 7) return { count: streaks(days, today).now, unit: 'day' };
  const met = (monday: string) => weekDays(monday).filter((d) => days.has(d)).length >= norm;
  let week = weekOf(today);
  let count = met(week) ? 1 : 0;
  for (week = shift(week, -7); met(week); week = shift(week, -7)) count++;
  return { count, unit: 'week' };
}

/** Прогресс цели: сколько привязанных к ней дел сделано. Без дел прогресса нет, а не ноль. */
export function goalProgress(goalId: string, tasks: Task[]): { done: number; all: number } | null {
  const own = tasks.filter((t) => t.goalId === goalId);
  return own.length ? { done: own.filter((t) => t.status === 'done').length, all: own.length } : null;
}

export interface Column { key: string; tasks: number; habits: number; diary: number; moods: number; operations: number; total: number }
/** За год столбик означает месяц, иначе день. */
function columns(r: Records, from: string, today: string, span: Span): Column[] {
  const byMonth = span === 365;
  const keys = byMonth ? Array.from({ length: 12 }, (_, i) => shiftMonth(monthOf(today), i - 11)) : Array.from({ length: span }, (_, i) => shift(from, i));
  const map = new Map<string, Column>(keys.map((key) => [key, { key, tasks: 0, habits: 0, diary: 0, moods: 0, operations: 0, total: 0 }]));
  const add = (date: string | null, what: Exclude<keyof Column, 'key' | 'total'>) => {
    const c = date && date <= today ? map.get(byMonth ? monthOf(date) : date) : undefined;
    if (c) { c[what]++; c.total++; }
  };
  r.tasks.forEach((t) => { if (t.status === 'done') add(t.date, 'tasks'); });
  r.habitLogs.forEach((l) => add(l.date, 'habits'));
  r.diaryEntries.forEach((e) => { if (hasReport(e)) add(e.date, 'diary'); if (e.mood) add(e.date, 'moods'); });
  r.operations.forEach((o) => add(o.date, 'operations'));
  return [...map.values()];
}

/** С прошлым отрезком сравниваем, только если записи велись уже тогда: иначе рост был бы мнимым. */
const covered = (dates: (string | null)[], from: string) => dates.some((d) => d !== null && d <= from);

export function statistics(r: Records, today: string, span: Span) {
  // Год начинается с первого дня месяца, чтобы числа совпадали со столбиками.
  const from = span === 365 ? `${shiftMonth(monthOf(today), -11)}-01` : shift(today, 1 - span);
  const size = between(from, today), prevTo = shift(from, -1), prevFrom = shift(from, -size);
  const inside = (d: string) => d >= from && d <= today;

  const tasks = tasksIn(r.tasks, from, today, today), was = tasksIn(r.tasks, prevFrom, prevTo, today);
  const habits = habitsIn(r, from, today);
  const planned = habits.reduce((s, h) => s + h.planned, 0);
  const reports = r.diaryEntries.filter(hasReport).map((e) => e.date);

  const moods = new Map<Mood, number>();
  r.diaryEntries.forEach((e) => { if (e.mood && inside(e.date)) moods.set(e.mood, (moods.get(e.mood) ?? 0) + 1); });

  const money = (a: string, b: string) => r.operations.filter((o) => o.date >= a && o.date <= b).reduce((s, o) => s + spentBy(o), 0);
  const spending = r.operations.filter((o) => spentBy(o) !== 0);

  const cols = columns(r, from, today, span);
  return {
    from,
    tasks: { ...tasks, before: was.all >= 5 && tasks.all >= 5 && covered(r.tasks.map((t) => t.date), prevFrom) ? was : null },
    habits,
    habitShare: planned ? habits.reduce((s, h) => s + h.done, 0) / planned : null,
    diary: { days: new Set(reports.filter(inside)).size, ...streaks(reports, today) },
    moods: MOODS.flatMap(([m]) => (moods.has(m) ? [{ mood: m, days: moods.get(m)! }] : [])).sort((a, b) => b.days - a.days),
    money: { spent: money(from, today), any: spending.some((o) => inside(o.date)), before: covered(spending.map((o) => o.date), prevFrom) ? money(prevFrom, prevTo) : null },
    columns: cols,
    empty: !tasks.all && cols.every((c) => !c.total),
  };
}

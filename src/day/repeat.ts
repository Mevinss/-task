import { addDays, differenceInCalendarDays, getDaysInMonth, getISODay, parseISO } from 'date-fns';
import { dayKey } from '../finance/calc';
import type { Task } from '../types';

/**
 * Повторяющееся дело хранится одной записью-правилом. В каждый подходящий день из неё получается дело
 * с номером «правило@дата». Отдельной записью оно становится, только когда его отметили, перенесли или изменили:
 * номер заранее известен, поэтому телефон, ноутбук и бот не создадут двойников.
 * То же правило для бота записано в базе: supabase/migrations/20270101140000_repeat_days.sql. Менять их надо вместе.
 */
const shift = (date: string, by: number) => dayKey(addDays(parseISO(date), by));
const RULES = ['daily', 'weekly', 'monthly'];

export const isRule = (t: Task) => Boolean(t.date) && RULES.includes(t.repeatRule);
export const partOf = (id: string): { rule: string; date: string } | null => {
  const m = /^(.+)@(\d{4}-\d{2}-\d{2})$/.exec(id);
  return m && { rule: m[1], date: m[2] };
};
/** Правило, по которому появилось дело. null: дело обычное или повторение уже убрано. */
export const ruleOf = (tasks: Task[], id: string) => {
  const p = partOf(id);
  return (p && tasks.find((t) => t.id === p.rule && isRule(t))) ?? null;
};

export function repeatsOn(t: Task, date: string): boolean {
  if (!isRule(t) || date < t.date! || (t.repeatUntil && date > t.repeatUntil) || t.skip?.includes(date)) return false;
  if (t.repeatRule === 'daily') return true;
  const start = parseISO(t.date!), day = parseISO(date);
  if (t.repeatRule === 'weekly') return t.repeatDays?.length ? t.repeatDays.includes(getISODay(day)) : differenceInCalendarDays(day, start) % 7 === 0;
  // 31-го числа в коротком месяце нет, тогда дело приходится на последний день.
  return day.getDate() === Math.min(start.getDate(), getDaysInMonth(day));
}

/** Первый день повторения: если дата не попадает в выбранные дни недели, берётся ближайший следующий. */
export function firstDay(date: string, days?: number[]): string {
  if (days?.length) for (let i = 0; i < 7; i++) if (days.includes(getISODay(parseISO(shift(date, i))))) return shift(date, i);
  return date;
}
/** Правило всегда начинается в день, когда дело есть. */
export function align(t: Task): Task {
  const date = isRule(t) && t.repeatRule === 'weekly' ? firstDay(t.date!, t.repeatDays) : t.date;
  return date === t.date ? t : { ...t, date, status: 'todo' };
}

function occurrence({ repeatUntil: _, skip: __, repeatDays: ___, ...t }: Task, date: string): Task {
  return {
    ...t, id: `${t.id}@${date}`, date, repeatRule: 'none', status: date === t.date && t.status === 'done' ? 'done' : 'todo',
    reminderAt: t.reminderAt && `${date} ${t.reminderAt.split(' ')[1] ?? '12:00'}`,
  };
}

/** Все дела дня: обычные, изменённые повторы и ещё не тронутые повторы. */
export function tasksOn(tasks: Task[], date: string): Task[] {
  const ids = new Set(tasks.map((t) => t.id));
  return [
    ...tasks.filter((t) => t.date === date && !isRule(t)),
    ...tasks.filter((t) => repeatsOn(t, date) && !ids.has(`${t.id}@${date}`)).map((t) => occurrence(t, date)),
  ];
}

/** Для подсчётов: вместо правил все их дела по сегодняшний день. Дальше двух с небольшим лет назад не смотрим. */
export function expand(tasks: Task[], today: string): Task[] {
  const ids = new Set(tasks.map((t) => t.id)), edge = shift(today, -800);
  return tasks.flatMap((t) => {
    if (!isRule(t)) return [t];
    const list: Task[] = [];
    for (let d = t.date! > edge ? t.date! : edge; d <= today; d = shift(d, 1)) if (repeatsOn(t, d) && !ids.has(`${t.id}@${d}`)) list.push(occurrence(t, d));
    return list;
  });
}

/** Перед изменением повтор становится отдельной записью. */
export function touch(tasks: Task[], id: string): Task[] {
  const p = partOf(id), rule = ruleOf(tasks, id);
  return !rule || !repeatsOn(rule, p!.date) || tasks.some((t) => t.id === id) ? tasks : [occurrence(rule, p!.date), ...tasks];
}

/** Удаляет дело. У повтора пропускается только этот день. */
export function removeOne(tasks: Task[], id: string): Task[] {
  const p = partOf(id), rule = ruleOf(tasks, id);
  return tasks.filter((t) => t.id !== id).map((t) => (rule && t.id === rule.id ? { ...t, skip: [...new Set([...(t.skip ?? []), p!.date])].sort() } : t));
}

/** Убирает этот повтор и следующие. Сделанное остаётся. */
export function removeNext(tasks: Task[], id: string): Task[] {
  const p = partOf(id), rule = ruleOf(tasks, id);
  if (!rule) return removeOne(tasks, id);
  const later = (t: Task) => { const q = partOf(t.id); return q?.rule === rule.id && q.date >= p!.date && t.status !== 'done'; };
  // Отметку «сделано» с первого дня хранит само правило, её нельзя потерять вместе с ним.
  const kept = rule.status === 'done' && p!.date > rule.date! ? touch(tasks, `${rule.id}@${rule.date}`) : tasks;
  return kept.filter((t) => !later(t) && (t.id !== rule.id || rule.date! < p!.date)).map((t) => (t.id === rule.id ? { ...t, repeatUntil: shift(p!.date, -1) } : t));
}

/** Меняет одно дело. Если оно стало повторяться, а его день не выбран, сделанное остаётся отдельной записью. */
export function changeOne(tasks: Task[], id: string, updates: Partial<Task>, newId: string): Task[] {
  return touch(tasks, id).flatMap((t) => {
    if (t.id !== id) return [t];
    const next = { ...t, ...updates }, rule = align(next);
    return next.status === 'done' && rule !== next ? [{ ...rule, id: newId }, { ...next, repeatRule: 'none' as const, repeatDays: undefined }] : [rule];
  });
}

/** Меняет этот повтор и следующие: прежнее правило заканчивается, с этого дня начинается новое. */
export function changeNext(tasks: Task[], id: string, updates: Partial<Task>, newId: string): Task[] {
  const p = partOf(id), rule = ruleOf(tasks, id);
  if (!rule) return tasks.map((t) => (t.id === id ? { ...t, ...updates } : t));
  const current = touch(tasks, id).find((t) => t.id === id) ?? occurrence(rule, p!.date);
  const done = current.status === 'done';
  if (done) tasks = touch(tasks, id);
  const rest = removeNext(tasks, id).map((t) => (t.id === id ? { ...t, ...updates, repeatRule: 'none' as const, repeatDays: undefined } : t));
  const from: Task = { ...rule, status: 'todo', ...updates, id: newId }, next = align(from);
  // Дни, которые были пропущены или уже сделаны, в новом правиле не появляются второй раз.
  const skip = [...new Set([...(rule.skip ?? []), ...rest.map((t) => partOf(t.id)).filter((q) => q?.rule === rule.id).map((q) => q!.date), ...(done && from.date ? [from.date] : [])])].filter((d) => d >= (next.date ?? '')).sort();
  if (!isRule(next)) { delete next.skip; delete next.repeatUntil; return done ? rest : [next, ...rest]; }
  if (skip.length) next.skip = skip; else delete next.skip;
  return [next, ...rest];
}

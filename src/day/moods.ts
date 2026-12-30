import type { DiaryEntry } from '../types';

export const MOODS = [
  ['joy', 'Радость', 'радости'], ['calm', 'Спокойствие', 'спокойствия'], ['love', 'Любовь', 'любви'], ['inspired', 'Вдохновение', 'вдохновения'], ['proud', 'Гордость', 'гордости'],
  ['tired', 'Усталость', 'усталости'], ['sad', 'Грусть', 'грусти'], ['anxious', 'Тревога', 'тревоги'], ['angry', 'Злость', 'злости'], ['bored', 'Скука', 'скуки'],
] as const;
export type Mood = (typeof MOODS)[number][0];
export const moodName = (m: string) => MOODS.find((x) => x[0] === m)?.[1] ?? 'Настроение';

export const CAUSES = ['учёба', 'работа', 'семья', 'друзья', 'здоровье', 'деньги', 'сон'];
export const SYMPTOMS = ['нет', 'слабые', 'средние', 'сильные'];

/** Вечерний отчёт и отметка настроения лежат в одной записи дня. */
export const hasReport = (e: DiaryEntry) => Boolean(e.overallMood || e.goalReflection || Object.values(e.answers ?? {}).some((a) => a?.text || a?.rating));
const hasMark = (e: DiaryEntry) => e.mood !== undefined || e.symptoms !== undefined;

/** Меняет отметку дня, не трогая отчёт. Пустая запись удаляется. */
export function patchDay(list: DiaryEntry[], date: string, patch: Partial<DiaryEntry>, id: string): DiaryEntry[] {
  const old = list.find((e) => e.date === date);
  const next: DiaryEntry = { ...(old ?? { id, date, answers: {} }), ...patch };
  const keep = hasReport(next) || hasMark(next);
  if (!old) return keep ? [next, ...list] : list;
  return keep ? list.map((e) => (e === old ? next : e)) : list.filter((e) => e !== old);
}

/** Удаляет отчёт, но оставляет настроение того дня. */
export function dropReport(list: DiaryEntry[], id: string): DiaryEntry[] {
  return list.flatMap((e) => {
    if (e.id !== id) return [e];
    if (!hasMark(e)) return [];
    const { overallMood: _m, goalReflection: _g, ...rest } = e;
    return [{ ...rest, answers: {} }];
  });
}

export function monthMoods(entries: DiaryEntry[], month: string): { mood: Mood; days: number }[] {
  const n = new Map<Mood, number>();
  entries.forEach((e) => { if (e.mood && e.date.startsWith(month)) n.set(e.mood, (n.get(e.mood) ?? 0) + 1); });
  return MOODS.filter(([m]) => n.has(m)).map(([m]) => ({ mood: m, days: n.get(m)! })).sort((a, b) => b.days - a.days);
}

export const BAD_AIR = 100;
/**
 * Настроение, дни которого заметно чаще остальных пришлись на грязный воздух.
 * Зимой грязно почти всегда, поэтому сравниваем с остальными днями, а не просто считаем.
 */
export function airMatch(entries: DiaryEntry[], month: string): { mood: Mood; bad: number; days: number } | null {
  const days = entries.filter((e) => e.mood && e.aqi !== undefined && e.date.startsWith(month));
  if (days.length < 14) return null;
  const share = (l: DiaryEntry[]) => l.filter((e) => e.aqi! > BAD_AIR).length / l.length;
  const found = monthMoods(days, month).flatMap(({ mood, days: n }) => {
    const mine = days.filter((e) => e.mood === mood), rest = days.filter((e) => e.mood !== mood);
    if (n < 4 || rest.length < 7 || share(mine) < 0.6 || share(mine) - share(rest) < 0.3) return [];
    return [{ mood, days: n, bad: mine.filter((e) => e.aqi! > BAD_AIR).length, gap: share(mine) - share(rest) }];
  }).sort((a, b) => b.gap - a.gap)[0];
  return found ? { mood: found.mood, bad: found.bad, days: found.days } : null;
}

export function plural(n: number, one: string, few: string, many: string) {
  const d = n % 10, h = n % 100;
  return `${n} ${d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many}`;
}
export const daysText = (n: number) => plural(n, 'день', 'дня', 'дней');

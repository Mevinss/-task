/** Событие Google на один день. Долгое событие разложено по дням. */
export interface GoogleEvent {
  id: string;
  title: string;
  /** yyyy-MM-dd */
  date: string;
  /** HH:mm. null: весь день. */
  start: string | null;
  end: string | null;
  place?: string;
  calendar: string;
}

export const ADDRESS = /^https:\/\/calendar\.google\.com\/calendar\/ical\/([^/?#\s]+)\/(private-[0-9a-z]+|public)\/basic\.ics$/i;

/** Приводит вставленный адрес к одному виду. null: это не адрес iCal Google Календаря. */
export function cleanAddress(text: string): string | null {
  const url = text.trim().replace(/^webcal:/i, 'https:').replace(/^http:/i, 'https:');
  return ADDRESS.test(url) ? url : null;
}

export const byTime = (a: { start: string | null; title: string }, b: { start: string | null; title: string }) =>
  (a.start ?? '').localeCompare(b.start ?? '') || a.title.localeCompare(b.title);

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
/** Сетка календаря показывает время с 7:00 до 23:00. Остальное выносим наверх дня. */
export const inGrid = (e: { start: string | null }) => !!e.start && e.start >= '07:00' && e.start < '23:00';

/** Дела и события, которые пересекаются по времени, ставим рядом, а не друг на друга. */
export function lanes(items: { id: string; start: string; end: string | null }[]): Map<string, { left: number; width: number }> {
  const out = new Map<string, { left: number; width: number }>();
  const list = items.map((i) => { const s = minutes(i.start); return { id: i.id, s, e: Math.max(s + 30, i.end ? minutes(i.end) : s + 60) }; }).sort((a, b) => a.s - b.s || b.e - a.e);
  let group: { id: string; col: number }[] = [], ends: number[] = [];
  const close = () => { group.forEach((g) => out.set(g.id, { left: g.col / ends.length, width: 1 / ends.length })); group = []; ends = []; };
  for (const i of list) {
    if (ends.length && ends.every((e) => e <= i.s)) close();
    const free = ends.findIndex((e) => e <= i.s);
    const col = free < 0 ? ends.length : free;
    ends[col] = i.e;
    group.push({ id: i.id, col });
  }
  close();
  return out;
}

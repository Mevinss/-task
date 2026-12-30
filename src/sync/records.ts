import { emptyState, withoutDemo } from '../finance/defaults';
import type { FinanceState } from '../finance/types';
import { starter } from '../context/starter';
import { forgetBase } from './base';

/** Приложение хранит списки, сервер — отдельные записи. Здесь перевод между ними. */
export type Data = Record<string, any>;
export type Records = Map<string, Data>; // ключ «коллекция/id»
export interface Change { collection: string; id: string; data: Data | null }

const PREFIX = 'zenith_planner_app_state_v1_';
const PLANNER = ['tasks', 'goals', 'habits', 'habitLogs', 'diaryQuestions', 'diaryEntries', 'contacts', 'holidays', 'notes'] as const;
const FINANCE = { fCategories: 'categories', fAccounts: 'accounts', fOperations: 'operations', fSubscriptions: 'subscriptions' } as const;
/** Списки, в которых порядок что-то значит. Остальные экраны сортируют сами. */
export const ORDERED = ['goals', 'habits', 'diaryQuestions', 'fCategories', 'fAccounts'];
const NEW_FIRST = ['tasks', 'notes', 'diaryEntries'];
/** Тема и имитация Telegram остаются настройкой устройства. */
const SHARED_SETTINGS = ['quickNote', 'userCountry', 'place', 'metrics', 'allergens', 'calendars'];

export type Snapshot = Record<string, any>;

/** null: каких-то данных нет или они не читаются. Это не то же самое, что «всё удалено». */
export function readSnapshot(): Snapshot | null {
  const out: Snapshot = {};
  try {
    for (const name of [...PLANNER, 'settings', 'finance']) {
      const v = JSON.parse(localStorage.getItem(PREFIX + name) ?? 'null');
      if (!v || ((PLANNER as readonly string[]).includes(name) && !Array.isArray(v))) return null;
      out[name] = v;
    }
    return Object.values(FINANCE).every((k) => Array.isArray(out.finance[k])) ? out : null;
  } catch {
    return null;
  }
}

/** Копия всего, что лежит на устройстве, до первого объединения. */
export function backup(): string {
  const all: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (k.startsWith(PREFIX)) all[k.slice(PREFIX.length)] = localStorage.getItem(k);
  }
  return JSON.stringify(all);
}

export const split = (key: string): [string, string] => { const i = key.indexOf('/'); return [key.slice(0, i), key.slice(i + 1)]; };

export function toRecords(s: Snapshot): Records {
  const out: Records = new Map();
  const finance = withoutDemo(s.finance as FinanceState) as any;
  // JSON убирает undefined: сервер его тоже не хранит.
  const put = (key: string, d: unknown) => out.set(key, JSON.parse(JSON.stringify(d)));
  const list = (name: string, items: { id: string }[]) => {
    items.forEach((x) => put(`${name}/${x.id}`, x));
    if (ORDERED.includes(name)) put(`listOrder/${name}`, { ids: items.map((x) => x.id) });
  };
  PLANNER.forEach((n) => list(n, s[n]));
  Object.entries(FINANCE).forEach(([n, k]) => list(n, finance[k]));
  put('settings/main', Object.fromEntries(SHARED_SETTINGS.map((k) => [k, s.settings[k]])));
  put('fSettings/main', { monthLimit: finance.monthLimit, ignoredRepeats: finance.ignoredRepeats });
  return out;
}

export function patchList<T extends { id: string }>(name: string, list: T[], changes: Change[]): T[] {
  let out = [...list];
  let order: string[] | null = null;
  const fresh: T[] = [];
  for (const c of changes) {
    if (c.collection === 'listOrder') { if (c.id === name) order = c.data?.ids ?? null; continue; }
    if (c.collection !== name) continue;
    const i = out.findIndex((x) => x.id === c.id);
    if (!c.data) out = out.filter((x) => x.id !== c.id);
    else if (i >= 0) out[i] = c.data as T;
    else fresh.push(c.data as T);
  }
  out = NEW_FIRST.includes(name) ? [...fresh.reverse(), ...out] : [...out, ...fresh];
  if (order) {
    const at = new Map(order.map((id, i) => [id, i]));
    out = out.map((x, i) => ({ x, k: at.get(x.id) ?? at.size + i })).sort((a, b) => a.k - b.k).map((e) => e.x);
  }
  return out;
}

export function patchFinance(s: FinanceState, changes: Change[]): FinanceState {
  const next = { ...s } as any;
  for (const [name, field] of Object.entries(FINANCE)) {
    if (changes.some((c) => c.collection === name || (c.collection === 'listOrder' && c.id === name))) next[field] = patchList(name, next[field], changes);
  }
  const own = changes.find((c) => c.collection === 'fSettings');
  if (own?.data) { next.monthLimit = own.data.monthLimit; next.ignoredRepeats = own.data.ignoredRepeats ?? []; }
  return next;
}

export const isFinance = (c: Change) => c.collection in FINANCE || c.collection === 'fSettings' || (c.collection === 'listOrder' && c.id in FINANCE);

/** То же, что делают applyRemote в хранилищах, но для копии в localStorage. */
export function patchSnapshot(s: Snapshot, changes: Change[]): Snapshot {
  const next: Snapshot = { ...s, finance: patchFinance(s.finance, changes.filter(isFinance)) };
  PLANNER.forEach((n) => { next[n] = patchList(n, s[n], changes); });
  const own = changes.find((c) => c.collection === 'settings');
  if (own?.data) next.settings = { ...s.settings, ...own.data };
  return next;
}

/** Пишем только то, что изменилось: остальные ключи могла тем временем поменять другая вкладка. */
export function writeSnapshot(before: Snapshot, after: Snapshot) {
  for (const k of Object.keys(after)) {
    const v = JSON.stringify(after[k]);
    if (v !== JSON.stringify(before[k])) localStorage.setItem(PREFIX + k, v);
  }
}

/** На устройстве остаются только заводские цели, привычки и категории. Прежние записи уходят в копию. */
export function replaceDevice() {
  const now = new Date();
  localStorage.setItem(`zenith_planner_backup_${now.toISOString()}`, backup());
  const s = starter(now);
  const empty: Snapshot = { ...s, tasks: [], habitLogs: [], diaryEntries: [], contacts: [], notes: [], holidays: s.holidays.slice(1), finance: emptyState() };
  Object.entries(empty).forEach(([k, v]) => localStorage.setItem(PREFIX + k, JSON.stringify(v)));
  // Адрес календаря открывает чужие события, поэтому к другому аккаунту он не переходит.
  const { calendars: _, ...settings } = JSON.parse(localStorage.getItem(`${PREFIX}settings`) ?? '{}');
  localStorage.setItem(`${PREFIX}settings`, JSON.stringify(settings));
  localStorage.removeItem('zenith_planner_google_v1');
  forgetBase();
}

/** Заводские цели, категории и вопросы. При объединении нетронутый набор не должен победить настроенный. */
export function factory(now: Date): Records {
  const s = starter(now);
  return toRecords({ ...s, tasks: [], habitLogs: [], diaryEntries: [], contacts: [], notes: [], holidays: s.holidays.slice(1), settings: { quickNote: QUOTE, userCountry: 'RU' }, finance: emptyState() });
}
export const QUOTE = '"Секрет продуктивности — не делать больше, а делать то, что действительно важно."';

/** Нетронутые примеры, которые приложение создаёт само. Если пример изменить, он считается своей записью. */
export function samples(s: Snapshot, now: Date): string[] {
  const born = (s.tasks as { id: string; createdAt: string }[]).filter((t) => /^t\d+$/.test(t.id)).map((t) => t.createdAt).sort()[0];
  const set = starter(born ? new Date(born) : now);
  const same = (a: Data, b: Data, keys: string[]) => keys.every((k) => stable(a[k]) === stable(b[k]));
  const find = (name: 'tasks' | 'contacts' | 'notes' | 'diaryEntries' | 'habitLogs', keys: string[]) =>
    (s[name] as Data[]).filter((x) => (set[name] as Data[]).some((y) => x.id === y.id && same(x, y, keys))).map((x) => `${name}/${x.id}`);
  return [
    ...find('tasks', ['title', 'note', 'date', 'startTime', 'endTime', 'status', 'goalId']),
    ...find('contacts', ['name', 'phone', 'note']),
    ...find('notes', ['title', 'content']),
    ...find('diaryEntries', ['answers', 'overallMood', 'goalReflection', 'mood', 'symptoms']),
    // Без даты первого запуска отметки примера не отличить от настоящих, поэтому их оставляем.
    ...(born ? find('habitLogs', ['done']) : []),
    ...(s.holidays as Data[]).filter((h) => h.id === 'hol1').map(() => 'holidays/hol1'),
  ];
}

/** Одинаковые данные дают одинаковую строку: Postgres меняет порядок полей в jsonb. */
export function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).filter((k) => (v as Data)[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable((v as Data)[k])}`).join(',')}}`;
  return JSON.stringify(v) ?? 'null';
}

import { differenceInCalendarDays, parseISO } from 'date-fns';
import { dayKey, effectOn, suggestCategory } from '../finance/calc';
import type { FinanceState, Operation } from '../finance/types';
import type { Row } from './formats';

/** new: новая; loaded: уже пришла из выписки; same: записана вручную в тот же день; maybe: похожая в соседние дни. */
export type Status = 'new' | 'loaded' | 'same' | 'maybe';
export interface Candidate { id: string; row: Row; status: Status; twin?: Operation }

/** cyrb53: одинаковая строка выписки на любом устройстве получает один и тот же id. */
function hash(s: string) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** Две одинаковые покупки в один день настоящие, поэтому у них разные номера. */
export function rowIds(rows: Row[]): string[] {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const key = `${r.date}|${r.amount}|${r.title.trim().toLowerCase()}`;
    const n = seen.get(key) ?? 0;
    seen.set(key, n + 1);
    return `st-${hash(`${key}|${n}`)}`;
  });
}

const NEAR_DAYS = 3;

export function compare(rows: Row[], operations: Operation[], accountId: string): Candidate[] {
  const loaded = new Set(operations.map((o) => o.id));
  const free = operations.filter((o) => o.via !== 'statement' && o.kind !== 'adjust' && !o.demo);
  const ids = rowIds(rows);
  const out: Candidate[] = rows.map((row, i) => ({ id: ids[i], row, status: loaded.has(ids[i]) ? 'loaded' : 'new' }));
  const gap = (c: Candidate, o: Operation) => Math.abs(differenceInCalendarDays(parseISO(o.date), parseISO(c.row.date)));
  // Сначала все точные пары, потом соседние дни: иначе близкая покупка заняла бы место точной.
  for (const limit of [0, NEAR_DAYS]) {
    for (const c of out) {
      if (c.status !== 'new') continue;
      const twin = free.filter((o) => effectOn(o, accountId) === c.row.amount && gap(c, o) <= limit).sort((a, b) => gap(c, a) - gap(c, b))[0];
      if (!twin) continue;
      free.splice(free.indexOf(twin), 1);
      c.status = limit ? 'maybe' : 'same';
      c.twin = twin;
    }
  }
  return out;
}

const SHOPS: [string, RegExp][] = [
  ['food', /magnum|магнум|\bsmall\b|galmart|ramstore|супермаркет|продукт|minimarket|минимаркет/i],
  ['cafe', /coffee|кофе|cafe|кафе|ресторан|restaurant|starbucks|burger|kfc|pizza|пицц|donerk|донер|wolt|glovo/i],
  ['bus', /yandex.?go|яндекс.?go|taxi|такси|indrive|onay|онай|avtobys|metro\b|метро\b/i],
  ['health', /аптека|apteka|pharma|фарм|clinic|клиник|стоматолог|invivo|olymp/i],
  ['subs', /netflix|spotify|apple\.com|itunes|google \*?|youtube|яндекс.?плюс|yandex.?plus|icloud/i],
  ['home', /коммунал|алсеко|alseco|энергосбыт|казахтелеком|beeline|билайн|kcell|activ\b|tele2|altel/i],
  ['clothes', /zara|h&m|lc waikiki|bershka|adidas|nike|uniqlo/i],
  ['fun', /kinopark|chaplin|кинотеатр|ticketon|steam/i],
  ['study', /университет|university|книг|book|meloman|coursera/i],
];

/** Значение списка в проверке: категория или свой счёт. */
export type Target = { categoryId: string } | { own: string };

export function guess(row: Row, state: FinanceState, accountId: string): Target {
  if (row.own) {
    const own = state.accounts.find((a) => a.id === row.own && a.id !== accountId);
    if (own) return { own: own.id };
  }
  const kind = row.amount > 0 && !row.refund ? 'income' : 'expense';
  const list = state.categories.filter((c) => c.kind === kind);
  const has = (id?: string) => (id && list.some((c) => c.id === id) ? id : undefined);
  const known = has(suggestCategory(state.operations, row.title, kind));
  const shop = kind === 'expense' ? has(SHOPS.find(([, re]) => re.test(row.title))?.[0]) : undefined;
  return { categoryId: known ?? shop ?? has(kind === 'income' ? 'other-in' : 'other') ?? list[0]?.id ?? '' };
}

export function toOperation(c: Candidate, target: Target, accountId: string, batch: string, createdAt: string, id = c.id): Operation {
  const amount = Math.abs(c.row.amount), out = c.row.amount < 0;
  const base = { id, amount, date: c.row.date, note: c.row.title, via: 'statement' as const, createdAt, batch };
  if ('own' in target) return { ...base, kind: 'transfer', accountId: out ? accountId : target.own, toAccountId: out ? target.own : accountId };
  return { ...base, kind: out ? 'expense' : c.row.refund ? 'refund' : 'income', accountId, categoryId: target.categoryId || undefined };
}

/**
 * Добавляет операции. Если остаток счёта уже вписан вручную, прошлые траты в нём учтены:
 * добавляем поправку, чтобы выписка не вычла их второй раз.
 */
export function addBatch(s: FinanceState, ops: Operation[], batch: string, createdAt: string): FinanceState {
  const have = new Set(s.operations.map((o) => o.id));
  const fresh = ops.filter((o) => !have.has(o.id));
  const fixes = s.accounts.flatMap((a): Operation[] => {
    const last = s.operations.filter((o) => o.kind === 'adjust' && o.accountId === a.id && !o.demo).map((o) => o.date).sort().pop();
    const counted = last ? fresh.filter((o) => o.date <= last && effectOn(o, a.id)) : [];
    const sum = counted.reduce((n, o) => n + effectOn(o, a.id), 0);
    if (!sum) return [];
    return [{ id: `st-fix-${hash(`${a.id}|${counted.map((o) => o.id).sort().join()}`)}`, kind: 'adjust', amount: -sum, date: last!, accountId: a.id, note: 'Поправка: выписка не меняет вписанный остаток', via: 'statement', createdAt, batch }];
  });
  return { ...s, operations: [...s.operations, ...fresh, ...fixes] };
}

export const removeBatch = (s: FinanceState, batch: string): FinanceState => ({ ...s, operations: s.operations.filter((o) => o.batch !== batch) });

export interface Batch { id: string; day: string; count: number; from: string; to: string }
export function batches(ops: Operation[]): Batch[] {
  const by = new Map<string, Operation[]>();
  ops.forEach((o) => { if (o.batch) by.set(o.batch, [...(by.get(o.batch) ?? []), o]); });
  return [...by].flatMap(([id, all]) => {
    const list = all.filter((o) => o.kind !== 'adjust');
    if (!list.length) return [];
    const dates = list.map((o) => o.date).sort();
    return [{ id, day: dayKey(new Date(list[0].createdAt)), count: list.length, from: dates[0], to: dates[dates.length - 1] }];
  }).sort((a, b) => b.id.localeCompare(a.id));
}

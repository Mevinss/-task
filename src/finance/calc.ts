import { addDays, addMonths, addYears, differenceInCalendarDays, format, getDaysInMonth, parseISO, setDate } from 'date-fns';
import type { Account, Category, FinanceState, Operation, Period, Subscription } from './types';

const NBSP = '\u00a0';

export const dayKey = (d: Date) => format(d, 'yyyy-MM-dd');
export const monthOf = (date: string) => date.slice(0, 7);
export const shiftMonth = (month: string, by: number) => format(addMonths(parseISO(`${month}-01`), by), 'yyyy-MM');
export const daysIn = (month: string) => getDaysInMonth(parseISO(`${month}-01`));

export function money(tiyn: number): string {
  const abs = Math.abs(Math.round(tiyn));
  const whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  const cents = abs % 100;
  return `${tiyn < 0 ? '−' : ''}${whole}${cents ? `,${String(cents).padStart(2, '0')}` : ''}${NBSP}₸`;
}

/** «1 250,50» → 125050. null, если это не сумма больше нуля. */
export function parseAmount(text: string): number | null {
  const clean = text.replace(/[\s₸]/g, '').replace(',', '.');
  if (!/^\d{1,10}(\.\d{0,2})?$/.test(clean)) return null;
  const [whole, cents = ''] = clean.split('.');
  const value = Number(whole) * 100 + Number(cents.padEnd(2, '0'));
  return value > 0 ? value : null;
}

export const amountText = (tiyn: number) =>
  tiyn % 100 ? (tiyn / 100).toFixed(2).replace('.', ',') : String(tiyn / 100);

/** Сколько операция добавляет к расходам: возврат их уменьшает, перевод не меняет. */
export const spentBy = (op: Operation) =>
  op.kind === 'expense' ? op.amount : op.kind === 'refund' ? -op.amount : 0;

const sum = (ops: Operation[], f: (op: Operation) => number) => ops.reduce((s, op) => s + f(op), 0);

/** Оплата с iPhone пришла без суммы или без категории. */
export const needsCheck = (op: Operation) => op.via === 'apple_pay' && (op.kind === 'expense' || op.kind === 'refund') && (!op.amount || !op.categoryId);

export const byNewest = (a: Operation, b: Operation) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

export const inMonth = (ops: Operation[], month: string, uptoDay = 31) =>
  ops.filter((op) => monthOf(op.date) === month && Number(op.date.slice(8)) <= uptoDay);

export const totalSpent = (ops: Operation[]) => sum(ops, spentBy);
export const totalIncome = (ops: Operation[]) => sum(ops, (op) => (op.kind === 'income' ? op.amount : 0));

export function byDay(ops: Operation[], month: string): number[] {
  const days = Array<number>(daysIn(month)).fill(0);
  inMonth(ops, month).forEach((op) => { days[Number(op.date.slice(8)) - 1] += spentBy(op); });
  return days;
}

export function byCategory(ops: Operation[]): Map<string, number> {
  const map = new Map<string, number>();
  ops.forEach((op) => {
    const value = spentBy(op);
    if (value && op.categoryId) map.set(op.categoryId, (map.get(op.categoryId) ?? 0) + value);
  });
  return map;
}

/** Как операция меняет остаток конкретного счёта. */
export function effectOn(op: Operation, accountId: string): number {
  let v = 0;
  if (op.accountId === accountId) v += op.kind === 'expense' || op.kind === 'transfer' ? -op.amount : op.amount;
  if (op.kind === 'transfer' && op.toAccountId === accountId) v += op.amount;
  return v;
}

export const balance = (ops: Operation[], accountId: string) => sum(ops, (op) => effectOn(op, accountId));

export const savingsTotal = (ops: Operation[], accounts: Account[]) =>
  accounts.filter((a) => a.savings).reduce((s, a) => s + balance(ops, a.id), 0);

export function savingsHistory(ops: Operation[], accounts: Account[], month: string, count = 6) {
  return Array.from({ length: count }, (_, i) => {
    const m = shiftMonth(month, i - count + 1);
    return { month: m, total: savingsTotal(ops.filter((op) => monthOf(op.date) <= m), accounts) };
  });
}

/** Незаконченный месяц сравниваем с тем же числом дней прошлого, законченный с целым. */
export function comparison(ops: Operation[], month: string, today: string) {
  const upto = month === monthOf(today) ? Number(today.slice(8)) : 31;
  const prevMonth = shiftMonth(month, -1);
  const now = inMonth(ops, month, upto);
  const prev = inMonth(ops, prevMonth, upto);
  return { now, prev, prevMonth, upto, partial: upto < daysIn(month), diff: totalSpent(now) - totalSpent(prev), hasPrev: prev.some((o) => spentBy(o) !== 0) };
}

export const daysLeft = (month: string, today: string) =>
  month === monthOf(today) ? daysIn(month) - Number(today.slice(8)) + 1 : 0;

export const perMonth = (s: Pick<Subscription, 'amount' | 'period'>) =>
  s.period === 'month' ? s.amount : s.period === 'year' ? Math.round(s.amount / 12) : Math.round((s.amount * 52) / 12);

export function nextPayment(date: string, period: Period, anchorDay: number): string {
  const d = parseISO(date);
  if (period === 'week') return dayKey(addDays(d, 7));
  const next = period === 'month' ? addMonths(d, 1) : addYears(d, 1);
  return dayKey(setDate(next, Math.min(anchorDay, getDaysInMonth(next))));
}

export const repeatKey = (note: string, amount: number) => `${note.trim().toLowerCase()}|${amount}`;

/** Одинаковая сумма в одном месте с шагом около месяца. Только предложение, решает человек. */
export function findRepeats(state: FinanceState) {
  const groups = new Map<string, Operation[]>();
  state.operations.forEach((op) => {
    if (op.kind !== 'expense' || !op.amount || !op.note.trim()) return;
    const key = repeatKey(op.note, op.amount);
    groups.set(key, [...(groups.get(key) ?? []), op]);
  });
  const known = new Set(state.subscriptions.map((s) => s.name.trim().toLowerCase()));
  return [...groups].flatMap(([key, ops]) => {
    const last = [...ops].sort((a, b) => a.date.localeCompare(b.date)).slice(-2);
    if (last.length < 2 || state.ignoredRepeats.includes(key) || known.has(last[1].note.trim().toLowerCase())) return [];
    const gap = differenceInCalendarDays(parseISO(last[1].date), parseISO(last[0].date));
    return gap >= 27 && gap <= 33 ? [{ key, op: last[1] }] : [];
  });
}

/** Категория прошлой операции с тем же названием. */
export function suggestCategory(ops: Operation[], note: string, kind: 'expense' | 'income'): string | undefined {
  const key = note.trim().toLowerCase();
  if (key.length < 2) return undefined;
  return ops
    .filter((op) => op.categoryId && (op.kind === 'income') === (kind === 'income') && op.note.trim().toLowerCase() === key)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.categoryId;
}

export interface OperationFilter { month?: string; day?: string; categoryId?: string; accountId?: string; id?: string; check?: boolean }
export interface Insight { id: string; icon: string; title: string; text: string; filter: OperationFilter | 'subscriptions' }

export const dateLabel = (date: string) => {
  const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  return `${Number(date.slice(8))} ${months[Number(date.slice(5, 7)) - 1]}`;
};

export const MIN_FOR_INSIGHTS = 5;

export function insights(state: FinanceState, month: string, today: string): Insight[] {
  const { now, prev, hasPrev, partial } = comparison(state.operations, month, today);
  const spending = now.filter((op) => spentBy(op) !== 0);
  const total = totalSpent(now);
  if (spending.length < MIN_FOR_INSIGHTS || total <= 0) return [];
  const cat = (id?: string): Category | undefined => state.categories.find((c) => c.id === id);
  const cats = [...byCategory(now)].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const before = byCategory(prev);
  const list: Insight[] = [];

  if (cats[0]) {
    const [id, v] = cats[0];
    list.push({ id: 'top', icon: cat(id)?.icon ?? 'other', title: `Больше всего: ${cat(id)?.name ?? 'без категории'}`, text: `${money(v)}, ${Math.round((v / total) * 100)}% всех трат`, filter: { month, categoryId: id } });
  }
  if (hasPrev) {
    // Крупнейшая категория уже названа, поэтому ищем рост среди остальных.
    const rise = cats.slice(1).map(([id, v]) => ({ id, v, was: Math.max(0, before.get(id) ?? 0) })).sort((a, b) => b.v - b.was - (a.v - a.was))[0];
    if (rise && rise.v > rise.was) {
      list.push({ id: 'rise', icon: cat(rise.id)?.icon ?? 'other', title: `Сильнее всего выросло: ${cat(rise.id)?.name ?? 'без категории'}`, text: rise.was ? `${money(rise.v)}, ${partial ? 'к этому же дню прошлого месяца' : 'в прошлом месяце'} было ${money(rise.was)}` : `${money(rise.v)}, в прошлом месяце трат не было`, filter: { month, categoryId: rise.id } });
    }
  }
  const days = byDay(now, month);
  const max = Math.max(...days);
  const day = `${month}-${String(days.indexOf(max) + 1).padStart(2, '0')}`;
  list.push({ id: 'day', icon: 'calendar', title: `Самый дорогой день: ${dateLabel(day)}`, text: money(max), filter: { day } });

  // Необычная: втрое больше средней для своей категории, если есть с чем сравнить.
  const odd = now
    .filter((op) => op.kind === 'expense')
    .map((op) => {
      const others = state.operations.filter((o) => o.kind === 'expense' && o.categoryId === op.categoryId && o.id !== op.id && o.date <= op.date);
      return { op, avg: others.length >= 3 ? totalSpent(others) / others.length : Infinity };
    })
    .filter(({ op, avg }) => op.amount >= avg * 3)
    .sort((a, b) => b.op.amount - a.op.amount)[0];
  if (odd) {
    list.push({ id: 'odd', icon: cat(odd.op.categoryId)?.icon ?? 'other', title: `Необычная трата: ${odd.op.note || cat(odd.op.categoryId)?.name || 'без названия'}`, text: `${money(odd.op.amount)}, обычно в этой категории около ${money(Math.round(odd.avg / 100) * 100)}`, filter: { id: odd.op.id } });
  }
  if (state.subscriptions.length) {
    const m = state.subscriptions.reduce((s, x) => s + perMonth(x), 0);
    list.push({ id: 'subs', icon: 'subs', title: 'Регулярные платежи', text: `${money(m)} в месяц, за год это ${money(m * 12)}`, filter: 'subscriptions' });
  }
  return list;
}

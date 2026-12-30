import { dayKey, nextPayment } from './calc';
import type { Account, Category, FinanceState, Operation, Subscription } from './types';

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

export const newId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const saveOperation = (s: FinanceState, op: Operation): FinanceState => ({ ...s, operations: upsert(s.operations, op) });
export const removeOperation = (s: FinanceState, id: string): FinanceState => ({ ...s, operations: s.operations.filter((o) => o.id !== id) });
export const saveCategory = (s: FinanceState, c: Category): FinanceState => ({ ...s, categories: upsert(s.categories, c) });

/** Операции и подписки переезжают в moveTo, поэтому ничего не теряется. */
export function removeCategory(s: FinanceState, id: string, moveTo?: string): FinanceState {
  const used = s.operations.some((o) => o.categoryId === id) || s.subscriptions.some((x) => x.categoryId === id);
  if (used && (!moveTo || moveTo === id || !s.categories.some((c) => c.id === moveTo))) throw new Error('Нужна категория для переноса');
  const move = <T extends { categoryId?: string }>(x: T): T => (x.categoryId === id ? { ...x, categoryId: moveTo } : x);
  return { ...s, categories: s.categories.filter((c) => c.id !== id), operations: s.operations.map(move), subscriptions: s.subscriptions.map(move) };
}

export function moveCategory(s: FinanceState, id: string, by: -1 | 1): FinanceState {
  const item = s.categories.find((c) => c.id === id);
  const same = s.categories.filter((c) => c.kind === item?.kind);
  const other = same[same.findIndex((c) => c.id === id) + by];
  if (!item || !other) return s;
  return { ...s, categories: s.categories.map((c) => (c.id === id ? other : c.id === other.id ? item : c)) };
}

/** Остаток меняется отдельной операцией, а не числом в счёте. */
export function saveAccount(s: FinanceState, account: Account, correction: number, now = new Date()): FinanceState {
  const next = { ...s, accounts: upsert(s.accounts, account) };
  return correction
    ? saveOperation(next, { id: newId(), kind: 'adjust', amount: correction, date: dayKey(now), accountId: account.id, note: 'Остаток вписан вручную', via: 'manual', createdAt: now.toISOString() })
    : next;
}

export const accountInUse = (s: FinanceState, id: string) =>
  s.operations.some((o) => o.accountId === id || o.toAccountId === id) || s.subscriptions.some((x) => x.accountId === id);

export const removeAccount = (s: FinanceState, id: string): FinanceState =>
  accountInUse(s, id) ? s : { ...s, accounts: s.accounts.filter((a) => a.id !== id) };

export const saveSubscription = (s: FinanceState, x: Subscription): FinanceState => ({ ...s, subscriptions: upsert(s.subscriptions, x) });
export const removeSubscription = (s: FinanceState, id: string): FinanceState => ({ ...s, subscriptions: s.subscriptions.filter((x) => x.id !== id) });

export function paySubscription(s: FinanceState, id: string, now = new Date()): FinanceState {
  const x = s.subscriptions.find((y) => y.id === id);
  if (!x) return s;
  const op: Operation = { id: newId(), kind: 'expense', amount: x.amount, date: dayKey(now), accountId: x.accountId, categoryId: x.categoryId, note: x.name, via: 'manual', createdAt: now.toISOString(), ...(x.demo ? { demo: true } : {}) };
  return saveSubscription(saveOperation(s, op), { ...x, nextDate: nextPayment(x.nextDate, x.period, x.anchorDay) });
}

import { dayKey, monthOf, shiftMonth, daysIn } from './calc';
import type { FinanceState, Operation, Subscription } from './types';

export const emptyState = (): FinanceState => ({
  version: 1,
  categories: [
    ...[
      ['food', 'Еда'], ['cafe', 'Кафе'], ['home', 'Коммуналка'], ['subs', 'Подписки'], ['clothes', 'Одежда'], ['self', 'Подарки себе'],
      ['gift', 'Подарки близким'], ['bus', 'Транспорт'], ['health', 'Здоровье'], ['study', 'Учёба'], ['fun', 'Развлечения'], ['other', 'Другое'],
    ].map(([id, name]) => ({ id, name, icon: id, kind: 'expense' as const })),
    ...[['salary', 'Зарплата', 'work'], ['stipend', 'Стипендия', 'study'], ['gift-in', 'Подарок', 'gift'], ['other-in', 'Другой доход', 'cash']]
      .map(([id, name, icon]) => ({ id, name, icon, kind: 'income' as const })),
  ],
  accounts: [
    { id: 'card', name: 'Карта', icon: 'card', savings: false },
    { id: 'cash', name: 'Наличка', icon: 'cash', savings: true },
    { id: 'deposit', name: 'Депозит', icon: 'safe', savings: true },
  ],
  operations: [],
  subscriptions: [],
  ignoredRepeats: [],
});

/** Пример за два месяца. Всё помечено demo и удаляется целиком. */
export function withDemo(state: FinanceState, now: Date): FinanceState {
  const today = dayKey(now);
  const month = monthOf(today);
  const prev = shiftMonth(month, -1);
  const has = (id: string) => state.categories.some((c) => c.id === id);
  const fallback = state.categories.find((c) => c.kind === 'expense')!.id;
  const operations: Operation[] = [];
  let n = 0;
  const add = (date: string, op: Partial<Operation> & { amount: number }) => {
    if (date > today) return;
    const categoryId = op.categoryId && !has(op.categoryId) ? fallback : op.categoryId;
    operations.push({ id: `demo-${n++}`, kind: 'expense', accountId: 'card', note: '', via: 'manual', createdAt: `${date}T12:00:00.000Z`, date, demo: true, ...op, categoryId, amount: op.amount * 100 });
  };
  const on = (m: string, d: number) => `${m}-${String(Math.min(d, daysIn(m))).padStart(2, '0')}`;
  const plan: [number, string, number, string][] = [
    [1, 'food', 5400, 'Продукты'], [2, 'cafe', 1900, 'Кофейня'], [3, 'bus', 2500, 'Транспортная карта'], [4, 'home', 24300, 'Коммуналка'],
    [6, 'food', 7200, 'Продукты'], [8, 'cafe', 3400, 'Обед'], [9, 'subs', 2990, 'Музыка'], [11, 'food', 6100, 'Продукты'], [12, 'health', 4800, 'Аптека'],
    [14, 'cafe', 2700, 'Кофейня'], [16, 'food', 8300, 'Продукты'], [18, 'bus', 3100, 'Такси'], [19, 'subs', 3900, 'Кино онлайн'],
    [21, 'food', 5900, 'Продукты'], [23, 'cafe', 4100, 'Ужин'], [25, 'food', 6700, 'Продукты'], [27, 'study', 5200, 'Книги'],
  ];
  plan.forEach(([d, categoryId, amount, note]) => {
    add(on(prev, d), { categoryId, amount: note === 'Музыка' || note === 'Кино онлайн' || note === 'Коммуналка' ? amount : Math.round(amount * 0.85), note });
    add(on(month, d), { categoryId, amount, note });
  });
  add(on(prev, 20), { categoryId: 'gift', amount: 12000, note: 'Подарок другу' });
  add(on(month, 5), { categoryId: 'clothes', amount: 45000, note: 'Зимняя куртка' });
  add(on(month, 26), { categoryId: 'gift', amount: 38500, note: 'Подарки семье' });
  for (const m of [prev, month]) {
    add(on(m, 1), { kind: 'income', categoryId: has('salary') ? 'salary' : undefined, amount: 280000, note: '' });
    if (state.accounts.some((a) => a.id === 'deposit')) add(on(m, 2), { kind: 'transfer', toAccountId: 'deposit', amount: 60000, note: '' });
    if (state.accounts.some((a) => a.id === 'cash')) add(on(m, 7), { kind: 'income', accountId: 'cash', categoryId: has('gift-in') ? 'gift-in' : undefined, amount: 10000, note: 'От бабушки' });
  }
  const sub = (id: string, name: string, amount: number, day: number): Subscription => {
    const here = on(month, day);
    return { id, name, amount: amount * 100, period: 'month', nextDate: here > today ? here : on(shiftMonth(month, 1), day), anchorDay: day, categoryId: has('subs') ? 'subs' : fallback, accountId: 'card', demo: true };
  };
  const monthLimit = 26000000;
  const limits: Record<string, number> = { food: 7000000, cafe: 1000000, bus: 1500000 };
  const goal = { accountId: 'deposit', goal: 30000000, goalName: 'Поездка' };
  return {
    ...state,
    operations: [...state.operations, ...operations],
    subscriptions: [...state.subscriptions, sub('demo-s1', 'Музыка', 2990, 9), sub('demo-s2', 'Кино онлайн', 3900, 19)],
    monthLimit: state.monthLimit ?? monthLimit,
    categories: state.categories.map((c) => (limits[c.id] && !c.limit ? { ...c, limit: limits[c.id] } : c)),
    accounts: state.accounts.map((a) => (a.id === goal.accountId && !a.goal ? { ...a, goal: goal.goal, goalName: goal.goalName } : a)),
    demo: {
      monthLimit: state.monthLimit ? 0 : monthLimit,
      limits: Object.fromEntries(Object.entries(limits).filter(([id]) => !state.categories.find((c) => c.id === id)?.limit)),
      goal: state.accounts.find((a) => a.id === goal.accountId)?.goal ? { ...goal, goal: 0 } : goal,
    },
  };
}

/** Убирает только пример. Свои операции и изменённые лимиты остаются. */
export function withoutDemo(state: FinanceState): FinanceState {
  const { demo, ...rest } = state;
  if (!demo) return state;
  return {
    ...rest,
    operations: state.operations.filter((o) => !o.demo),
    subscriptions: state.subscriptions.filter((s) => !s.demo),
    monthLimit: state.monthLimit === demo.monthLimit ? undefined : state.monthLimit,
    categories: state.categories.map((c) => (c.limit && c.limit === demo.limits[c.id] ? { ...c, limit: undefined } : c)),
    accounts: state.accounts.map((a) => (a.id === demo.goal.accountId && a.goal === demo.goal.goal ? { ...a, goal: undefined, goalName: undefined } : a)),
  };
}

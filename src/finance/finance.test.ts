import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as calc from './calc';
import * as act from './actions';
import { emptyState, withDemo, withoutDemo } from './defaults';
import type { FinanceState, Operation } from './types';

let n = 0;
const op = (o: Partial<Operation>): Operation => ({ id: `t${n++}`, kind: 'expense', amount: 100000, date: '2026-12-10', accountId: 'card', categoryId: 'food', note: '', via: 'manual', createdAt: `2026-12-10T00:00:${String(n % 60).padStart(2, '0')}Z`, ...o });
const withOps = (...operations: Operation[]): FinanceState => ({ ...emptyState(), operations });

test('суммы: разбор и показ', () => {
  assert.equal(calc.parseAmount('1 250,50'), 125050);
  assert.equal(calc.parseAmount('0,1'), 10);
  assert.equal(calc.parseAmount('19.99'), 1999);
  for (const bad of ['', '0', '0,00', '-5', '1,234', 'abc', '1.2.3']) assert.equal(calc.parseAmount(bad), null, bad);
  assert.equal(calc.money(125050), '1\u00a0250,50\u00a0₸');
  assert.equal(calc.money(-500000), '−5\u00a0000\u00a0₸');
  assert.equal(calc.parseAmount(calc.amountText(1999)), 1999);
});

test('перевод на депозит не расход и не доход, но меняет оба остатка', () => {
  const ops = [op({ kind: 'transfer', toAccountId: 'deposit', categoryId: undefined })];
  assert.equal(calc.totalSpent(ops), 0);
  assert.equal(calc.totalIncome(ops), 0);
  assert.equal(calc.balance(ops, 'card'), -100000);
  assert.equal(calc.balance(ops, 'deposit'), 100000);
});

test('возврат уменьшает расходы, категорию и возвращает деньги', () => {
  const ops = [op({ amount: 300000 }), op({ kind: 'refund', amount: 100000 })];
  assert.equal(calc.totalSpent(ops), 200000);
  assert.equal(calc.byCategory(ops).get('food'), 200000);
  assert.equal(calc.balance(ops, 'card'), -200000);
});

test('границы месяца, года и високосный февраль', () => {
  const ops = [op({ date: '2026-11-30' }), op({ date: '2026-12-01' }), op({ date: '2026-12-31' }), op({ date: '2027-01-01' })];
  assert.equal(calc.inMonth(ops, '2026-12').length, 2);
  assert.equal(calc.byDay(ops, '2026-12')[30], 100000);
  assert.equal(calc.shiftMonth('2027-01', -1), '2026-12');
  assert.equal(calc.daysIn('2028-02'), 29);
});

test('незаконченный месяц сравнивается с тем же числом дней', () => {
  const ops = [op({ date: '2026-11-05' }), op({ date: '2026-11-20', amount: 900000 }), op({ date: '2026-12-05', amount: 150000 })];
  assert.equal(calc.comparison(ops, '2026-12', '2026-12-10').diff, 50000);
  assert.equal(calc.comparison(ops, '2026-12', '2027-01-03').diff, 150000 - 1000000);
});

test('пустой месяц не ломает расчёты', () => {
  const s = emptyState();
  assert.equal(calc.totalSpent([]), 0);
  assert.deepEqual(calc.insights(s, '2026-12', '2026-12-10'), []);
  assert.equal(calc.byDay([], '2026-02').length, 28);
  assert.equal(calc.savingsTotal([], s.accounts), 0);
});

test('сумма по дням и по категориям равна общей', () => {
  const s = withDemo(emptyState(), new Date(2026, 11, 28));
  const ops = calc.inMonth(s.operations, '2026-12');
  const total = calc.totalSpent(ops);
  assert.ok(total > 0);
  assert.equal(calc.byDay(s.operations, '2026-12').reduce((a, b) => a + b, 0), total);
  assert.equal([...calc.byCategory(ops).values()].reduce((a, b) => a + b, 0), total);
});

test('выводы ссылаются на настоящие операции', () => {
  const s = withDemo(emptyState(), new Date(2026, 11, 28));
  const list = calc.insights(s, '2026-12', '2026-12-28');
  assert.ok(list.length >= 3 && list.length <= 5);
  const top = list.find((i) => i.id === 'top')!;
  const f = top.filter as calc.OperationFilter;
  const v = calc.totalSpent(calc.inMonth(s.operations, f.month!).filter((o) => o.categoryId === f.categoryId));
  assert.ok(top.text.startsWith(calc.money(v)));
});

test('удаление категории переносит операции', () => {
  const s = withOps(op({}), op({ categoryId: 'cafe' }));
  assert.throws(() => act.removeCategory(s, 'food'));
  assert.throws(() => act.removeCategory(s, 'food', 'food'));
  const next = act.removeCategory(s, 'food', 'cafe');
  assert.equal(next.operations.length, 2);
  assert.ok(next.operations.every((o) => o.categoryId === 'cafe'));
  assert.equal(act.removeCategory(s, 'fun').operations.length, 2);
});

test('перестановка категорий идёт внутри своего вида', () => {
  const s = act.moveCategory(emptyState(), 'cafe', -1);
  assert.deepEqual(s.categories.slice(0, 2).map((c) => c.id), ['cafe', 'food']);
  assert.equal(act.moveCategory(emptyState(), 'salary', -1).categories[11].id, 'other');
});

test('счёт с операциями удалить нельзя, корректировка не доход', () => {
  const s = act.saveAccount(emptyState(), { ...emptyState().accounts[2] }, 500000);
  assert.equal(calc.balance(s.operations, 'deposit'), 500000);
  assert.equal(calc.totalIncome(s.operations), 0);
  assert.equal(act.removeAccount(s, 'deposit').accounts.length, 3);
});

test('подписка: 31-е число не съезжает, оплата создаёт одну трату', () => {
  assert.equal(calc.nextPayment('2026-01-31', 'month', 31), '2026-02-28');
  assert.equal(calc.nextPayment('2026-02-28', 'month', 31), '2026-03-31');
  assert.equal(calc.nextPayment('2028-02-29', 'year', 29), '2029-02-28');
  const s = act.saveSubscription(emptyState(), { id: 's', name: 'Музыка', amount: 299000, period: 'month', nextDate: '2026-12-31', anchorDay: 31, categoryId: 'subs', accountId: 'card' });
  const paid = act.paySubscription(s, 's', new Date(2026, 11, 31));
  assert.equal(calc.totalSpent(paid.operations), 299000);
  assert.equal(paid.subscriptions[0].nextDate, '2027-01-31');
});

test('повторы предлагаются, но не после отказа и не для подписок', () => {
  const s = withOps(op({ note: 'Музыка', date: '2026-11-09' }), op({ note: 'музыка ', date: '2026-12-09' }), op({ note: 'Кофе', date: '2026-12-08' }), op({ note: 'Кофе', date: '2026-12-09' }));
  const r = calc.findRepeats(s);
  assert.equal(r.length, 1);
  assert.equal(calc.findRepeats({ ...s, ignoredRepeats: [r[0].key] }).length, 0);
});

test('пример удаляется целиком, своё остаётся', () => {
  const mine = op({ note: 'моё' });
  const base = withOps(mine);
  const demo = withDemo(base, new Date(2026, 11, 28));
  assert.ok(demo.operations.length > 20);
  assert.deepEqual(JSON.parse(JSON.stringify(withoutDemo(demo))), JSON.parse(JSON.stringify(base)));
  assert.ok(withDemo(emptyState(), new Date(2026, 11, 1)).operations.every((o) => o.date <= '2026-12-01'));
});

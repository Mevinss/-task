import assert from 'node:assert/strict';
import { test } from 'node:test';
import { balance } from '../finance/calc';
import { emptyState } from '../finance/defaults';
import type { FinanceState, Operation } from '../finance/types';
import { difference, recognise, type Row } from './formats';
import { toLines, type Piece } from './lines';
import { addBatch, batches, compare, guess, removeBatch, rowIds, toOperation } from './match';

const NOW = '2026-12-30T10:00:00.000Z';
let n = 0;
const op = (o: Partial<Operation>): Operation => ({ id: `m${n++}`, kind: 'expense', amount: 150000, date: '2026-12-10', accountId: 'card', categoryId: 'food', note: '', via: 'manual', createdAt: NOW, ...o });
const row = (o: Partial<Row> = {}): Row => ({ date: '2026-12-10', amount: -150000, title: 'Magnum', ...o });
const withOps = (...operations: Operation[]): FinanceState => ({ ...emptyState(), operations });
const load = (s: FinanceState, rows: Row[], batch = 'b1') => addBatch(s, compare(rows, s.operations, 'card').filter((c) => c.status === 'new').map((c) => toOperation(c, guess(c.row, s, 'card'), 'card', batch, NOW)), batch, NOW);
const statuses = (rows: Row[], ...ops: Operation[]) => compare(rows, ops, 'card').map((c) => c.status);

test('куски PDF собираются в строки и ячейки', () => {
  const p = (text: string, x: number, y: number, width: number): Piece => ({ text, x, y, width, height: 10 });
  const l = toLines([p('Покупка', 200, 700.4, 40), p('28.12.26', 40, 700, 40), p('- 1 5', 100, 700, 20), p('00,00', 120.2, 700, 25), p('₸', 148, 700, 6), p('вторая', 40, 680, 30), p(' ', 5, 690, 3)], 1);
  assert.deepEqual(l.map((x) => x.cells.map((c) => c.text)), [['28.12.26', '- 1 500,00 ₸', 'Покупка'], ['вторая']]);
});
test('повторная загрузка не создаёт дублей, даже если периоды пересекаются', () => {
  const first = [row(), row(), row({ date: '2026-12-11', title: 'Кофейня' })];
  const s = load(emptyState(), first);
  assert.equal(s.operations.length, 3, 'две одинаковые покупки в один день настоящие');
  assert.equal(load(s, first, 'b2').operations.length, 3);
  assert.equal(load(s, [...first, row({ date: '2026-12-12' })], 'b2').operations.length, 4);
  assert.deepEqual(rowIds(first), rowIds(structuredClone(first)));
});
test('записанное вручную распознаётся один к одному', () => {
  assert.deepEqual(statuses([row(), row()], op({})), ['same', 'new']);
  assert.deepEqual(statuses([row({ date: '2026-12-12' }), row()], op({})), ['new', 'same'], 'точный день важнее соседнего');
  assert.deepEqual(statuses([row({ date: '2026-12-13' })], op({})), ['maybe']);
  assert.deepEqual(statuses([row({ date: '2026-12-14' })], op({})), ['new']);
  assert.deepEqual(statuses([row()], op({ kind: 'income' }), op({ accountId: 'cash' }), op({ demo: true })), ['new']);
  assert.deepEqual(statuses([row()], op({ kind: 'transfer', toAccountId: 'deposit' })), ['same']);
});
test('своя категория важнее догадки по названию', () => {
  const s = withOps(op({ note: 'Magnum', categoryId: 'gift' }));
  assert.deepEqual(guess(row(), s, 'card'), { categoryId: 'gift' });
  assert.deepEqual(guess(row(), emptyState(), 'card'), { categoryId: 'food' });
  assert.deepEqual(guess(row({ title: 'ИП Неизвестно' }), emptyState(), 'card'), { categoryId: 'other' });
  assert.deepEqual(guess(row({ amount: 5 }), emptyState(), 'card'), { categoryId: 'other-in' });
  assert.deepEqual(guess(row({ own: 'cash' }), emptyState(), 'card'), { own: 'cash' });
});
test('виды операций и направление переводов', () => {
  const make = (r: Row, t: any) => { const o = toOperation(compare([r], [], 'card')[0], t, 'card', 'b', NOW); return [o.kind, o.accountId, o.toAccountId, o.amount]; };
  assert.deepEqual(make(row(), { categoryId: 'food' }), ['expense', 'card', undefined, 150000]);
  assert.deepEqual(make(row({ amount: 700, refund: true }), { categoryId: 'food' }), ['refund', 'card', undefined, 700]);
  assert.deepEqual(make(row(), { own: 'cash' }), ['transfer', 'card', 'cash', 150000]);
  assert.deepEqual(make(row({ amount: 700 }), { own: 'deposit' }), ['transfer', 'deposit', 'card', 700]);
});
test('вписанный остаток не вычитается второй раз, отмена возвращает всё как было', () => {
  const s = withOps(op({ kind: 'adjust', amount: 10000000, date: '2026-12-20', categoryId: undefined }), op({ date: '2026-12-21', amount: 100 }));
  const before = balance(s.operations, 'card');
  const next = load(s, [row({ date: '2026-12-15' }), row({ date: '2026-12-22', amount: -5000 })]);
  assert.equal(balance(next.operations, 'card'), before - 5000);
  assert.deepEqual(batches(next.operations).map((b) => [b.count, b.from, b.to]), [[2, '2026-12-15', '2026-12-22']]);
  assert.deepEqual(removeBatch(next, 'b1'), s);
  assert.deepEqual(load(next, [row({ date: '2026-12-15' })], 'b2').operations, next.operations);
});
const table = (...rows: string[][]) => recognise(rows.map((r, i) => ({ page: 1, y: -i, cells: r.map((text, x) => ({ x, right: x, text })), text: r.join(' ') })));
test('незнакомый банк: берём только однозначные строки', () => {
  const s = table(['Пополнения', '+ 500 000,00 ₸'], ['Выписка за период с 01.12.26 по 29.12.26'],
    ['29.12.26', '- 5 400,00 ₸', 'Покупка', 'Magnum'], ['28.12.2026 14:05', 'Coffee 24', '-1,250.50 KZT'], ['2026-12-27', '+20 000 ₸', 'Перевод', '+7 701 123 45 67'],
    ['27.12.26', '- 10 000,00 ₸', 'Снятие', 'Банкомат 12'], ['26.12.26', '+ 700,00 ₸', 'Возврат'],
    ['25.12.26', '- 4,99 USD', 'Apple'], ['25.12.26', '- 100,00 ₸', '- 50,00 ₸'], ['24.12.26', '3 000,00', 'Без знака'], ['31.02.26', '- 5,00 ₸'], ['25.12.26'])!;
  assert.deepEqual(s.rows, [
    { date: '2026-12-29', amount: -540000, title: 'Покупка Magnum' }, { date: '2026-12-28', amount: -125050, title: 'Coffee 24' },
    { date: '2026-12-27', amount: 2000000, title: 'Перевод +7 701 123 45 67' }, { date: '2026-12-27', amount: -1000000, title: 'Снятие Банкомат 12', own: 'cash' },
    { date: '2026-12-26', amount: 70000, title: 'Возврат', refund: true }]);
  assert.equal(s.unread.length, 4);
  assert.equal(s.rough, true);
});
test('итоги банка и незнакомый файл', () => {
  const s = { bank: 'Т', from: '', to: '', rows: [row(), row({ amount: 700 })], unread: [] };
  assert.equal(difference(s), null);
  assert.deepEqual(difference({ ...s, totals: { in: 700, out: 160000 } }), { in: 0, out: -10000 });
  assert.equal(recognise(toLines([{ text: 'Счёт за воду', x: 1, y: 1, width: 9, height: 9 }], 1)), null);
});

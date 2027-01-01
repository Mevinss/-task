import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POST, readAmount } from '../../api/pay.mjs';
import { compare } from '../bank/match';
import { needsCheck } from '../finance/calc';
import type { Operation } from '../finance/types';

const KEY = 'a1'.repeat(32);
const ask = (body: unknown) => POST(new Request('http://x/api/pay', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }));
const op = (o: Partial<Operation>): Operation => ({ id: 'ap-1', kind: 'expense', amount: 125000, date: '2026-12-31', accountId: 'card', categoryId: 'food', note: 'Magnum', via: 'apple_pay', createdAt: '2026-12-31T10:00:00.000Z', ...o });

test('сумма читается в любом виде, который присылает iPhone', () => {
  const same: [unknown, number][] = [['1 250,50 ₸', 125050], ['1\u00a0250,50\u00a0₸', 125050], ['1\u202f250 ₸', 125000], ['KZT 1,250.50', 125050], ['₸1,250', 125000], ['1.250,5', 125050], ['1250', 125000], [1250.5, 125050], ['1,250,000.00', 125000000], ['350 тг.', 35000], ['12’000 ₸', 1200000]];
  for (const [text, value] of same) assert.equal(readAmount(text), value, String(text));
});
test('валюта, минус, ноль и мусор не превращаются в тенге', () => {
  for (const bad of ['$12.50', '12,50 €', '1 200 ₽', '-500 ₸', '0.0', '0 ₸', '', null, undefined, 'Сумма', '1.2.3456', '10 + 20', '9'.repeat(19)]) assert.equal(readAmount(bad), 0, String(bad));
});
test('приём оплаты: что уходит в базу и что отвечает', async () => {
  const real = globalThis.fetch;
  const env = { ...process.env };
  const sent: any[] = [];
  let answer: unknown = 'saved', ok = true;
  globalThis.fetch = (async (_: string, init: RequestInit) => { sent.push(JSON.parse(String(init.body))); return new Response(JSON.stringify(answer), { status: ok ? 200 : 500 }); }) as typeof fetch;
  try {
    Object.assign(process.env, { VITE_SUPABASE_URL: 'http://db', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' });
    for (const [body, status] of [['нет', 400], ['null', 401], [{}, 401], [{ key: 'x' }, 401], ['1'.repeat(5000), 413]] as const) assert.equal((await ask(body)).status, status);
    assert.equal(sent.length, 0);
    assert.equal((await ask({ key: ` ${KEY}\n`, amount: '1 250,50 ₸', merchant: 'MAGNUM\nDostyk', card: 'Kaspi Gold' })).status, 200);
    assert.deepEqual(sent[0], { p_key: KEY, p_amount: 125050, p_merchant: 'MAGNUM Dostyk', p_card: 'Kaspi Gold', p_category: 'food' });
    await ask({ key: KEY, amount: '$12.50', merchant: 'Shop', card: {} });
    assert.deepEqual(sent[1], { p_key: KEY, p_amount: 0, p_merchant: 'Shop ($12.50)', p_card: '', p_category: null });
    await ask({ key: KEY, amount: '0.0', merchant: '' });
    assert.equal(sent[2].p_merchant, '');
    for (const [a, status] of [['key', 401], ['limit', 429], ['странно', 502]] as const) { answer = a; assert.equal((await ask({ key: KEY })).status, status); }
    ok = false;
    assert.equal((await ask({ key: KEY })).status, 502);
  } finally { globalThis.fetch = real; process.env = env; }
});
test('без суммы или категории оплата просит уточнения', () => {
  assert.equal(needsCheck(op({})), false);
  assert.equal(needsCheck(op({ amount: 0 })), true);
  assert.equal(needsCheck(op({ categoryId: undefined })), true);
  assert.equal(needsCheck(op({ kind: 'transfer', categoryId: undefined })), false);
  assert.equal(needsCheck(op({ via: 'manual', categoryId: undefined })), false);
});
test('выписка узнаёт оплату, которую уже прислал iPhone', () => {
  const row = (date: string) => ({ date, amount: -125000, title: 'ТОО Магнум' }) as any;
  assert.deepEqual(compare([row('2026-12-31'), row('2026-12-31')], [op({})], 'card').map((c) => c.status), ['same', 'new']);
  assert.equal(compare([row('2027-01-02')], [op({})], 'card')[0].status, 'maybe');
});

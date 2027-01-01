import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POST, TOOLS } from '../../api/chat.mjs';
import { byCategory, comparison, inMonth, money, savingsTotal, totalIncome, totalSpent } from '../finance/calc';
import { emptyState, withDemo } from '../finance/defaults';
import type { FinanceState, Operation } from '../finance/types';
import { ask, ChatError, recent, type Content } from './ask';
import { runTool, shopName } from './tools';

const today = '2026-12-20';
const s = withDemo(emptyState(), new Date(2026, 11, 20));
const op = (o: Partial<Operation>): Operation => ({ id: 'x', kind: 'expense', amount: 125000, date: '2026-12-10', accountId: 'card', categoryId: 'food', note: 'Magnum', via: 'apple_pay', createdAt: '', ...o });
const run = (name: string, args = {}, state: FinanceState = s): any => runTool(name, args, state, today).data;
const call = (name: string, args = {}, id = 'c1'): Content => ({ role: 'model', parts: [{ functionCall: { id, name, args }, thoughtSignature: 'sig' }] });
const say = (text: string): Content => ({ role: 'model', parts: [{ text: 'думаю', thought: true }, { text }] });

test('числа для чата совпадают с обзором: 10 контрольных вопросов', () => {
  const dec = inMonth(s.operations, '2026-12'), nov = inMonth(s.operations, '2026-11');
  const t = run('totals', { from: '2026-11', to: '2026-12' }), [n, d] = t.months;
  assert.equal(d.spent, money(totalSpent(dec)));
  assert.equal(n.spent, money(totalSpent(nov)));
  assert.equal(d.income, money(totalIncome(dec)));
  assert.equal(t.whole_period.spent, money(totalSpent(dec) + totalSpent(nov)));
  const cafe = s.categories.find((c) => c.id === 'cafe')!.name;
  assert.equal(n.categories.find((c: any) => c.category === cafe).spent, money(byCategory(nov).get('cafe')!));
  assert.equal(d.left_of_limit ?? d.over_limit, money(Math.abs(s.monthLimit! - totalSpent(dec))));
  assert.deepEqual([n.finished, d.finished, d.days_left_with_today], [true, false, 12]);
  const c = comparison(s.operations, '2026-12', today);
  assert.ok(run('compare', { month: '2026-12' }).change.endsWith(money(Math.abs(c.diff))));
  assert.match(run('compare', { month: '2026-12' }).days, /первые 20/);
  const list = run('operations', { from: '2026-12-01', to: '2026-12-31', kind: 'expense', category: cafe.toUpperCase(), sort: 'amount', limit: 1 });
  assert.deepEqual([list.total, list.shown], [money(byCategory(dec).get('cafe')!), 1]);
  assert.equal(run('savings').total, money(savingsTotal(s.operations, s.accounts)));
  assert.equal(run('subscriptions').per_month, money(689000));
});
test('возвраты, траты без категории, пустой месяц и неверные просьбы', () => {
  const x = { ...emptyState(), operations: [op({ id: '1' }), op({ id: '2', kind: 'refund', amount: 25000 }), op({ id: '3', categoryId: undefined, amount: 50000 }), op({ id: '4', kind: 'transfer', toAccountId: 'cash' })] };
  assert.equal(run('totals', { from: '2026-12', to: '2026-12' }, x).months[0].spent, money(150000));
  assert.equal(run('totals', { from: '2026-12', to: '2026-12' }, x).months[0].categories.at(-1).spent, money(50000));
  const o = run('operations', { from: '2026-12-01', to: '2026-12-31', kind: 'expense' }, x);
  assert.deepEqual([o.count, o.total], [3, money(150000)]);
  assert.equal(run('totals', { from: '2026-10', to: '2026-10' }, x).months[0].note, 'операций нет');
  assert.ok(run('compare', { month: '2026-12' }, x).note);
  for (const [n, a] of [['totals', {}], ['totals', { from: '2025-01', to: '2026-12' }], ['compare', { month: 'декабрь' }], ['operations', { from: '2026-12-01', to: '2026-12-31', kind: 'expense', category: 'Нет такой' }], ['operations', { from: 1, to: 2 }], ['wipe', {}]] as const) assert.ok(run(n, a).error, n);
  for (const t of TOOLS) assert.ok(!/функции нет/.test(run(t.name).error ?? ''), t.name);
});
test('заметки, имена, номера и счета не уходят', () => {
  assert.equal(shopName(op({})), 'Magnum');
  assert.equal(shopName(op({ note: 'KFC', via: 'statement' })), 'KFC');
  for (const o of [{ via: 'manual' as const }, { note: 'Айгуль К.' }, { note: 'Айгуль Сериковна К.' }, { note: 'Перевод Асель' }, { note: 'KZ123456789' }, { note: 'Карта *1234' }, { kind: 'income' as const }]) assert.equal(shopName(op(o)), '', JSON.stringify(o));
  const x = { ...emptyState(), operations: [op({ via: 'manual', note: 'СЕКРЕТ', card: 'КАРТА' }), op({ id: 'y', note: 'Айгуль К.', via: 'statement' })] };
  const all = JSON.stringify(TOOLS.map((t) => run(t.name, { from: t.name === 'totals' ? '2026-12' : '2026-12-01', to: t.name === 'totals' ? '2026-12' : '2026-12-31', month: '2026-12', kind: 'expense' }, x)));
  assert.doesNotMatch(all, /СЕКРЕТ|КАРТА|Айгуль/);
  assert.equal(run('operations', { from: '2026-12-01', to: '2026-12-31', kind: 'expense', shop: 'секрет' }, x).count, 0);
});
test('вопрос: данные, ответ, подписи модели возвращаются без изменений', async () => {
  const seen: Content[][] = [];
  const replies = [{ role: 'model', parts: [...call('totals', { from: '2026-12', to: '2026-12' }).parts, ...call('savings', {}, 'c2').parts] } as Content, say('**Готово**')];
  const r = await ask('Сколько?', [], s, today, async (c) => { seen.push(structuredClone(c)); return replies[seen.length - 1]; });
  assert.equal(r.text, 'Готово');
  assert.deepEqual(seen[1][1], replies[0]);
  assert.deepEqual(seen[1][2].parts.map((p) => p.functionResponse!.id), ['c1', 'c2']);
  assert.deepEqual(r.sources.map((x) => x.label), ['итоги: декабрь 2026', 'накопления и цели']);
  let n = 0;
  await assert.rejects(ask('?', [], s, today, async () => { n++; return call('savings'); }), ChatError);
  assert.equal(n, 5);
  const long = Array.from({ length: 9 }, (_, i) => [{ role: 'user', parts: [{ text: `в${i}` }] }, call('savings'), { role: 'user', parts: [{ functionResponse: { name: 'savings', response: {} } }] }, say('о')] as Content[]).flat();
  assert.deepEqual([recent(long).length, recent(long)[0].parts[0].text], [24, 'в3']);
});
test('сервер: вход, лимит, ключ и ответы Gemini', async () => {
  const real = globalThis.fetch, env = { ...process.env };
  const calls: { url: string; init: any }[] = [];
  let pass: Response = Response.json('ok'), gem: Response = Response.json({});
  globalThis.fetch = (async (url: string, init: any) => { calls.push({ url, init }); return (url.includes('chat_take') ? pass : gem).clone(); }) as typeof fetch;
  const ok = { contents: [{ role: 'user', parts: [{ text: 'Привет' }] }], today };
  const post = async (body: unknown = ok, auth = 'Bearer a.b.c') => { calls.length = 0; const r = await POST(new Request('http://x', { method: 'POST', headers: { authorization: auth }, body: JSON.stringify(body) })); return [r.status, await r.json()] as [number, any]; };
  try {
    Object.assign(process.env, { VITE_SUPABASE_URL: 'http://db', VITE_SUPABASE_PUBLISHABLE_KEY: 'k', GEMINI_API_KEY: 'test-key' });
    delete process.env.GEMINI_MODEL;
    for (const b of [null, {}, { ...ok, today: 'x' }, { ...ok, contents: [] }, { ...ok, contents: [{ role: 'system', parts: [{}] }] }]) assert.equal((await post(b))[0], 400);
    assert.equal((await post({ ...ok, x: 'я'.repeat(80_000) }))[0], 413);
    assert.equal((await post(ok, ''))[0], 401);
    assert.equal(calls.length, 0);
    for (const [a, error] of [['closed', 'closed'], ['limit', 'limit'], [null, 'again']] as const) { pass = Response.json(a); assert.equal((await post())[1].error, error); assert.equal(calls.length, 1); }
    pass = new Response('{}', { status: 401 }); assert.equal((await post())[1].error, 'login');
    pass = Response.json('ok');
    const content = call('savings');
    gem = Response.json({ candidates: [{ content, finishReason: 'STOP' }] });
    assert.deepEqual(await post(), [200, { content }]);
    assert.equal(calls[0].init.headers.Authorization, 'Bearer a.b.c');
    assert.equal(calls[1].init.headers['x-goog-api-key'], 'test-key');
    assert.ok(!calls[1].url.includes('test-key') && !JSON.stringify(calls[1].init).includes('a.b.c'));
    for (const [r, error] of [[Response.json({ promptFeedback: { blockReason: 'SAFETY' } }), 'refused'], [Response.json({ candidates: [{ finishReason: 'MAX_TOKENS', content }] }), 'again'], [new Response('API key not valid', { status: 400 }), 'key'], [new Response('', { status: 429 }), 'busy'], [new Response('', { status: 404 }), 'model'], [new Response('', { status: 500 }), 'again']] as const) { gem = r; assert.equal((await post())[1].error, error); }
    // Первая модель молчит или сломана: отвечает вторая, ключ в причину сбоя не попадает.
    const mock = globalThis.fetch;
    let broken = 1;
    globalThis.fetch = (async (url: string, init: any) => { if (url.includes('generativelanguage') && broken-- > 0) { calls.push({ url, init }); throw new DOMException('test-key', 'TimeoutError'); } return mock(url, init); }) as typeof fetch;
    gem = Response.json({ candidates: [{ content, finishReason: 'STOP' }] });
    assert.deepEqual(await post(), [200, { content }]);
    assert.match(calls.at(-1)!.url, /flash-lite/);
    broken = 2;
    const both = (await post())[1];
    assert.equal(both.error, 'again'); assert.match(both.why, /3\.8-flash.*flash-lite/); assert.doesNotMatch(both.why, /test-key/);
    delete process.env.GEMINI_API_KEY; assert.equal((await post())[1].error, 'setup'); assert.equal(calls.length, 0);
  } finally { globalThis.fetch = real; process.env = env; }
});

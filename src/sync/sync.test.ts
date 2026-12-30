import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { starter } from '../context/starter';
import { removeCategory, saveOperation } from '../finance/actions';
import { emptyState, withDemo } from '../finance/defaults';
import { readBase, rejoin } from './base';
import { OtherAccount, syncOnce, type Transport } from './engine';
import type { Outgoing, Remote } from './merge';
import { patchFinance, patchList, readSnapshot, replaceDevice, type Snapshot } from './records';

const P = 'zenith_planner_app_state_v1_';
const me = { id: 'u1', email: 'a@test.kz' };

class Store {
  m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
}
class Server implements Transport {
  rows = new Map<string, Remote>(); n = 0; hook?: () => void;
  async pull(after: number) { return [...this.rows.values()].filter((r) => r.rev > after).sort((a, b) => a.rev - b.rev).map((r) => structuredClone(r)); }
  async push(items: Outgoing[]) {
    const h = this.hook; this.hook = undefined; h?.();
    return items.map((i) => {
      if ((this.rows.get(i.key)?.rev ?? 0) !== i.rev) return { key: i.key, rev: null };
      this.rows.set(i.key, { key: i.key, data: structuredClone(i.data), rev: ++this.n });
      return { key: i.key, rev: this.n };
    });
  }
  async count() { return [...this.rows.values()].filter((r) => r.data).length; }
}
let server: Server;
const device = () => {
  const store = new Store();
  const on = <T,>(f: () => T) => { (globalThis as any).localStorage = store; return f(); };
  on(() => {
    const s: Snapshot = { ...starter(new Date()), settings: { quickNote: 'q', userCountry: 'RU', theme: 'light' }, finance: emptyState() };
    Object.entries(s).forEach(([k, v]) => store.setItem(P + k, JSON.stringify(v)));
  });
  return {
    store,
    sync: async (user = me) => { (globalThis as any).localStorage = store; return syncOnce(server, user, () => {}); },
    get: (): Snapshot => on(() => readSnapshot()!),
    set: (k: string, f: (v: any) => any) => store.setItem(P + k, JSON.stringify(f(JSON.parse(store.getItem(P + k)!)))),
    on,
  };
};
const op = (id: string, extra = {}) => ({ id, kind: 'expense' as const, amount: 100, date: '2026-12-28', accountId: 'card', categoryId: 'food', note: '', via: 'manual' as const, createdAt: `2026-12-28T10:00:0${id.length % 10}Z`, ...extra });
const add = (d: ReturnType<typeof device>, o: ReturnType<typeof op>) => d.set('finance', (f) => saveOperation(f, o));
const note = (id: string, content: string) => ({ id, title: id, content, updatedAt: '2026-12-28T10:00:00Z' });
const same = (a: ReturnType<typeof device>, b: ReturnType<typeof device>) => {
  const sort = (s: Snapshot) => ({ ...s, tasks: [...s.tasks].sort((x: any, y: any) => x.id.localeCompare(y.id)), habitLogs: null, notes: [...s.notes].sort((x: any, y: any) => x.id.localeCompare(y.id)), finance: { ...s.finance, operations: [...s.finance.operations].sort((x: any, y: any) => x.id.localeCompare(y.id)) } });
  assert.deepEqual(sort(a.get()), sort(b.get()));
};
beforeEach(() => { server = new Server(); });

async function pair() {
  const a = device(); const b = device();
  await a.sync(); await b.sync();
  return [a, b] as const;
}

test('первый вход: свои записи переносятся, примеры нет, копия остаётся', async () => {
  const a = device();
  a.set('tasks', (t) => [{ ...t[0], id: 't_1', title: 'Моя' }, ...t]);
  add(a, op('x1'));
  const r = (await a.sync())!;
  assert.deepEqual(a.get().tasks.map((t: any) => t.id), ['t_1']);
  assert.equal(a.get().contacts.length, 0);
  assert.equal(a.get().goals.length, 4);
  assert.equal(r.cloud, r.device);
  assert.ok(r.skipped > 10);
  assert.ok([...a.store.m.keys()].some((k) => k.startsWith('zenith_planner_backup_')));
});
test('изменённый пример считается своей записью', async () => {
  const a = device();
  a.set('tasks', (t) => t.map((x: any) => (x.id === 't6' ? { ...x, title: 'Купить книгу' } : x)));
  await a.sync();
  assert.deepEqual(a.get().tasks.map((t: any) => t.id), ['t6']);
});
test('второе устройство получает записи и отдаёт свои', async () => {
  const a = device(); const b = device();
  add(a, op('a1')); add(b, op('b1'));
  await a.sync(); await b.sync(); await a.sync();
  assert.deepEqual(b.get().finance.operations.map((o: any) => o.id).sort(), ['a1', 'b1']);
  same(a, b);
});
test('настроенные и удалённые заводские категории не возвращаются со второго устройства', async () => {
  const a = device(); const b = device();
  a.set('finance', (f) => ({ ...removeCategory(f, 'fun'), categories: removeCategory(f, 'fun').categories.map((c) => (c.id === 'food' ? { ...c, limit: 500 } : c)) }));
  await a.sync(); await b.sync(); await a.sync();
  for (const d of [a, b]) {
    assert.ok(!d.get().finance.categories.some((c: any) => c.id === 'fun'));
    assert.equal(d.get().finance.categories.find((c: any) => c.id === 'food').limit, 500);
  }
});
test('удаление доходит до второго устройства и не воскресает', async () => {
  const [a, b] = await pair();
  add(a, op('a1')); await a.sync(); await b.sync();
  a.set('finance', (f) => ({ ...f, operations: [] })); await a.sync(); await b.sync(); await a.sync();
  assert.equal(b.get().finance.operations.length, 0);
  assert.equal(a.get().finance.operations.length, 0);
  add(a, op('a1')); await a.sync(); await b.sync(); // «Вернуть» после синхронизации
  assert.equal(b.get().finance.operations.length, 1);
});
test('правка на одном и удаление на другом: правка сохраняется', async () => {
  const [a, b] = await pair();
  add(a, op('a1')); await a.sync(); await b.sync();
  a.set('finance', (f) => ({ ...f, operations: [] }));
  add(b, op('a1', { amount: 777 }));
  await a.sync(); await b.sync(); await a.sync();
  assert.equal(a.get().finance.operations[0].amount, 777);
  same(a, b);
});
test('разные поля складываются, текст заметки с двух устройств не теряется', async () => {
  const [a, b] = await pair();
  a.set('notes', () => [note('n_1', 'начало')]); await a.sync(); await b.sync();
  a.set('notes', (n) => [{ ...n[0], content: 'с телефона' }]);
  b.set('notes', (n) => [{ ...n[0], content: 'с ноутбука', pinned: true }]);
  await a.sync(); await b.sync(); await a.sync();
  const n = a.get().notes[0];
  assert.ok(n.content.includes('с телефона') && n.content.includes('с ноутбука') && n.pinned);
  same(a, b);
});
test('две записи дневника за один день становятся одной', async () => {
  const [a, b] = await pair();
  a.set('diaryEntries', () => [{ id: 'de_10', date: '2026-12-28', answers: { dq2: { text: 'утро' } } }]);
  b.set('diaryEntries', () => [{ id: 'de_20', date: '2026-12-28', answers: { dq2: { text: 'вечер' } }, overallMood: 4 }]);
  await a.sync(); await b.sync(); await a.sync(); await b.sync();
  const list = a.get().diaryEntries;
  assert.equal(list.length, 1);
  assert.ok(list[0].answers.dq2.text.includes('утро') && list[0].answers.dq2.text.includes('вечер'));
  assert.equal(list[0].overallMood, 4);
  same(a, b);
});
for (const first of ['удаление', 'трата'] as const) {
  test(`категорию удалили, а в неё записали трату (раньше пришло: ${first})`, async () => {
    const [a, b] = await pair();
    a.set('finance', (f) => removeCategory(f, 'fun'));
    add(b, op('b1', { categoryId: 'fun' }));
    for (const d of first === 'удаление' ? [a, b, a, b] : [b, a, b, a]) await d.sync();
    assert.equal(a.get().finance.categories.find((c: any) => c.id === 'fun')?.name, 'Развлечения');
    same(a, b);
  });
}
test('запись между получением и отправкой не затирается', async () => {
  const [a, b] = await pair();
  a.set('notes', () => [note('n_1', 'раз')]); await a.sync(); await b.sync();
  a.set('notes', (n) => [{ ...n[0], content: 'правка А' }]);
  server.hook = () => { const r = server.rows.get('notes/n_1')!; server.rows.set(r.key, { ...r, data: { ...r.data!, pinned: true }, rev: ++server.n }); };
  await a.sync(); await b.sync();
  assert.equal(b.get().notes[0].content, 'правка А');
  assert.equal(b.get().notes[0].pinned, true);
});
test('потерянные в браузере финансы возвращаются из облака, а не удаляются', async () => {
  const [a, b] = await pair();
  for (let i = 0; i < 8; i++) add(a, op(`o${i}`));
  await a.sync(); await b.sync();
  a.set('finance', () => emptyState());
  await a.sync(); await b.sync();
  assert.equal(a.get().finance.operations.length, 8);
  assert.equal(b.get().finance.operations.length, 8);
  b.set('finance', () => emptyState()); b.on(rejoin); await b.sync();
  assert.equal(b.get().finance.operations.length, 8);
});
test('пример финансов не уходит в облако', async () => {
  const a = device();
  a.set('finance', (f) => withDemo(f, new Date('2026-12-28T12:00:00')));
  await a.sync();
  assert.ok(![...server.rows.keys()].some((k) => k.includes('demo')));
  assert.equal(server.rows.get('fCategories/food')!.data!.limit, undefined);
  assert.ok(a.get().finance.operations.length > 10);
});
test('чужой аккаунт не смешивается, пока записи не заменят', async () => {
  const a = device(); add(a, op('a1')); await a.sync();
  const cloud = server; server = new Server();
  const other = { id: 'u2', email: 'b@test.kz' };
  await assert.rejects(a.sync(other), OtherAccount);
  assert.equal(server.rows.size, 0);
  a.on(replaceDevice); await a.sync(other);
  assert.equal(a.get().finance.operations.length, 0);
  assert.equal(a.on(readBase)!.userId, 'u2');
  assert.ok(cloud.rows.has('fOperations/a1'));
});
test('повторная синхронизация ничего не отправляет', async () => {
  const [a, b] = await pair();
  await a.sync(); await b.sync();
  const n = server.n; await a.sync(); await b.sync(); await a.sync();
  assert.equal(server.n, n);
});
test('порядок категорий общий, новые записи добавляются', () => {
  const list = [{ id: 'a' }, { id: 'b' }];
  assert.deepEqual(patchList('fCategories', list, [{ collection: 'fCategories', id: 'c', data: { id: 'c' } }, { collection: 'listOrder', id: 'fCategories', data: { ids: ['c', 'b', 'a'] } }]).map((x) => x.id), ['c', 'b', 'a']);
  assert.equal(patchFinance(emptyState(), [{ collection: 'fSettings', id: 'main', data: { monthLimit: 5, ignoredRepeats: ['x'] } }]).monthLimit, 5);
});

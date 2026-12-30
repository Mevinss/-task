import React, { useMemo, useRef, useState } from 'react';
import { FileText, Upload } from 'lucide-react';
import { dateLabel, money } from '../finance/calc';
import { useFinance } from '../finance/store';
import type { FinanceState, Operation } from '../finance/types';
import { Button, Field, LinkButton, Problem, Screen, Sheet, fieldClass } from '../finance/ui';
import { newId } from '../finance/actions';
import { plural } from '../day/moods';
import { difference, recognise, type Statement } from './formats';
import { addBatch, batches, compare, guess, removeBatch, toOperation, type Candidate, type Target } from './match';
import { PdfError, readPdf, type PdfProblem } from './pdf';

const ops = (n: number) => plural(n, 'операция', 'операции', 'операций');
const PROBLEMS: Record<PdfProblem | 'unknown' | 'empty', string> = {
  password: '', 'wrong-password': 'Пароль не подошёл. Попробуй ещё раз.',
  broken: 'Файл не открылся. Проверь, что это PDF, и скачай выписку заново.',
  'no-text': 'В этом PDF только картинка, без текста. Нужна выписка, скачанная из приложения банка, а не скан.',
  'too-big': 'Файл больше 25 МБ. Скачай выписку за меньший период.',
  unknown: 'Не получилось найти операции: таблица в этом файле устроена непривычно. Ничего не добавлено.',
  empty: 'В выписке не нашлось ни одной операции. Ничего не добавлено.',
};
const encode = (t: Target) => ('own' in t ? `own:${t.own}` : `cat:${t.categoryId}`);
const decode = (v: string): Target => (v.startsWith('own:') ? { own: v.slice(4) } : { categoryId: v.slice(4) });

const Tick: React.FC<{ on: boolean; some?: boolean; onChange: () => void }> = ({ on, some, onChange }) => (
  <input type="checkbox" checked={on} ref={(el) => { if (el) el.indeterminate = !on && !!some; }} onChange={onChange} className="size-5 shrink-0 accent-(--accent)" />
);
const signed = (v: number) => `${v > 0 ? '+' : ''}${money(Math.abs(v))}`;

/** Операции с одним названием: общая категория, а галочки можно снять по одной. */
const Group: React.FC<{ items: Candidate[]; isOn: (c: Candidate) => boolean; target: Target; state: FinanceState; accountId: string; onPick: (list: Candidate[], on: boolean) => void; onTarget: (t: Target) => void }> = ({ items, isOn, target, state, accountId, onPick, onTarget }) => {
  const { row, twin } = items[0];
  const income = row.amount > 0 && !row.refund;
  const on = items.filter(isOn);
  const all = on.length === items.length;
  const tone = on.length ? '' : 'text-mut';
  return (
    <li className="border-t border-line py-2">
      <label className="flex items-center gap-3 min-h-11 cursor-pointer">
        <Tick on={all} some={on.length > 0} onChange={() => onPick(items, !all)} />
        <span className="flex-1 min-w-0"><span className={`block truncate ${tone}`}>{row.title || 'Без названия'}</span><span className="block text-[13px] text-mut">{items.length > 1 ? ops(items.length) : dateLabel(row.date)}{row.refund ? ', возврат' : ''}</span></span>
        <strong className={`font-semibold whitespace-nowrap ${tone}`}>{signed((on.length ? on : items).reduce((n, c) => n + c.row.amount, 0))}</strong>
      </label>
      {twin && <p className="pl-8 text-[13px] text-mut">Похоже на запись: {twin.note || state.categories.find((x) => x.id === twin.categoryId)?.name || 'без названия'}, {dateLabel(twin.date)}</p>}
      {on.length > 0 && (
        <div className="pl-8 pt-1">
          <select aria-label={`Категория: ${row.title}`} value={encode(target)} onChange={(e) => onTarget(decode(e.target.value))} className={fieldClass}>
            <optgroup label={income ? 'Доход' : 'Категория'}>{state.categories.filter((x) => x.kind === (income ? 'income' : 'expense')).map((x) => <option key={x.id} value={`cat:${x.id}`}>{x.name}</option>)}</optgroup>
            {!row.refund && <optgroup label="Между своими счетами">{state.accounts.filter((a) => a.id !== accountId).map((a) => <option key={a.id} value={`own:${a.id}`}>{income ? `Со счёта: ${a.name}` : `На счёт: ${a.name}`}</option>)}</optgroup>}
          </select>
        </div>
      )}
      {items.length > 1 && (
        <details className="pl-8"><summary className="min-h-11 flex items-center text-[15px] font-semibold text-brand cursor-pointer">По дням</summary>
          <ul>{items.map((c) => <li key={c.id}><label className="min-h-11 flex items-center gap-3 cursor-pointer"><Tick on={isOn(c)} onChange={() => onPick([c], !isOn(c))} /><span className="flex-1">{dateLabel(c.row.date)}</span><span>{signed(c.row.amount)}</span></label></li>)}</ul>
        </details>
      )}
    </li>
  );
};

const Review: React.FC<{ statement: Statement; onDone: () => void; onCancel: () => void }> = ({ statement, onDone, onCancel }) => {
  const { state, apply, setMonth } = useFinance();
  const [accountId, setAccountId] = useState(state.accounts.find((a) => a.id === 'card')?.id ?? state.accounts[0]?.id ?? '');
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [targets, setTargets] = useState<Record<string, Target>>({});
  const list = useMemo(() => compare(statement.rows, state.operations, accountId), [statement, state.operations, accountId]);
  const key = (c: Candidate) => `${c.row.amount > 0}|${c.row.refund ?? ''}|${c.row.title.trim().toLowerCase()}`;
  const isOn = (c: Candidate) => picked[c.id] ?? c.status === 'new';
  const targetOf = (c: Candidate): Target => {
    const t = targets[key(c)];
    return t && !('own' in t && t.own === accountId) ? t : guess(c.row, state, accountId);
  };
  const chosen = list.filter(isOn);
  const diff = difference(statement);
  const wrong = diff && (diff.in || diff.out);
  const by = (s: Candidate['status']) => list.filter((c) => c.status === s);
  const total = (sign: number) => chosen.reduce((n, c) => (Math.sign(c.row.amount) === sign ? n + Math.abs(c.row.amount) : n), 0);

  const save = () => {
    const now = new Date().toISOString();
    const batch = `${now}-${newId().slice(0, 8)}`;
    const made: Operation[] = chosen.map((c) => toOperation(c, targetOf(c), accountId, batch, now, c.status === 'loaded' ? newId() : c.id));
    apply((s) => addBatch(s, made, batch, now), `Добавлено: ${ops(made.length)}`);
    setMonth(chosen.map((c) => c.row.date).sort().pop()!.slice(0, 7));
    onDone();
  };
  /** Похожие записи показываем по одной: у каждой своя пара. */
  const rows = (items: Candidate[], single?: boolean) => {
    const groups = new Map<string, Candidate[]>();
    items.forEach((c) => { const k = single ? c.id : key(c); groups.set(k, [...(groups.get(k) ?? []), c]); });
    return <ul className="border-b border-line">{[...groups].map(([k, g]) => <Group key={k} items={g} isOn={isOn} target={targetOf(g[0])} state={state} accountId={accountId} onPick={(l, on) => setPicked((p) => ({ ...p, ...Object.fromEntries(l.map((c) => [c.id, on])) }))} onTarget={(t) => setTargets((x) => ({ ...x, [key(g[0])]: t }))} />)}</ul>;
  };
  const [fresh, maybe, same, loaded] = [by('new'), by('maybe'), by('same'), by('loaded')];

  return (
    <div className="flex flex-col gap-7">
      <section className="flex flex-col gap-4">
        <p className="text-lg"><strong className="font-semibold">{statement.bank || 'Выписка'}</strong>, {dateLabel(statement.from)} – {dateLabel(statement.to)}. Найдено: {ops(statement.rows.length)}.</p>
        <Field label="Чья это выписка?" hint="Операции запишутся на этот счёт"><select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={fieldClass}>{state.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        {diff && !wrong && <p className="text-[15px] text-mut">Сумма операций сошлась с итогами банка.</p>}
        {!!wrong && <Problem>Не сходится с итогами банка:{diff!.out ? ` расходы на ${money(Math.abs(diff!.out))} ${diff!.out > 0 ? 'больше' : 'меньше'}` : ''}{diff!.in && diff!.out ? ',' : ''}{diff!.in ? ` поступления на ${money(Math.abs(diff!.in))} ${diff!.in > 0 ? 'больше' : 'меньше'}` : ''}. Проверь список перед сохранением.</Problem>}
        {statement.rough && <Problem>Этот банк планеру незнаком, поэтому возможны ошибки. Сравни несколько операций и общую сумму с выпиской.</Problem>}
        {!diff && !statement.rough && <p className="text-[15px] text-mut">В выписке нет итогов, поэтому сверить сумму не с чем.</p>}
      </section>
      {statement.unread.length > 0 && <section><h2 className="text-lg font-semibold">Не удалось прочитать: {statement.unread.length}</h2><p className="pb-2 text-[15px] text-mut">Эти строки не попадут в планер. Если среди них есть траты, добавь их вручную.</p><ul className="border-b border-line">{statement.unread.map((t, i) => <li key={i} className="border-t border-line py-2 text-[15px] break-words">{t}</li>)}</ul></section>}
      {maybe.length > 0 && <section><h2 className="text-lg font-semibold">Возможно, уже записаны: {maybe.length}</h2><p className="pb-2 text-[15px] text-mut">Такая же сумма есть в соседний день. Поставь галочку, если это другая покупка.</p>{rows(maybe, true)}</section>}
      {fresh.length > 0 && <section><h2 className="text-lg font-semibold">Новые: {fresh.length}</h2><p className="pb-2 text-[15px] text-mut">Операции с одним названием собраны вместе, категория у них общая.</p>{rows(fresh)}</section>}
      {!fresh.length && !maybe.length && <p>Новых операций нет, всё уже записано.</p>}
      {[['Уже записаны вручную', same], ['Уже загружены раньше', loaded]].map(([title, items]) => (items as Candidate[]).length > 0 && (
        <details key={title as string}><summary className="min-h-11 flex items-center font-semibold cursor-pointer">{title as string}: {(items as Candidate[]).length}</summary>{rows(items as Candidate[], items === same)}</details>
      ))}
      <footer className="sticky bottom-0 -mx-5 px-5 py-3 bg-page border-t border-line flex flex-col gap-2">
        <p className="text-[15px] text-mut">Списания {money(total(-1))}, поступления {money(total(1))}</p>
        <div className="flex gap-2"><Button tone="soft" onClick={onCancel}>Отмена</Button><Button tone="accent" className="flex-1" disabled={!chosen.length} onClick={save}>{chosen.length ? `Добавить: ${ops(chosen.length)}` : 'Ничего не выбрано'}</Button></div>
      </footer>
    </div>
  );
};

export const StatementImport: React.FC = () => {
  const { state, apply, go } = useFinance();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [locked, setLocked] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [statement, setStatement] = useState<Statement | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const past = batches(state.operations);
  const target = past.find((b) => b.id === removing);

  const open = async (file: File, pass?: string) => {
    setBusy(true); setError('');
    try {
      const found = recognise(await readPdf(file, pass));
      setLocked(null); setPassword('');
      if (!found) setError(PROBLEMS.unknown);
      else if (!found.rows.length && !found.unread.length) setError(PROBLEMS.empty);
      else setStatement(found);
    } catch (e) {
      const p = e instanceof PdfError ? e.problem : 'broken';
      if (p === 'password' || p === 'wrong-password') setLocked(file);
      setError(PROBLEMS[p]);
    }
    setBusy(false);
  };

  if (statement) return <Screen title="Проверь операции"><Review statement={statement} onCancel={() => setStatement(null)} onDone={() => { setStatement(null); go({ name: 'operations', filter: {} }); }} /></Screen>;
  return (
    <Screen title="Выписка из банка">
      <div className="flex flex-col gap-8">
        <section className="flex flex-col gap-4">
          <p>Скачай выписку в приложении банка в формате PDF и выбери её здесь. Перед сохранением ты увидишь все операции.</p>
          <input ref={input} type="file" accept="application/pdf,.pdf" className="sr-only" tabIndex={-1} aria-label="PDF-выписка" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) open(f); }} />
          <Button tone="accent" disabled={busy} onClick={() => input.current?.click()}><Upload className="size-5" aria-hidden />{busy ? 'Читаю файл…' : 'Выбрать PDF'}</Button>
          {error && !locked && <Problem>{error}</Problem>}
          <p className="text-[13px] text-mut">Файл читается на этом устройстве, никуда не отправляется и не сохраняется. В планер попадут только операции, которые ты отметишь.</p>
        </section>
        {past.length > 0 && (
          <section><h2 className="pb-2 text-lg font-semibold">Загруженные выписки</h2>
            <ul className="border-b border-line">{past.map((b) => <li key={b.id} className="border-t border-line min-h-15 py-2 flex items-center gap-3.5"><FileText className="size-6 shrink-0" strokeWidth={1.7} aria-hidden /><span className="flex-1 min-w-0"><span className="block">{dateLabel(b.from)} – {dateLabel(b.to)}</span><span className="block text-[13px] text-mut">{ops(b.count)}, добавлено {dateLabel(b.day)}</span></span><LinkButton onClick={() => setRemoving(b.id)}>Отменить</LinkButton></li>)}</ul>
          </section>
        )}
      </div>
      {locked && (
        <Sheet title="Файл защищён паролем" onClose={() => { setLocked(null); setPassword(''); setError(''); }} onSubmit={() => password && open(locked, password)} footer={<>{error && <Problem>{error}</Problem>}<Button type="submit" tone="accent" disabled={busy || !password}>Открыть</Button></>}>
          <Field label="Пароль от PDF" hint="Его сообщает банк. Планер пароль не сохраняет"><input autoFocus type="password" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} className={fieldClass} /></Field>
        </Sheet>
      )}
      {target && (
        <Sheet title="Отменить загрузку?" onClose={() => setRemoving(null)} footer={<><Button tone="accent" onClick={() => { apply((s) => removeBatch(s, target.id), 'Загрузка отменена'); setRemoving(null); }}>Удалить: {ops(target.count)}</Button><Button tone="soft" onClick={() => setRemoving(null)}>Оставить</Button></>}>
          <p>Удалятся все операции этой выписки, вместе с твоими правками в них. Записанное вручную останется.</p>
        </Sheet>
      )}
    </Screen>
  );
};

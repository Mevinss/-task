import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { byNewest, dateLabel, money, monthOf, needsCheck, totalIncome, totalSpent, type OperationFilter } from './calc';
import { useFinance } from './store';
import { AddIcon, Button, Icon, LinkButton, Screen, fieldClass } from './ui';
import { monthTitle } from './Overview';
import type { FinanceState, Operation } from './types';

const VIA = { manual: '', apple_pay: 'Apple Pay', statement: 'выписка', telegram: 'Telegram' };

export function describe(op: Operation, state: FinanceState) {
  const category = state.categories.find((c) => c.id === op.categoryId);
  const account = (id?: string) => state.accounts.find((a) => a.id === id)?.name ?? 'счёт';
  if (op.kind === 'transfer') return { icon: 'transfer', title: op.note || 'Перевод', text: `${account(op.accountId)} → ${account(op.toAccountId)}`, amount: money(op.amount) };
  if (op.kind === 'adjust') return { icon: 'adjust', title: op.note || 'Остаток вписан вручную', text: account(op.accountId), amount: `${op.amount > 0 ? '+' : ''}${money(op.amount)}` };
  const name = category?.name ?? 'Без категории';
  return {
    icon: category?.icon ?? 'other',
    title: op.note || name,
    text: [op.note ? name : '', op.kind === 'refund' ? 'возврат' : '', account(op.accountId), VIA[op.via]].filter(Boolean).join(', '),
    amount: `${op.kind === 'expense' ? '' : '+'}${money(op.amount)}`,
  };
}

export const OperationRow: React.FC<{ op: Operation; withDate?: boolean }> = ({ op, withDate }) => {
  const { state, openOperation } = useFinance();
  const d = describe(op, state);
  return (
    <li className="border-t border-line">
      <button type="button" onClick={() => openOperation(op)} className="w-full min-h-15 py-2 flex items-center gap-3.5 text-left">
        <Icon name={d.icon} />
        <span className="flex-1 min-w-0"><span className="block truncate">{d.title}</span><span className="block truncate text-[13px] text-mut">{withDate ? `${dateLabel(op.date)}, ` : ''}{d.text}</span>{needsCheck(op) && <span className="block text-[13px] font-semibold text-accent-text">{op.amount ? 'выбери категорию' : 'впиши сумму'}</span>}</span>
        <strong className="font-semibold whitespace-nowrap">{needsCheck(op) && !op.amount ? '? ₸' : d.amount}</strong>
      </button>
    </li>
  );
};

export const Operations: React.FC<{ filter: OperationFilter }> = ({ filter }) => {
  const { state, openOperation, go } = useFinance();
  const [f, setF] = useState(filter);
  const [query, setQuery] = useState('');
  const months = useMemo(() => [...new Set([...state.operations.map((o) => monthOf(o.date)), ...(f.month ? [f.month] : [])])].sort().reverse(), [state.operations, f.month]);
  const q = query.trim().toLowerCase();
  const list = state.operations.filter((o) =>
    (!f.check || needsCheck(o)) && (!f.id || o.id === f.id) && (!f.day || o.date === f.day) && (!f.month || monthOf(o.date) === f.month) && (!f.categoryId || o.categoryId === f.categoryId) &&
    (!f.accountId || o.accountId === f.accountId || o.toAccountId === f.accountId) &&
    (!q || `${o.note} ${state.categories.find((c) => c.id === o.categoryId)?.name ?? ''}`.toLowerCase().includes(q)),
  ).sort(byNewest);
  const days = new Map<string, Operation[]>();
  list.forEach((o) => days.set(o.date, [...(days.get(o.date) ?? []), o]));
  const income = totalIncome(list);
  const narrowed = Object.values(f).some(Boolean) || q;

  return (
    <Screen title="Операции" action={<button type="button" aria-label="Добавить операцию" onClick={() => openOperation()} className="size-11 rounded-xl grid place-items-center"><AddIcon /></button>}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <div className="relative col-span-2 md:col-span-1"><Search className="absolute left-3.5 top-3.5 size-5 text-mut" aria-hidden /><input type="search" aria-label="Поиск" placeholder="Поиск" value={query} onChange={(e) => setQuery(e.target.value)} className={`${fieldClass} pl-11`} /></div>
        <select aria-label="Месяц" value={f.month ?? ''} onChange={(e) => setF({ ...f, id: undefined, day: undefined, month: e.target.value || undefined })} className={fieldClass}><option value="">Все месяцы</option>{months.map((m) => <option key={m} value={m}>{monthTitle(m, true)}</option>)}</select>
        <select aria-label="Категория" value={f.categoryId ?? ''} onChange={(e) => setF({ ...f, id: undefined, categoryId: e.target.value || undefined })} className={fieldClass}><option value="">Все категории</option>{state.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select aria-label="Счёт" value={f.accountId ?? ''} onChange={(e) => setF({ ...f, id: undefined, accountId: e.target.value || undefined })} className={`${fieldClass} col-span-2 md:col-span-1`}><option value="">Все счета</option>{state.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 min-h-11 text-[15px]">
        <span>Расходы <strong className="font-semibold">{money(totalSpent(list))}</strong></span>
        {income > 0 && <span>Доходы <strong className="font-semibold">{money(income)}</strong></span>}
        {f.check && <span className="text-mut">нужно уточнить</span>}
        {f.day && <span className="text-mut">за {dateLabel(f.day)}</span>}
        <LinkButton className="ml-auto" onClick={() => go({ name: 'statement' })}>Загрузить выписку</LinkButton>
        {narrowed && <button type="button" className="min-h-11 font-semibold text-brand" onClick={() => { setF({}); setQuery(''); }}>Показать все</button>}
      </div>
      {[...days].map(([day, ops]) => (
        <section key={day} className="mt-4"><h2 className="pb-2 text-sm font-semibold text-mut">{dateLabel(day)} {day.slice(0, 4)}</h2><ul className="border-b border-line">{ops.map((o) => <OperationRow key={o.id} op={o} />)}</ul></section>
      ))}
      {!list.length && (
        <div className="py-16 flex flex-col items-center gap-4 text-center"><p className="text-mut">{narrowed ? 'По этим условиям ничего нет.' : 'Операций пока нет.'}</p>{!narrowed && <Button tone="accent" onClick={() => openOperation()}><AddIcon />Добавить трату</Button>}</div>
      )}
    </Screen>
  );
};

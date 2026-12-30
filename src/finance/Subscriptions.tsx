import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { newId, paySubscription, removeSubscription, saveSubscription } from './actions';
import { amountText, dateLabel, findRepeats, money, nextPayment, parseAmount, perMonth } from './calc';
import { useFinance } from './store';
import { AddIcon, Button, Field, Icon, LinkButton, Problem, Screen, Sheet, Tabs, fieldClass } from './ui';
import type { Period, Subscription } from './types';

const PERIOD: Record<Period, string> = { week: 'раз в неделю', month: 'раз в месяц', year: 'раз в год' };

const SubscriptionSheet: React.FC<{ value: Partial<Subscription>; onClose: () => void }> = ({ value, onClose }) => {
  const { state, apply, today } = useFinance();
  const categories = state.categories.filter((c) => c.kind === 'expense');
  const [name, setName] = useState(value.name ?? '');
  const [amount, setAmount] = useState(value.amount ? amountText(value.amount) : '');
  const [period, setPeriod] = useState<Period>(value.period ?? 'month');
  const [date, setDate] = useState(value.nextDate ?? today);
  const [categoryId, setCategoryId] = useState(value.categoryId ?? categories.find((c) => c.id === 'subs')?.id ?? categories[0].id);
  const [accountId, setAccountId] = useState(value.accountId ?? state.accounts[0].id);
  const [error, setError] = useState('');
  const save = () => {
    const v = parseAmount(amount);
    if (!name.trim()) return setError('Впиши название');
    if (!v) return setError('Впиши сумму больше нуля');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError('Выбери дату');
    const anchorDay = date === value.nextDate && value.anchorDay ? value.anchorDay : Number(date.slice(8));
    apply((s) => saveSubscription(s, { id: value.id ?? newId(), name: name.trim(), amount: v, period, nextDate: date, anchorDay, categoryId, accountId, ...(value.demo ? { demo: true } : {}) }));
    onClose();
  };
  return (
    <Sheet title={value.id ? 'Регулярный платёж' : 'Новый платёж'} onClose={onClose} onSubmit={save} footer={<>
      {error && <Problem>{error}</Problem>}
      <div className="flex gap-2">
        {value.id && <Button tone="soft" aria-label="Удалить платёж" onClick={() => { apply((s) => removeSubscription(s, value.id!), `«${value.name}» удалено`); onClose(); }}><Trash2 className="size-5" aria-hidden /></Button>}
        <Button type="submit" tone="accent" className="flex-1">Сохранить</Button>
      </div>
    </>}>
      <Field label="Название"><input value={name} maxLength={60} autoFocus={!value.id} onChange={(e) => { setName(e.target.value); setError(''); }} className={fieldClass} /></Field>
      <Tabs label="Как часто" value={period} options={[['week', 'Неделя'], ['month', 'Месяц'], ['year', 'Год']]} onChange={setPeriod} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Сумма, ₸"><input value={amount} inputMode="decimal" onChange={(e) => { setAmount(e.target.value); setError(''); }} className={fieldClass} /></Field>
        <Field label="Следующая оплата"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={fieldClass} /></Field>
        <Field label="Категория"><select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={fieldClass}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Счёт"><select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={fieldClass}>{state.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
      </div>
    </Sheet>
  );
};

export const Subscriptions: React.FC = () => {
  const { state, apply, today } = useFinance();
  const [open, setOpen] = useState<Partial<Subscription> | null>(null);
  const list = [...state.subscriptions].sort((a, b) => a.nextDate.localeCompare(b.nextDate));
  const total = list.reduce((s, x) => s + perMonth(x), 0);
  const repeats = findRepeats(state);
  return (
    <Screen title="Регулярные платежи">
      {list.length > 0 && <><div className="text-5xl font-medium tracking-tight">{money(total)}</div><p className="mt-1 text-[15px] text-mut">в месяц, за год это {money(total * 12)}</p></>}
      {repeats.map(({ key, op }) => (
        <div key={key} className="mt-5 p-4 rounded-2xl bg-mist flex flex-col gap-3">
          <p>«{op.note}», {money(op.amount)}: похоже, повторяется каждый месяц. Добавить?</p>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => setOpen({ name: op.note, amount: op.amount, categoryId: op.categoryId, accountId: op.accountId, nextDate: nextPayment(op.date, 'month', Number(op.date.slice(8))), anchorDay: Number(op.date.slice(8)) })}>Добавить</Button>
            <Button tone="soft" className="flex-1 bg-page" onClick={() => apply((s) => ({ ...s, ignoredRepeats: [...s.ignoredRepeats, key] }))}>Это не подписка</Button>
          </div>
        </div>
      ))}
      <ul className="mt-5">
        {list.map((x) => {
          const due = x.nextDate <= today;
          return (
            <li key={x.id} className="border-t border-line flex items-center gap-2">
              <button type="button" onClick={() => setOpen(x)} className="flex-1 min-w-0 min-h-17 py-2.5 flex items-center gap-3.5 text-left">
                <Icon name={state.categories.find((c) => c.id === x.categoryId)?.icon ?? 'subs'} />
                <span className="flex-1 min-w-0"><span className="block truncate">{x.name}</span><span className={`block text-[13px] ${due ? 'font-semibold text-accent-text' : 'text-mut'}`}>{due ? 'пора оплатить: ' : ''}{dateLabel(x.nextDate)}, {PERIOD[x.period]}</span></span>
                <strong className="font-semibold whitespace-nowrap">{money(x.amount)}</strong>
              </button>
              {due && <Button className="px-4 min-h-11" onClick={() => apply((s) => paySubscription(s, x.id), `Трата «${x.name}» записана`)}>Оплачено</Button>}
            </li>
          );
        })}
      </ul>
      {!list.length && <p className="text-mut">Запиши сюда подписки, связь и аренду. Приложение посчитает сумму за месяц и подскажет, когда платить. Само оно деньги не списывает.</p>}
      <Button className="w-full mt-5" onClick={() => setOpen({})}><AddIcon />Добавить платёж</Button>
      {open && <SubscriptionSheet value={open} onClose={() => setOpen(null)} />}
    </Screen>
  );
};

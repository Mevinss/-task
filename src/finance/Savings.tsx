import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { accountInUse, newId, removeAccount, saveAccount, saveOperation } from './actions';
import { amountText, balance, dateLabel, effectOn, inMonth, money, parseAmount, savingsHistory, savingsTotal } from './calc';
import { useFinance } from './store';
import { AddIcon, Bar, Button, Chip, Field, Icon, LinkButton, Problem, Screen, Sheet, Tabs, fieldClass } from './ui';
import { IconPicker } from './Categories';
import { byNewest } from './Operations';
import { monthTitle } from './Overview';
import type { Account, Operation } from './types';

const AccountSheet: React.FC<{ account?: Account; onClose: () => void }> = ({ account, onClose }) => {
  const { state, apply, go } = useFinance();
  const current = account ? balance(state.operations, account.id) : 0;
  const [name, setName] = useState(account?.name ?? '');
  const [icon, setIcon] = useState(account?.icon ?? 'piggy');
  const [now, setNow] = useState(current ? amountText(current) : '');
  const [goalName, setGoalName] = useState(account?.goalName ?? '');
  const [goal, setGoal] = useState(account?.goal ? amountText(account.goal) : '');
  const [error, setError] = useState('');
  const used = account ? accountInUse(state, account.id) : false;

  const save = () => {
    if (!name.trim()) return setError('Впиши название');
    // Пустое поле и ноль значат «ничего нет»; нетронутый отрицательный остаток не меняем.
    const target = now === (current ? amountText(current) : '') ? current : /^0*([.,]0*)?$/.test(now.trim()) ? 0 : parseAmount(now);
    if (target === null) return setError('Остаток должен быть числом');
    const goalValue = goal.trim() ? parseAmount(goal) : undefined;
    if (goalValue === null) return setError('Цель должна быть числом больше нуля');
    apply((s) => saveAccount(s, { id: account?.id ?? newId(), name: name.trim(), icon, savings: account?.savings ?? true, goal: goalValue, goalName: goalValue ? goalName.trim() || undefined : undefined }, target - current));
    onClose();
  };

  return (
    <Sheet title={account ? 'Счёт' : 'Новый счёт'} onClose={onClose} onSubmit={save} footer={<>{error && <Problem>{error}</Problem>}<Button type="submit" tone="accent">Сохранить</Button></>}>
      <Field label="Название"><input value={name} maxLength={40} autoFocus={!account} onChange={(e) => { setName(e.target.value); setError(''); }} className={fieldClass} /></Field>
      <Field label="Сколько там сейчас, ₸" hint="Разница запишется как поправка, а не как доход"><input value={now} inputMode="decimal" onChange={(e) => { setNow(e.target.value); setError(''); }} className={fieldClass} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Цель, ₸"><input value={goal} inputMode="decimal" onChange={(e) => { setGoal(e.target.value); setError(''); }} className={fieldClass} /></Field>
        <Field label="На что копишь"><input value={goalName} maxLength={40} onChange={(e) => setGoalName(e.target.value)} className={fieldClass} /></Field>
      </div>
      <IconPicker value={icon} onChange={setIcon} />
      {account && (
        <div className="flex justify-between border-t border-line pt-3">
          {used ? <LinkButton onClick={() => { onClose(); go({ name: 'operations', filter: { accountId: account.id } }); }}>Операции счёта</LinkButton>
            : state.accounts.length > 1 && <LinkButton className="flex items-center gap-1.5" onClick={() => { apply((s) => removeAccount(s, account.id), `Счёт «${account.name}» удалён`); onClose(); }}><Trash2 className="size-4.5" aria-hidden />Удалить счёт</LinkButton>}
        </div>
      )}
    </Sheet>
  );
};

const MoveSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { state, apply, today, openOperation } = useFinance();
  const targets = state.accounts.filter((a) => a.savings);
  const [mode, setMode] = useState<'in' | 'out'>('in');
  const [accountId, setAccountId] = useState(targets[0].id);
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today);
  const [error, setError] = useState('');
  const others = state.accounts.filter((a) => a.id !== accountId);
  const incomes = state.categories.filter((c) => c.kind === 'income');

  const save = () => {
    const value = parseAmount(amount);
    if (!value) return setError('Впиши сумму больше нуля');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) return setError('Выбери дату не позже сегодняшней');
    const [type, id] = [source.slice(0, 1), source.slice(2)];
    const valid = type === 'a' ? others.some((a) => a.id === id) : type === 'c' && mode === 'in';
    if (!valid) return setError(mode === 'in' ? 'Выбери, откуда деньги' : 'Выбери, куда ушли деньги');
    const base = { id: newId(), amount: value, date, note: note.trim(), via: 'manual' as const, createdAt: new Date().toISOString() };
    const op: Operation = type === 'c'
      ? { ...base, kind: 'income', accountId, categoryId: id }
      : { ...base, kind: 'transfer', accountId: mode === 'in' ? id : accountId, toAccountId: mode === 'in' ? accountId : id };
    apply((s) => saveOperation(s, op));
    onClose();
  };

  return (
    <Sheet title={mode === 'in' ? 'Пополнить' : 'Снять'} onClose={onClose} onSubmit={save} footer={<>{error && <Problem>{error}</Problem>}<Button type="submit" tone="accent">Сохранить</Button></>}>
      <Tabs label="Действие" value={mode} options={[['in', 'Пополнить'], ['out', 'Снять']]} onChange={(m) => { setMode(m); setSource(''); setError(''); }} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Сумма, ₸"><input value={amount} autoFocus inputMode="decimal" autoComplete="off" onChange={(e) => { setAmount(e.target.value); setError(''); }} className={fieldClass} /></Field>
        <Field label="Счёт"><select value={accountId} onChange={(e) => { setAccountId(e.target.value); if (source === `a:${e.target.value}`) setSource(''); }} className={fieldClass}>{targets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
      </div>
      <div>
        <span className="text-sm font-semibold">{mode === 'in' ? 'Откуда деньги?' : 'Куда?'}</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {others.map((a) => <Chip key={a.id} on={source === `a:${a.id}`} onClick={() => { setSource(`a:${a.id}`); setError(''); }}>{a.name}</Chip>)}
          {mode === 'in' && incomes.map((c) => <Chip key={c.id} on={source === `c:${c.id}`} onClick={() => { setSource(`c:${c.id}`); setError(''); }}>{c.name}</Chip>)}
          {mode === 'out' && <Chip on={false} onClick={() => { onClose(); openOperation({ kind: 'expense', accountId, amount: parseAmount(amount) ?? undefined, date }); }}>Потрачено</Chip>}
        </div>
        <p className="mt-2 text-[13px] text-mut">{mode === 'in' ? 'Со своего счёта это перевод, остальное запишется как доход.' : 'На свой счёт это перевод. «Потрачено» откроет новую трату.'}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Дата"><input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className={fieldClass} /></Field>
        <Field label="Заметка"><input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} className={fieldClass} /></Field>
      </div>
    </Sheet>
  );
};

export const Savings: React.FC = () => {
  const { state, today, openOperation } = useFinance();
  const [open, setOpen] = useState<Account | 'new' | null>(null);
  const [moving, setMoving] = useState(false);
  const [all, setAll] = useState(false);
  const accounts = state.accounts.filter((a) => a.savings);
  const ids = accounts.map((a) => a.id);
  const change = (op: Operation) => ids.reduce((s, id) => s + effectOn(op, id), 0);
  const total = savingsTotal(state.operations, state.accounts);
  const month = today.slice(0, 7);
  const added = inMonth(state.operations, month).reduce((s, o) => s + change(o), 0);
  const history = savingsHistory(state.operations, state.accounts, month);
  const max = Math.max(...history.map((h) => h.total), 1);
  const moves = state.operations.filter((o) => ids.includes(o.accountId) || (o.toAccountId && ids.includes(o.toAccountId))).sort(byNewest);
  const name = (id?: string) => state.accounts.find((a) => a.id === id)?.name ?? 'счёт';

  return (
    <Screen title="Накопления">
      <div className="text-5xl font-medium tracking-tight">{money(total)}</div>
      <p className="mt-1 text-[15px] text-mut">{added ? `В этом месяце ${added > 0 ? 'прибавилось' : 'убавилось'} ${money(Math.abs(added))}` : 'В этом месяце без изменений'}</p>
      {moves.length > 0 && (
        <div className="mt-5 flex items-end gap-2.5 h-36" role="img" aria-label={`Накопления по месяцам: ${history.map((h) => `${monthTitle(h.month)} ${money(h.total)}`).join(', ')}`}>
          {history.map((h, i) => (
            <div key={h.month} className="flex-1 min-w-0 flex flex-col items-center gap-1.5 text-[13px]">
              <span className={i === history.length - 1 ? 'font-semibold' : ''}>{Math.abs(h.total) >= 100000 ? `${Math.round(h.total / 100000).toLocaleString('ru')} тыс` : Math.round(h.total / 100)}</span>
              <span className={`w-full rounded-t-md ${i === history.length - 1 ? 'bg-accent' : 'bg-far'}`} style={{ height: Math.max(2, (h.total / max) * 88) }} />
              <span className="text-mut">{monthTitle(h.month).slice(0, 3).toLowerCase()}</span>
            </div>
          ))}
        </div>
      )}
      <ul className="mt-5 border-b border-line">
        {accounts.map((a) => {
          const v = balance(state.operations, a.id);
          return (
            <li key={a.id} className="border-t border-line">
              <button type="button" onClick={() => setOpen(a)} className="w-full min-h-18 py-3 flex items-center gap-3.5 text-left">
                <Icon name={a.icon} />
                <span className="flex-1 min-w-0 flex flex-col gap-1.5">
                  <span className="flex justify-between gap-3"><span className="truncate">{a.name}</span><strong className="font-semibold whitespace-nowrap">{money(v)}</strong></span>
                  {a.goal ? <Bar value={v / a.goal} /> : null}
                  <span className="text-[13px] text-mut">{a.goal ? `${a.goalName ? `${a.goalName}: ` : 'Цель: '}${money(a.goal)}, собрано ${Math.max(0, Math.floor((v / a.goal) * 100))}%` : 'Без цели'}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-5 flex gap-2">
        {accounts.length > 0 && <Button tone="accent" className="flex-1" onClick={() => setMoving(true)}>Пополнить или снять</Button>}
        <Button tone="soft" onClick={() => setOpen('new')}><AddIcon />Счёт</Button>
      </div>
      <section className="mt-8">
        <h2 className="text-lg font-semibold pb-2">Откуда пришли деньги</h2>
        {!moves.length && <p className="text-mut">Здесь появятся пополнения и снятия.</p>}
        <ul>
          {moves.slice(0, all ? undefined : 8).map((o) => {
            const inside = o.toAccountId && ids.includes(o.accountId) && ids.includes(o.toAccountId);
            const v = inside ? o.amount : change(o);
            const title = o.kind === 'transfer' ? (inside ? `${name(o.accountId)} → ${name(o.toAccountId)}` : v > 0 ? `Со счёта «${name(o.accountId)}»` : `На счёт «${name(o.toAccountId)}»`) : o.kind === 'adjust' ? 'Остаток вписан вручную' : state.categories.find((c) => c.id === o.categoryId)?.name ?? 'Без категории';
            const where = inside ? '' : name(ids.includes(o.accountId) ? o.accountId : o.toAccountId);
            return (
              <li key={o.id} className="border-t border-line">
                <button type="button" onClick={() => openOperation(o)} className="w-full min-h-15 py-2 flex items-center justify-between gap-3 text-left">
                  <span className="min-w-0"><span className="block truncate">{title}</span><span className="block truncate text-[13px] text-mut">{[where, dateLabel(o.date), o.note].filter(Boolean).join(', ')}</span></span>
                  <strong className="font-semibold whitespace-nowrap">{!inside && v > 0 ? '+' : ''}{money(v)}</strong>
                </button>
              </li>
            );
          })}
        </ul>
        {!all && moves.length > 8 && <LinkButton onClick={() => setAll(true)}>Показать все: {moves.length}</LinkButton>}
      </section>
      {open && <AccountSheet account={open === 'new' ? undefined : open} onClose={() => setOpen(null)} />}
      {moving && <MoveSheet onClose={() => setMoving(false)} />}
    </Screen>
  );
};

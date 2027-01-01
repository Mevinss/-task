import React, { useState } from 'react';
import { Delete, Trash2 } from 'lucide-react';
import { newId, removeOperation, saveOperation } from './actions';
import { amountText, money, parseAmount, suggestCategory } from './calc';
import { useFinance, type OperationDraft } from './store';
import { AddIcon, Button, Field, Icon, Problem, Sheet, Tabs, fieldClass } from './ui';
import { CategorySheet } from './Categories';
import type { Operation } from './types';

type Kind = 'expense' | 'income' | 'transfer';

export const OperationSheet: React.FC<{ draft: OperationDraft }> = ({ draft }) => {
  const { state, apply, today, closeOperation } = useFinance();
  const editing = Boolean(draft.id);
  const [kind, setKind] = useState<Kind>(draft.kind === 'refund' ? 'expense' : ((draft.kind as Kind) ?? 'expense'));
  const [refund, setRefund] = useState(draft.kind === 'refund');
  const [amount, setAmount] = useState(draft.amount ? amountText(draft.amount) : '');
  const [categoryId, setCategoryId] = useState(draft.categoryId);
  const [touched, setTouched] = useState(Boolean(draft.categoryId));
  const [accountId, setAccountId] = useState(draft.accountId ?? state.accounts[0].id);
  const [toAccountId, setToAccountId] = useState(draft.toAccountId ?? state.accounts.find((a) => a.id !== (draft.accountId ?? state.accounts[0].id))?.id ?? '');
  const [date, setDate] = useState(draft.date ?? today);
  const [note, setNote] = useState(draft.note ?? '');
  const [error, setError] = useState('');
  const [typing, setTyping] = useState(false);
  const [newCategory, setNewCategory] = useState(false);

  const categories = state.categories.filter((c) => c.kind === kind);
  const remove = () => { apply((s) => removeOperation(s, draft.id!), 'Операция удалена'); closeOperation(); };

  if (draft.kind === 'adjust') {
    return (
      <Sheet title="Остаток вписан вручную" onClose={closeOperation} footer={<Button tone="soft" onClick={remove}><Trash2 className="size-5" aria-hidden />Удалить поправку</Button>}>
        <p>Остаток счёта «{state.accounts.find((a) => a.id === draft.accountId)?.name}» изменён на {money(draft.amount ?? 0)}. На расходы и доходы это не влияет.</p>
      </Sheet>
    );
  }

  const press = (k: string) => {
    setError('');
    setAmount((a) => {
      if (k === 'back') return a.slice(0, -1);
      if (k === ',' && (a.includes(',') || !a)) return a;
      const next = a === '0' && k !== ',' ? k : a + k;
      return /^\d{0,10}(,\d{0,2})?$/.test(next) ? next : a;
    });
  };

  const save = () => {
    const value = parseAmount(amount);
    if (!value) return setError('Впиши сумму больше нуля');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError('Выбери дату');
    if (date > today) return setError('Дата ещё не наступила');
    if (kind === 'transfer' && (!toAccountId || toAccountId === accountId)) return setError('Выбери два разных счёта');
    if (kind !== 'transfer' && !categories.some((c) => c.id === categoryId)) return setError('Выбери категорию');
    const op: Operation = {
      id: draft.id ?? newId(),
      kind: kind === 'expense' && refund ? 'refund' : kind,
      amount: value, date, accountId, note: note.trim(),
      toAccountId: kind === 'transfer' ? toAccountId : undefined,
      categoryId: kind === 'transfer' ? undefined : categoryId,
      via: draft.via ?? 'manual',
      createdAt: draft.createdAt ?? new Date().toISOString(),
      ...(draft.card ? { card: draft.card } : {}),
      ...(draft.demo ? { demo: true } : {}),
    };
    apply((s) => saveOperation(s, op));
    closeOperation();
  };

  const onNote = (text: string) => {
    setNote(text);
    if (touched || kind === 'transfer') return;
    const found = suggestCategory(state.operations, text, kind);
    if (found) setCategoryId(found);
  };

  const accountSelect = (value: string, set: (v: string) => void) => (
    <select value={value} onChange={(e) => set(e.target.value)} className={fieldClass}>
      {state.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
    </select>
  );

  return (
    <>
      <Sheet
        title={editing ? 'Изменить операцию' : 'Новая операция'}
        onClose={closeOperation}
        onSubmit={save}
        footer={
          <>
            {error && <Problem>{error}</Problem>}
            {!typing && (
              <div className="grid grid-cols-3 md:hidden">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'back'].map((k) => (
                  <button key={k} type="button" onClick={() => press(k)} aria-label={k === 'back' ? 'Стереть' : k === ',' ? 'Запятая' : undefined} className="h-12 grid place-items-center text-2xl font-medium rounded-xl active:bg-mist">
                    {k === 'back' ? <Delete className="size-6" strokeWidth={1.7} aria-hidden /> : k}
                  </button>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              {editing && <Button tone="soft" onClick={remove} aria-label="Удалить операцию"><Trash2 className="size-5" aria-hidden /></Button>}
              <Button type="submit" tone="accent" className="flex-1">Сохранить</Button>
            </div>
          </>
        }
      >
        <Tabs label="Вид операции" value={kind} options={[['expense', 'Расход'], ['income', 'Доход'], ['transfer', 'Перевод']]} onChange={(k) => { setKind(k); setError(''); }} />
        <div className="flex items-baseline justify-center gap-2 text-5xl font-medium tracking-tight">
          <input
            aria-label="Сумма в тенге"
            value={amount}
            onChange={(e) => { const v = e.target.value.replace('.', ',').replace(/\s/g, ''); if (/^\d{0,10}(,\d{0,2})?$/.test(v)) { setAmount(v); setError(''); } }}
            inputMode={window.matchMedia('(max-width: 767px)').matches ? 'none' : 'decimal'}
            autoFocus
            autoComplete="off"
            placeholder="0"
            style={{ width: `${Math.max(1, amount.length) * 0.62 + 0.3}em`, maxWidth: '80%' }}
            className="bg-transparent text-right outline-none placeholder:text-mut"
          />
          <span>₸</span>
        </div>

        {kind === 'transfer' ? (
          <>
            <p className="text-sm text-mut text-center">Перевод между своими счетами не считается ни расходом, ни доходом.</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Откуда">{accountSelect(accountId, setAccountId)}</Field>
              <Field label="Куда">{accountSelect(toAccountId, setToAccountId)}</Field>
            </div>
          </>
        ) : (
          <div role="group" aria-label="Категория" className="grid grid-cols-4 md:grid-cols-5 gap-y-3">
            {categories.map((c) => {
              const on = c.id === categoryId;
              return (
                <button key={c.id} type="button" aria-pressed={on} onClick={() => { setCategoryId(c.id); setTouched(true); setError(''); }} className="flex flex-col items-center gap-1 min-w-0">
                  <span className={`size-12 rounded-2xl grid place-items-center ${on ? 'bg-accent text-on-accent' : 'bg-mist'}`}><Icon name={c.icon} /></span>
                  <span className={`w-full px-0.5 text-[13px] leading-tight text-center line-clamp-2 break-words ${on ? 'font-semibold' : ''}`}>{c.name}</span>
                </button>
              );
            })}
            <button type="button" onClick={() => setNewCategory(true)} className="flex flex-col items-center gap-1">
              <span className="size-12 rounded-2xl grid place-items-center border border-line"><AddIcon /></span>
              <span className="text-[13px] leading-tight">Своя</span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          {kind !== 'transfer' && <Field label="Счёт">{accountSelect(accountId, setAccountId)}</Field>}
          <Field label="Дата"><input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className={fieldClass} /></Field>
        </div>
        <Field label={kind === 'expense' ? 'Магазин или заметка' : 'Заметка'}>
          <input value={note} maxLength={120} onChange={(e) => onNote(e.target.value)} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} className={fieldClass} />
        </Field>
        {kind === 'expense' && (
          <label className="flex items-center gap-3 min-h-11">
            <input type="checkbox" checked={refund} onChange={(e) => setRefund(e.target.checked)} className="size-5 accent-brand" />
            <span>Это возврат: деньги вернулись</span>
          </label>
        )}
      </Sheet>
      {newCategory && kind !== 'transfer' && (
        <CategorySheet kind={kind} onClose={() => setNewCategory(false)} onSaved={(id) => { setCategoryId(id); setTouched(true); }} />
      )}
    </>
  );
};

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { moveCategory, newId, removeCategory, saveCategory } from './actions';
import { amountText, byCategory, inMonth, money, parseAmount } from './calc';
import { useFinance } from './store';
import { AddIcon, Bar, Button, Field, ICONS, Icon, LinkButton, Problem, Screen, Sheet, Tabs, fieldClass } from './ui';
import type { Category, CategoryKind } from './types';

export const IconPicker: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => (
  <div>
    <span className="text-sm font-semibold">Значок</span>
    <div role="group" aria-label="Значок" className="mt-2 grid grid-cols-6 md:grid-cols-8 gap-2 justify-items-center">
      {Object.entries(ICONS).map(([k, [, label]]) => (
        <button key={k} type="button" aria-label={label} aria-pressed={k === value} onClick={() => onChange(k)} className={`size-12 rounded-2xl grid place-items-center ${k === value ? 'bg-accent text-on-accent' : 'bg-mist'}`}><Icon name={k} /></button>
      ))}
    </div>
  </div>
);

export const CategorySheet: React.FC<{ category?: Category; kind: CategoryKind; onClose: () => void; onSaved?: (id: string) => void }> = ({ category, kind, onClose, onSaved }) => {
  const { state, apply, go } = useFinance();
  const [name, setName] = useState(category?.name ?? '');
  const [icon, setIcon] = useState(category?.icon ?? 'other');
  const [limit, setLimit] = useState(category?.limit ? amountText(category.limit) : '');
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(false);
  const others = state.categories.filter((c) => c.kind === kind && c.id !== category?.id);
  const [moveTo, setMoveTo] = useState(others[0]?.id ?? '');
  const used = category ? state.operations.filter((o) => o.categoryId === category.id).length : 0;
  const subs = category ? state.subscriptions.filter((o) => o.categoryId === category.id).length : 0;

  const save = () => {
    const title = name.trim();
    if (!title) return setError('Впиши название');
    if (others.some((c) => c.name.toLowerCase() === title.toLowerCase())) return setError('Такая категория уже есть');
    const value = limit.trim() ? parseAmount(limit) : undefined;
    if (value === null) return setError('Лимит должен быть числом больше нуля. Чтобы убрать его, очисти поле');
    const id = category?.id ?? newId();
    apply((s) => saveCategory(s, { id, name: title, icon, kind, limit: value }));
    onSaved?.(id);
    onClose();
  };
  const remove = () => {
    apply((s) => removeCategory(s, category!.id, used || subs ? moveTo : undefined), `Категория «${category!.name}» удалена`);
    onClose();
  };

  if (removing && category) {
    return (
      <Sheet title={`Удалить «${category.name}»?`} onClose={() => setRemoving(false)} footer={
        <div className="flex gap-2"><Button tone="soft" className="flex-1" onClick={() => setRemoving(false)}>Оставить</Button><Button className="flex-1" onClick={remove}>{used || subs ? 'Перенести и удалить' : 'Удалить'}</Button></div>
      }>
        {used || subs ? (
          <>
            <p>В этой категории операций: {used}{subs ? `, регулярных платежей: ${subs}` : ''}. Они не пропадут, выбери, куда их перенести.</p>
            <Field label="Перенести в"><select value={moveTo} onChange={(e) => setMoveTo(e.target.value)} className={fieldClass}>{others.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          </>
        ) : <p>Операций в ней нет.</p>}
      </Sheet>
    );
  }

  return (
    <Sheet title={category ? 'Категория' : 'Новая категория'} onClose={onClose} onSubmit={save} footer={<>
      {error && <Problem>{error}</Problem>}
      <Button type="submit" tone="accent">Сохранить</Button>
    </>}>
      <Field label="Название"><input value={name} maxLength={40} autoFocus={!category} onChange={(e) => { setName(e.target.value); setError(''); }} className={fieldClass} /></Field>
      {kind === 'expense' && <Field label="Лимит на месяц, ₸" hint="Можно не указывать"><input value={limit} inputMode="decimal" onChange={(e) => { setLimit(e.target.value); setError(''); }} className={fieldClass} /></Field>}
      <IconPicker value={icon} onChange={setIcon} />
      {category && (
        <div className="flex flex-wrap items-center gap-x-4 border-t border-line pt-3">
          <button type="button" aria-label="Поднять выше" onClick={() => apply((s) => moveCategory(s, category.id, -1))} className="size-11 rounded-xl bg-mist grid place-items-center"><ChevronUp className="size-5" /></button>
          <button type="button" aria-label="Опустить ниже" onClick={() => apply((s) => moveCategory(s, category.id, 1))} className="size-11 rounded-xl bg-mist grid place-items-center"><ChevronDown className="size-5" /></button>
          {used > 0 && <LinkButton onClick={() => { onClose(); go({ name: 'operations', filter: { categoryId: category.id } }); }}>Операции: {used}</LinkButton>}
          {others.length > 0 && <LinkButton className="ml-auto flex items-center gap-1.5" onClick={() => setRemoving(true)}><Trash2 className="size-4.5" aria-hidden />Удалить</LinkButton>}
        </div>
      )}
    </Sheet>
  );
};

export const Categories: React.FC = () => {
  const { state, month } = useFinance();
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [open, setOpen] = useState<Category | 'new' | null>(null);
  const spent = byCategory(inMonth(state.operations, month));
  const list = state.categories.filter((c) => c.kind === kind);
  const over = list.filter((c) => c.limit && (spent.get(c.id) ?? 0) > c.limit);

  return (
    <Screen title="Категории">
      <Tabs label="Вид категорий" value={kind} options={[['expense', 'Расходы'], ['income', 'Доходы']]} onChange={setKind} />
      {over.length > 0 && <p className="mt-4 font-semibold text-accent-text">{over.map((c) => `${c.name}: лимит превышен на ${money((spent.get(c.id) ?? 0) - c.limit!)}`).join('. ')}.</p>}
      <ul className="mt-4 border-b border-line">
        {list.map((c) => {
          const v = spent.get(c.id) ?? 0;
          const bad = Boolean(c.limit && v > c.limit);
          return (
            <li key={c.id} className="border-t border-line">
              <button type="button" onClick={() => setOpen(c)} className="w-full min-h-17 py-2.5 flex items-center gap-3.5 text-left">
                <Icon name={c.icon} />
                <span className="flex-1 min-w-0 flex flex-col gap-1.5">
                  <span className="flex justify-between gap-3"><span className="truncate">{c.name}</span>{kind === 'expense' && <strong className={`font-semibold whitespace-nowrap ${bad ? 'text-accent-text' : ''}`}>{money(v)}</strong>}</span>
                  {c.limit ? <Bar value={v / c.limit} accent={bad} /> : null}
                  {kind === 'expense' && <span className="text-[13px] text-mut">{c.limit ? `лимит ${money(c.limit)}` : 'без лимита'}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <Button className="w-full mt-5" onClick={() => setOpen('new')}><AddIcon />Добавить категорию</Button>
      {open && <CategorySheet key={open === 'new' ? 'new' : open.id} category={open === 'new' ? undefined : open} kind={kind} onClose={() => setOpen(null)} />}
    </Screen>
  );
};

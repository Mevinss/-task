import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { amountText, balance, byCategory, byNewest, comparison, dateLabel, daysLeft, inMonth, insights, MIN_FOR_INSIGHTS, money, monthOf, needsCheck, parseAmount, shiftMonth, spentBy, totalIncome, totalSpent, type Insight } from './calc';
import { withDemo, withoutDemo } from './defaults';
import { plural } from '../day/moods';
import { Mountains } from './Mountains';
import { OperationRow } from './Operations';
import { useFinance } from './store';
import { AddIcon, Bar, Button, Field, Icon, LinkButton, Problem, Screen, Sheet, fieldClass } from './ui';

const NAMES = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const OF = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export const monthTitle = (m: string, year = false) => NAMES[Number(m.slice(5)) - 1] + (year ? ` ${m.slice(0, 4)}` : '');

const LimitSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { state, apply } = useFinance();
  const [v, setV] = useState(state.monthLimit ? amountText(state.monthLimit) : '');
  const [error, setError] = useState('');
  const save = () => {
    const value = v.trim() ? parseAmount(v) : undefined;
    if (value === null) return setError('Впиши число больше нуля или очисти поле');
    apply((s) => ({ ...s, monthLimit: value }));
    onClose();
  };
  return (
    <Sheet title="Лимит на месяц" onClose={onClose} onSubmit={save} footer={<>{error && <Problem>{error}</Problem>}<Button type="submit" tone="accent">Сохранить</Button></>}>
      <Field label="Сколько можно потратить за месяц, ₸" hint="Действует на каждый месяц. Чтобы убрать, очисти поле"><input autoFocus inputMode="decimal" value={v} onChange={(e) => { setV(e.target.value); setError(''); }} className={fieldClass} /></Field>
    </Sheet>
  );
};

const InsightRow: React.FC<{ i: Insight }> = ({ i }) => {
  const { go } = useFinance();
  return (
    <li className="border-t border-line">
      <button type="button" onClick={() => go(i.filter === 'subscriptions' ? { name: 'subscriptions' } : { name: 'operations', filter: i.filter })} className="w-full min-h-18 py-3 flex items-center gap-3.5 text-left">
        <Icon name={i.icon} />
        <span className="flex-1 min-w-0"><strong className="block font-semibold leading-snug">{i.title}</strong><span className="block text-sm text-mut">{i.text}</span></span>
        <ChevronRight className="size-5 text-mut shrink-0" aria-hidden />
      </button>
    </li>
  );
};

export const Insights: React.FC = () => {
  const { state, month, today } = useFinance();
  const c = comparison(state.operations, month, today);
  const list = insights(state, month, today);
  const left = daysLeft(month, today);
  const rest = state.monthLimit ? state.monthLimit - totalSpent(inMonth(state.operations, month)) : null;
  return (
    <Screen title={`Главное: ${monthTitle(month).toLowerCase()}`}>
      {c.hasPrev && list.length > 0 && (
        <p className="mb-5 text-xl leading-snug font-medium">
          {c.diff === 0 ? 'Потрачено столько же, сколько' : `Потрачено на ${money(Math.abs(c.diff))} ${c.diff > 0 ? 'больше' : 'меньше'}, чем`} {c.partial ? `к этому же дню прошлого месяца` : 'в прошлом месяце'}.
        </p>
      )}
      {list.length ? <ul className="border-b border-line">{list.map((i) => <InsightRow key={i.id} i={i} />)}</ul> : <p className="text-mut">Пока мало данных. Выводы появятся, когда в месяце будет хотя бы {MIN_FOR_INSIGHTS} трат.</p>}
      {rest !== null && rest > 0 && left > 0 && (
        <div className="mt-6 p-4 rounded-2xl bg-mist flex items-center justify-between gap-4"><span className="text-[15px]">Чтобы уложиться в лимит, с сегодняшнего дня</span><strong className="text-xl font-semibold whitespace-nowrap">{money(Math.floor(rest / left / 100) * 100)} в день</strong></div>
      )}
    </Screen>
  );
};

export const Overview: React.FC = () => {
  const { state, apply, today, month, setMonth, go, openOperation, problem } = useFinance();
  const [limitOpen, setLimitOpen] = useState(false);
  const ops = inMonth(state.operations, month);
  const spent = totalSpent(ops);
  const income = totalIncome(ops);
  const limit = state.monthLimit;
  const rest = limit ? limit - spent : null;
  const sums = byCategory(ops);
  const cats = state.categories.filter((c) => (sums.get(c.id) ?? 0) > 0).sort((a, b) => sums.get(b.id)! - sums.get(a.id)!);
  const top = cats[0] ? sums.get(cats[0].id)! : 1;
  const facts = insights(state, month, today);
  const recent = ops.filter((o) => spentBy(o) || o.kind === 'income').sort(byNewest).slice(0, 5);
  const due = state.subscriptions.filter((s) => s.nextDate <= today).length;
  const next = [...state.subscriptions].sort((a, b) => a.nextDate.localeCompare(b.nextDate))[0];
  const current = monthOf(today);
  const of = OF[Number(month.slice(5)) - 1];
  const empty = !state.operations.length;
  const unclear = state.operations.filter(needsCheck).length;
  const h2 = 'text-lg font-semibold';

  return (
    <div>
      <section className="relative h-[440px] md:h-[450px]">
        <Mountains operations={state.operations} month={month} monthName={monthTitle(month)} prevName={monthTitle(shiftMonth(month, -1)).toLowerCase()} onDay={(day) => go({ name: 'operations', filter: { day } })} />
        <div className="relative pointer-events-none px-5 md:px-10 pt-[max(1rem,env(safe-area-inset-top))] md:pt-6">
          <div className="flex items-center gap-1 -ml-3 pointer-events-auto w-fit">
            <button type="button" aria-label="Предыдущий месяц" onClick={() => setMonth(shiftMonth(month, -1))} className="size-11 grid place-items-center"><ChevronLeft className="size-6" /></button>
            <h1 className="text-lg font-semibold">{monthTitle(month, month.slice(0, 4) !== today.slice(0, 4))}</h1>
            <button type="button" aria-label="Следующий месяц" disabled={month >= current} onClick={() => setMonth(shiftMonth(month, 1))} className="size-11 grid place-items-center disabled:opacity-30"><ChevronRight className="size-6" /></button>
          </div>
          <p className="mt-1">{rest === null ? `Потрачено за ${monthTitle(month).toLowerCase()}` : rest < 0 ? 'Лимит превышен на' : month === current ? `Осталось до конца ${of}` : 'Осталось от лимита'}</p>
          <div className="text-[44px] md:text-6xl leading-tight font-medium tracking-tight whitespace-nowrap">{money(rest === null ? spent : Math.abs(rest))}</div>
          <button type="button" onClick={() => setLimitOpen(true)} className="min-h-11 pointer-events-auto text-left underline underline-offset-4 decoration-1">{limit ? `Потрачено ${money(spent)} из ${money(limit)}` : 'Задать лимит на месяц'}</button>
        </div>
      </section>

      <div className="px-5 md:px-10 pt-6 pb-10">
        {problem && <div className="mb-5"><Problem>{problem}</Problem></div>}
        {unclear > 0 && (
          <button type="button" onClick={() => go({ name: 'operations', filter: { check: true } })} className="mb-6 w-full p-4 rounded-2xl bg-mist flex items-center gap-3.5 text-left">
            <Icon name="phone" />
            <span className="flex-1 min-w-0"><strong className="block font-semibold">Нужно уточнить {plural(unclear, 'оплату', 'оплаты', 'оплат')}</strong><span className="block text-sm text-mut">с iPhone не пришла сумма или непонятна категория</span></span>
            <ChevronRight className="size-5 text-mut" aria-hidden />
          </button>
        )}
        {state.demo && (
          <div className="mb-6 p-4 rounded-2xl bg-mist flex flex-wrap items-center justify-between gap-3"><span>Сейчас показан пример: суммы придуманы.</span><Button onClick={() => apply(withoutDemo)}>Удалить пример</Button></div>
        )}
        {empty ? (
          <div className="max-w-md mx-auto py-6 flex flex-col items-center gap-4 text-center">
            <h2 className="text-xl font-semibold">Запиши первую трату</h2>
            <p className="text-mut">Каждый день с тратами станет вершиной: чем больше потрачено, тем она выше.</p>
            <Button tone="accent" className="w-full" onClick={() => openOperation()}><AddIcon />Добавить трату</Button>
            <Button tone="soft" className="w-full" onClick={() => apply((s) => withDemo(s, new Date()))}>Посмотреть на примере</Button>
            <LinkButton onClick={() => go({ name: 'statement' })}>Загрузить выписку из банка</LinkButton>
            <LinkButton onClick={() => go({ name: 'applePay' })}>Подключить оплаты с iPhone</LinkButton>
            <LinkButton onClick={() => go({ name: 'savings' })}>Вписать накопления</LinkButton>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-9 lg:grid-cols-2 xl:grid-cols-3 lg:gap-x-11 items-start">
            <section>
              <div className="flex items-center justify-between min-h-11"><h2 className={h2}>Категории</h2><LinkButton onClick={() => go({ name: 'categories' })}>Все {state.categories.filter((c) => c.kind === 'expense').length}</LinkButton></div>
              {!cats.length && <p className="border-t border-line py-4 text-mut">В этом месяце трат нет.</p>}
              <ul>
                {cats.slice(0, 7).map((c, i) => {
                  const v = sums.get(c.id)!;
                  const over = Boolean(c.limit && v > c.limit);
                  return (
                    <li key={c.id} className="border-t border-line">
                      <button type="button" onClick={() => go({ name: 'operations', filter: { month, categoryId: c.id } })} className="w-full min-h-15 py-2.5 flex items-center gap-3.5 text-left">
                        <Icon name={c.icon} />
                        <span className="flex-1 min-w-0 flex flex-col gap-1.5">
                          <span className="flex justify-between gap-3"><span className="truncate">{c.name}</span><strong className="font-semibold whitespace-nowrap">{money(v)}</strong></span>
                          <Bar value={v / top} accent={i === 0} />
                          {over && <span className="text-[13px] font-semibold text-accent-text">лимит превышен на {money(v - c.limit!)}</span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section>
              <div className="flex items-center justify-between min-h-11"><h2 className={h2}>Главное за месяц</h2>{facts.length > 0 && <LinkButton onClick={() => go({ name: 'insights' })}>Подробнее</LinkButton>}</div>
              {facts.length ? <ul className="border-b border-line">{facts.slice(0, 3).map((i) => <InsightRow key={i.id} i={i} />)}</ul> : <p className="border-t border-line py-4 text-mut">Выводы появятся, когда в месяце будет хотя бы {MIN_FOR_INSIGHTS} трат.</p>}
              <button type="button" onClick={() => go({ name: 'chat' })} className="mt-4 w-full p-4 rounded-2xl bg-mist flex items-center gap-3.5 text-left">
                <Icon name="chat" />
                <span className="flex-1 min-w-0"><strong className="block font-semibold">Спросить о финансах</strong><span className="block text-sm text-mut">ИИ ответит по твоим записям</span></span>
                <ChevronRight className="size-5 text-mut" aria-hidden />
              </button>
              <button type="button" onClick={() => go({ name: 'subscriptions' })} className="mt-3 w-full p-4 rounded-2xl bg-mist flex items-center gap-3.5 text-left">
                <Icon name="subs" />
                <span className="flex-1 min-w-0"><strong className="block font-semibold">Регулярные платежи</strong><span className={`block text-sm ${due ? 'font-semibold text-accent-text' : 'text-mut'}`}>{due ? `пора оплатить: ${due}` : next ? `${next.name}, ${dateLabel(next.nextDate)}, ${money(next.amount)}` : 'подписки, связь, аренда'}</span></span>
                <ChevronRight className="size-5 text-mut" aria-hidden />
              </button>
              <button type="button" onClick={() => go({ name: 'statement' })} className="mt-3 w-full p-4 rounded-2xl bg-mist flex items-center gap-3.5 text-left">
                <Icon name="card" />
                <span className="flex-1 min-w-0"><strong className="block font-semibold">Выписка из банка</strong><span className="block text-sm text-mut">добавить траты сразу за весь период</span></span>
                <ChevronRight className="size-5 text-mut" aria-hidden />
              </button>
              <button type="button" onClick={() => go({ name: 'applePay' })} className="mt-3 w-full p-4 rounded-2xl bg-mist flex items-center gap-3.5 text-left">
                <Icon name="phone" />
                <span className="flex-1 min-w-0"><strong className="block font-semibold">Оплаты с iPhone</strong><span className="block text-sm text-mut">запишутся сами после Apple Pay</span></span>
                <ChevronRight className="size-5 text-mut" aria-hidden />
              </button>
            </section>

            <section>
              <div className="flex items-center justify-between min-h-11"><h2 className={h2}>Последние операции</h2><LinkButton onClick={() => go({ name: 'operations', filter: { month } })}>Все</LinkButton></div>
              {recent.length ? <ul className="border-b border-line">{recent.map((o) => <OperationRow key={o.id} op={o} withDate />)}</ul> : <p className="border-t border-line py-4 text-mut">В этом месяце операций нет.</p>}
              <button type="button" onClick={() => go({ name: 'savings' })} className="mt-4 w-full p-4 rounded-2xl bg-mist text-left">
                <span className="flex items-center justify-between"><strong className="font-semibold">Накопления</strong><ChevronRight className="size-5 text-mut" aria-hidden /></span>
                <span className="mt-2 grid grid-cols-2 gap-3">{state.accounts.filter((a) => a.savings).map((a) => <span key={a.id} className="min-w-0"><span className="block truncate text-sm text-mut">{a.name}</span><span className="block text-lg font-semibold">{money(balance(state.operations, a.id))}</span></span>)}</span>
              </button>
              {income > 0 && <p className="mt-4 text-[15px] text-mut">Доходы за месяц: {money(income)}</p>}
            </section>
          </div>
        )}
      </div>
      {limitOpen && <LimitSheet onClose={() => setLimitOpen(false)} />}
    </div>
  );
};

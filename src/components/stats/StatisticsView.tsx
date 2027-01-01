import { expand } from '../../day/repeat';
import React, { useMemo, useState } from 'react';
import { usePlanner } from '../../context/PlannerContext';
import { MoodIcon } from '../../day/MoodIcon';
import { daysText, moodName, plural } from '../../day/moods';
import { dateLabel, money, monthOf } from '../../finance/calc';
import { monthTitle } from '../../finance/Overview';
import { useFinance } from '../../finance/store';
import { Bar, Button, LinkButton, Tabs } from '../../finance/ui';
import { samples } from '../../sync/records';
import type { ActiveScreen } from '../../types';
import { ownRecords, statistics, type Column, type Span } from './stats';

const SPANS: ['7' | '30' | '365', string][] = [['7', '7 дней'], ['30', '30 дней'], ['365', 'Год']];
const percent = (done: number, all: number) => Math.round((done / all) * 100);

const columnName = (key: string) => (key.length === 7 ? monthTitle(key, true) : dateLabel(key));
const columnText = (c: Column) => [
  c.tasks && plural(c.tasks, 'сделанное дело', 'сделанных дела', 'сделанных дел'),
  c.habits && plural(c.habits, 'отметка привычки', 'отметки привычек', 'отметок привычек'),
  c.diary && plural(c.diary, 'запись в дневнике', 'записи в дневнике', 'записей в дневнике'),
  c.moods && plural(c.moods, 'отметка настроения', 'отметки настроения', 'отметок настроения'),
  c.operations && plural(c.operations, 'операция', 'операции', 'операций'),
].filter(Boolean).join(', ') || 'записей нет';

const Columns: React.FC<{ list: Column[] }> = ({ list }) => {
  const [picked, setPicked] = useState('');
  const shown = list.find((c) => c.key === picked) ?? list[list.length - 1];
  const max = Math.max(1, ...list.map((c) => c.total));
  return (
    <div>
      <p role="status" className="min-h-12 text-[15px]"><strong className="font-semibold">{columnName(shown.key)}:</strong> {columnText(shown)}</p>
      <div className="mt-2 h-40 flex items-stretch border-b border-line">
        {list.map((c) => (
          <button key={c.key} type="button" aria-pressed={c === shown} aria-label={`${columnName(c.key)}: ${columnText(c)}`} onClick={() => setPicked(c.key)} onMouseEnter={() => setPicked(c.key)} onFocus={() => setPicked(c.key)} className="flex-1 min-w-0 px-px flex items-end justify-center">
            <span className={`w-full max-w-6 rounded-t-[4px] ${c === shown ? 'bg-accent' : 'bg-brand'}`} style={{ height: c.total ? `${Math.max(3, (c.total / max) * 100)}%` : c === shown ? 3 : 0 }} />
          </button>
        ))}
      </div>
      <div className="pt-2 flex justify-between text-sm text-mut" aria-hidden><span>{columnName(list[0].key)}</span><span>{list[0].key.length === 7 ? 'этот месяц' : 'сегодня'}</span></div>
    </div>
  );
};

const Figure: React.FC<{ title: string; value: string; note: string; onClick: () => void }> = ({ title, value, note, onClick }) => (
  <li className="border-t border-line">
    <button type="button" onClick={onClick} className="w-full h-full py-4 text-left flex flex-col justify-start">
      <span className="text-[15px] text-mut">{title}</span>
      <strong className="text-2xl md:text-[28px] leading-tight font-semibold tracking-tight">{value}</strong>
      <span className="mt-1 text-sm text-mut">{note}</span>
    </button>
  </li>
);

export const StatisticsView: React.FC = () => {
  const { tasks, habits, habitLogs, diaryEntries, contacts, notes, holidays, setActiveScreen } = usePlanner();
  const { state, today } = useFinance();
  const [tab, setTab] = useState<'7' | '30' | '365'>('30');
  const span = Number(tab) as Span;

  const own = useMemo(
    () => ownRecords({ tasks, habits, habitLogs, diaryEntries, operations: state.operations }, samples({ tasks, habitLogs, diaryEntries, contacts, notes, holidays }, new Date())),
    [tasks, habits, habitLogs, diaryEntries, contacts, notes, holidays, state.operations],
  );
  const s = useMemo(() => statistics({ ...own, tasks: expand(own.tasks, today) }, today, span), [own, today, span]);
  const open = (screen: ActiveScreen) => () => setActiveScreen(screen);

  const share = s.tasks.all ? percent(s.tasks.done, s.tasks.all) : 0;
  const before = s.tasks.before && percent(s.tasks.before.done, s.tasks.before.all);
  const spentDiff = s.money.before === null ? 0 : s.money.spent - s.money.before;
  const h3 = 'text-lg font-semibold';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-6xl mx-auto px-5 md:px-10 pt-5 md:pt-7 pb-10 flex flex-col gap-8">
        <div className="w-full max-w-md"><Tabs label="За какое время" value={tab} options={SPANS} onChange={setTab} /></div>

        {s.empty ? (
          <div className="w-full max-w-md mx-auto py-8 flex flex-col items-center gap-4 text-center">
            <h3 className="text-xl font-semibold">Здесь пока нечего считать</h3>
            <p className="text-mut">Отметь настроение, выполни дело или запиши трату, и появятся первые числа. Примеры, с которыми открылось приложение, не считаются.</p>
            <Button tone="accent" className="w-full" onClick={open('today')}>Перейти к сегодняшнему дню</Button>
          </div>
        ) : (
          <>
            <ul className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 border-b border-line">
              <Figure title="Дела" onClick={open('calendar')} value={s.tasks.all ? `${s.tasks.done} из ${s.tasks.all}` : 'Нет'}
                note={!s.tasks.all ? 'с датой за это время' : before === null ? `сделано ${share}%` : `сделано ${share}%, до этого ${before}%`} />
              <Figure title="Привычки" onClick={open('goals')} value={s.habitShare === null ? 'Нет отметок' : `${Math.round(s.habitShare * 100)}%`}
                note={s.habitShare === null ? 'отметь первую, и пойдёт счёт' : 'от того, что планировалось'} />
              <Figure title="Дневник" onClick={open('diary')} value={s.diary.days ? daysText(s.diary.days) : 'Нет записей'}
                note={s.diary.best ? `подряд сейчас ${s.diary.now}, рекорд ${s.diary.best}` : 'серия начнётся с первой записи'} />
              <Figure title="Потрачено" onClick={open('finance')} value={s.money.any ? money(s.money.spent) : 'Нет трат'}
                note={!s.money.any ? 'за это время' : s.money.before === null ? 'сравнить пока не с чем' : spentDiff === 0 ? 'столько же, сколько до этого' : `на ${money(Math.abs(spentDiff))} ${spentDiff > 0 ? 'больше' : 'меньше'}, чем до этого`} />
            </ul>

            <section>
              <h3 className={`${h3} pb-1`}>{span === 365 ? 'Записи по месяцам' : 'Записи по дням'}</h3>
              <Columns key={`${tab}${monthOf(today)}`} list={s.columns} />
            </section>

            <div className="grid gap-9 lg:grid-cols-2 lg:gap-x-12 items-start">
              <section>
                <div className="flex items-center justify-between min-h-11"><h3 className={h3}>Привычки</h3><LinkButton onClick={open('goals')}>Отметить</LinkButton></div>
                {!s.habits.length && <p className="border-t border-line py-4 text-mut">Ни одна привычка ещё не отмечена.</p>}
                <ul>
                  {s.habits.map(({ habit, done, planned, streak }) => (
                    <li key={habit.id} className="border-t border-line py-3 flex flex-col gap-1.5">
                      <span className="flex justify-between gap-3"><span className="min-w-0 break-words">{habit.title}</span><strong className="font-semibold whitespace-nowrap">{done} из {planned}</strong></span>
                      <Bar value={done / planned} />
                      {streak !== null && streak > 1 && <span className="text-sm text-mut">{daysText(streak)} подряд</span>}
                    </li>
                  ))}
                </ul>
                {s.habits.length > 0 && <p className="border-t border-line pt-3 text-sm text-mut">Счёт идёт с первой отметки привычки.</p>}
              </section>

              <section>
                <div className="flex items-center justify-between min-h-11"><h3 className={h3}>Настроение</h3><LinkButton onClick={open('mood')}>По дням</LinkButton></div>
                {!s.moods.length && <p className="border-t border-line py-4 text-mut">За это время настроение не отмечено.</p>}
                <ul className={s.moods.length ? 'border-t border-line pt-1' : ''}>
                  {s.moods.map(({ mood, days }) => (
                    <li key={mood} className="min-h-12 flex items-center gap-3"><MoodIcon mood={mood} className="size-7" /><span className="w-30">{moodName(mood)}</span><span className="flex-1"><Bar value={days / s.moods[0].days} /></span><span className="w-18 text-right text-mut">{daysText(days)}</span></li>
                  ))}
                </ul>
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

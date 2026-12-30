import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { getDay, parseISO } from 'date-fns';
import { usePlanner } from '../context/PlannerContext';
import { dateLabel, daysIn, monthOf, shiftMonth } from '../finance/calc';
import { monthTitle } from '../finance/Overview';
import { useFinance } from '../finance/store';
import { Bar } from '../finance/ui';
import type { DiaryEntry } from '../types';
import { MoodIcon } from './MoodIcon';
import { MoodPicker } from './MoodPicker';
import { MOODS, airMatch, daysText, moodName, monthMoods } from './moods';

const WEEK = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export const MoodView: React.FC = () => {
  const { diaryEntries } = usePlanner();
  const { today } = useFinance();
  const [month, setMonth] = useState(monthOf(today));
  const [day, setDay] = useState(today);
  const byDate = new Map<string, DiaryEntry>(diaryEntries.map((e) => [e.date, e]));
  const top = monthMoods(diaryEntries, month);
  const match = airMatch(diaryEntries, month);
  const current = monthOf(today);
  const move = (by: number) => { const m = shiftMonth(month, by); setMonth(m); setDay(m === current ? today : `${m}-${daysIn(m)}`); };
  const blanks = (getDay(parseISO(`${month}-01`)) + 6) % 7;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-6xl mx-auto px-5 md:px-10 pt-[max(1rem,env(safe-area-inset-top))] md:pt-7 pb-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12 items-start">
        <section>
          <header className="flex items-center justify-between pb-3">
            <button type="button" aria-label="Предыдущий месяц" onClick={() => move(-1)} className="size-11 -ml-3 grid place-items-center"><ChevronLeft className="size-6" /></button>
            <h1 className="text-xl font-semibold">{monthTitle(month, month.slice(0, 4) !== today.slice(0, 4))}</h1>
            <button type="button" aria-label="Следующий месяц" disabled={month >= current} onClick={() => move(1)} className="size-11 -mr-3 grid place-items-center disabled:opacity-30"><ChevronRight className="size-6" /></button>
          </header>
          <div className="grid grid-cols-7 gap-y-1.5 text-center">
            {WEEK.map((w) => <span key={w} className="pb-1 text-sm text-mut">{w}</span>)}
            {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
            {Array.from({ length: daysIn(month) }, (_, i) => {
              const date = `${month}-${String(i + 1).padStart(2, '0')}`;
              const mood = byDate.get(date)?.mood;
              const future = date > today;
              return (
                <button key={date} type="button" disabled={future} aria-pressed={date === day} aria-label={`${dateLabel(date)}, ${mood ? moodName(mood).toLowerCase() : 'не отмечено'}`} onClick={() => setDay(date)} className="min-h-15 flex flex-col items-center gap-1 rounded-xl">
                  <span className={`rounded-full p-0.5 ring-2 ${date === day ? 'ring-accent' : 'ring-transparent'}`}>
                    {mood ? <MoodIcon mood={mood} className="size-10 lg:size-13" /> : <span className={`size-10 lg:size-13 rounded-full grid place-items-center ${date === today ? 'bg-accent text-on-accent' : future ? 'border border-line' : 'bg-mist'}`}>{date === today && <Plus className="size-5" aria-hidden />}</span>}
                  </span>
                  <span className={`text-[13px] leading-none ${date === today ? 'font-semibold text-accent-text' : 'text-mut'}`}>{i + 1}</span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="flex flex-col gap-8">
          <section className="-mx-5 md:mx-0 px-3 py-5 md:rounded-3xl bg-mist">
            <h2 className="px-2 pb-4 text-lg font-semibold">{day === today ? 'Какая погода внутри?' : `Какой была погода внутри ${dateLabel(day)}?`}</h2>
            <div className="px-2"><MoodPicker date={day} today={today} details /></div>
          </section>
          <section>
            <h2 className="pb-2 text-lg font-semibold">Каким был месяц</h2>
            {!top.length && <p className="text-mut">Отмечай дни, и здесь появится, каких настроений больше.</p>}
            <ul>
              {top.map(({ mood, days }, i) => (
                <li key={mood} className="min-h-12 flex items-center gap-3"><MoodIcon mood={mood} className="size-7" /><span className="w-30">{moodName(mood)}</span><span className="flex-1"><Bar value={days / top[0].days} accent={i === 0} /></span><span className="w-16 text-right text-mut">{daysText(days)}</span></li>
              ))}
            </ul>
            {match && <p className="mt-3 pt-3 border-t border-line">{match.bad} из {match.days} дней {MOODS.find(([m]) => m === match.mood)![2]} совпали с грязным воздухом. Это совпадение, а не причина.</p>}
          </section>
        </div>
      </div>
    </div>
  );
};

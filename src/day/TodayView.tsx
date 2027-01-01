import { tasksOn } from './repeat';
import React, { useState } from 'react';
import { CloudSun, MapPin, Plus, RefreshCw } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ru } from 'date-fns/locale';
import { usePlanner } from '../context/PlannerContext';
import { useFinance } from '../finance/store';
import { Button, LinkButton, Problem } from '../finance/ui';
import { EventSheet, timeText } from '../google/EventSheet';
import { byTime, type GoogleEvent } from '../google/events';
import { useGoogle } from '../google/store';
import type { Task } from '../types';
import { AirCard } from './AirCard';
import { MetricsSheet } from './MetricsSheet';
import { MoodIcon } from './MoodIcon';
import { MoodPicker } from './MoodPicker';
import { moodName } from './moods';
import { PlaceSheet } from './PlaceSheet';
import { Sky } from './Sky';
import { useWeather } from './useWeather';
import { DEFAULT_METRICS, FRESH, METRICS, degrees, metric, sky } from './weather';

const h2 = 'text-lg font-semibold';

const MoodToday: React.FC = () => {
  const { diaryEntries, setActiveScreen } = usePlanner();
  const { today } = useFinance();
  const [open, setOpen] = useState(false);
  const mood = diaryEntries.find((e) => e.date === today)?.mood;
  return (
    <section className="rounded-3xl bg-mist px-4 py-4">
      <div className="flex items-center gap-3">
        {mood ? <MoodIcon mood={mood} className="size-11" /> : <span className="size-11 rounded-full border-2 border-brand text-brand grid place-items-center shrink-0"><Plus className="size-5" aria-hidden /></span>}
        <div className="flex-1 min-w-0"><h2 className="font-semibold">{mood ? moodName(mood) : 'Как ты сегодня?'}</h2><p className="text-sm text-mut">{mood ? 'Отмечено на сегодня' : 'День ещё не отмечен'}</p></div>
        {mood ? <LinkButton onClick={() => setActiveScreen('mood')}>Подробнее</LinkButton> : <Button tone="accent" className="px-4" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Скрыть' : 'Отметить'}</Button>}
      </div>
      {open && !mood && <div className="pt-4"><MoodPicker date={today} today={today} /></div>}
    </section>
  );
};

const TodayTasks: React.FC<{ onEditTask: (t: Task) => void; onAdd: () => void }> = ({ onEditTask, onAdd }) => {
  const { tasks } = usePlanner();
  const { today } = useFinance();
  const google = useGoogle();
  const [event, setEvent] = useState<GoogleEvent | null>(null);
  const events = google.on(today);
  const whole = events.filter((e) => !e.start);
  // Дела без времени идут в конце, события на весь день показаны отдельной строкой сверху.
  const list = [...events.filter((e) => e.start).map((e) => ({ start: e.start, title: e.title, event: e, task: null })), ...tasksOn(tasks, today).map((t) => ({ start: t.startTime ?? '99', title: t.title, event: null, task: t }))].sort(byTime);
  const row = 'flex-1 min-w-0 min-h-12 px-4 py-2.5 rounded-2xl text-left';
  const eventButton = (e: GoogleEvent) => <button type="button" onClick={() => setEvent(e)} className={`${row} border border-accent bg-accent/15`}><span className="block font-semibold">{e.title}</span><span className="block text-[13px] text-mut">{timeText(e)}, Google Календарь</span></button>;
  return (
    <section>
      <div className="flex items-center justify-between min-h-11"><h2 className={h2}>Дела на сегодня</h2><LinkButton onClick={onAdd}>Добавить</LinkButton></div>
      {!list.length && !whole.length && <p className="border-t border-line pt-3 text-mut">На сегодня дел нет.</p>}
      <ul className="flex flex-col gap-2">
        {whole.map((e) => <li key={e.id} className="flex gap-3"><span className="w-12" />{eventButton(e)}</li>)}
        {list.map(({ event: e, task: t }) => e ? (
          <li key={e.id} className="flex gap-3"><span className="w-12 pt-3.5 text-[15px] text-mut">{e.start}</span>{eventButton(e)}</li>
        ) : (
          <li key={t.id} className="flex gap-3"><span className="w-12 pt-3.5 text-[15px] text-mut">{t.startTime ?? ''}</span><button type="button" onClick={() => onEditTask(t)} className={`${row} bg-mist ${t.status === 'done' ? 'text-mut line-through' : 'font-semibold'}`}>{t.title}{t.status === 'done' && <span className="sr-only">, сделано</span>}</button></li>
        ))}
      </ul>
      {event && <EventSheet event={event} onClose={() => setEvent(null)} />}
    </section>
  );
};

export const TodayView: React.FC<{ onEditTask: (t: Task) => void; onAddTask: (date: string) => void }> = ({ onEditTask, onAddTask }) => {
  const { settings } = usePlanner();
  const { today } = useFinance();
  const { place, weather: w, state, refresh } = useWeather();
  const [sheet, setSheet] = useState<'place' | 'metrics' | null>(null);
  const old = w && Date.now() - w.at > FRESH * 2;
  const metrics = (settings.metrics ?? DEFAULT_METRICS).filter((m) => METRICS[m]);
  const date = format(parseISO(today), 'EEEE, d MMMM', { locale: ru });
  const loadedAt = w && format(w.at, w.date === today ? 'HH:mm' : 'd MMMM, HH:mm', { locale: ru });

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <section className={`relative text-white ${place ? 'h-[370px] md:h-[340px]' : 'h-[250px] md:h-[280px]'}`}>
        <Sky weather={w} />
        <div className="relative px-5 md:px-10 pt-[max(1rem,env(safe-area-inset-top))] md:pt-6">
          <div className="flex items-center justify-between gap-3">
            <h1 className="font-semibold first-letter:uppercase">{date}</h1>
            {place && <button type="button" onClick={() => setSheet('place')} aria-label={`Место: ${place[0]}. Изменить`} className="min-h-11 min-w-0 flex items-center gap-1.5 font-semibold"><MapPin className="size-4.5 shrink-0" aria-hidden /><span className="truncate">{place[0]}</span></button>}
          </div>
          {w && (
            <>
              <p className="text-[84px] leading-none font-medium tracking-tighter">{degrees(w.temp)}</p>
              <p className="pt-2 font-medium">{sky(w.code).text}, ощущается как {degrees(w.feels)}</p>
              <p className="text-[15px]">Днём до {degrees(w.max)}, минимум {degrees(w.min)}</p>
            </>
          )}
          {place && !w && state === 'loading' && <p role="status" className="pt-6 text-xl">Загружаю погоду…</p>}
          {!place && <p className="pt-3 text-2xl font-medium leading-snug max-w-sm">Здесь будет погода и воздух там, где ты сейчас</p>}
        </div>
      </section>

      <div className="relative -mt-7 rounded-t-3xl bg-page">
        <div className="max-w-6xl mx-auto px-5 md:px-10 pt-6 pb-10 grid gap-9 lg:grid-cols-2 lg:gap-x-14 items-start">
          <div className="flex flex-col gap-8">
            <MoodToday />
            {!place && (
              <section className="flex flex-col gap-3">
                <h2 className={`${h2} flex items-center gap-2.5`}><CloudSun className="size-6" strokeWidth={1.7} aria-hidden />Погода и воздух</h2>
                <p className="text-mut">Покажу температуру, загрязнение воздуха и совет на день.</p>
                <Button onClick={() => setSheet('place')}><MapPin className="size-5" aria-hidden />Выбрать место</Button>
              </section>
            )}
            {place && state === 'error' && <div className="flex items-center justify-between gap-3"><Problem>{w ? `Обновить не получилось. Показаны данные за ${loadedAt}.` : 'Погода не загрузилась. Проверь интернет.'}</Problem><Button tone="soft" onClick={() => refresh(true)}>Повторить</Button></div>}
            {place && w && state !== 'error' && old && <p className="text-[15px] text-mut">Данные за {loadedAt}, обновляю.</p>}
            {place && w && <AirCard air={w.air} />}
          </div>
          <div className="flex flex-col gap-8">
            {place && w && (
              <section>
                <div className="flex items-center justify-between min-h-11"><h2 className={h2}>Важно для тебя</h2><LinkButton onClick={() => setSheet('metrics')}>Настроить</LinkButton></div>
                {!metrics.length && <p className="border-t border-line pt-3 text-mut">Выбери показатели, за которыми хочешь следить.</p>}
                <dl className="grid grid-cols-2 gap-x-5">
                  {metrics.map((id) => { const m = metric(id, w, place, settings.allergens ?? []); return <div key={id} className="border-t border-line py-3 min-w-0"><dt className="text-sm text-mut">{METRICS[id]}</dt><dd><span className="block text-xl font-semibold">{m.value}</span><span className="block text-[13px] text-mut">{m.note}</span></dd></div>; })}
                </dl>
              </section>
            )}
            <TodayTasks onEditTask={onEditTask} onAdd={() => onAddTask(today)} />
          </div>
          {place && w && (
            <footer className="lg:col-span-2 pt-4 border-t border-line flex items-start gap-2 text-[13px] text-mut">
              <p className="flex-1">Обновлено: {loadedAt}. Данные <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline">Open-Meteo</a> и CAMS. Воздух рассчитан моделью, а не измерен датчиком на твоей улице.</p>
              <button type="button" onClick={() => refresh(true)} disabled={state === 'loading'} aria-label="Обновить погоду" className="size-11 -my-2 grid place-items-center"><RefreshCw className={`size-5 ${state === 'loading' ? 'animate-spin motion-reduce:animate-none' : ''}`} /></button>
            </footer>
          )}
        </div>
      </div>
      {sheet === 'place' && <PlaceSheet onClose={() => setSheet(null)} />}
      {sheet === 'metrics' && <MetricsSheet onClose={() => setSheet(null)} />}
    </div>
  );
};

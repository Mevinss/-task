import React, { useEffect, useMemo, useState } from 'react';
import { MapPin } from 'lucide-react';
import { format, parseISO, subDays } from 'date-fns';
import { usePlanner } from '../context/PlannerContext';
import { Bar, Button, Problem } from '../finance/ui';
import { ENOUGH, compare, loadPast, markedDays, type PastDay } from './history';
import { daysText } from './moods';
import { PlaceSheet } from './PlaceSheet';
import { placeKey } from './weather';

export const MoodWeather: React.FC<{ today: string }> = ({ today }) => {
  const { diaryEntries, settings } = usePlanner();
  const place = settings.place;
  const key = place ? placeKey(place) : '';
  const [past, setPast] = useState<{ key: string; days: PastDay[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [sheet, setSheet] = useState(false);
  const marked = useMemo(() => markedDays(diaryEntries, format(subDays(parseISO(today), 92), 'yyyy-MM-dd'), today), [diaryEntries, today]);
  const ready = marked.length >= ENOUGH;

  useEffect(() => {
    if (!place || !ready) return;
    let live = true;
    setFailed(false);
    loadPast(place, today).then((days) => { if (live) setPast({ key, days }); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [key, today, ready, attempt]);

  const factors = useMemo(() => (past?.key === key ? compare(marked, past.days) : null), [past, key, marked]);

  return (
    <section aria-labelledby="mood-weather">
      <h2 id="mood-weather" className="text-lg font-semibold">Настроение и погода</h2>
      {!ready ? (
        <div className="pt-2 flex flex-col gap-3">
          <p className="text-mut">Отметь настроение за {daysText(ENOUGH)}, и здесь будет видно, в какую погоду оно чаще приятное. Сегодняшний день войдёт в счёт завтра.</p>
          <div className="flex items-center gap-3"><span className="flex-1"><Bar value={marked.length / ENOUGH} accent /></span><span className="text-mut">{marked.length} из {ENOUGH}</span></div>
        </div>
      ) : !place ? (
        <div className="pt-2 flex flex-col items-start gap-3">
          <p className="text-mut">Отметок уже хватает. Выбери место, чтобы узнать, какая там была погода.</p>
          <Button onClick={() => setSheet(true)}><MapPin className="size-5" aria-hidden />Выбрать место</Button>
        </div>
      ) : failed ? (
        <div className="pt-2 flex items-center justify-between gap-3"><Problem>Погода прошлых дней не загрузилась. Проверь интернет.</Problem><Button tone="soft" onClick={() => setAttempt(attempt + 1)}>Повторить</Button></div>
      ) : !factors ? (
        <p role="status" className="pt-2 text-mut">Загружаю погоду прошлых дней…</p>
      ) : (
        <>
          <p className="pt-1 pb-4 text-mut">Сколько дней прошло с приятным настроением: радость, спокойствие, любовь, вдохновение или гордость.</p>
          <ul className="grid md:grid-cols-2 gap-x-10">
            {factors.map((f) => (
              <li key={f.id} className="border-t border-line py-4 flex flex-col gap-2">
                <h3 className="font-semibold">{f.title}</h3>
                {f.sides.map((s) => (
                  <div key={s.name} className="flex flex-col gap-1">
                    <span className="flex justify-between gap-3"><span>{s.name}</span><span className="whitespace-nowrap">{s.days ? `${s.good} из ${s.days}` : 'нет дней'}</span></span>
                    <Bar value={s.days ? s.good / s.days : 0} accent={Boolean(f.found) && s.days > 0 && s.good / s.days === Math.max(...f.sides.map((x) => x.good / x.days))} />
                  </div>
                ))}
                <p className={f.found ? '' : 'text-mut'}>{f.found ?? f.few ?? 'Заметной разницы нет.'}</p>
              </li>
            ))}
          </ul>
          <p className="border-t border-line pt-3 text-[13px] text-mut">Учтены отметки за последние три месяца, погода взята для места «{place[0]}». Это совпадения, а не причины: на настроение влияет многое другое. Данные <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline">Open-Meteo</a> и CAMS.</p>
        </>
      )}
      {sheet && <PlaceSheet onClose={() => setSheet(false)} />}
    </section>
  );
};

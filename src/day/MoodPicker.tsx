import React from 'react';
import { usePlanner } from '../context/PlannerContext';
import { Chip } from '../finance/ui';
import { MoodIcon } from './MoodIcon';
import { CAUSES, MOODS, SYMPTOMS } from './moods';
import { airNow } from './weather';

/** Панель серая, поэтому кнопки на ней белые. */
const CHIPS = { '--mist': 'var(--page)' } as React.CSSProperties;

/** Касание сразу сохраняет настроение. Остальное необязательно. */
export const MoodPicker: React.FC<{ date: string; today: string; details?: boolean }> = ({ date, today, details }) => {
  const { diaryEntries, markDay, settings } = usePlanner();
  const entry = diaryEntries.find((e) => e.date === date);
  if (date > today) return <p className="text-mut">Этот день ещё не наступил.</p>;
  const causes = entry?.causes ?? [];
  const air = () => { const aqi = date === today ? airNow(settings.place ?? undefined, today) : undefined; return aqi === undefined ? {} : { aqi }; };
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-5 gap-y-3.5" role="group" aria-label="Настроение">
        {MOODS.map(([id, name]) => {
          const on = entry?.mood === id;
          return (
            <button key={id} type="button" aria-pressed={on} onClick={() => markDay(date, { mood: id, ...air() })} className="min-w-0 flex flex-col items-center gap-1.5">
              <span className={`rounded-full p-0.5 ring-[3px] ${on ? 'ring-accent' : 'ring-transparent'}`}><MoodIcon mood={id} className="size-13" /></span>
              <span className={`text-[12px] tracking-tighter whitespace-nowrap ${on ? 'font-semibold' : ''}`}>{name}</span>
            </button>
          );
        })}
      </div>
      {details && entry?.mood && (
        <>
          <section>
            <h3 className="font-semibold pb-2">С чем это связано?</h3>
            <div className="flex flex-wrap gap-2" style={CHIPS}>{CAUSES.map((c) => <Chip key={c} on={causes.includes(c)} onClick={() => markDay(date, { causes: causes.includes(c) ? causes.filter((x) => x !== c) : [...causes, c] })}>{c}</Chip>)}</div>
          </section>
          <label className="flex flex-col gap-1.5"><span className="font-semibold">Заметка</span>
            <textarea rows={2} value={entry.moodNote ?? ''} onChange={(e) => markDay(date, { moodNote: e.target.value || undefined })} placeholder="Что запомнилось?" className="w-full p-3.5 rounded-xl border border-line bg-page text-base resize-none" />
          </label>
        </>
      )}
      {details && (entry?.symptoms !== undefined || !!settings.allergens?.length) && (
        <section>
          <h3 className="font-semibold pb-2">Симптомы аллергии</h3>
          <div className="flex flex-wrap gap-2" style={CHIPS}>{SYMPTOMS.map((s, i) => <Chip key={s} on={entry?.symptoms === i} onClick={() => markDay(date, { symptoms: entry?.symptoms === i ? undefined : i, ...air() })}>{s}</Chip>)}</div>
        </section>
      )}
      {details && entry?.mood && <button type="button" onClick={() => markDay(date, { mood: undefined, causes: undefined, moodNote: undefined, ...(entry.symptoms === undefined && { aqi: undefined }) })} className="self-start min-h-11 font-semibold text-brand">Убрать отметку</button>}
    </div>
  );
};

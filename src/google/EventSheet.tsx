import React from 'react';
import { format, parseISO } from 'date-fns';
import { ru } from 'date-fns/locale';
import { Sheet } from '../finance/ui';
import type { GoogleEvent } from './events';

export const timeText = (e: GoogleEvent) => (!e.start ? 'весь день' : e.end && e.end !== e.start ? `${e.start} – ${e.end}` : e.start);

export const EventSheet: React.FC<{ event: GoogleEvent; onClose: () => void }> = ({ event: e, onClose }) => {
  const [y, m, d] = e.date.split('-').map(Number);
  return (
    <Sheet title={e.title} onClose={onClose} footer={
      <a href={`https://calendar.google.com/calendar/r/day/${y}/${m}/${d}`} target="_blank" rel="noreferrer" className="min-h-12 px-5 rounded-2xl font-semibold grid place-items-center bg-mist">Открыть Google Календарь</a>}>
      <p className="first-letter:uppercase">{format(parseISO(e.date), 'EEEE, d MMMM', { locale: ru })}, {timeText(e)}</p>
      {e.place && <p className="break-words">{e.place}</p>}
      <p className="text-[15px] text-mut">Из календаря «{e.calendar}». Изменить событие можно в Google Календаре.</p>
    </Sheet>
  );
};

/** Событие Google отличается от дела рамкой и подписью, а не только цветом. */
export const EventChip: React.FC<{ event: GoogleEvent; onOpen: (e: GoogleEvent) => void; className?: string }> = ({ event, onOpen, className = '' }) => (
  <button type="button" onClick={(x) => { x.stopPropagation(); onOpen(event); }} title={`${event.title}, ${timeText(event)}, Google Календарь`}
    className={`w-full min-w-0 flex items-center gap-1 text-left rounded border border-accent bg-accent/15 text-ink ${className}`}>
    {event.start && <span className="shrink-0 font-semibold">{event.start}</span>}
    <span className="truncate">{event.title}</span>
    <span className="sr-only">, Google Календарь</span>
  </button>
);

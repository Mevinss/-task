import { tasksOn } from '../../day/repeat';
import React from 'react';
import { usePlanner } from '../../context/PlannerContext';
import { Task } from '../../types';
import { EventChip, EventSheet } from '../../google/EventSheet';
import { inGrid, type GoogleEvent } from '../../google/events';
import { useGoogle } from '../../google/store';
import { format, addDays, subDays, isToday } from 'date-fns';
import { ru } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Plus, Clock, Gift } from 'lucide-react';

interface DayViewProps {
  onSelectSlot: (dateStr: string, hourStr: string) => void;
  onEditTask: (task: Task) => void;
}

export const DayView: React.FC<DayViewProps> = ({ onSelectSlot, onEditTask }) => {
  const { currentDate, setCurrentDate, tasks, goals, holidays, contacts } = usePlanner();
  const google = useGoogle();
  const [event, setEvent] = React.useState<GoogleEvent | null>(null);

  const dateStr = format(currentDate, 'yyyy-MM-dd');
  const dayName = format(currentDate, 'EEEE, d MMMM yyyy', { locale: ru });
  const hours = Array.from({ length: 16 }, (_, i) => i + 7);

  const dayTasks = tasksOn(tasks, dateStr).filter(
    (t) => t.type === 'calendar' && t.status !== 'done'
  );

  const events = google.on(dateStr);
  const outside = events.filter((e) => !inGrid(e));

  const dayHolidays = holidays.filter(
    (h) => h.date === dateStr || h.date === format(currentDate, 'MM-dd')
  );
  const dayBirthdays = contacts.filter((c) => c.birthday === format(currentDate, 'MM-dd'));

  const getGoalColor = (goalId: string | null) => {
    if (!goalId) return '#1a3fe6';
    const goal = goals.find((g) => g.id === goalId);
    return goal ? goal.color : '#1a3fe6';
  };

  return (
    <div className="flex-1 flex flex-col bg-white dark:bg-page overflow-y-auto select-none">
      {/* Day Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 md:px-8 py-4 border-b border-line dark:border-line bg-mist dark:bg-page">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setCurrentDate(subDays(currentDate, 1))}
            className="p-1.5 rounded-full hover:bg-line dark:hover:bg-mist text-mut"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h3 className="font-semibold text-lg text-ink dark:text-ink capitalize">
            {dayName}
          </h3>
          <button
            onClick={() => setCurrentDate(addDays(currentDate, 1))}
            className="p-1.5 rounded-full hover:bg-line dark:hover:bg-mist text-mut"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          {isToday(currentDate) && (
            <span className="px-2 py-0.5 text-xs bg-blue-600/10 text-brand dark:text-brand rounded font-medium">
              Сегодня
            </span>
          )}
        </div>

        {/* Holiday / Birthday banners */}
        <div className="flex flex-wrap items-center gap-2">
          {dayHolidays.map((h) => (
            <span key={h.id} className="text-xs bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 px-2 py-1 rounded">
              🎉 {h.title}
            </span>
          ))}
          {dayBirthdays.map((b) => (
            <span key={b.id} className="text-xs bg-pink-100 dark:bg-pink-900/40 text-pink-800 dark:text-pink-200 px-2 py-1 rounded flex items-center gap-1">
              <Gift className="w-3 h-3" /> День Рождения: {b.name}
            </span>
          ))}
        </div>
      </div>

      {/* Hourly Timeline */}
      <div className="p-4 md:p-8 space-y-3">
        {outside.length > 0 && <div className="flex flex-col gap-2 pl-20">{outside.map((e) => <EventChip key={e.id} event={e} onOpen={setEvent} className="min-h-11 px-3 text-[15px]" />)}</div>}
        {hours.map((h) => {
          const hourStr = `${h.toString().padStart(2, '0')}:00`;
          const slotTasks = dayTasks.filter((t) => t.startTime && t.startTime.startsWith(h.toString().padStart(2, '0')));

          const slotEvents = events.filter((e) => inGrid(e) && Number(e.start!.slice(0, 2)) === h);

          return (
            <div key={h} className="flex items-start gap-4 group">
              <div className="w-16 shrink-0 text-right text-xs font-semibold text-mut pt-2">
                {hourStr}
              </div>

              <div
                onClick={() => onSelectSlot(dateStr, hourStr)}
                className="flex-1 min-w-0 min-h-[56px] p-3 rounded-xl border border-line dark:border-line bg-mist dark:bg-page hover:bg-blue-700/5 hover:border-brand/40 cursor-pointer transition-all flex flex-col justify-center gap-2"
              >
                {slotEvents.map((e) => <EventChip key={e.id} event={e} onOpen={setEvent} className="min-h-11 px-3 text-[15px]" />)}
                {slotTasks.length === 0 ? slotEvents.length === 0 && (
                  <div className="flex items-center gap-2 text-xs text-mut opacity-0 group-hover:opacity-100 transition-opacity">
                    <Plus className="w-3.5 h-3.5" />
                    <span>Добавить задачу на {hourStr}</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {slotTasks.map((task) => (
                      <div
                        key={task.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditTask(task);
                        }}
                        className="p-3 rounded-lg border-l-4 bg-white dark:bg-mist shadow-xs flex items-center justify-between"
                        style={{ borderLeftColor: getGoalColor(task.goalId) }}
                      >
                        <div>
                          <p className="font-semibold text-sm text-ink dark:text-ink">
                            {task.title}
                          </p>
                          <p className="text-xs text-mut mt-0.5">
                            {task.startTime} — {task.endTime || '11:00'} {task.note ? `• ${task.note}` : ''}
                          </p>
                        </div>
                        <span className="text-xs text-brand dark:text-brand font-medium">
                          Редактировать
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {event && <EventSheet event={event} onClose={() => setEvent(null)} />}
    </div>
  );
};

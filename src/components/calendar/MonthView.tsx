import { tasksOn } from '../../day/repeat';
import React from 'react';
import { usePlanner } from '../../context/PlannerContext';
import { Task } from '../../types';
import { EventChip, EventSheet } from '../../google/EventSheet';
import { byTime, type GoogleEvent } from '../../google/events';
import { useGoogle } from '../../google/store';
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isToday,
} from 'date-fns';
import { ru } from 'date-fns/locale';
import { Gift } from 'lucide-react';

interface MonthViewProps {
  onSelectDate: (dateStr: string) => void;
  onEditTask: (task: Task) => void;
}

export const MonthView: React.FC<MonthViewProps> = ({ onSelectDate, onEditTask }) => {
  const { currentDate, tasks, goals, holidays, contacts } = usePlanner();
  const google = useGoogle();
  const [event, setEvent] = React.useState<GoogleEvent | null>(null);

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days = eachDayOfInterval({ start: startDate, end: endDate });
  const weekDayNames = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'];

  const getGoalColor = (goalId: string | null) => {
    if (!goalId) return '#1a3fe6';
    const goal = goals.find((g) => g.id === goalId);
    return goal ? goal.color : '#1a3fe6';
  };

  return (
    <div className="flex-1 flex flex-col bg-white dark:bg-page overflow-y-auto select-none p-6">
      {/* Weekday headers */}
      <div className="grid grid-cols-7 border-b border-line dark:border-line pb-2 mb-2 text-center text-xs font-semibold text-mut">
        {weekDayNames.map((dayName) => (
          <div key={dayName}>{dayName}</div>
        ))}
      </div>

      {/* Days Grid Matrix */}
      <div className="grid grid-cols-7 grid-rows-5 gap-2 flex-1 min-h-[600px]">
        {days.map((day) => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const isCurrentMonth = isSameMonth(day, currentDate);
          const isDayToday = isToday(day);

          const dayCalendarTasks = tasksOn(tasks, dateStr).filter(
            (t) => t.type === 'calendar' && t.status !== 'done'
          );

          const items = [
            ...google.on(dateStr).map((g) => ({ start: g.start, title: g.title, google: g, task: null })),
            ...dayCalendarTasks.map((task) => ({ start: task.startTime, title: task.title, google: null, task })),
          ].sort(byTime);

          const dayHolidays = holidays.filter(
            (h) => h.date === dateStr || h.date === format(day, 'MM-dd')
          );
          const dayBirthdays = contacts.filter((c) => c.birthday === format(day, 'MM-dd'));

          return (
            <div
              key={dateStr}
              onClick={() => onSelectDate(dateStr)}
              className={`p-2 rounded-xl border flex flex-col justify-between cursor-pointer transition-all min-h-[100px] ${
                isDayToday
                  ? 'border-brand bg-blue-600/5 dark:bg-blue-600/10 font-bold'
                  : isCurrentMonth
                  ? 'border-line dark:border-line bg-white dark:bg-page hover:border-brand/50'
                  : 'border-line/40 dark:border-line/40 bg-mist dark:bg-mist/30 text-mut'
              }`}
            >
              {/* Top row with date number & holiday badge */}
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs ${
                    isDayToday
                      ? 'w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center'
                      : 'text-ink dark:text-ink'
                  }`}
                >
                  {format(day, 'd')}
                </span>

                {dayBirthdays.length > 0 && (
                  <Gift className="w-3.5 h-3.5 text-pink-500" title={`ДР: ${dayBirthdays[0].name}`} />
                )}
              </div>

              {/* Holiday strip */}
              {dayHolidays.length > 0 && (
                <div className="text-[9px] bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 px-1 rounded truncate mt-1">
                  {dayHolidays[0].title}
                </div>
              )}

              {/* Task Chips */}
              <div className="mt-1 space-y-1 overflow-hidden flex-1">
                {items.slice(0, 3).map(({ google: g, task }) => g ? (
                  <EventChip key={g.id} event={g} onOpen={setEvent} className="px-1.5 py-0.5 text-[10px]" />
                ) : (
                  <div
                    key={task.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditTask(task);
                    }}
                    className="text-[10px] px-1.5 py-0.5 rounded truncate flex items-center gap-1 border-l-2"
                    style={{
                      backgroundColor: `${getGoalColor(task.goalId)}15`,
                      borderLeftColor: getGoalColor(task.goalId),
                    }}
                  >
                    <span className="font-semibold">{task.startTime}</span>
                    <span className="truncate">{task.title}</span>
                  </div>
                ))}
                {items.length > 3 && (
                  <div className="text-[9px] text-mut font-medium pl-1">
                    +{items.length - 3} ещё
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

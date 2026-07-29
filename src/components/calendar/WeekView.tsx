import React from 'react';
import { usePlanner } from '../../context/PlannerContext';
import { Task, Holiday, Contact } from '../../types';
import {
  format,
  startOfWeek,
  addDays,
  isSameDay,
  isToday,
  parseISO,
} from 'date-fns';
import { ru } from 'date-fns/locale';
import { Lock, Calendar as CalendarIcon, Gift } from 'lucide-react';

interface WeekViewProps {
  onSelectSlot: (dateStr: string, hourStr: string) => void;
  onEditTask: (task: Task) => void;
}

export const WeekView: React.FC<WeekViewProps> = ({ onSelectSlot, onEditTask }) => {
  const { currentDate, tasks, goals, holidays, contacts } = usePlanner();

  // Get week days starting from Monday
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const hours = Array.from({ length: 16 }, (_, i) => i + 7); // 07:00 to 22:00

  const getGoalColor = (goalId: string | null) => {
    if (!goalId) return '#1a3fe6';
    const goal = goals.find((g) => g.id === goalId);
    return goal ? goal.color : '#1a3fe6';
  };

  // Helper to place task block relative to 07:00 start (64px per hour)
  const calculateTaskPosition = (startTimeStr: string | null, endTimeStr: string | null) => {
    if (!startTimeStr) return { top: 0, height: 64 };
    const [hStr, mStr] = startTimeStr.split(':');
    const startHour = parseInt(hStr, 10);
    const startMin = parseInt(mStr || '0', 10);

    let endHour = startHour + 1;
    let endMin = startMin;
    if (endTimeStr) {
      const [ehStr, emStr] = endTimeStr.split(':');
      endHour = parseInt(ehStr, 10);
      endMin = parseInt(emStr || '0', 10);
    }

    const startOffsetMinutes = (startHour - 7) * 60 + startMin;
    const durationMinutes = Math.max(30, (endHour - startHour) * 60 + (endMin - startMin));

    const topPx = (startOffsetMinutes / 60) * 64;
    const heightPx = (durationMinutes / 60) * 64;

    return { top: topPx, height: heightPx };
  };

  // Current time line calculation
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const showCurrentTimeLine = currentHour >= 7 && currentHour <= 22;
  const currentTimeTopPx = ((currentHour - 7) * 60 + currentMinute) * (64 / 60);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white dark:bg-[#191c1d] overflow-y-auto select-none relative">
      {/* Header Grid (Days of Week) */}
      <div className="grid grid-cols-[64px_repeat(7,1fr)] border-b border-[#E5E7EB] dark:border-[#2e3132] bg-[#F9FAFB] dark:bg-[#191c1d] sticky top-0 z-20 shadow-2xs">
        <div className="h-14 border-r border-[#E5E7EB] dark:border-[#2e3132]" />
        {weekDays.map((day) => {
          const isDayToday = isToday(day);
          const dateStr = format(day, 'yyyy-MM-dd');
          const dayName = format(day, 'EEE', { locale: ru }).toUpperCase();
          const dayNum = format(day, 'd');

          // Check holidays / birthdays for this day
          const dayHolidays = holidays.filter(
            (h) => h.date === dateStr || h.date === format(day, 'MM-dd')
          );
          const dayBirthdays = contacts.filter((c) => c.birthday === format(day, 'MM-dd'));

          return (
            <div
              key={dateStr}
              className={`text-center py-2.5 border-l border-[#E5E7EB] dark:border-[#2e3132] relative ${
                isDayToday ? 'bg-blue-50/60 dark:bg-blue-950/40' : ''
              }`}
            >
              <p
                className={`text-[10px] font-bold uppercase tracking-wider ${
                  isDayToday ? 'text-[#3B82F6] dark:text-blue-400' : 'text-[#6B7280]'
                }`}
              >
                {dayName}
              </p>
              <p
                className={`text-sm font-bold mt-0.5 ${
                  isDayToday ? 'text-[#3B82F6] dark:text-blue-400' : 'text-[#111827] dark:text-[#f0f1f2]'
                }`}
              >
                {dayNum}
              </p>

              {/* Holiday or Birthday Tag Banner */}
              {(dayHolidays.length > 0 || dayBirthdays.length > 0) && (
                <div className="mt-1 px-1">
                  {dayHolidays.map((h) => (
                    <div
                      key={h.id}
                      className="text-[9px] bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 px-1 py-0.5 rounded font-medium truncate"
                      title={h.title}
                    >
                      {h.title}
                    </div>
                  ))}
                  {dayBirthdays.map((b) => (
                    <div
                      key={b.id}
                      className="text-[9px] bg-pink-100 dark:bg-pink-900/40 text-pink-800 dark:text-pink-200 px-1 py-0.5 rounded font-medium truncate flex items-center justify-center gap-1 mt-0.5"
                      title={`ДР: ${b.name}`}
                    >
                      <Gift className="w-2.5 h-2.5" />
                      <span>{b.name}</span>
                    </div>
                  ))}
                </div>
              )}

              {isDayToday && (
                <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-[#3B82F6] rounded-full" />
              )}
            </div>
          );
        })}
      </div>

      {/* Time Slots Grid */}
      <div className="relative grid grid-cols-[64px_repeat(7,1fr)] min-h-[1024px] flex-1">
        {/* Time Labels Column */}
        <div className="border-r border-[#E5E7EB] dark:border-[#2e3132] bg-[#F9FAFB] dark:bg-[#191c1d]">
          {hours.map((h) => (
            <div
              key={h}
              className="h-16 text-right pr-3 text-[11px] text-[#9CA3AF] pt-2 font-medium"
            >
              {`${h.toString().padStart(2, '0')}:00`}
            </div>
          ))}
        </div>

        {/* 7 Columns for Days */}
        <div className="col-span-7 grid grid-cols-7 relative">
          {weekDays.map((day) => {
            const dateStr = format(day, 'yyyy-MM-dd');
            const dayTasks = tasks.filter(
              (t) => t.type === 'calendar' && t.date === dateStr && t.status !== 'done'
            );

            return (
              <div
                key={dateStr}
                className={`border-r border-[#E5E7EB] dark:border-[#2e3132] relative h-full group/col ${
                  isToday(day) ? 'bg-blue-50/20 dark:bg-blue-950/10' : ''
                }`}
              >
                {/* Hourly Clickable Slot Target Areas */}
                {hours.map((h) => {
                  const hourStr = `${h.toString().padStart(2, '0')}:00`;
                  return (
                    <div
                      key={h}
                      onClick={() => onSelectSlot(dateStr, hourStr)}
                      className="h-16 border-b border-gray-100 dark:border-gray-800/60 hover:bg-blue-50/40 dark:hover:bg-blue-900/20 cursor-pointer transition-colors"
                      title={`Нажмите, чтобы добавить задачу на ${hourStr}`}
                    />
                  );
                })}

                {/* Render Task Cards in this Day Column */}
                {dayTasks.map((task) => {
                  const pos = calculateTaskPosition(task.startTime, task.endTime);
                  const goalColor = getGoalColor(task.goalId);

                  return (
                    <div
                      key={task.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditTask(task);
                      }}
                      style={{
                        top: `${pos.top}px`,
                        height: `${pos.height}px`,
                      }}
                      className="absolute inset-x-1 z-10 p-0.5 cursor-pointer transition-all hover:scale-[1.01]"
                    >
                      <div
                        className="h-full rounded-lg px-2 py-1.5 flex flex-col justify-between shadow-2xs border-l-4 transition-all"
                        style={{
                          backgroundColor: `${goalColor}15`,
                          borderColor: goalColor,
                          color: '#111827',
                        }}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <span className="text-xs font-semibold leading-tight truncate dark:text-white">
                            {task.title}
                          </span>

                          {/* Source icons */}
                          {task.source === 'google' && (
                            <span className="text-[10px] text-blue-600 font-bold" title="Синхронизировано из Google Calendar">
                              G
                            </span>
                          )}
                          {task.source === 'apple' && (
                            <Lock className="w-3 h-3 text-slate-500 shrink-0" />
                          )}
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-gray-500 dark:text-gray-400 mt-1">
                          <span>
                            {task.startTime || '10:00'} - {task.endTime || '11:00'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}

          {/* Red/Blue Current Time Indicator Line */}
          {showCurrentTimeLine && (
            <div
              className="absolute left-0 w-full border-t-2 border-red-500 z-20 pointer-events-none flex items-center"
              style={{ top: `${currentTimeTopPx}px` }}
            >
              <div className="w-2.5 h-2.5 bg-red-500 rounded-full -ml-1 shadow-xs" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

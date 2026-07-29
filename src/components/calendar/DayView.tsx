import React from 'react';
import { usePlanner } from '../../context/PlannerContext';
import { Task } from '../../types';
import { format, addDays, subDays, isToday } from 'date-fns';
import { ru } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Plus, Clock, Gift } from 'lucide-react';

interface DayViewProps {
  onSelectSlot: (dateStr: string, hourStr: string) => void;
  onEditTask: (task: Task) => void;
}

export const DayView: React.FC<DayViewProps> = ({ onSelectSlot, onEditTask }) => {
  const { currentDate, setCurrentDate, tasks, goals, holidays, contacts } = usePlanner();

  const dateStr = format(currentDate, 'yyyy-MM-dd');
  const dayName = format(currentDate, 'EEEE, d MMMM yyyy', { locale: ru });
  const hours = Array.from({ length: 16 }, (_, i) => i + 7);

  const dayTasks = tasks.filter(
    (t) => t.type === 'calendar' && t.date === dateStr && t.status !== 'done'
  );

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
    <div className="flex-1 flex flex-col bg-white dark:bg-[#191c1d] overflow-y-auto select-none">
      {/* Day Navigation Bar */}
      <div className="flex items-center justify-between px-8 py-4 border-b border-[#e1e3e4] dark:border-[#2e3132] bg-[#f8f9fa] dark:bg-[#191c1d]">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setCurrentDate(subDays(currentDate, 1))}
            className="p-1.5 rounded-full hover:bg-[#e1e3e4] dark:hover:bg-[#2e3132] text-[#747687]"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h3 className="font-semibold text-lg text-[#191c1d] dark:text-[#f0f1f2] capitalize">
            {dayName}
          </h3>
          <button
            onClick={() => setCurrentDate(addDays(currentDate, 1))}
            className="p-1.5 rounded-full hover:bg-[#e1e3e4] dark:hover:bg-[#2e3132] text-[#747687]"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          {isToday(currentDate) && (
            <span className="px-2 py-0.5 text-xs bg-[#1a3fe6]/10 text-[#1a3fe6] dark:text-[#bbc3ff] rounded font-medium">
              Сегодня
            </span>
          )}
        </div>

        {/* Holiday / Birthday banners */}
        <div className="flex items-center gap-2">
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
      <div className="p-8 space-y-3">
        {hours.map((h) => {
          const hourStr = `${h.toString().padStart(2, '0')}:00`;
          const slotTasks = dayTasks.filter((t) => t.startTime && t.startTime.startsWith(h.toString().padStart(2, '0')));

          return (
            <div key={h} className="flex items-start gap-4 group">
              <div className="w-16 text-right text-xs font-semibold text-[#747687] pt-2">
                {hourStr}
              </div>

              <div
                onClick={() => onSelectSlot(dateStr, hourStr)}
                className="flex-1 min-h-[56px] p-3 rounded-xl border border-[#e1e3e4] dark:border-[#2e3132] bg-[#f8f9fa] dark:bg-[#191c1d] hover:bg-[#1a3fe6]/5 hover:border-[#1a3fe6]/40 cursor-pointer transition-all flex flex-col justify-center gap-2"
              >
                {slotTasks.length === 0 ? (
                  <div className="flex items-center gap-2 text-xs text-[#747687] opacity-0 group-hover:opacity-100 transition-opacity">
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
                        className="p-3 rounded-lg border-l-4 bg-white dark:bg-[#2e3132] shadow-xs flex items-center justify-between"
                        style={{ borderLeftColor: getGoalColor(task.goalId) }}
                      >
                        <div>
                          <p className="font-semibold text-sm text-[#191c1d] dark:text-[#f0f1f2]">
                            {task.title}
                          </p>
                          <p className="text-xs text-[#747687] mt-0.5">
                            {task.startTime} — {task.endTime || '11:00'} {task.note ? `• ${task.note}` : ''}
                          </p>
                        </div>
                        <span className="text-xs text-[#1a3fe6] dark:text-[#bbc3ff] font-medium">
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
    </div>
  );
};

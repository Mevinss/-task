import { isRule, tasksOn } from '../day/repeat';
import { dayKey } from '../finance/calc';
import React, { useState } from 'react';
import {
  Plus,
  CheckCircle2,
  Calendar as CalendarIcon,
  ArrowRight,
  Edit2,
  Clock,
  Trash2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { Task } from '../types';

interface RightPanelProps {
  onEditTask: (task: Task) => void;
  onAddNewTask: (type: 'unassigned' | 'quick') => void;
}

export const RightPanel: React.FC<RightPanelProps> = ({ onEditTask, onAddNewTask }) => {
  const {
    tasks,
    goals,
    toggleTaskDone,
    rescheduleTaskTomorrow,
    deleteTask,
    settings,
    updateSettings,
    convertQuickToCalendar,
  } = usePlanner();

  const [isEditingNote, setIsEditingNote] = useState(false);
  const [noteText, setNoteText] = useState(settings.quickNote);

  // Unassigned tasks (type 'unassigned')
  const unassignedTasks = tasks.filter((t) => t.type === 'unassigned' && t.status !== 'done');
  
  // Quick tasks (type 'quick')
  // Из повторяющихся видно только сегодняшнее, иначе список был бы бесконечным.
  const today = dayKey(new Date());
  const quickTasks = [...tasks.filter((t) => t.date !== today && !isRule(t)), ...tasksOn(tasks, today)].filter((t) => t.type === 'quick' && t.status !== 'done');

  const getGoalColor = (goalId: string | null) => {
    if (!goalId) return '#3B82F6';
    const goal = goals.find((g) => g.id === goalId);
    return goal ? goal.color : '#3B82F6';
  };

  const getGoalTitle = (goalId: string | null) => {
    if (!goalId) return 'Инбокс';
    const goal = goals.find((g) => g.id === goalId);
    return goal ? goal.title : 'Инбокс';
  };

  const handleSaveNote = () => {
    updateSettings({ quickNote: noteText });
    setIsEditingNote(false);
  };

  return (
    <aside className="hidden lg:block fixed right-0 top-0 h-full w-[400px] bg-mist dark:bg-page border-l border-line dark:border-line z-30 p-6 overflow-y-auto select-none space-y-6">
      {/* Section 1: Unassigned Tasks (Не пристроено) */}
      <div>
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-[11px] font-bold text-mut dark:text-gray-400 uppercase tracking-wider flex items-center gap-2">
            <span>Непристроенные задачи</span>
            <span className="bg-gray-200 dark:bg-mist text-gray-700 dark:text-gray-300 px-1.5 py-0.5 rounded text-[10px] font-semibold">
              {unassignedTasks.length}
            </span>
          </h3>
          <button
            onClick={() => onAddNewTask('unassigned')}
            className="w-6 h-6 rounded-lg bg-white dark:bg-mist border border-gray-200 dark:border-gray-700 flex items-center justify-center transition-colors text-mut hover:text-brand"
            title="Добавить задачу"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {unassignedTasks.length === 0 ? (
          <div className="p-4 rounded-lg border border-dashed border-gray-300 dark:border-gray-700 text-center text-xs text-gray-400">
            Перетащите сюда или создайте новую задачу
          </div>
        ) : (
          <div className="space-y-2">
            {unassignedTasks.map((task) => (
              <div
                key={task.id}
                className="bg-white dark:bg-mist p-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:border-blue-400 dark:hover:border-blue-500 transition-all cursor-grab group shadow-2xs"
                onClick={() => onEditTask(task)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 flex-1 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full mt-1 shrink-0"
                      style={{ backgroundColor: getGoalColor(task.goalId) }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-ink dark:text-ink leading-snug truncate">
                        {task.title}
                      </p>
                      <span className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5 block">
                        {getGoalTitle(task.goalId)}
                      </span>
                    </div>
                  </div>

                  {/* Hover Quick Actions */}
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() =>
                        convertQuickToCalendar(
                          task.id,
                          new Date().toISOString().split('T')[0],
                          '12:00',
                          '13:00'
                        )
                      }
                      title="Поставить в календарь на 12:00"
                      className="p-1 text-brand hover:bg-blue-50 rounded"
                    >
                      <CalendarIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => toggleTaskDone(task.id)}
                      title="Отметить выполненной"
                      className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteTask(task.id)}
                      title="Удалить"
                      className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 2: Quick Tasks (Быстрые задачи - Напоминания) */}
      <div className="pt-4 border-t border-line dark:border-line">
        <div className="flex justify-between items-center mb-3">
          <div className="flex items-center gap-2">
            <h4 className="text-[11px] font-bold text-mut dark:text-gray-400 uppercase tracking-wider">
              Быстрые напоминания
            </h4>
            <Clock className="w-3.5 h-3.5 text-gray-400" />
          </div>
          <button
            onClick={() => onAddNewTask('quick')}
            className="w-6 h-6 rounded-lg bg-white dark:bg-mist border border-gray-200 dark:border-gray-700 flex items-center justify-center transition-colors text-mut hover:text-brand"
            title="Добавить быструю задачу"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {quickTasks.length === 0 ? (
          <p className="text-xs text-gray-400 italic">Нет быстрых напоминаний</p>
        ) : (
          <div className="space-y-2">
            {quickTasks.map((t) => (
              <div
                key={t.id}
                className="bg-white dark:bg-mist p-2.5 rounded-lg border border-gray-200 dark:border-gray-700 flex items-center justify-between text-xs cursor-pointer hover:border-blue-400 transition-all group"
                onClick={() => onEditTask(t)}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                  <div className="truncate">
                    <p className="font-medium text-ink dark:text-ink truncate">
                      {t.title}
                    </p>
                    {t.reminderAt && (
                      <span className="text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
                        <Clock className="w-2.5 h-2.5" />
                        {t.reminderAt}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    convertQuickToCalendar(
                      t.id,
                      t.date || new Date().toISOString().split('T')[0],
                      '15:00',
                      '16:00'
                    );
                  }}
                  className="px-2 py-0.5 bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300 rounded font-medium text-[10px] hover:bg-blue-100 transition-colors shrink-0"
                >
                  В календарь
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 3: Quick Note (Быстрая заметка / Мысль дня) */}
      <div className="pt-4 border-t border-line dark:border-line">
        <h4 className="text-[11px] font-bold text-mut dark:text-gray-400 uppercase tracking-wider mb-3">
          Дневная рефлексия & Заметка
        </h4>
        <div className="p-4 bg-white dark:bg-mist rounded-xl border border-gray-200 dark:border-gray-700 shadow-2xs relative overflow-hidden transition-all">
          {isEditingNote ? (
            <div className="space-y-2">
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                className="w-full bg-mist dark:bg-page p-2 text-xs rounded-lg text-ink dark:text-ink border border-blue-500 focus:outline-none resize-none"
                rows={3}
              />
              <button
                onClick={handleSaveNote}
                className="bg-[#14222F] dark:bg-blue-600 text-white px-3 py-1 rounded-lg text-xs font-semibold hover:opacity-90"
              >
                Сохранить
              </button>
            </div>
          ) : (
            <div
              onClick={() => setIsEditingNote(true)}
              className="cursor-pointer group"
            >
              <p className="text-xs italic text-mut dark:text-mut leading-relaxed font-serif">
                {settings.quickNote || '"Секрет продуктивности — не делать больше, а делать то, что действительно важно."'}
              </p>
              <div className="mt-2.5 flex items-center gap-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
                <Edit2 className="w-3 h-3 text-brand" />
                <span className="text-[10px] text-gray-400">Нажмите для редактирования</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};

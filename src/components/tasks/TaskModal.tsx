import React, { useState, useEffect } from 'react';
import { X, Calendar as CalendarIcon, Clock, Target, Trash2, CheckCircle2, ArrowRight } from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import { Task, TaskType, RepeatRule } from '../../types';

interface TaskModalProps {
  task: Task | null;
  isOpen: boolean;
  onClose: () => void;
  presetDate?: string | null;
  presetTime?: string | null;
  presetType?: TaskType;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  task,
  isOpen,
  onClose,
  presetDate,
  presetTime,
  presetType,
}) => {
  const { goals, addTask, updateTask, deleteTask, toggleTaskDone, rescheduleTaskTomorrow, convertQuickToCalendar } = usePlanner();

  const [title, setTitle] = useState('');
  const [type, setType] = useState<TaskType>('calendar');
  const [date, setDate] = useState<string>('');
  const [startTime, setStartTime] = useState<string>('10:00');
  const [endTime, setEndTime] = useState<string>('11:00');
  const [reminderTime, setReminderTime] = useState<string>('18:00');
  const [repeatRule, setRepeatRule] = useState<RepeatRule>('none');
  const [goalId, setGoalId] = useState<string | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setType(task.type);
      setDate(task.date || new Date().toISOString().split('T')[0]);
      setStartTime(task.startTime || '10:00');
      setEndTime(task.endTime || '11:00');
      setReminderTime(task.reminderAt ? task.reminderAt.split(' ')[1] || '18:00' : '18:00');
      setRepeatRule(task.repeatRule);
      setGoalId(task.goalId);
      setNote(task.note);
    } else {
      setTitle('');
      setType(presetType || 'calendar');
      setDate(presetDate || new Date().toISOString().split('T')[0]);
      setStartTime(presetTime || '10:00');
      if (presetTime) {
        const [h] = presetTime.split(':');
        const nextHour = (parseInt(h, 10) + 1).toString().padStart(2, '0');
        setEndTime(`${nextHour}:00`);
      } else {
        setEndTime('11:00');
      }
      setReminderTime('18:00');
      setRepeatRule('none');
      setGoalId(null);
      setNote('');
    }
  }, [task, isOpen, presetDate, presetTime, presetType]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const reminderAtValue = type === 'quick' && date ? `${date} ${reminderTime}` : null;

    if (task) {
      updateTask(task.id, {
        title,
        type,
        date: type === 'unassigned' ? null : date,
        startTime: type === 'calendar' ? startTime : null,
        endTime: type === 'calendar' ? endTime : null,
        reminderAt: reminderAtValue,
        repeatRule,
        goalId,
        note,
      });
    } else {
      addTask({
        title,
        type,
        date: type === 'unassigned' ? null : date,
        startTime: type === 'calendar' ? startTime : null,
        endTime: type === 'calendar' ? endTime : null,
        reminderAt: reminderAtValue,
        repeatRule,
        goalId,
        note,
        status: 'todo',
        source: 'native',
      });
    }
    onClose();
  };

  const handleDelete = () => {
    if (task) {
      deleteTask(task.id);
      onClose();
    }
  };

  const handleConvertToCalendar = () => {
    if (task) {
      convertQuickToCalendar(task.id, date || new Date().toISOString().split('T')[0], startTime, endTime);
      setType('calendar');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-xs transition-opacity">
      <div className="w-full max-w-md bg-white dark:bg-[#191c1d] h-full shadow-2xl p-6 overflow-y-auto flex flex-col justify-between border-l border-[#e1e3e4] dark:border-[#2e3132] select-none">
        <div>
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-[#e1e3e4] dark:border-[#2e3132]">
            <h3 className="font-semibold text-lg text-[#191c1d] dark:text-[#f0f1f2]">
              {task ? 'Карточка задачи' : 'Создание задачи'}
            </h3>
            <button
              onClick={onClose}
              className="p-1.5 text-[#747687] hover:bg-[#e1e3e4] dark:hover:bg-[#2e3132] rounded-full"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            {/* Title */}
            <div>
              <label className="block text-xs font-semibold text-[#747687] dark:text-[#a0a2b1] mb-1">
                НАЗВАНИЕ ЗАДАЧИ
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Что нужно сделать?"
                className="w-full bg-[#f3f4f5] dark:bg-[#2e3132] text-[#191c1d] dark:text-[#f0f1f2] px-3.5 py-2.5 text-sm rounded-lg border border-[#c4c5d9]/50 focus:border-[#1a3fe6] focus:outline-none"
              />
            </div>

            {/* Type selector */}
            <div>
              <label className="block text-xs font-semibold text-[#747687] dark:text-[#a0a2b1] mb-1">
                ТИП ЗАДАЧИ
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setType('calendar')}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border text-center transition-all ${
                    type === 'calendar'
                      ? 'bg-[#1a3fe6] text-white border-[#1a3fe6]'
                      : 'bg-[#f8f9fa] dark:bg-[#2e3132] text-[#444656] border-[#e1e3e4] dark:border-[#444656]/50'
                  }`}
                >
                  Календарная
                </button>
                <button
                  type="button"
                  onClick={() => setType('quick')}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border text-center transition-all ${
                    type === 'quick'
                      ? 'bg-[#1a3fe6] text-white border-[#1a3fe6]'
                      : 'bg-[#f8f9fa] dark:bg-[#2e3132] text-[#444656] border-[#e1e3e4] dark:border-[#444656]/50'
                  }`}
                >
                  Быстрое напомин.
                </button>
                <button
                  type="button"
                  onClick={() => setType('unassigned')}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border text-center transition-all ${
                    type === 'unassigned'
                      ? 'bg-[#1a3fe6] text-white border-[#1a3fe6]'
                      : 'bg-[#f8f9fa] dark:bg-[#2e3132] text-[#444656] border-[#e1e3e4] dark:border-[#444656]/50'
                  }`}
                >
                  Не пристроено
                </button>
              </div>
            </div>

            {/* Date and Time Fields */}
            {type !== 'unassigned' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#747687] mb-1">
                    ДАТА
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-[#f3f4f5] dark:bg-[#2e3132] text-[#191c1d] dark:text-[#f0f1f2] px-3 py-2 text-xs rounded-lg border border-[#c4c5d9]/50 focus:outline-none"
                  />
                </div>

                {type === 'calendar' && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#747687] mb-1">
                        НАЧАЛО
                      </label>
                      <input
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="w-full bg-[#f3f4f5] dark:bg-[#2e3132] text-[#191c1d] dark:text-[#f0f1f2] px-2 py-2 text-xs rounded-lg border border-[#c4c5d9]/50 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#747687] mb-1">
                        КОНЕЦ
                      </label>
                      <input
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        className="w-full bg-[#f3f4f5] dark:bg-[#2e3132] text-[#191c1d] dark:text-[#f0f1f2] px-2 py-2 text-xs rounded-lg border border-[#c4c5d9]/50 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {type === 'quick' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#747687] mb-1">
                      ВРЕМЯ НАПОМИНАНИЯ
                    </label>
                    <input
                      type="time"
                      value={reminderTime}
                      onChange={(e) => setReminderTime(e.target.value)}
                      className="w-full bg-[#f3f4f5] dark:bg-[#2e3132] text-[#191c1d] dark:text-[#f0f1f2] px-3 py-2 text-xs rounded-lg border border-[#c4c5d9]/50 focus:outline-none"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Repeat rule */}
            <div>
              <label className="block text-xs font-semibold text-[#747687] mb-1">
                ПОВТОРЕНИЕ
              </label>
              <select
                value={repeatRule}
                onChange={(e) => setRepeatRule(e.target.value as RepeatRule)}
                className="w-full bg-[#f3f4f5] dark:bg-[#2e3132] text-[#191c1d] dark:text-[#f0f1f2] px-3 py-2 text-xs rounded-lg border border-[#c4c5d9]/50 focus:outline-none"
              >
                <option value="none">Без повторения</option>
                <option value="daily">Ежедневно</option>
                <option value="weekly">По дням недели</option>
                <option value="monthly">Ежемесячно</option>
              </select>
            </div>

            {/* Goal binding */}
            <div>
              <label className="block text-xs font-semibold text-[#747687] mb-1">
                ПРИВЯЗКА К ЦЕЛИ
              </label>
              <select
                value={goalId || ''}
                onChange={(e) => setGoalId(e.target.value || null)}
                className="w-full bg-[#f3f4f5] dark:bg-[#2e3132] text-[#191c1d] dark:text-[#f0f1f2] px-3 py-2 text-xs rounded-lg border border-[#c4c5d9]/50 focus:outline-none"
              >
                <option value="">Без привязки к цели</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Note */}
            <div>
              <label className="block text-xs font-semibold text-[#747687] mb-1">
                ЗАМЕТКА
              </label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Дополнительные детали задачи..."
                className="w-full bg-[#f3f4f5] dark:bg-[#2e3132] text-[#191c1d] dark:text-[#f0f1f2] p-3 text-xs rounded-lg border border-[#c4c5d9]/50 focus:outline-none resize-none"
              />
            </div>

            {/* Single Click Quick Action to convert to Calendar */}
            {task && task.type !== 'calendar' && (
              <button
                type="button"
                onClick={handleConvertToCalendar}
                className="w-full py-2 bg-[#3e5cff]/10 text-[#1a3fe6] dark:text-[#bbc3ff] rounded-lg text-xs font-semibold hover:bg-[#3e5cff]/20 flex items-center justify-center gap-1.5 transition-colors"
              >
                <CalendarIcon className="w-4 h-4" />
                <span>Поставить в календарь на 10:00</span>
              </button>
            )}

            <div className="pt-4 flex gap-3">
              <button
                type="submit"
                className="flex-1 bg-[#1a3fe6] text-white py-2.5 rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity shadow-sm"
              >
                {task ? 'Сохранить изменения' : 'Создать задачу'}
              </button>
            </div>
          </form>
        </div>

        {/* Bottom Delete / Action Buttons */}
        {task && (
          <div className="pt-4 border-t border-[#e1e3e4] dark:border-[#2e3132] flex items-center justify-between">
            <button
              onClick={() => {
                toggleTaskDone(task.id);
                onClose();
              }}
              className="text-xs font-semibold text-emerald-600 flex items-center gap-1 hover:underline"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{task.status === 'done' ? 'Сделать активной' : 'Выполнена'}</span>
            </button>

            <button
              onClick={() => {
                rescheduleTaskTomorrow(task.id);
                onClose();
              }}
              className="text-xs font-semibold text-[#1a3fe6] dark:text-[#bbc3ff] flex items-center gap-1 hover:underline"
            >
              <ArrowRight className="w-4 h-4" />
              <span>На завтра</span>
            </button>

            <button
              onClick={handleDelete}
              className="text-xs font-semibold text-rose-600 flex items-center gap-1 hover:underline"
            >
              <Trash2 className="w-4 h-4" />
              <span>Удалить</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

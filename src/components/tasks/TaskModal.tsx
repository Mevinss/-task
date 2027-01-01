import React, { useState, useEffect } from 'react';
import { X, Calendar as CalendarIcon, Clock, Target, Trash2, CheckCircle2, ArrowRight } from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import { getISODay, parseISO } from 'date-fns';
import { firstDay, ruleOf } from '../../day/repeat';
import { dateLabel, dayKey } from '../../finance/calc';
import { Task, TaskType, RepeatRule } from '../../types';

/** «days» есть только в этом окне: в записи это weekly со списком дней. */
type Repeat = RepeatRule | 'days';
const WEEK = [['пн', 'Понедельник'], ['вт', 'Вторник'], ['ср', 'Среда'], ['чт', 'Четверг'], ['пт', 'Пятница'], ['сб', 'Суббота'], ['вс', 'Воскресенье']];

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
  const { tasks, goals, addTask, updateTask, deleteTask, toggleTaskDone, rescheduleTaskTomorrow, convertQuickToCalendar } = usePlanner();

  const [title, setTitle] = useState('');
  const [type, setType] = useState<TaskType>('calendar');
  const [date, setDate] = useState<string>('');
  const [startTime, setStartTime] = useState<string>('10:00');
  const [endTime, setEndTime] = useState<string>('11:00');
  const [reminderTime, setReminderTime] = useState<string>('18:00');
  const [repeatRule, setRepeatRule] = useState<Repeat>('none');
  const [days, setDays] = useState<number[]>([]);
  const [noDays, setNoDays] = useState(false);
  const [goalId, setGoalId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [ask, setAsk] = useState<'save' | 'delete' | null>(null);
  const rule = task ? ruleOf(tasks, task.id) : null;

  const savedDays = (rule ?? task)?.repeatDays ?? [];
  const savedRepeat: Repeat = savedDays.length ? 'days' : (rule ?? task)?.repeatRule ?? 'none';

  useEffect(() => {
    setAsk(null);
    setNoDays(false);
    setDays(savedDays);
    if (task) {
      setTitle(task.title);
      setType(task.type);
      setDate(task.date || dayKey(new Date()));
      setStartTime(task.startTime || '10:00');
      setEndTime(task.endTime || '11:00');
      setReminderTime(task.reminderAt ? task.reminderAt.split(' ')[1] || '18:00' : '18:00');
      setRepeatRule(savedRepeat);
      setGoalId(task.goalId);
      setNote(task.note);
    } else {
      setTitle('');
      setType(presetType || 'calendar');
      setDate(presetDate || dayKey(new Date()));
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
    if (type !== 'unassigned' && repeatRule === 'days' && !days.length) return setNoDays(true);
    // Другое повторение относится к следующим дням, поэтому спрашивать не о чем.
    if (rule && type !== 'unassigned' && repeatRule === savedRepeat && (repeatRule !== 'days' || days.join() === savedDays.join())) return setAsk('save');
    save(Boolean(rule) && type !== 'unassigned');
  };

  const save = (next: boolean) => {
    const reminderAtValue = type === 'quick' && date ? `${date} ${reminderTime}` : null;

    const repeat: Repeat = type === 'unassigned' || !date || (rule && !next) ? 'none' : repeatRule;
    const repeatFields = { repeatRule: repeat === 'days' ? 'weekly' as const : repeat, repeatDays: repeat === 'days' ? days : undefined };

    if (task) {
      updateTask(task.id, {
        title,
        type,
        date: type === 'unassigned' ? null : date,
        startTime: type === 'calendar' ? startTime : null,
        endTime: type === 'calendar' ? endTime : null,
        reminderAt: reminderAtValue,
        ...repeatFields,
        goalId,
        note,
      }, next);
    } else {
      addTask({
        title,
        type,
        date: type === 'unassigned' ? null : date,
        startTime: type === 'calendar' ? startTime : null,
        endTime: type === 'calendar' ? endTime : null,
        reminderAt: reminderAtValue,
        ...repeatFields,
        goalId,
        note,
        status: 'todo',
        source: 'native',
      });
    }
    onClose();
  };

  const handleDelete = (next: boolean) => {
    if (task) {
      deleteTask(task.id, next);
      onClose();
    }
  };

  const handleConvertToCalendar = () => {
    if (task) {
      convertQuickToCalendar(task.id, date || dayKey(new Date()), startTime, endTime);
      setType('calendar');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-xs transition-opacity">
      <div className="w-full max-w-md bg-white dark:bg-page h-full shadow-2xl p-6 overflow-y-auto flex flex-col justify-between border-l border-line dark:border-line select-none">
        <div>
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-line dark:border-line">
            <h3 className="font-semibold text-lg text-ink dark:text-ink">
              {task ? 'Карточка задачи' : 'Создание задачи'}
            </h3>
            <button
              onClick={onClose}
              className="p-1.5 text-mut hover:bg-line dark:hover:bg-mist rounded-full"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            {/* Title */}
            <div>
              <label className="block text-xs font-semibold text-mut dark:text-mut mb-1">
                НАЗВАНИЕ ЗАДАЧИ
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Что нужно сделать?"
                className="w-full bg-mist dark:bg-mist text-ink dark:text-ink px-3.5 py-2.5 text-sm rounded-lg border border-line/50 focus:border-brand focus:outline-none"
              />
            </div>

            {/* Type selector */}
            <div>
              <label className="block text-xs font-semibold text-mut dark:text-mut mb-1">
                ТИП ЗАДАЧИ
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setType('calendar')}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border text-center transition-all ${
                    type === 'calendar'
                      ? 'bg-blue-600 text-white border-brand'
                      : 'bg-mist dark:bg-mist text-mut border-line dark:border-line/50'
                  }`}
                >
                  Календарная
                </button>
                <button
                  type="button"
                  onClick={() => setType('quick')}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border text-center transition-all ${
                    type === 'quick'
                      ? 'bg-blue-600 text-white border-brand'
                      : 'bg-mist dark:bg-mist text-mut border-line dark:border-line/50'
                  }`}
                >
                  Быстрое напомин.
                </button>
                <button
                  type="button"
                  onClick={() => setType('unassigned')}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border text-center transition-all ${
                    type === 'unassigned'
                      ? 'bg-blue-600 text-white border-brand'
                      : 'bg-mist dark:bg-mist text-mut border-line dark:border-line/50'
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
                  <label className="block text-xs font-semibold text-mut mb-1">
                    ДАТА
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-mist dark:bg-mist text-ink dark:text-ink px-3 py-2 text-xs rounded-lg border border-line/50 focus:outline-none"
                  />
                </div>

                {type === 'calendar' && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-mut mb-1">
                        НАЧАЛО
                      </label>
                      <input
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="w-full bg-mist dark:bg-mist text-ink dark:text-ink px-2 py-2 text-xs rounded-lg border border-line/50 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-mut mb-1">
                        КОНЕЦ
                      </label>
                      <input
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        className="w-full bg-mist dark:bg-mist text-ink dark:text-ink px-2 py-2 text-xs rounded-lg border border-line/50 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {type === 'quick' && (
                  <div>
                    <label className="block text-xs font-semibold text-mut mb-1">
                      ВРЕМЯ НАПОМИНАНИЯ
                    </label>
                    <input
                      type="time"
                      value={reminderTime}
                      onChange={(e) => setReminderTime(e.target.value)}
                      className="w-full bg-mist dark:bg-mist text-ink dark:text-ink px-3 py-2 text-xs rounded-lg border border-line/50 focus:outline-none"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Repeat rule */}
            {type !== 'unassigned' && <div>
              <label className="block text-xs font-semibold text-mut mb-1">
                ПОВТОРЕНИЕ
              </label>
              <select
                value={repeatRule}
                onChange={(e) => {
                  const value = e.target.value as Repeat;
                  setRepeatRule(value);
                  setNoDays(false);
                  if (value === 'days' && !days.length && date) setDays([getISODay(parseISO(date))]);
                }}
                className="w-full bg-mist dark:bg-mist text-ink dark:text-ink px-3 py-2 text-xs rounded-lg border border-line/50 focus:outline-none"
              >
                <option value="none">Без повторения</option>
                <option value="daily">Каждый день</option>
                <option value="weekly">Каждую неделю в этот день</option>
                <option value="days">По дням недели</option>
                <option value="monthly">Каждый месяц в это число</option>
              </select>
              {repeatRule === 'days' && <>
                <div role="group" aria-label="Дни недели" className="mt-2 grid grid-cols-7 gap-1.5">
                  {WEEK.map(([short, full], i) => {
                    const on = days.includes(i + 1);
                    return (
                      <button
                        key={short}
                        type="button"
                        aria-label={full}
                        aria-pressed={on}
                        onClick={() => { setDays(on ? days.filter((d) => d !== i + 1) : [...days, i + 1].sort()); setNoDays(false); }}
                        className={`min-h-11 rounded-lg border text-sm font-semibold ${on ? 'bg-blue-600 text-white border-brand' : 'bg-mist text-mut border-line'}`}
                      >
                        {short}
                      </button>
                    );
                  })}
                </div>
                {noDays && !days.length && <p role="alert" className="mt-2 text-sm text-rose-600">Выбери хотя бы один день недели.</p>}
                {days.length > 0 && date && firstDay(date, days) !== date && <p role="status" className="mt-2 text-sm text-mut">Первый раз: {dateLabel(firstDay(date, days))}</p>}
              </>}
            </div>}

            {/* Goal binding */}
            <div>
              <label className="block text-xs font-semibold text-mut mb-1">
                ПРИВЯЗКА К ЦЕЛИ
              </label>
              <select
                value={goalId || ''}
                onChange={(e) => setGoalId(e.target.value || null)}
                className="w-full bg-mist dark:bg-mist text-ink dark:text-ink px-3 py-2 text-xs rounded-lg border border-line/50 focus:outline-none"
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
              <label className="block text-xs font-semibold text-mut mb-1">
                ЗАМЕТКА
              </label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Дополнительные детали задачи..."
                className="w-full bg-mist dark:bg-mist text-ink dark:text-ink p-3 text-xs rounded-lg border border-line/50 focus:outline-none resize-none"
              />
            </div>

            {/* Single Click Quick Action to convert to Calendar */}
            {task && task.type !== 'calendar' && (
              <button
                type="button"
                onClick={handleConvertToCalendar}
                className="w-full py-2 bg-blue-600/10 text-brand dark:text-brand rounded-lg text-xs font-semibold hover:bg-blue-700/20 flex items-center justify-center gap-1.5 transition-colors"
              >
                <CalendarIcon className="w-4 h-4" />
                <span>Поставить в календарь на 10:00</span>
              </button>
            )}

            {ask ? (
              <div role="group" aria-label={ask === 'save' ? 'Что изменить' : 'Что удалить'} className="pt-4 flex flex-col gap-2">
                <p role="status" className="text-sm font-semibold">{ask === 'save' ? 'Дело повторяется. Что изменить?' : 'Дело повторяется. Что удалить?'}</p>
                {[false, true].map((next) => (
                  <button key={String(next)} type="button" autoFocus={!next} onClick={() => (ask === 'save' ? save(next) : handleDelete(next))} className="min-h-11 rounded-lg bg-mist text-ink text-sm font-semibold">
                    {next ? 'Это и все следующие' : `Только ${dateLabel(task!.date!)}`}
                  </button>
                ))}
                <button type="button" onClick={() => setAsk(null)} className="min-h-11 text-sm text-mut">Отмена</button>
              </div>
            ) : <div className="pt-4 flex gap-3">
              <button
                type="submit"
                className="flex-1 bg-blue-600 text-white py-2.5 rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity shadow-sm"
              >
                {task ? 'Сохранить изменения' : 'Создать задачу'}
              </button>
            </div>}
          </form>
        </div>

        {/* Bottom Delete / Action Buttons */}
        {task && (
          <div className="pt-4 border-t border-line dark:border-line flex items-center justify-between">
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
              className="text-xs font-semibold text-brand dark:text-brand flex items-center gap-1 hover:underline"
            >
              <ArrowRight className="w-4 h-4" />
              <span>На завтра</span>
            </button>

            <button
              onClick={() => (rule ? setAsk('delete') : handleDelete(false))}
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

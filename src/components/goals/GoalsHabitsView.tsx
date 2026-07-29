import React, { useState } from 'react';
import { usePlanner } from '../../context/PlannerContext';
import { format, startOfWeek, addDays, subDays, isSameDay, parseISO } from 'date-fns';
import { ru } from 'date-fns/locale';
import {
  Plus,
  ArrowRight,
  Check,
  Flame,
  Trash2,
  Search,
  Edit2,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Target,
  Clock,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Habit } from '../../types';

export const GoalsHabitsView: React.FC = () => {
  const {
    goals,
    addGoal,
    deleteGoal,
    habits,
    addHabit,
    updateHabit,
    deleteHabit,
    habitLogs,
    toggleHabitLog,
  } = usePlanner();

  const [timeTab, setTimeTab] = useState<'day' | 'week' | 'month'>('week');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [searchQuery, setSearchQuery] = useState('');

  // Add/Edit Goal state
  const [isAddingGoal, setIsAddingGoal] = useState(false);
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalSub, setNewGoalSub] = useState('');

  // Add/Edit Habit state
  const [isAddingHabit, setIsAddingHabit] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [habitTitle, setHabitTitle] = useState('');
  const [habitFrequency, setHabitFrequency] = useState<'daily' | '3x_week' | 'weekly'>('daily');
  const [habitColor, setHabitColor] = useState('#3E5CFF');
  const [habitGoalId, setHabitGoalId] = useState('');

  // Calculated week days for timeline navigation
  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const selectedDateStr = format(selectedDate, 'yyyy-MM-dd');

  // Brand Palette Constants
  const brandColors = [
    { name: 'Primary Blue', hex: '#3E5CFF' },
    { name: 'Deep Cyan', hex: '#047480' },
    { name: 'Terracotta Orange', hex: '#C14B00' },
    { name: 'Emerald', hex: '#10B981' },
    { name: 'Purple', hex: '#8B5CF6' },
  ];

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoalTitle.trim()) return;
    addGoal({ title: newGoalTitle, color: '#3E5CFF' });
    setNewGoalTitle('');
    setNewGoalSub('');
    setIsAddingGoal(false);
  };

  const handleSaveHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitTitle.trim()) return;

    if (editingHabit) {
      updateHabit(editingHabit.id, {
        title: habitTitle,
        frequency: habitFrequency,
        color: habitColor,
        goalId: habitGoalId || undefined,
      });
      setEditingHabit(null);
    } else {
      addHabit({
        title: habitTitle,
        frequency: habitFrequency,
        color: habitColor,
        goalId: habitGoalId || undefined,
      });
      setIsAddingHabit(false);
    }

    setHabitTitle('');
    setHabitFrequency('daily');
    setHabitColor('#3E5CFF');
    setHabitGoalId('');
  };

  const openEditHabitModal = (habit: Habit) => {
    setEditingHabit(habit);
    setHabitTitle(habit.title);
    setHabitFrequency(habit.frequency || 'daily');
    setHabitColor(habit.color || '#3E5CFF');
    setHabitGoalId(habit.goalId || '');
  };

  const calculateStreak = (habitId: string) => {
    const logs = habitLogs.filter((hl) => hl.habitId === habitId && hl.done);
    return logs.length;
  };

  const calculateCompletionPercent = (habitId: string) => {
    const logsThisWeek = habitLogs.filter(
      (hl) =>
        hl.habitId === habitId &&
        hl.done &&
        weekDays.some((d) => isSameDay(new Date(hl.date), d))
    );
    return Math.round((logsThisWeek.length / 7) * 100);
  };

  const filteredHabits = habits.filter((h) =>
    h.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalHabitsCount = habits.length;
  const completedOnSelectedDateCount = habits.filter((h) =>
    habitLogs.some((hl) => hl.habitId === h.id && hl.date === selectedDateStr && hl.done)
  ).length;

  return (
    <div className="flex-1 flex flex-col bg-[#F8F9FA] dark:bg-[#191c1d] overflow-y-auto p-6 md:p-8 select-none space-y-8">
      {/* Top Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-gray-200 dark:border-gray-800">
        <div>
          <span className="text-[11px] font-bold text-[#3E5CFF] dark:text-blue-400 uppercase tracking-widest bg-blue-50 dark:bg-blue-950/60 px-3 py-1 rounded-full border border-blue-100 dark:border-blue-900/50">
            ПРОДУКТИВНОСТЬ И ТРЕКИНГ
          </span>
          <h2 className="font-bold text-2xl text-[#111827] dark:text-[#f0f1f2] tracking-tight mt-1">
            Цели и Привычки
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Time View Tab Switcher */}
          <div className="flex bg-gray-200/60 dark:bg-[#2e3132] p-1 rounded-xl text-xs font-semibold text-gray-600 dark:text-gray-300">
            {(['day', 'week', 'month'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setTimeTab(tab)}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  timeTab === tab
                    ? 'bg-[#3E5CFF] text-white shadow-sm font-bold'
                    : 'hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                {tab === 'day' ? 'День' : tab === 'week' ? 'Неделя' : 'Месяц'}
              </button>
            ))}
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск привычек..."
              className="pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-[#2e3132] border border-gray-200 dark:border-gray-700 text-[#111827] dark:text-[#f0f1f2] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3E5CFF]"
            />
          </div>

          <button
            onClick={() => setIsAddingGoal(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#3E5CFF] hover:bg-blue-600 text-white text-xs font-semibold rounded-xl transition-all shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>+ Новая цель</span>
          </button>
        </div>
      </div>

      {/* Section 1: Active Goals */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base text-[#111827] dark:text-[#f0f1f2] flex items-center gap-2">
            <Target className="w-4 h-4 text-[#047480]" />
            <span>Активные цели</span>
          </h3>
          <button
            onClick={() => setIsAddingGoal(!isAddingGoal)}
            className="text-xs font-semibold text-[#3E5CFF] dark:text-blue-400 hover:underline"
          >
            + Добавить цель
          </button>
        </div>

        {/* Add Goal Form */}
        {isAddingGoal && (
          <form
            onSubmit={handleCreateGoal}
            className="p-5 bg-white dark:bg-[#2e3132] rounded-2xl border border-[#3E5CFF] shadow-sm space-y-4"
          >
            <h4 className="font-bold text-xs text-[#111827] dark:text-[#f0f1f2]">
              Создание новой стратегической цели
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={newGoalTitle}
                onChange={(e) => setNewGoalTitle(e.target.value)}
                placeholder="Название цели (например, 'Изучение испанского')"
                className="bg-[#F8F9FA] dark:bg-[#191c1d] px-3.5 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 text-[#111827] dark:text-[#f0f1f2] focus:outline-none focus:ring-1 focus:ring-[#3E5CFF]"
              />
              <input
                type="text"
                value={newGoalSub}
                onChange={(e) => setNewGoalSub(e.target.value)}
                placeholder="Ориентир (например, 'Уровень B1')"
                className="bg-[#F8F9FA] dark:bg-[#191c1d] px-3.5 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 text-[#111827] dark:text-[#f0f1f2] focus:outline-none focus:ring-1 focus:ring-[#3E5CFF]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAddingGoal(false)}
                className="px-3 py-1.5 text-xs text-gray-500 hover:text-gray-800"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-[#3E5CFF] text-white text-xs font-semibold rounded-xl shadow-xs hover:bg-blue-600"
              >
                Сохранить цель
              </button>
            </div>
          </form>
        )}

        {/* Goals Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {goals.map((goal, idx) => {
            const progressVal = idx === 0 ? 64 : idx === 1 ? 25 : 82;
            const barColor = idx === 1 ? 'bg-[#C14B00]' : 'bg-[#3E5CFF]';

            return (
              <div
                key={goal.id}
                className="bg-white dark:bg-[#2e3132] p-5 rounded-2xl border border-gray-200 dark:border-gray-700/60 shadow-2xs hover:shadow-md transition-all space-y-4 relative group"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-bold text-sm text-[#111827] dark:text-[#f0f1f2]">
                      {goal.title}
                    </h4>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {goal.title.includes('Spanish') || goal.title.includes('испанск')
                        ? 'Уровень B1'
                        : goal.title.includes('Здоровье') || goal.title.includes('Run')
                        ? 'Нью-Йорк Марафон 2024'
                        : 'Фокус на дизайн-системе'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => deleteGoal(goal.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-rose-500 hover:bg-rose-50 rounded-lg transition-opacity"
                      title="Удалить цель"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-[#3E5CFF] transition-colors" />
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[10px] font-bold text-gray-500">
                    <span>Прогресс</span>
                    <span className="text-gray-900 dark:text-gray-100">{progressVal}%</span>
                  </div>
                  <div className="w-full h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${progressVal}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 2: Habit Tracker & Timeline Navigation */}
      <div className="space-y-4 pt-4">
        {/* Habit Header & Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-base text-[#111827] dark:text-[#f0f1f2]">
              Трекер и история привычек по таймлайну
            </h3>
            <p className="text-xs text-gray-400">
              Управляйте привычками и отслеживайте их выполнение за любой день на таймлайне.
            </p>
          </div>

          <button
            onClick={() => {
              setEditingHabit(null);
              setHabitTitle('');
              setHabitFrequency('daily');
              setHabitColor('#3E5CFF');
              setHabitGoalId('');
              setIsAddingHabit(!isAddingHabit);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#3E5CFF] text-white hover:bg-blue-600 text-xs font-semibold rounded-xl shadow-xs transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>+ Добавить привычку</span>
          </button>
        </div>

        {/* Timeline Navigator Bar */}
        <div className="bg-white dark:bg-[#2e3132] p-4 rounded-2xl border border-gray-200 dark:border-gray-700/60 shadow-2xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectedDate((prev) => subDays(prev, 7))}
              className="p-1.5 hover:bg-gray-100 dark:hover:bg-[#191c1d] rounded-lg text-gray-600 dark:text-gray-300"
              title="Предыдущая неделя"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs font-bold text-[#111827] dark:text-[#f0f1f2]">
              <CalendarIcon className="w-4 h-4 text-[#3E5CFF]" />
              <span>
                Таймлайн: {format(weekStart, 'd MMMM', { locale: ru })} —{' '}
                {format(addDays(weekStart, 6), 'd MMMM yyyy', { locale: ru })}
              </span>
            </div>
            <button
              onClick={() => setSelectedDate((prev) => addDays(prev, 7))}
              className="p-1.5 hover:bg-gray-100 dark:hover:bg-[#191c1d] rounded-lg text-gray-600 dark:text-gray-300"
              title="Следующая неделя"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectedDate(new Date())}
              className="px-3 py-1 text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-[#3E5CFF] dark:text-blue-300 rounded-lg border border-blue-200 dark:border-blue-800 hover:bg-blue-100"
            >
              Сегодня
            </button>
            <input
              type="date"
              value={selectedDateStr}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(parseISO(e.target.value));
              }}
              className="bg-[#F8F9FA] dark:bg-[#191c1d] text-xs font-semibold text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-lg px-2.5 py-1 focus:outline-none"
            />
          </div>
        </div>

        {/* Modal / Form for Creating or Editing Habit */}
        {(isAddingHabit || editingHabit) && (
          <form
            onSubmit={handleSaveHabit}
            className="p-5 bg-white dark:bg-[#2e3132] rounded-2xl border-2 border-[#3E5CFF] shadow-md space-y-4"
          >
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 pb-3">
              <h4 className="font-bold text-sm text-[#111827] dark:text-[#f0f1f2]">
                {editingHabit ? 'Редактировать привычку' : 'Новая привычка'}
              </h4>
              <button
                type="button"
                onClick={() => {
                  setIsAddingHabit(false);
                  setEditingHabit(null);
                }}
                className="text-gray-400 hover:text-gray-600 text-xs"
              >
                ✕ Закрыть
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-gray-500 uppercase">
                  Название привычки
                </label>
                <input
                  type="text"
                  value={habitTitle}
                  onChange={(e) => setHabitTitle(e.target.value)}
                  placeholder="Например, 'Утренняя медитация 15 минут'"
                  className="w-full bg-[#F8F9FA] dark:bg-[#191c1d] px-3.5 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 text-[#111827] dark:text-[#f0f1f2] focus:outline-none focus:ring-1 focus:ring-[#3E5CFF]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-gray-500 uppercase">Периодичность</label>
                <select
                  value={habitFrequency}
                  onChange={(e) =>
                    setHabitFrequency(e.target.value as 'daily' | '3x_week' | 'weekly')
                  }
                  className="w-full bg-[#F8F9FA] dark:bg-[#191c1d] px-3.5 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 text-[#111827] dark:text-[#f0f1f2] focus:outline-none"
                >
                  <option value="daily">Ежедневно</option>
                  <option value="3x_week">3 раза в неделю</option>
                  <option value="weekly">Раз в неделю</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-gray-500 uppercase">Связанная цель</label>
                <select
                  value={habitGoalId}
                  onChange={(e) => setHabitGoalId(e.target.value)}
                  className="w-full bg-[#F8F9FA] dark:bg-[#191c1d] px-3.5 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 text-[#111827] dark:text-[#f0f1f2] focus:outline-none"
                >
                  <option value="">Без привязки к цели</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-gray-500 uppercase">Цветовой маркер</label>
                <div className="flex items-center gap-2 pt-1">
                  {brandColors.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setHabitColor(c.hex)}
                      className={`w-6 h-6 rounded-full border-2 transition-all ${
                        habitColor === c.hex ? 'border-gray-900 scale-110 shadow-xs' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      title={c.name}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsAddingHabit(false);
                  setEditingHabit(null);
                }}
                className="px-4 py-2 text-xs text-gray-500 hover:text-gray-800"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-[#3E5CFF] text-white text-xs font-semibold rounded-xl shadow-xs hover:bg-blue-600"
              >
                {editingHabit ? 'Сохранить изменения' : 'Создать привычку'}
              </button>
            </div>
          </form>
        )}

        {/* Habits Timeline Matrix Table */}
        <div className="bg-white dark:bg-[#2e3132] rounded-2xl border border-gray-200 dark:border-gray-700/60 shadow-2xs overflow-hidden">
          {/* Header Row */}
          <div className="grid grid-cols-[1.8fr_repeat(7,48px)_1.5fr] border-b border-gray-200 dark:border-gray-700/60 p-4 font-bold text-[10px] text-gray-400 uppercase tracking-wider items-center">
            <div>ПРИВЫЧКА / ДЕЙСТВИЯ</div>
            {weekDays.map((d) => {
              const isToday = isSameDay(d, new Date());
              const isSelected = isSameDay(d, selectedDate);

              return (
                <div
                  key={d.toString()}
                  onClick={() => setSelectedDate(d)}
                  className={`text-center cursor-pointer py-1 rounded-lg transition-colors ${
                    isSelected
                      ? 'bg-blue-50 dark:bg-blue-950/80 text-[#3E5CFF] dark:text-blue-300 font-extrabold'
                      : isToday
                      ? 'text-[#3E5CFF]'
                      : 'hover:bg-gray-100 dark:hover:bg-[#191c1d]'
                  }`}
                >
                  <div>{format(d, 'EEE', { locale: ru }).toUpperCase()}</div>
                  <div className="text-[9px] font-normal">{format(d, 'd')}</div>
                </div>
              );
            })}
            <div className="text-right">ПРОДУКТИВНОСТЬ</div>
          </div>

          {/* Rows */}
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {filteredHabits.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400">
                Привычки не найдены. Нажмите "+ Добавить привычку" выше.
              </div>
            ) : (
              filteredHabits.map((habit, idx) => {
                const streak = calculateStreak(habit.id);
                const percent = calculateCompletionPercent(habit.id);

                return (
                  <div
                    key={habit.id}
                    className="grid grid-cols-[1.8fr_repeat(7,48px)_1.5fr] items-center p-4 hover:bg-gray-50/50 dark:hover:bg-[#191c1d]/40 transition-colors group"
                  >
                    {/* Habit title & actions */}
                    <div className="pr-4 flex items-center justify-between">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: habit.color || '#3E5CFF' }}
                          />
                          <p className="font-bold text-xs text-[#111827] dark:text-[#f0f1f2]">
                            {habit.title}
                          </p>
                        </div>
                        <p className="text-[10px] text-gray-400 ml-4">
                          {habit.frequency === 'daily'
                            ? 'Ежедневно'
                            : habit.frequency === '3x_week'
                            ? '3 раза в неделю'
                            : 'Раз в неделю'}
                        </p>
                      </div>

                      <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 transition-opacity">
                        <button
                          onClick={() => openEditHabitModal(habit)}
                          className="p-1 text-gray-400 hover:text-[#3E5CFF] hover:bg-blue-50 rounded"
                          title="Редактировать привычку"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteHabit(habit.id)}
                          className="p-1 text-gray-400 hover:text-rose-500 hover:bg-rose-50 rounded"
                          title="Удалить привычку"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* 7 Days Timeline Pills */}
                    {weekDays.map((d) => {
                      const dateStr = format(d, 'yyyy-MM-dd');
                      const isDone = habitLogs.some(
                        (hl) => hl.habitId === habit.id && hl.date === dateStr && hl.done
                      );

                      return (
                        <div key={dateStr} className="flex justify-center">
                          <button
                            type="button"
                            onClick={() => toggleHabitLog(habit.id, dateStr)}
                            className={`w-7 h-7 rounded-full border flex items-center justify-center transition-all ${
                              isDone
                                ? 'bg-[#3E5CFF] text-white border-[#3E5CFF] shadow-xs scale-105'
                                : 'bg-gray-50 dark:bg-[#191c1d] border-gray-200 dark:border-gray-700 text-transparent hover:border-[#3E5CFF]'
                            }`}
                            title={`Отметить за ${format(d, 'dd.MM.yyyy')}`}
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </button>
                        </div>
                      );
                    })}

                    {/* Performance */}
                    <div className="text-right space-y-0.5">
                      <p className="text-xs font-bold text-[#3E5CFF] dark:text-blue-400 flex items-center justify-end gap-1">
                        <Flame className="w-3.5 h-3.5 text-[#C14B00]" />
                        <span>Стрик: {streak} дн.</span>
                      </p>
                      <p className="text-[10px] text-gray-400 font-medium">
                        {percent}% за выбранную неделю
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Section 3: Bottom Stat Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4">
        {/* Card 1: TOTAL HABITS */}
        <div className="bg-white dark:bg-[#2e3132] p-5 rounded-2xl border border-gray-200 dark:border-gray-700/60 shadow-2xs space-y-1">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
            ВСЕГО ПРИВЫЧЕК
          </span>
          <p className="text-3xl font-extrabold text-[#111827] dark:text-[#f0f1f2]">
            {totalHabitsCount < 10 ? `0${totalHabitsCount}` : totalHabitsCount}
          </p>
        </div>

        {/* Card 2: COMPLETED ON SELECTED DATE */}
        <div className="bg-white dark:bg-[#2e3132] p-5 rounded-2xl border border-gray-200 dark:border-gray-700/60 shadow-2xs space-y-1">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
            ВЫПОЛНЕНО ({format(selectedDate, 'd MMM', { locale: ru })})
          </span>
          <p className="text-3xl font-extrabold text-[#111827] dark:text-[#f0f1f2]">
            {completedOnSelectedDateCount < 10
              ? `0${completedOnSelectedDateCount}`
              : completedOnSelectedDateCount}
            /{totalHabitsCount < 10 ? `0${totalHabitsCount}` : totalHabitsCount}
          </p>
        </div>

        {/* Card 3: WEEKLY PERFORMANCE */}
        <div className="bg-white dark:bg-[#2e3132] p-5 rounded-2xl border border-gray-200 dark:border-gray-700/60 shadow-2xs flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
              ПРОДУКТИВНОСТЬ ЗА НЕДЕЛЮ
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-[#111827] dark:text-[#f0f1f2]">
                82%
              </span>
              <span className="text-xs font-bold text-emerald-500">+4% за неделю</span>
            </div>
          </div>
          {/* Mini bar graph graphic */}
          <div className="flex items-end gap-1 h-8">
            <div className="w-1.5 bg-blue-200 dark:bg-blue-900 rounded-t h-4" />
            <div className="w-1.5 bg-blue-300 dark:bg-blue-800 rounded-t h-5" />
            <div className="w-1.5 bg-blue-400 dark:bg-blue-700 rounded-t h-3" />
            <div className="w-1.5 bg-[#3E5CFF] dark:bg-blue-600 rounded-t h-7" />
            <div className="w-1.5 bg-[#3E5CFF] dark:bg-blue-500 rounded-t h-8" />
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  Search,
  Zap,
  CloudOff,
  RefreshCw,
  Bell,
  Plus,
  Calendar as CalendarIcon,
  CheckCircle2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { statusText, useSync } from '../sync/store';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

interface HeaderProps {
  onOpenQuickAdd: () => void;
  onOpenTaskModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenQuickAdd, onOpenTaskModal }) => {
  const {
    activeScreen,
    setActiveScreen,
    calendarView,
    setCalendarView,
    currentDate,
    setCurrentDate,
    parseQuickInput,
    addTask,
    triggerSimulatedTelegramNotification,
    settings,
  } = usePlanner();

  const [quickInputText, setQuickInputText] = useState('');
  const { status, email, sync } = useSync();

  const formatMonthTitle = () => {
    const formatted = format(currentDate, 'LLLL yyyy', { locale: ru });
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickInputText.trim()) return;

    const parsed = parseQuickInput(quickInputText);
    addTask({
      title: parsed.title,
      type: parsed.type,
      date: parsed.date,
      startTime: parsed.startTime,
      endTime: parsed.startTime ? `${parseInt(parsed.startTime.split(':')[0]) + 1}:00` : null,
      reminderAt: parsed.reminderAt,
      repeatRule: 'none',
      goalId: null,
      note: 'Создано через строку быстрого ввода.',
      status: 'todo',
      source: 'native',
    });

    setQuickInputText('');
    triggerSimulatedTelegramNotification(
      'Задача создана',
      `"${parsed.title}" успешно добавлена в планер!`
    );
  };

  const screenTitles: Record<string, string> = {
    calendar: formatMonthTitle(),
    diary: 'Вечерний Дневник',
    goals: 'Цели и Привычки',
    stats: 'Общая Статистика',
    notes: 'Заметки',
    contacts: 'Контакты & Дни Рождения',
    settings: 'Настройки и Интеграции',
  };

  return (
    <header className="flex justify-between items-center w-full gap-3 px-4 md:px-8 h-16 bg-white dark:bg-page border-b border-line dark:border-line sticky top-0 z-30 select-none shadow-2xs">
      <div className="flex items-center gap-3 md:gap-6 min-w-0">
        <h2 className={`font-semibold text-xl text-ink tracking-tight truncate md:min-w-[170px] ${activeScreen === 'calendar' ? 'hidden sm:block' : ''}`}>
          {screenTitles[activeScreen] || 'Планер'}
        </h2>

        {/* View mode switcher ONLY on Calendar screen */}
        {activeScreen === 'calendar' && (
          <div className="flex bg-mist dark:bg-mist p-1 rounded-lg border border-gray-200 dark:border-gray-700">
            <button
              onClick={() => setCalendarView('day')}
              className={`px-2 sm:px-3.5 py-1 text-xs transition-all ${
                calendarView === 'day'
                  ? 'font-semibold rounded-md bg-white dark:bg-page text-ink dark:text-ink shadow-xs'
                  : 'font-medium text-mut hover:text-ink dark:hover:text-ink'
              }`}
            >
              День
            </button>
            <button
              onClick={() => setCalendarView('week')}
              className={`px-2 sm:px-3.5 py-1 text-xs transition-all ${
                calendarView === 'week'
                  ? 'font-semibold rounded-md bg-white dark:bg-page text-ink dark:text-ink shadow-xs'
                  : 'font-medium text-mut hover:text-ink dark:hover:text-ink'
              }`}
            >
              Неделя
            </button>
            <button
              onClick={() => setCalendarView('month')}
              className={`px-2 sm:px-3.5 py-1 text-xs transition-all ${
                calendarView === 'month'
                  ? 'font-semibold rounded-md bg-white dark:bg-page text-ink dark:text-ink shadow-xs'
                  : 'font-medium text-mut hover:text-ink dark:hover:text-ink'
              }`}
            >
              Месяц
            </button>
          </div>
        )}
      </div>

      {/* Quick input bar */}
      <form onSubmit={handleQuickAddSubmit} className={`hidden flex-1 max-w-md mx-6 ${activeScreen === 'calendar' ? '2xl:block' : 'xl:block'}`}>
        <div className="relative w-full group">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={quickInputText}
            onChange={(e) => setQuickInputText(e.target.value)}
            placeholder="Быстрый ввод: 'Встреча завтра в 15:00'..."
            className="w-full bg-mist dark:bg-mist text-ink dark:text-ink border border-gray-200 dark:border-gray-700 rounded-lg py-2 pl-9 pr-4 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all placeholder:text-mut"
          />
        </div>
      </form>

      {/* Action buttons & Sync indicators */}
      <div className="flex items-center gap-1 md:gap-4 ml-auto">
        <button
          type="button"
          onClick={onOpenQuickAdd}
          title="Быстрый ввод задачи"
          aria-label="Быстрый ввод задачи"
          className={`p-2 rounded-lg hover:bg-mist text-mut hover:text-ink ${activeScreen === 'calendar' ? '2xl:hidden' : 'xl:hidden'}`}
        >
          <Zap className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => (email ? sync() : setActiveScreen('settings'))}
          title={email ? statusText(status) : 'Войти, чтобы записи были и на iPhone, и на ноутбуке'}
          aria-label="Синхронизировать"
          className="p-2 rounded-lg hover:bg-mist text-mut hover:text-ink transition-colors"
        >
          {email && (status.name === 'ok' || status.name === 'syncing')
            ? <RefreshCw className={`w-4 h-4 ${status.name === 'syncing' ? 'animate-spin motion-reduce:animate-none text-brand' : ''}`} />
            : <CloudOff className="w-4 h-4" />}
        </button>

        <div className="relative">
          <button
            onClick={() =>
              triggerSimulatedTelegramNotification(
                'Telegram Бот активен',
                `Уведомления отправляются в чат ${settings.telegramChatId || '@user_zenith'}`
              )
            }
            title="Статус Telegram уведомлений"
            className="p-2 rounded-lg hover:bg-mist dark:hover:bg-mist text-mut hover:text-ink transition-colors relative"
          >
            <Bell className="w-4 h-4" />
            {settings.telegramConnected && (
              <span className="absolute top-1 right-1 w-2 h-2 bg-emerald-500 rounded-full ring-2 ring-white dark:ring-page"></span>
            )}
          </button>
        </div>

        <button
          onClick={onOpenTaskModal}
          aria-label="Новая задача"
          className="flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-[#14222F] dark:bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-gray-800 dark:hover:bg-blue-600 transition-all shadow-sm"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span className="hidden md:inline whitespace-nowrap">Новая задача</span>
          <span className={`md:hidden ${activeScreen === 'calendar' ? 'hidden sm:inline' : ''}`}>Задача</span>
        </button>
      </div>
    </header>
  );
};

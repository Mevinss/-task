import React, { useState } from 'react';
import {
  Search,
  RefreshCw,
  Bell,
  Plus,
  Calendar as CalendarIcon,
  CheckCircle2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

interface HeaderProps {
  onOpenQuickAdd: () => void;
  onOpenTaskModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenQuickAdd, onOpenTaskModal }) => {
  const {
    activeScreen,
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
  const [isSyncing, setIsSyncing] = useState(false);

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

  const handleSyncClick = () => {
    setIsSyncing(true);
    setTimeout(() => {
      setIsSyncing(false);
      triggerSimulatedTelegramNotification(
        'Синхронизация завершена',
        'События Google Calendar и Apple CalDAV успешно обновлены.'
      );
    }, 1000);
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
    <header className="flex justify-between items-center w-full px-8 h-16 bg-white dark:bg-[#191c1d] border-b border-[#E5E7EB] dark:border-[#2e3132] sticky top-0 z-30 select-none shadow-2xs">
      <div className="flex items-center gap-6">
        <h2 className="font-bold text-xl text-[#111827] dark:text-[#f0f1f2] tracking-tight min-w-[170px]">
          {screenTitles[activeScreen] || 'Планер'}
        </h2>

        {/* View mode switcher ONLY on Calendar screen */}
        {activeScreen === 'calendar' && (
          <div className="flex bg-[#F3F4F6] dark:bg-[#2e3132] p-1 rounded-lg border border-gray-200 dark:border-gray-700">
            <button
              onClick={() => setCalendarView('day')}
              className={`px-3.5 py-1 text-xs transition-all ${
                calendarView === 'day'
                  ? 'font-semibold rounded-md bg-white dark:bg-[#191c1d] text-[#111827] dark:text-[#f0f1f2] shadow-xs'
                  : 'font-medium text-[#6B7280] hover:text-[#111827] dark:hover:text-[#f0f1f2]'
              }`}
            >
              День
            </button>
            <button
              onClick={() => setCalendarView('week')}
              className={`px-3.5 py-1 text-xs transition-all ${
                calendarView === 'week'
                  ? 'font-semibold rounded-md bg-white dark:bg-[#191c1d] text-[#111827] dark:text-[#f0f1f2] shadow-xs'
                  : 'font-medium text-[#6B7280] hover:text-[#111827] dark:hover:text-[#f0f1f2]'
              }`}
            >
              Неделя
            </button>
            <button
              onClick={() => setCalendarView('month')}
              className={`px-3.5 py-1 text-xs transition-all ${
                calendarView === 'month'
                  ? 'font-semibold rounded-md bg-white dark:bg-[#191c1d] text-[#111827] dark:text-[#f0f1f2] shadow-xs'
                  : 'font-medium text-[#6B7280] hover:text-[#111827] dark:hover:text-[#f0f1f2]'
              }`}
            >
              Месяц
            </button>
          </div>
        )}
      </div>

      {/* Quick input bar */}
      <form onSubmit={handleQuickAddSubmit} className="flex-1 max-w-md mx-6">
        <div className="relative w-full group">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={quickInputText}
            onChange={(e) => setQuickInputText(e.target.value)}
            placeholder="Быстрый ввод: 'Встреча завтра в 15:00'..."
            className="w-full bg-[#F9FAFB] dark:bg-[#2e3132] text-[#111827] dark:text-[#f0f1f2] border border-gray-200 dark:border-gray-700 rounded-lg py-2 pl-9 pr-4 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all placeholder:text-[#9CA3AF]"
          />
        </div>
      </form>

      {/* Action buttons & Sync indicators */}
      <div className="flex items-center gap-4">
        {/* Sync indicators */}
        <div className="flex -space-x-1.5" title="Статус синхронизации Google & Apple">
          <div className="w-7 h-7 rounded-full border-2 border-white dark:border-[#191c1d] bg-blue-100 dark:bg-blue-900/60 flex items-center justify-center text-[10px] font-bold text-blue-600 dark:text-blue-300">
            G
          </div>
          <div className="w-7 h-7 rounded-full border-2 border-white dark:border-[#191c1d] bg-orange-100 dark:bg-orange-900/60 flex items-center justify-center text-[10px] font-bold text-orange-600 dark:text-orange-300">
            A
          </div>
        </div>

        <button
          onClick={handleSyncClick}
          title="Синхронизировать календари"
          className="p-2 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-[#2e3132] text-[#6B7280] hover:text-[#111827] transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin text-[#3B82F6]' : ''}`} />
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
            className="p-2 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-[#2e3132] text-[#6B7280] hover:text-[#111827] transition-colors relative"
          >
            <Bell className="w-4 h-4" />
            {settings.telegramConnected && (
              <span className="absolute top-1 right-1 w-2 h-2 bg-emerald-500 rounded-full ring-2 ring-white dark:ring-[#191c1d]"></span>
            )}
          </button>
        </div>

        <button
          onClick={onOpenTaskModal}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#111827] dark:bg-[#3B82F6] text-white text-xs font-semibold rounded-lg hover:bg-gray-800 dark:hover:bg-blue-600 transition-all shadow-sm"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Быстрое добавление</span>
        </button>
      </div>
    </header>
  );
};

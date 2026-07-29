import React from 'react';
import {
  Calendar as CalendarIcon,
  BookOpen,
  Target,
  BarChart3,
  FileText,
  Users,
  Settings as SettingsIcon,
  Sun,
  Moon,
  CheckSquare,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { ActiveScreen } from '../types';

export const Sidebar: React.FC = () => {
  const { activeScreen, setActiveScreen, settings, toggleTheme } = usePlanner();

  const navItems: { id: ActiveScreen; label: string; icon: React.ReactNode }[] = [
    { id: 'calendar', label: 'Календарь', icon: <CalendarIcon className="w-5 h-5" /> },
    { id: 'diary', label: 'Дневник', icon: <BookOpen className="w-5 h-5" /> },
    { id: 'goals', label: 'Цели и привычки', icon: <Target className="w-5 h-5" /> },
    { id: 'stats', label: 'Статистика', icon: <BarChart3 className="w-5 h-5" /> },
    { id: 'notes', label: 'Заметки', icon: <FileText className="w-5 h-5" /> },
    { id: 'contacts', label: 'Контакты', icon: <Users className="w-5 h-5" /> },
    { id: 'settings', label: 'Настройки', icon: <SettingsIcon className="w-5 h-5" /> },
  ];

  return (
    <aside className="fixed left-0 top-0 h-full flex flex-col bg-white dark:bg-[#191c1d] w-[260px] border-r border-[#E5E7EB] dark:border-[#2e3132] z-40 select-none">
      <div className="p-6">
        {/* Profile / App Header */}
        <div className="flex items-center gap-3.5 mb-8">
          <div className="w-10 h-10 rounded-xl bg-[#3E5CFF] text-white flex items-center justify-center font-bold text-lg shadow-md shadow-blue-100 dark:shadow-none">
            <CheckSquare className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-xl text-[#111827] dark:text-[#f0f1f2] leading-tight tracking-tight">
              Планер
            </h1>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveScreen(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium transition-all rounded-xl text-left ${
                  isActive
                    ? 'bg-blue-50 text-[#3E5CFF] dark:bg-blue-950/50 dark:text-blue-300 font-semibold shadow-2xs'
                    : 'text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#2e3132] hover:text-[#111827] dark:hover:text-[#f0f1f2]'
                }`}
              >
                <span className={isActive ? 'text-[#3E5CFF] dark:text-blue-400' : 'text-[#9CA3AF]'}>
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer / User Profile & Theme Toggle */}
      <div className="mt-auto p-4 border-t border-[#E5E7EB] dark:border-[#2e3132] space-y-3">
        <button
          onClick={toggleTheme}
          className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-[#4B5563] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#2e3132] transition-colors rounded-xl border border-[#E5E7EB] dark:border-[#444656]/50"
        >
          <div className="flex items-center gap-2.5">
            {settings.theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-[#3B82F6]" />
            )}
            <span>{settings.theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}</span>
          </div>
          <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-gray-100 dark:bg-[#2e3132] text-gray-600 dark:text-gray-300">
            {settings.theme === 'dark' ? 'Dark' : 'Light'}
          </span>
        </button>

        {/* User Profile Card */}
        <div className="flex items-center gap-3 px-2 py-1.5 rounded-xl hover:bg-gray-50 dark:hover:bg-[#2e3132] transition-colors cursor-pointer">
          <div className="w-9 h-9 rounded-full bg-slate-800 text-white font-semibold text-xs flex items-center justify-center border border-gray-200 dark:border-gray-700 shadow-2xs">
            АР
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-[#111827] dark:text-[#f0f1f2] truncate">
              Алекс Ривер
            </p>
            <p className="text-[10px] font-medium text-blue-600 dark:text-blue-400">
              Pro план
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
};

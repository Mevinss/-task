import React, { useState } from 'react';
import { usePlanner } from '../../context/PlannerContext';
import { Sparkles, Download, ChevronDown } from 'lucide-react';

export const StatisticsView: React.FC = () => {
  const { tasks, habits, habitLogs, diaryEntries } = usePlanner();
  const [timeRange, setTimeRange] = useState('Последние 30 дней');

  // Simulated activity heatmap items (30 days)
  const heatmapData = Array.from({ length: 30 }, (_, i) => {
    // Generate varying intensity levels 0-4
    const intensity = [0, 1, 3, 4, 2, 4, 3, 1, 4, 4, 2, 3, 4, 1, 0, 2, 4, 3, 4, 2, 4, 3, 4, 1, 4, 3, 4, 2, 4, 4][i];
    return intensity;
  });

  const getHeatmapColor = (intensity: number) => {
    switch (intensity) {
      case 0:
        return 'bg-gray-100 dark:bg-gray-800';
      case 1:
        return 'bg-blue-200 dark:bg-blue-900/60';
      case 2:
        return 'bg-blue-400 dark:bg-blue-700';
      case 3:
        return 'bg-blue-600 dark:bg-blue-500';
      case 4:
        return 'bg-blue-700 dark:bg-blue-400';
      default:
        return 'bg-gray-100';
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F9FAFB] dark:bg-[#191c1d] overflow-y-auto p-8 select-none space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-gray-200 dark:border-gray-800">
        <div>
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
            ОБЗОР ПРОДУКТИВНОСТИ
          </span>
          <h2 className="font-bold text-xl text-[#111827] dark:text-[#f0f1f2] tracking-tight">
            Статистика
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="appearance-none bg-white dark:bg-[#2e3132] text-xs font-semibold text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-lg pl-3 pr-8 py-1.5 focus:outline-none cursor-pointer"
            >
              <option value="Последние 30 дней">Последние 30 дней</option>
              <option value="Последние 7 дней">Последние 7 дней</option>
              <option value="За этот год">За этот год</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            onClick={() => alert('Экспорт данных в процессе...')}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#3B82F6] text-white text-xs font-semibold rounded-lg hover:bg-blue-600 transition-all shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Экспорт данных</span>
          </button>
        </div>
      </div>

      {/* Top 4 KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1 */}
        <div className="bg-white dark:bg-[#2e3132] p-5 rounded-2xl border border-gray-200 dark:border-gray-700/60 shadow-2xs space-y-3">
          <div className="flex items-center justify-between text-[11px] font-bold text-gray-400">
            <span className="text-emerald-500 font-semibold">+3% за прошлый месяц</span>
          </div>
          <div>
            <p className="text-xs font-semibold text-gray-500">Выполнено задач</p>
            <p className="text-3xl font-extrabold text-[#111827] dark:text-[#f0f1f2] mt-0.5">
              85%
            </p>
          </div>
          <div className="w-full h-1 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
            <div className="h-full bg-blue-600 rounded-full w-[85%]" />
          </div>
        </div>

        {/* Metric 2 */}
        <div className="bg-white dark:bg-[#2e3132] p-5 rounded-2xl border border-gray-200 dark:border-gray-700/60 shadow-2xs space-y-3">
          <div className="flex items-center justify-between text-[11px] font-bold text-gray-400">
            <span>Пиковая стабильность</span>
          </div>
          <div>
            <p className="text-xs font-semibold text-gray-500">Индекс привычек</p>
            <p className="text-3xl font-extrabold text-[#111827] dark:text-[#f0f1f2] mt-0.5">
              92%
            </p>
          </div>
          <div className="w-full h-1 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
            <div className="h-full bg-[#3B82F6] rounded-full w-[92%]" />
          </div>
        </div>

        {/* Metric 3 */}
        <div className="bg-white dark:bg-[#2e3132] p-5 rounded-2xl border border-gray-200 dark:border-gray-700/60 shadow-2xs space-y-3">
          <div className="flex items-center justify-between text-[11px] font-bold text-gray-400">
            <span>Рекорд: 21 день</span>
          </div>
          <div>
            <p className="text-xs font-semibold text-gray-500">Стрик рефлексии</p>
            <p className="text-3xl font-extrabold text-[#111827] dark:text-[#f0f1f2] mt-0.5">
              12 дней
            </p>
          </div>
          <div className="w-full h-1 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
            <div className="h-full bg-blue-500 rounded-full w-[60%]" />
          </div>
        </div>

        {/* Metric 4 */}
        <div className="bg-white dark:bg-[#2e3132] p-5 rounded-2xl border border-gray-200 dark:border-gray-700/60 shadow-2xs space-y-3">
          <div className="flex items-center justify-between text-[11px] font-bold text-gray-400">
            <span>Часов фокуса: 42ч</span>
          </div>
          <div>
            <p className="text-xs font-semibold text-gray-500">Главная цель</p>
            <p className="text-3xl font-extrabold text-[#111827] dark:text-[#f0f1f2] mt-0.5 truncate">
              Здоровье
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-blue-600 font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
            Высокий приоритет
          </div>
        </div>
      </div>

      {/* Middle Row Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Activity Density (2/3 width) */}
        <div className="lg:col-span-2 bg-white dark:bg-[#2e3132] p-6 rounded-2xl border border-gray-200 dark:border-gray-700/60 shadow-2xs space-y-6 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-[#111827] dark:text-[#f0f1f2]">
              Активность по дням
            </h3>
            <span className="text-[10px] font-semibold bg-gray-100 dark:bg-[#191c1d] text-gray-500 px-2 py-0.5 rounded-md">
              Последние 30 дней
            </span>
          </div>

          {/* Heatmap Grid Squares */}
          <div className="space-y-3">
            <div className="grid grid-cols-10 sm:grid-cols-15 gap-2">
              {heatmapData.map((intensity, idx) => (
                <div
                  key={idx}
                  className={`aspect-square rounded-md transition-all hover:scale-110 cursor-pointer ${getHeatmapColor(
                    intensity
                  )}`}
                  title={`День ${idx + 1}: ${intensity * 25}% интенсивность`}
                />
              ))}
            </div>

            <div className="flex justify-between text-[10px] text-gray-400 font-semibold pt-2 border-t border-gray-100 dark:border-gray-800">
              <span>30 дней назад</span>
              <span>Сегодня</span>
            </div>
          </div>
        </div>

        {/* Highlight Card (1/3 width) */}
        <div className="bg-[#3B82F6] text-white p-7 rounded-2xl shadow-md shadow-blue-200 dark:shadow-none flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white" />
            </div>

            <h3 className="text-xl font-bold leading-snug">
              Вы были на 15% продуктивнее на этой неделе, чем на прошлой.
            </h3>
          </div>

          <p className="text-xs text-blue-100 italic font-serif opacity-90">
            «Фокусируйтесь на продуктивности, а не на занятости.»
          </p>
        </div>
      </div>

      {/* Bottom Section: Weekly Progression */}
      <div className="bg-white dark:bg-[#2e3132] p-6 rounded-2xl border border-gray-200 dark:border-gray-700/60 shadow-2xs space-y-6">
        <h3 className="font-bold text-sm text-[#111827] dark:text-[#f0f1f2]">
          Динамика по дням недели
        </h3>

        {/* Visual Bar Graph Progression */}
        <div className="flex items-end justify-between gap-3 h-40 pt-4 px-2 border-b border-gray-100 dark:border-gray-800">
          {[
            { day: 'Пн', val: 65 },
            { day: 'Вт', val: 80 },
            { day: 'Ср', val: 95 },
            { day: 'Чт', val: 70 },
            { day: 'Пт', val: 85 },
            { day: 'Сб', val: 60 },
            { day: 'Вс', val: 90 },
          ].map((item) => (
            <div key={item.day} className="flex-1 flex flex-col items-center gap-2 group">
              <span className="text-[10px] font-bold text-gray-400 group-hover:text-blue-600 transition-colors">
                {item.val}%
              </span>
              <div className="w-full bg-gray-100 dark:bg-gray-700 h-32 rounded-lg flex items-end p-1">
                <div
                  className="w-full bg-[#3B82F6] group-hover:bg-blue-600 rounded-md transition-all duration-300"
                  style={{ height: `${item.val}%` }}
                />
              </div>
              <span className="text-[10px] font-bold text-gray-500 uppercase">{item.day}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

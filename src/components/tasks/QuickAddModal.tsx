import React, { useState } from 'react';
import { X, Sparkles, Calendar as CalendarIcon, Clock } from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QuickAddModal: React.FC<QuickAddModalProps> = ({ isOpen, onClose }) => {
  const { addTask, parseQuickInput, triggerSimulatedTelegramNotification } = usePlanner();

  const [inputVal, setInputVal] = useState('');
  const [mode, setMode] = useState<'quick' | 'calendar'>('quick');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputVal.trim()) return;

    const parsed = parseQuickInput(inputVal);
    const finalType = mode === 'calendar' ? 'calendar' : 'quick';

    addTask({
      title: parsed.title,
      type: finalType,
      date: parsed.date || new Date().toISOString().split('T')[0],
      startTime: finalType === 'calendar' ? parsed.startTime || '12:00' : null,
      endTime: finalType === 'calendar' ? `${(parseInt(parsed.startTime?.split(':')[0] || '12') + 1).toString().padStart(2, '0')}:00` : null,
      reminderAt: finalType === 'quick' ? parsed.reminderAt || `${parsed.date || new Date().toISOString().split('T')[0]} 18:00` : null,
      repeatRule: 'none',
      goalId: null,
      note: 'Быстрый ввод задач',
      status: 'todo',
      source: 'native',
    });

    triggerSimulatedTelegramNotification(
      'Задача создана',
      `"${parsed.title}" добавлена как ${finalType === 'calendar' ? 'календарная задача' : 'быстрое напоминание'}`
    );

    setInputVal('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs select-none">
      <div className="w-full max-w-lg bg-white dark:bg-[#191c1d] rounded-2xl p-6 shadow-2xl border border-[#e1e3e4] dark:border-[#2e3132] space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#1a3fe6] dark:text-[#bbc3ff]" />
            <h3 className="font-semibold text-base text-[#191c1d] dark:text-[#f0f1f2]">
              Быстрый ввод задачи
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[#747687] hover:bg-[#e1e3e4] dark:hover:bg-[#2e3132] rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <input
              type="text"
              autoFocus
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="Например: 'Встреча завтра в 15:00' или 'Забрать ключ'"
              className="w-full bg-[#f3f4f5] dark:bg-[#2e3132] text-[#191c1d] dark:text-[#f0f1f2] px-4 py-3 text-sm rounded-xl border border-[#c4c5d9]/60 focus:border-[#1a3fe6] focus:outline-none placeholder:text-[#747687]"
            />
            <p className="text-[11px] text-[#747687] mt-1.5">
              💡 Дата и время распознаются автоматически из вашего текста
            </p>
          </div>

          {/* Mode Switcher */}
          <div className="flex items-center justify-between bg-[#f8f9fa] dark:bg-[#2e3132] p-2 rounded-xl border border-[#e1e3e4] dark:border-[#444656]/50">
            <span className="text-xs font-semibold text-[#747687] pl-2">
              Режим хранения:
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setMode('quick')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-all ${
                  mode === 'quick'
                    ? 'bg-[#1a3fe6] text-white shadow-xs'
                    : 'text-[#444656] dark:text-[#a0a2b1] hover:bg-[#e1e3e4] dark:hover:bg-[#444656]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Просто напомнить</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('calendar')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-all ${
                  mode === 'calendar'
                    ? 'bg-[#1a3fe6] text-white shadow-xs'
                    : 'text-[#444656] dark:text-[#a0a2b1] hover:bg-[#e1e3e4] dark:hover:bg-[#444656]'
                }`}
              >
                <CalendarIcon className="w-3.5 h-3.5" />
                <span>В календарь</span>
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#747687] hover:bg-[#e1e3e4] dark:hover:bg-[#2e3132] rounded-lg"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold bg-[#1a3fe6] text-white rounded-lg hover:opacity-90 shadow-sm"
            >
              Добавить
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

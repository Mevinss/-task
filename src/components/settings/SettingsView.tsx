import React, { useState } from 'react';
import { usePlanner } from '../../context/PlannerContext';
import {
  RefreshCw,
  ExternalLink,
  Copy,
  Check,
  Send,
  Plus,
  Trash2,
  Calendar as CalendarIcon,
  Shield,
  Bell,
  Sliders,
} from 'lucide-react';

export const SettingsView: React.FC = () => {
  const {
    settings,
    updateSettings,
    diaryQuestions,
    addDiaryQuestion,
    deleteDiaryQuestion,
    triggerSimulatedTelegramNotification,
  } = usePlanner();

  const [copiedCalDav, setCopiedCalDav] = useState(false);
  const [newQuestionText, setNewQuestionText] = useState('');

  const calDavUrl = `${window.location.origin}/api/caldav/${settings.appleCalDavToken || 'feed'}.ics`;

  const handleCopyCalDav = () => {
    navigator.clipboard.writeText(calDavUrl);
    setCopiedCalDav(true);
    setTimeout(() => setCopiedCalDav(false), 2000);
  };

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestionText.trim()) return;
    addDiaryQuestion({
      text: newQuestionText,
      type: 'text',
      order: diaryQuestions.length + 1,
      active: true,
    });
    setNewQuestionText('');
  };

  return (
    <div className="flex-1 flex flex-col bg-[#f8f9fa] dark:bg-[#191c1d] overflow-y-auto p-8 select-none space-y-10">
      <div>
        <h2 className="font-bold text-2xl text-[#191c1d] dark:text-[#f0f1f2]">
          Настройки и Интеграции
        </h2>
        <p className="text-sm text-[#747687]">
          Управление синхронизацией Google/Apple календарей, Telegram ботом и вопросами дневника
        </p>
      </div>

      {/* 1. Google Calendar Integration */}
      <div className="bg-white dark:bg-[#2e3132] p-6 rounded-2xl border border-[#e1e3e4] dark:border-[#444656]/50 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/40 text-blue-600 flex items-center justify-center font-bold">
              G
            </div>
            <div>
              <h3 className="font-semibold text-base text-[#191c1d] dark:text-[#f0f1f2]">
                Google Calendar (Двусторонняя синхронизация)
              </h3>
              <p className="text-xs text-[#747687]">
                Автоматически синхронизирует календарные задачи с Google Calendar API
              </p>
            </div>
          </div>

          <button
            onClick={() =>
              updateSettings({ googleConnected: !settings.googleConnected })
            }
            className={`px-4 py-2 rounded-full text-xs font-semibold transition-all ${
              settings.googleConnected
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'
                : 'bg-[#1a3fe6] text-white'
            }`}
          >
            {settings.googleConnected ? 'Подключено ✓' : 'Подключить OAuth2'}
          </button>
        </div>

        {settings.googleConnected && (
          <div className="p-4 bg-[#f8f9fa] dark:bg-[#191c1d] rounded-xl space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-[#747687]">Аккаунт Google:</span>
              <span className="font-semibold text-[#191c1d] dark:text-[#f0f1f2]">
                {settings.googleAccount || 'пользователь@gmail.com'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[#747687]">Целевой календарь:</span>
              <input
                type="text"
                value={settings.googleTargetCalendar}
                onChange={(e) => updateSettings({ googleTargetCalendar: e.target.value })}
                className="bg-white dark:bg-[#2e3132] px-3 py-1 text-xs rounded border border-[#c4c5d9]"
              />
            </div>
          </div>
        )}
      </div>

      {/* 2. Apple Calendar Subscription */}
      <div className="bg-white dark:bg-[#2e3132] p-6 rounded-2xl border border-[#e1e3e4] dark:border-[#444656]/50 shadow-xs space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 flex items-center justify-center">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-base text-[#191c1d] dark:text-[#f0f1f2]">
              Apple Calendar (Односторонняя подписка CalDAV/ICS)
            </h3>
            <p className="text-xs text-[#747687]">
              Персональная приватная ссылка для подписки в iPhone / iPad
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <label className="block text-xs font-semibold text-[#747687]">
            ВАША ПРИВАТНАЯ ССЫЛКА ПОДПИСКИ:
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={calDavUrl}
              className="flex-1 bg-[#f8f9fa] dark:bg-[#191c1d] px-3 py-2 text-xs font-mono rounded-lg border border-[#c4c5d9]/60 text-[#191c1d] dark:text-[#f0f1f2]"
            />
            <button
              onClick={handleCopyCalDav}
              className="px-4 py-2 bg-[#1a3fe6] text-white text-xs font-semibold rounded-lg hover:opacity-90 flex items-center gap-1.5"
            >
              {copiedCalDav ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedCalDav ? 'Скопировано!' : 'Скопировать'}</span>
            </button>
          </div>

          <div className="p-4 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 rounded-xl text-xs leading-relaxed space-y-1">
            <p className="font-semibold">📱 Как подключить на iPhone:</p>
            <p>1. Перейдите в Настройки → Календарь → Учётные записи → Подписанный календарь.</p>
            <p>2. Вставьте скопированную ссылку выше.</p>
            <p className="italic text-[11px] opacity-80 pt-1">
              Примечание: Изменения, сделанные напрямую в календаре iPhone, не возвращаются в планер (для двухсторонней синхронизации потребуется нативный iOS клиент в след. версии).
            </p>
          </div>
        </div>
      </div>

      {/* 3. Telegram Bot Notifications */}
      <div className="bg-white dark:bg-[#2e3132] p-6 rounded-2xl border border-[#e1e3e4] dark:border-[#444656]/50 shadow-xs space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950 text-sky-500 flex items-center justify-center">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-base text-[#191c1d] dark:text-[#f0f1f2]">
                Telegram-уведомления и интерактивные напоминания
              </h3>
              <p className="text-xs text-[#747687]">
                Напоминания о задачах, привычках, утренние сводки и вечерний дневник в Telegram
              </p>
            </div>
          </div>

          <button
            onClick={() =>
              triggerSimulatedTelegramNotification(
                'Тестовое уведомление',
                'Бот прислал напоминание: "Отличный вечер для записи дневника!"'
              )
            }
            className="px-3.5 py-1.5 bg-sky-500 text-white rounded-lg text-xs font-semibold hover:bg-sky-600 shadow-xs"
          >
            Тест уведомления
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 bg-[#f8f9fa] dark:bg-[#191c1d] rounded-xl space-y-2 text-xs">
            <p className="font-semibold text-[#191c1d] dark:text-[#f0f1f2]">
              1. Запустите бота @PlannerHubBot
            </p>
            <p className="text-[#747687]">
              Ваш код привязки аккаунта:{' '}
              <span className="font-mono font-bold text-[#1a3fe6] dark:text-[#bbc3ff]">
                {settings.telegramAuthCode}
              </span>
            </p>
            <a
              href={`https://t.me/PlannerHubBot?start=${settings.telegramAuthCode}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#1a3fe6] font-semibold hover:underline pt-1"
            >
              <span>Открыть бота в Telegram</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between">
              <span className="text-[#191c1d] dark:text-[#f0f1f2]">
                Напоминания за 15 мин до задачи
              </span>
              <input
                type="checkbox"
                checked={settings.telegramTaskReminders}
                onChange={(e) => updateSettings({ telegramTaskReminders: e.target.checked })}
                className="w-4 h-4 rounded text-[#1a3fe6]"
              />
            </label>

            <label className="flex items-center justify-between">
              <span className="text-[#191c1d] dark:text-[#f0f1f2]">
                Утренняя сводка задач на день (09:00)
              </span>
              <input
                type="checkbox"
                checked={settings.telegramMorningSummary}
                onChange={(e) => updateSettings({ telegramMorningSummary: e.target.checked })}
                className="w-4 h-4 rounded text-[#1a3fe6]"
              />
            </label>

            <label className="flex items-center justify-between">
              <span className="text-[#191c1d] dark:text-[#f0f1f2]">
                Вечернее напоминание заполнить дневник (21:00)
              </span>
              <input
                type="checkbox"
                checked={settings.telegramEveningSummary}
                onChange={(e) => updateSettings({ telegramEveningSummary: e.target.checked })}
                className="w-4 h-4 rounded text-[#1a3fe6]"
              />
            </label>
          </div>
        </div>
      </div>

      {/* 4. Diary Questions Customizer */}
      <div className="bg-white dark:bg-[#2e3132] p-6 rounded-2xl border border-[#e1e3e4] dark:border-[#444656]/50 shadow-xs space-y-4">
        <h3 className="font-semibold text-base text-[#191c1d] dark:text-[#f0f1f2]">
          Настройка вопросов вечернего дневника
        </h3>

        <form onSubmit={handleAddQuestion} className="flex gap-2">
          <input
            type="text"
            value={newQuestionText}
            onChange={(e) => setNewQuestionText(e.target.value)}
            placeholder="Добавить новый свой вопрос для дневника..."
            className="flex-1 bg-[#f8f9fa] dark:bg-[#191c1d] px-3.5 py-2 text-xs rounded-lg border border-[#c4c5d9]/60 focus:outline-none"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-[#1a3fe6] text-white text-xs font-semibold rounded-lg hover:opacity-90"
          >
            Добавить вопрос
          </button>
        </form>

        <div className="space-y-2 pt-2">
          {diaryQuestions.map((q) => (
            <div
              key={q.id}
              className="flex items-center justify-between p-3 bg-[#f8f9fa] dark:bg-[#191c1d] rounded-xl text-xs border border-[#e1e3e4]/60 dark:border-[#444656]/30"
            >
              <span className="font-medium text-[#191c1d] dark:text-[#f0f1f2]">
                {q.text}
              </span>
              <button
                onClick={() => deleteDiaryQuestion(q.id)}
                className="text-[#747687] hover:text-rose-500 p-1"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

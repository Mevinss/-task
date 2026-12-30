import React, { useState } from 'react';
import { usePlanner } from '../../context/PlannerContext';
import { GoogleSection } from '../../google/GoogleSection';
import { AccountSection } from '../../sync/Account';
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
    <div className="flex-1 flex flex-col bg-mist dark:bg-page overflow-y-auto p-4 md:p-8 select-none space-y-10">
      <div>
        <h2 className="font-bold text-2xl text-ink dark:text-ink">
          Настройки и Интеграции
        </h2>
        <p className="text-sm text-mut">
          Управление синхронизацией Google/Apple календарей, Telegram ботом и вопросами дневника
        </p>
      </div>

      <AccountSection />

      <GoogleSection />

      {/* 2. Apple Calendar Subscription */}
      <div className="bg-white dark:bg-mist p-6 rounded-2xl border border-line dark:border-line/50 shadow-xs space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 flex items-center justify-center">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-base text-ink dark:text-ink">
              Apple Calendar (Односторонняя подписка CalDAV/ICS)
            </h3>
            <p className="text-xs text-mut">
              Персональная приватная ссылка для подписки в iPhone / iPad
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <label className="block text-xs font-semibold text-mut">
            ВАША ПРИВАТНАЯ ССЫЛКА ПОДПИСКИ:
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={calDavUrl}
              className="flex-1 bg-mist dark:bg-page px-3 py-2 text-xs font-mono rounded-lg border border-line/60 text-ink dark:text-ink"
            />
            <button
              onClick={handleCopyCalDav}
              className="px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:opacity-90 flex items-center gap-1.5"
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
      <div className="bg-white dark:bg-mist p-6 rounded-2xl border border-line dark:border-line/50 shadow-xs space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950 text-sky-500 flex items-center justify-center">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-base text-ink dark:text-ink">
                Telegram-уведомления и интерактивные напоминания
              </h3>
              <p className="text-xs text-mut">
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
          <div className="p-4 bg-mist dark:bg-page rounded-xl space-y-2 text-xs">
            <p className="font-semibold text-ink dark:text-ink">
              1. Запустите бота @PlannerHubBot
            </p>
            <p className="text-mut">
              Ваш код привязки аккаунта:{' '}
              <span className="font-mono font-bold text-brand dark:text-brand">
                {settings.telegramAuthCode}
              </span>
            </p>
            <a
              href={`https://t.me/PlannerHubBot?start=${settings.telegramAuthCode}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-brand font-semibold hover:underline pt-1"
            >
              <span>Открыть бота в Telegram</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between">
              <span className="text-ink dark:text-ink">
                Напоминания за 15 мин до задачи
              </span>
              <input
                type="checkbox"
                checked={settings.telegramTaskReminders}
                onChange={(e) => updateSettings({ telegramTaskReminders: e.target.checked })}
                className="w-4 h-4 rounded text-brand"
              />
            </label>

            <label className="flex items-center justify-between">
              <span className="text-ink dark:text-ink">
                Утренняя сводка задач на день (09:00)
              </span>
              <input
                type="checkbox"
                checked={settings.telegramMorningSummary}
                onChange={(e) => updateSettings({ telegramMorningSummary: e.target.checked })}
                className="w-4 h-4 rounded text-brand"
              />
            </label>

            <label className="flex items-center justify-between">
              <span className="text-ink dark:text-ink">
                Вечернее напоминание заполнить дневник (21:00)
              </span>
              <input
                type="checkbox"
                checked={settings.telegramEveningSummary}
                onChange={(e) => updateSettings({ telegramEveningSummary: e.target.checked })}
                className="w-4 h-4 rounded text-brand"
              />
            </label>
          </div>
        </div>
      </div>

      {/* 4. Diary Questions Customizer */}
      <div className="bg-white dark:bg-mist p-6 rounded-2xl border border-line dark:border-line/50 shadow-xs space-y-4">
        <h3 className="font-semibold text-base text-ink dark:text-ink">
          Настройка вопросов вечернего дневника
        </h3>

        <form onSubmit={handleAddQuestion} className="flex gap-2">
          <input
            type="text"
            value={newQuestionText}
            onChange={(e) => setNewQuestionText(e.target.value)}
            placeholder="Добавить новый свой вопрос для дневника..."
            className="flex-1 bg-mist dark:bg-page px-3.5 py-2 text-xs rounded-lg border border-line/60 focus:outline-none"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:opacity-90"
          >
            Добавить вопрос
          </button>
        </form>

        <div className="space-y-2 pt-2">
          {diaryQuestions.map((q) => (
            <div
              key={q.id}
              className="flex items-center justify-between p-3 bg-mist dark:bg-page rounded-xl text-xs border border-line/60 dark:border-line/30"
            >
              <span className="font-medium text-ink dark:text-ink">
                {q.text}
              </span>
              <button
                onClick={() => deleteDiaryQuestion(q.id)}
                className="text-mut hover:text-rose-500 p-1"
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

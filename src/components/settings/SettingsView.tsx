import React, { useState } from 'react';
import { usePlanner } from '../../context/PlannerContext';
import { GoogleSection } from '../../google/GoogleSection';
import { InstallSection } from '../../app/InstallSection';
import { AccountSection } from '../../sync/Account';
import { Trash2 } from 'lucide-react';
import { TelegramSection } from '../../telegram/TelegramSection';

export const SettingsView: React.FC = () => {
  const { diaryQuestions, addDiaryQuestion, deleteDiaryQuestion } = usePlanner();

  const [newQuestionText, setNewQuestionText] = useState('');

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
          Настройки
        </h2>
        <p className="text-sm text-mut">
          Аккаунт, Google Календарь, Telegram и вопросы дневника
        </p>
      </div>

      <AccountSection />

      <InstallSection />

      <GoogleSection />

      <TelegramSection />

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

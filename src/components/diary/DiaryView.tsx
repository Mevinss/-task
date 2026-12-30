import React, { useState, useEffect } from 'react';
import { usePlanner } from '../../context/PlannerContext';
import { format, subDays, addDays, parseISO, isSameDay } from 'date-fns';
import { ru } from 'date-fns/locale';
import {
  Check,
  History,
  Sparkles,
  Calendar as CalendarIcon,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Search,
  BookOpen,
  Eye,
  X,
  Smile,
  Zap,
  Target,
} from 'lucide-react';
import { DiaryEntry } from '../../types';
import { MoodIcon } from '../../day/MoodIcon';
import { MoodPicker } from '../../day/MoodPicker';
import { hasReport, moodName } from '../../day/moods';

export const DiaryView: React.FC = () => {
  const {
    diaryEntries,
    saveDiaryEntry,
    deleteDiaryEntry,
    goals,
    triggerSimulatedTelegramNotification,
  } = usePlanner();

  // Selected date for editing/writing report
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const selectedDateStr = format(selectedDate, 'yyyy-MM-dd');

  // Check if entry exists for selected date
  const reports = diaryEntries.filter(hasReport);
  const currentEntry = reports.find((e) => e.date === selectedDateStr);
  // Отметка настроения не должна сбрасывать недописанный отчёт.
  const reportKey = currentEntry ? JSON.stringify([currentEntry.answers, currentEntry.overallMood, currentEntry.goalReflection]) : '';

  const [energyRating, setEnergyRating] = useState<number>(4);
  const [goalMoved, setGoalMoved] = useState<boolean>(true);
  const [selectedGoalId, setSelectedGoalId] = useState<string>('');
  const [gratitudeText, setGratitudeText] = useState<string>('');
  const [tomorrowNotes, setTomorrowNotes] = useState<string>('');
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Search & Detailed Modal state
  const [historySearch, setHistorySearch] = useState('');
  const [previewEntry, setPreviewEntry] = useState<DiaryEntry | null>(null);

  // Sync form inputs when selectedDate changes or diaryEntries change
  useEffect(() => {
    if (currentEntry) {
      setEnergyRating(currentEntry.overallMood || 4);
      setGratitudeText(currentEntry.answers?.['gratitude']?.text || '');
      setTomorrowNotes(currentEntry.answers?.['tomorrow']?.text || '');
      setGoalMoved(!currentEntry.goalReflection?.includes('Не продвинулся'));
    } else {
      setEnergyRating(4);
      setGratitudeText('');
      setTomorrowNotes('');
      setGoalMoved(true);
    }
  }, [selectedDateStr, reportKey]);

  useEffect(() => {
    if (goals.length > 0 && !selectedGoalId) {
      setSelectedGoalId(goals[0].id);
    }
  }, [goals, selectedGoalId]);

  const handleSave = () => {
    const goalTitle = goals.find((g) => g.id === selectedGoalId)?.title || selectedGoalId;

    saveDiaryEntry({
      date: selectedDateStr,
      answers: {
        gratitude: { text: gratitudeText },
        tomorrow: { text: tomorrowNotes },
      },
      overallMood: energyRating,
      goalReflection: goalMoved
        ? `Продвинулся к цели: ${goalTitle}`
        : 'Не продвинулся по цели сегодня',
    });

    setSavedSuccess(true);
    triggerSimulatedTelegramNotification(
      'Рефлексия сохранена',
      `Дневной отчет за ${format(selectedDate, 'd MMMM', { locale: ru })} зафиксирован!`
    );
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleSelectHistoryForEdit = (entry: DiaryEntry) => {
    try {
      const parsed = parseISO(entry.date);
      setSelectedDate(parsed);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // Fallback if parsing fails
    }
  };

  const energyLevels = ['Нет сил', 'Мало', 'Средне', 'Много', 'Полно'];

  const filteredHistory = reports.filter((entry) => {
    if (!historySearch.trim()) return true;
    const query = historySearch.toLowerCase();
    const dateMatch = entry.date.includes(query);
    const gratMatch = entry.answers?.gratitude?.text?.toLowerCase().includes(query);
    const tomMatch = entry.answers?.tomorrow?.text?.toLowerCase().includes(query);
    const goalMatch = entry.goalReflection?.toLowerCase().includes(query);
    return dateMatch || gratMatch || tomMatch || goalMatch;
  });

  return (
    <div className="flex-1 flex flex-col bg-mist dark:bg-page overflow-y-auto p-6 md:p-8 select-none">
      <div className="max-w-3xl mx-auto w-full space-y-8 py-4">
        {/* Header Eyebrow & Title */}
        <div className="text-center space-y-3">
          <span className="text-[11px] font-bold text-brand dark:text-blue-400 uppercase tracking-widest bg-blue-50 dark:bg-blue-950/60 px-3.5 py-1 rounded-full border border-blue-100 dark:border-blue-900/50 inline-flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-brand" />
            <span>ВЕЧЕРНЯЯ РЕФЛЕКСИЯ И ОТЧЕТ</span>
          </span>
          <h2 className="text-2xl md:text-3xl font-bold text-ink dark:text-ink tracking-tight">
            Дневной отчет и рефлексия
          </h2>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            Подводите итоги дня, оценивайте энергию и возвращайтесь к отчетам за любую дату.
          </p>
        </div>

        {/* Date Selector Timeline Navigation Bar */}
        <div className="bg-white dark:bg-mist p-4 rounded-2xl border border-gray-200 dark:border-gray-700/60 shadow-2xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectedDate((prev) => subDays(prev, 1))}
              className="p-1.5 hover:bg-gray-100 dark:hover:bg-page rounded-lg text-gray-600 dark:text-gray-300"
              title="Предыдущий день"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs font-bold text-ink dark:text-ink">
              <CalendarIcon className="w-4 h-4 text-brand" />
              <span>
                Отчет за: {format(selectedDate, 'd MMMM yyyy (EEEE)', { locale: ru })}
              </span>
            </div>
            <button
              onClick={() => setSelectedDate((prev) => addDays(prev, 1))}
              className="p-1.5 hover:bg-gray-100 dark:hover:bg-page rounded-lg text-gray-600 dark:text-gray-300"
              title="Следующий день"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectedDate(new Date())}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                isSameDay(selectedDate, new Date())
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-gray-100 dark:bg-page text-gray-700 dark:text-gray-300 hover:bg-gray-200'
              }`}
            >
              Сегодня
            </button>
            <input
              type="date"
              value={selectedDateStr}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(parseISO(e.target.value));
              }}
              className="bg-mist dark:bg-page text-xs font-semibold text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-lg px-2.5 py-1 focus:outline-none"
            />
          </div>
        </div>

        {/* Status Notification Badge for selected date */}
        <div className="flex items-center justify-between bg-white dark:bg-mist px-5 py-3 rounded-xl border border-gray-200 dark:border-gray-700 text-xs">
          <div className="flex items-center gap-2">
            {currentEntry ? (
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            ) : (
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            )}
            <span className="font-semibold text-ink dark:text-ink">
              {currentEntry
                ? `Отчет за ${format(selectedDate, 'd MMMM', { locale: ru })} уже сохранен. Вы можете изменить его ниже.`
                : `Заполните отчет за ${format(selectedDate, 'd MMMM', { locale: ru })}.`}
            </span>
          </div>

          {currentEntry && (
            <span className="text-[10px] font-bold text-[#047480] bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 px-2.5 py-0.5 rounded-full">
              Запись существует ✓
            </span>
          )}
        </div>

        {/* Main Card Form Wrapper */}
        <div className="bg-white dark:bg-mist p-6 md:p-8 rounded-2xl border border-gray-200 dark:border-gray-700/60 shadow-2xs space-y-8">
          <div className="space-y-4">
            <h3 className="font-semibold text-center">{selectedDateStr === format(new Date(), 'yyyy-MM-dd') ? 'Какая погода внутри?' : 'Какой была погода внутри?'}</h3>
            <div className="-mx-5 sm:mx-0"><MoodPicker date={selectedDateStr} today={format(new Date(), 'yyyy-MM-dd')} /></div>
          </div>

          {/* Question 1: Energy Rating */}
          <div className="space-y-4 text-center">
            <h3 className="font-semibold text-sm text-ink dark:text-ink">
              Сколько было энергии?
            </h3>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              {energyLevels.map((label, i) => ({ rating: i + 1, label })).map((item) => (
                <button
                  key={item.rating}
                  type="button"
                  onClick={() => setEnergyRating(item.rating)}
                  className={`w-14 h-14 rounded-2xl border flex flex-col items-center justify-center text-xl transition-all ${
                    energyRating === item.rating
                      ? 'bg-blue-50 border-2 border-brand text-brand scale-105 shadow-xs dark:bg-blue-950/60 dark:border-blue-400 dark:text-blue-300'
                      : 'bg-gray-50 dark:bg-page border-gray-200 dark:border-gray-700 hover:border-brand opacity-75 hover:opacity-100'
                  }`}
                  title={item.label}
                >
                  <span className="text-base font-semibold">{item.rating}</span>
                  <span className="text-[10px] mt-0.5 whitespace-nowrap">{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Question 2: Goal Movement */}
          <div className="space-y-3 pt-6 border-t border-gray-100 dark:border-gray-700/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-sm text-ink dark:text-ink">
                Продвинулись ли вы к своей ключевой цели?
              </h3>
              {goals.length > 0 && (
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-gray-400">Цель:</span>
                  <select
                    value={selectedGoalId}
                    onChange={(e) => setSelectedGoalId(e.target.value)}
                    className="bg-gray-100 dark:bg-page border border-gray-200 dark:border-gray-700 rounded-md px-2 py-1 text-xs font-semibold text-brand dark:text-blue-400 focus:outline-none"
                  >
                    {goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Yes / No Pill Switcher */}
            <div className="flex bg-gray-100 dark:bg-page p-1 rounded-xl max-w-xs mx-auto border border-gray-200 dark:border-gray-700">
              <button
                type="button"
                onClick={() => setGoalMoved(false)}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                  !goalMoved
                    ? 'bg-white dark:bg-mist text-gray-900 dark:text-white shadow-2xs font-bold'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Нет
              </button>
              <button
                type="button"
                onClick={() => setGoalMoved(true)}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                  goalMoved
                    ? 'bg-blue-600 text-white shadow-2xs font-bold'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Да
              </button>
            </div>
          </div>

          {/* Question 3: Gratitude */}
          <div className="space-y-2 pt-6 border-t border-gray-100 dark:border-gray-700/60">
            <h3 className="font-semibold text-sm text-ink dark:text-ink">
              За что вы благодарны сегодня?
            </h3>
            <textarea
              rows={3}
              value={gratitudeText}
              onChange={(e) => setGratitudeText(e.target.value)}
              placeholder="Маленькая победа, полезная встреча, приятный момент..."
              className="w-full bg-mist dark:bg-page p-3.5 text-xs rounded-xl border border-gray-200 dark:border-gray-700 text-ink dark:text-ink focus:outline-none focus:ring-1 focus:ring-brand placeholder:text-gray-400 resize-none"
            />
          </div>

          {/* Question 4: Tomorrow notes */}
          <div className="space-y-2 pt-6 border-t border-gray-100 dark:border-gray-700/60">
            <h3 className="font-semibold text-sm text-ink dark:text-ink">
              Заметки или мысли на завтра?
            </h3>
            <textarea
              rows={3}
              value={tomorrowNotes}
              onChange={(e) => setTomorrowNotes(e.target.value)}
              placeholder="О чём стоит помнить или на чём сфокусироваться..."
              className="w-full bg-mist dark:bg-page p-3.5 text-xs rounded-xl border border-gray-200 dark:border-gray-700 text-ink dark:text-ink focus:outline-none focus:ring-1 focus:ring-brand placeholder:text-gray-400 resize-none"
            />
          </div>

          {/* Submit Button */}
          <div className="pt-6 text-center space-y-2">
            <button
              type="button"
              onClick={handleSave}
              className="w-full max-w-xs mx-auto py-3 bg-blue-600 hover:bg-blue-600 text-white rounded-xl font-bold text-sm transition-all shadow-md flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>
                {savedSuccess
                  ? 'Сохранено ✓'
                  : currentEntry
                  ? 'Обновить отчет за день ✓'
                  : 'Завершить отчет ✓'}
              </span>
            </button>
            <p className="text-[11px] text-gray-400 font-medium">
              Отчет сохраняется локально и доступен на таймлайне.
            </p>
          </div>
        </div>

        {/* Section: Timeline History of Reports */}
        <div className="pt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="text-xs font-bold text-gray-700 dark:text-gray-200 uppercase tracking-wider flex items-center gap-2">
              <History className="w-4 h-4 text-brand" />
              <span>История прошлых отчетов ({reports.length})</span>
            </h4>

            {/* History Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Поиск по отчетам..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-mist border border-gray-200 dark:border-gray-700 text-ink dark:text-ink rounded-xl focus:outline-none focus:ring-1 focus:ring-brand"
              />
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="bg-white dark:bg-mist p-8 rounded-2xl border border-gray-200 dark:border-gray-700 text-center text-xs text-gray-400">
              {historySearch ? 'Отчеты по запросу не найдены' : 'Пока нет сохраненных отчетов'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredHistory.map((entry) => {
                const isSelectedForEdit = entry.date === selectedDateStr;

                return (
                  <div
                    key={entry.id}
                    className={`bg-white dark:bg-mist p-5 rounded-2xl border transition-all shadow-2xs space-y-3 text-xs ${
                      isSelectedForEdit
                        ? 'border-2 border-brand'
                        : 'border-gray-200 dark:border-gray-700 hover:border-blue-300'
                    }`}
                  >
                    {/* Entry Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 font-semibold border-b border-gray-100 dark:border-gray-700 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-brand font-bold">
                          {entry.date}
                        </span>
                        {isSelectedForEdit && (
                          <span className="text-[10px] font-bold bg-blue-50 text-brand px-2 py-0.5 rounded-md">
                            Текущий в редакторе
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        {entry.mood && <span className="flex items-center gap-1.5"><MoodIcon mood={entry.mood} className="size-6" />{moodName(entry.mood)}</span>}
                        {entry.overallMood && <span className="text-gray-500 font-bold bg-gray-100 dark:bg-page px-2.5 py-1 rounded-lg">
                          Энергия: {entry.overallMood}/5
                        </span>}

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setPreviewEntry(entry)}
                            className="p-1.5 text-gray-400 hover:text-brand hover:bg-blue-50 rounded-lg transition-colors"
                            title="Посмотреть отчет целиком"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleSelectHistoryForEdit(entry)}
                            className="p-1.5 text-gray-400 hover:text-brand hover:bg-blue-50 rounded-lg transition-colors"
                            title="Редактировать в редакторе"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deleteDiaryEntry(entry.id)}
                            className="p-1.5 text-gray-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Удалить этот отчет"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Content preview */}
                    {entry.goalReflection && (
                      <p className="text-[#047480] font-semibold text-[11px]">
                        🎯 {entry.goalReflection}
                      </p>
                    )}

                    {entry.answers?.gratitude?.text && (
                      <div className="text-gray-700 dark:text-gray-300 bg-mist dark:bg-page p-3 rounded-xl">
                        <span className="font-bold text-[10px] text-gray-400 uppercase block mb-1">
                          Благодарность дня:
                        </span>
                        <p className="italic">"{entry.answers.gratitude.text}"</p>
                      </div>
                    )}

                    {entry.answers?.tomorrow?.text && (
                      <div className="text-gray-600 dark:text-gray-400 text-[11px]">
                        <span className="font-bold text-[10px] text-gray-400 uppercase">
                          Заметки на завтра:{' '}
                        </span>
                        <span>{entry.answers.tomorrow.text}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Full Preview Modal */}
      {previewEntry && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-mist rounded-2xl max-w-lg w-full p-6 space-y-6 shadow-xl border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 pb-3">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-brand" />
                <h3 className="font-bold text-base text-ink dark:text-ink">
                  Отчет за {previewEntry.date}
                </h3>
              </div>
              <button
                onClick={() => setPreviewEntry(null)}
                className="text-gray-400 hover:text-gray-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between bg-blue-50 dark:bg-blue-950/60 p-3 rounded-xl border border-blue-100 dark:border-blue-900">
                <span className="font-bold text-blue-900 dark:text-blue-200">
                  Уровень энергии:
                </span>
                <span className="font-extrabold text-brand text-sm">
                  {previewEntry.overallMood} / 5
                </span>
              </div>

              {previewEntry.goalReflection && (
                <div className="space-y-1">
                  <span className="font-bold text-gray-400 uppercase text-[10px]">
                    Продвижение к цели
                  </span>
                  <p className="font-semibold text-[#047480] text-xs">
                    {previewEntry.goalReflection}
                  </p>
                </div>
              )}

              {previewEntry.answers?.gratitude?.text && (
                <div className="space-y-1">
                  <span className="font-bold text-gray-400 uppercase text-[10px]">
                    За что благодарны
                  </span>
                  <p className="bg-mist dark:bg-page p-3 rounded-xl text-gray-800 dark:text-gray-200 italic">
                    "{previewEntry.answers.gratitude.text}"
                  </p>
                </div>
              )}

              {previewEntry.answers?.tomorrow?.text && (
                <div className="space-y-1">
                  <span className="font-bold text-gray-400 uppercase text-[10px]">
                    Заметки на завтра
                  </span>
                  <p className="bg-mist dark:bg-page p-3 rounded-xl text-gray-800 dark:text-gray-200">
                    {previewEntry.answers.tomorrow.text}
                  </p>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-700">
              <button
                onClick={() => {
                  handleSelectHistoryForEdit(previewEntry);
                  setPreviewEntry(null);
                }}
                className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-xl text-xs hover:bg-blue-600 flex items-center gap-1.5"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Редактировать этот отчет</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

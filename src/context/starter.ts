import { addDays, format, startOfWeek, subDays } from 'date-fns';
import type { Contact, DiaryEntry, DiaryQuestion, Goal, Habit, HabitLog, Holiday, NoteItem, Task } from '../types';

/** Чем заполнено приложение при первом запуске. При входе в аккаунт примеры не переносятся (src/sync/records.ts). */
export function starter(now: Date) {
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });

  const initialGoals: Goal[] = [
    { id: 'g1', title: 'Личные цели', color: '#993700' },
    { id: 'g2', title: 'Карьера и проекты', color: '#1a3fe6' },
    { id: 'g3', title: 'Администрирование', color: '#505f76' },
    { id: 'g4', title: 'Здоровье и спорт', color: '#2e7d32' },
  ];

  const initialTasks: Task[] = [
    {
      id: 't1',
      title: 'Product Review',
      type: 'calendar',
      date: format(addDays(weekStart, 0), 'yyyy-MM-dd'),
      startTime: '09:00',
      endTime: '10:00',
      reminderAt: null,
      repeatRule: 'none',
      goalId: 'g1',
      note: 'Обзор ключевых метрик спринта и плана задач.',
      status: 'done',
      source: 'native',
      createdAt: now.toISOString(),
    },
    {
      id: 't2',
      title: 'Deep Work: UI Redesign',
      type: 'calendar',
      date: format(addDays(weekStart, 1), 'yyyy-MM-dd'),
      startTime: '11:00',
      endTime: '13:00',
      reminderAt: null,
      repeatRule: 'none',
      goalId: 'g2',
      note: 'Проработка макетов недельного сетки и вечернего дневника.',
      status: 'todo',
      source: 'native',
      createdAt: now.toISOString(),
    },
    {
      id: 't3',
      title: 'Gym Session',
      type: 'calendar',
      date: format(addDays(weekStart, 2), 'yyyy-MM-dd'),
      startTime: '14:00',
      endTime: '15:30',
      reminderAt: null,
      repeatRule: 'weekly',
      goalId: 'g4',
      note: 'Силовая тренировка, фулбоди.',
      status: 'todo',
      source: 'native',
      createdAt: now.toISOString(),
    },
    {
      id: 't4',
      title: 'Dr. Appointment',
      type: 'calendar',
      date: format(addDays(weekStart, 3), 'yyyy-MM-dd'),
      startTime: '10:00',
      endTime: '11:00',
      reminderAt: null,
      repeatRule: 'none',
      goalId: 'g4',
      note: 'Плановый осмотр у специалиста.',
      status: 'todo',
      source: 'google',
      externalEventId: 'google_evt_98213',
      createdAt: now.toISOString(),
    },
    {
      id: 't5',
      title: 'Dinner with Sarah',
      type: 'calendar',
      date: format(addDays(weekStart, 4), 'yyyy-MM-dd'),
      startTime: '18:00',
      endTime: '19:00',
      reminderAt: null,
      repeatRule: 'none',
      goalId: 'g1',
      note: 'Встреча в итальянском ресторане.',
      status: 'todo',
      source: 'apple',
      createdAt: now.toISOString(),
    },
    // Unassigned (Inbox) Tasks
    {
      id: 't6',
      title: 'Купить подарок на годовщину',
      type: 'unassigned',
      date: null,
      startTime: null,
      endTime: null,
      reminderAt: null,
      repeatRule: 'none',
      goalId: 'g1',
      note: 'Посмотреть варианты часов или украшений.',
      status: 'todo',
      source: 'native',
      createdAt: now.toISOString(),
    },
    {
      id: 't7',
      title: 'Подготовить Q4 предложение',
      type: 'unassigned',
      date: null,
      startTime: null,
      endTime: null,
      reminderAt: null,
      repeatRule: 'none',
      goalId: 'g2',
      note: 'Собрать статистику роста за прошлый квартал.',
      status: 'todo',
      source: 'native',
      createdAt: now.toISOString(),
    },
    {
      id: 't8',
      title: 'Позвонить провайдеру электричества',
      type: 'unassigned',
      date: null,
      startTime: null,
      endTime: null,
      reminderAt: null,
      repeatRule: 'none',
      goalId: 'g3',
      note: 'Уточнить показания счетчика за прошлый месяц.',
      status: 'todo',
      source: 'native',
      createdAt: now.toISOString(),
    },
    {
      id: 't9',
      title: 'Отменить абонемент в зал',
      type: 'unassigned',
      date: null,
      startTime: null,
      endTime: null,
      reminderAt: null,
      repeatRule: 'none',
      goalId: 'g4',
      note: 'Написать заявление менеджеру клуба.',
      status: 'todo',
      source: 'native',
      createdAt: now.toISOString(),
    },
    // Quick Tasks (Reminders)
    {
      id: 't10',
      title: 'Забрать посылку из СДЭК',
      type: 'quick',
      date: format(now, 'yyyy-MM-dd'),
      startTime: null,
      endTime: null,
      reminderAt: `${format(now, 'yyyy-MM-dd')} 17:00`,
      repeatRule: 'none',
      goalId: 'g3',
      note: 'Трек-код: 14829104',
      status: 'todo',
      source: 'native',
      createdAt: now.toISOString(),
    },
  ];

  const initialHabits: Habit[] = [
    { id: 'h1', title: 'Утренняя зарядка 15 мин', frequency: 'daily', color: '#1a3fe6' },
    { id: 'h2', title: 'Чтение книги 30 мин', frequency: 'daily', color: '#993700' },
    { id: 'h3', title: 'Тренировка в зале', frequency: '3x_week', color: '#2e7d32' },
    { id: 'h4', title: 'Вечерняя медитация', frequency: 'daily', color: '#6a1b9a' },
  ];

  // Generate habit logs for current week
  const initialHabitLogs: HabitLog[] = [];
  [0, 1, 2, 3, 4].forEach((dayOffset) => {
    const dStr = format(addDays(weekStart, dayOffset), 'yyyy-MM-dd');
    initialHabitLogs.push({ id: `hl_h1_${dStr}`, habitId: 'h1', date: dStr, done: true });
    if (dayOffset !== 1) {
      initialHabitLogs.push({ id: `hl_h2_${dStr}`, habitId: 'h2', date: dStr, done: true });
    }
    if (dayOffset === 0 || dayOffset === 2 || dayOffset === 4) {
      initialHabitLogs.push({ id: `hl_h3_${dStr}`, habitId: 'h3', date: dStr, done: true });
    }
  });

  const initialDiaryQuestions: DiaryQuestion[] = [
    { id: 'dq1', text: 'Как прошел сегодняшний день?', type: 'smileys', order: 1, active: true },
    { id: 'dq2', text: 'Главное внимание и победа дня', type: 'text', order: 2, active: true },
    { id: 'dq3', text: 'Уровень энергии и самочувствия (1–5)', type: 'scale', order: 3, active: true },
    {
      id: 'dq4',
      text: 'Стала ли я ближе к цели [Карьера и проекты] сегодня?',
      type: 'text',
      order: 4,
      active: true,
      goalId: 'g2',
    },
  ];

  const initialDiaryEntries: DiaryEntry[] = [
    {
      id: 'de_1',
      date: format(subDays(now, 1), 'yyyy-MM-dd'),
      answers: {
        dq1: { rating: 5, text: 'Отличный продуктивный день!' },
        dq2: { text: 'Закончила важный этап в проекте' },
        dq3: { rating: 4 },
        dq4: { text: 'Да, согласовали новый макет.' },
      },
      overallMood: 5,
      goalReflection: 'Продвинулась в задачах дизайна.',
    },
  ];

  const initialContacts: Contact[] = [
    {
      id: 'c1',
      name: 'Анна Иванова',
      birthday: format(addDays(now, 1), 'MM-dd'),
      phone: '+7 999 123-45-67',
      note: 'Коллега по дизайну. Любит книги по арту.',
    },
    {
      id: 'c2',
      name: 'Михаил Сергеев',
      birthday: '08-15',
      phone: '+7 903 555-12-34',
      note: 'Проектный менеджер',
    },
    {
      id: 'c3',
      name: 'Елена Кузнецова',
      birthday: '09-02',
      note: 'Сестра',
    },
  ];

  const initialHolidays: Holiday[] = [
    { id: 'hol1', countryCode: 'RU', date: format(now, 'yyyy-MM-dd'), title: 'День личной продуктивности' },
    { id: 'hol2', countryCode: 'RU', date: '2026-06-12', title: 'День России' },
    { id: 'hol3', countryCode: 'RU', date: '2026-09-01', title: 'День знаний' },
    { id: 'hol4', countryCode: 'RU', date: '2026-11-04', title: 'День народного единства' },
  ];

  const initialNotes: NoteItem[] = [
    {
      id: 'n1',
      title: 'Идеи по обновлению UI',
      content:
        '1. Добавить анимацию при завершении задачи\n2. Сделать быстрый переход по горячим клавишам\n3. Синхронизировать с Telegram ботом',
      updatedAt: now.toISOString(),
      pinned: true,
    },
    {
      id: 'n2',
      title: 'Список книг для чтения на месяц',
      content: '- Эссенциализм (Грег Маккеон)\n- Атомные привычки (Джеймс Клир)\n- Deep Work (Кэл Ньюпорт)',
      updatedAt: now.toISOString(),
    },
  ];

  return {
    goals: initialGoals, tasks: initialTasks, habits: initialHabits, habitLogs: initialHabitLogs, diaryQuestions: initialDiaryQuestions,
    diaryEntries: initialDiaryEntries, contacts: initialContacts, holidays: initialHolidays, notes: initialNotes,
  };
}

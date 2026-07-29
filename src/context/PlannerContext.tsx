import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  Task,
  Goal,
  Habit,
  HabitLog,
  DiaryQuestion,
  DiaryEntry,
  Contact,
  Holiday,
  NoteItem,
  UserSettings,
  ActiveScreen,
  CalendarViewMode,
  TaskType,
} from '../types';
import { format, addDays, subDays, startOfWeek, isSameDay } from 'date-fns';

interface TelegramToastNotification {
  id: string;
  title: string;
  message: string;
  taskId?: string;
  timestamp: string;
}

interface PlannerContextType {
  activeScreen: ActiveScreen;
  setActiveScreen: (screen: ActiveScreen) => void;
  calendarView: CalendarViewMode;
  setCalendarView: (view: CalendarViewMode) => void;
  currentDate: Date;
  setCurrentDate: (date: Date) => void;

  tasks: Task[];
  goals: Goal[];
  habits: Habit[];
  habitLogs: HabitLog[];
  diaryQuestions: DiaryQuestion[];
  diaryEntries: DiaryEntry[];
  contacts: Contact[];
  holidays: Holiday[];
  notes: NoteItem[];
  settings: UserSettings;

  // Task Actions
  addTask: (task: Omit<Task, 'id' | 'createdAt'>) => Task;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  toggleTaskDone: (id: string) => void;
  rescheduleTaskTomorrow: (id: string) => void;
  convertQuickToCalendar: (
    id: string,
    date: string,
    startTime: string,
    endTime: string
  ) => void;

  // Goal Actions
  addGoal: (goal: Omit<Goal, 'id'>) => void;
  updateGoal: (id: string, updates: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;

  // Habit Actions
  addHabit: (habit: Omit<Habit, 'id'>) => void;
  updateHabit: (id: string, updates: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  toggleHabitLog: (habitId: string, date: string) => void;

  // Diary Actions
  saveDiaryEntry: (entry: Omit<DiaryEntry, 'id'>) => void;
  deleteDiaryEntry: (id: string) => void;
  addDiaryQuestion: (question: Omit<DiaryQuestion, 'id'>) => void;
  updateDiaryQuestionOrder: (questions: DiaryQuestion[]) => void;
  deleteDiaryQuestion: (id: string) => void;

  // Contact Actions
  addContact: (contact: Omit<Contact, 'id'>) => void;
  deleteContact: (id: string) => void;

  // Note Actions
  addNote: (note: Omit<NoteItem, 'id' | 'updatedAt'>) => void;
  updateNote: (id: string, content: string, title?: string) => void;
  deleteNote: (id: string) => void;

  // Settings Actions
  updateSettings: (newSettings: Partial<UserSettings>) => void;
  toggleTheme: () => void;

  // Telegram Mock Notification
  activeTelegramToasts: TelegramToastNotification[];
  dismissTelegramToast: (id: string) => void;
  triggerSimulatedTelegramNotification: (title: string, message: string, taskId?: string) => void;

  // Helper Parser
  parseQuickInput: (text: string) => {
    title: string;
    type: TaskType;
    date: string | null;
    startTime: string | null;
    reminderAt: string | null;
  };
}

const PlannerContext = createContext<PlannerContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = 'zenith_planner_app_state_v1';

export const PlannerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('calendar');
  const [calendarView, setCalendarView] = useState<CalendarViewMode>('week');
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [activeTelegramToasts, setActiveTelegramToasts] = useState<TelegramToastNotification[]>([]);

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });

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
      createdAt: new Date().toISOString(),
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
      createdAt: new Date().toISOString(),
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
      createdAt: new Date().toISOString(),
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
      createdAt: new Date().toISOString(),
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
      createdAt: new Date().toISOString(),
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
      createdAt: new Date().toISOString(),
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
      createdAt: new Date().toISOString(),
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
      createdAt: new Date().toISOString(),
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
      createdAt: new Date().toISOString(),
    },
    // Quick Tasks (Reminders)
    {
      id: 't10',
      title: 'Забрать посылку из СДЭК',
      type: 'quick',
      date: todayStr,
      startTime: null,
      endTime: null,
      reminderAt: `${todayStr} 17:00`,
      repeatRule: 'none',
      goalId: 'g3',
      note: 'Трек-код: 14829104',
      status: 'todo',
      source: 'native',
      createdAt: new Date().toISOString(),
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
      date: format(subDays(new Date(), 1), 'yyyy-MM-dd'),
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
      birthday: format(addDays(new Date(), 1), 'MM-dd'),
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
    { id: 'hol1', countryCode: 'RU', date: format(new Date(), 'yyyy-MM-dd'), title: 'День личной продуктивности' },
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
      updatedAt: new Date().toISOString(),
      pinned: true,
    },
    {
      id: 'n2',
      title: 'Список книг для чтения на месяц',
      content: '- Эссенциализм (Грег Маккеон)\n- Атомные привычки (Джеймс Клир)\n- Deep Work (Кэл Ньюпорт)',
      updatedAt: new Date().toISOString(),
    },
  ];

  const initialSettings: UserSettings = {
    googleConnected: true,
    googleAccount: 'saruka109@gmail.com',
    googleTargetCalendar: 'Мой Планер',
    googleAutoSync: true,
    appleCalDavToken: 'ics_feed_usr_8f93k21a0984',
    telegramConnected: true,
    telegramChatId: '@user_zenith_hub',
    telegramAuthCode: '782-941',
    telegramTaskReminders: true,
    telegramHabitReminders: true,
    telegramMorningSummary: true,
    telegramEveningSummary: true,
    telegramSummaryTime: '09:00',
    telegramEveningTime: '21:00',
    theme: 'light',
    quickNote: '"Секрет продуктивности — не делать больше, а делать то, что действительно важно."',
    userCountry: 'RU',
  };

  // State setup with local storage backup
  const [tasks, setTasks] = useState<Task[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_tasks`);
    return saved ? JSON.parse(saved) : initialTasks;
  });

  const [goals, setGoals] = useState<Goal[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_goals`);
    return saved ? JSON.parse(saved) : initialGoals;
  });

  const [habits, setHabits] = useState<Habit[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_habits`);
    return saved ? JSON.parse(saved) : initialHabits;
  });

  const [habitLogs, setHabitLogs] = useState<HabitLog[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_habitLogs`);
    return saved ? JSON.parse(saved) : initialHabitLogs;
  });

  const [diaryQuestions, setDiaryQuestions] = useState<DiaryQuestion[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_diaryQuestions`);
    return saved ? JSON.parse(saved) : initialDiaryQuestions;
  });

  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_diaryEntries`);
    return saved ? JSON.parse(saved) : initialDiaryEntries;
  });

  const [contacts, setContacts] = useState<Contact[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_contacts`);
    return saved ? JSON.parse(saved) : initialContacts;
  });

  const [holidays, setHolidays] = useState<Holiday[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_holidays`);
    return saved ? JSON.parse(saved) : initialHolidays;
  });

  const [notes, setNotes] = useState<NoteItem[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_notes`);
    return saved ? JSON.parse(saved) : initialNotes;
  });

  const [settings, setSettings] = useState<UserSettings>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_settings`);
    return saved ? JSON.parse(saved) : initialSettings;
  });

  // Persist state updates
  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_tasks`, JSON.stringify(tasks));
  }, [tasks]);
  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_goals`, JSON.stringify(goals));
  }, [goals]);
  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_habits`, JSON.stringify(habits));
  }, [habits]);
  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_habitLogs`, JSON.stringify(habitLogs));
  }, [habitLogs]);
  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_diaryQuestions`, JSON.stringify(diaryQuestions));
  }, [diaryQuestions]);
  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_diaryEntries`, JSON.stringify(diaryEntries));
  }, [diaryEntries]);
  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_contacts`, JSON.stringify(contacts));
  }, [contacts]);
  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_holidays`, JSON.stringify(holidays));
  }, [holidays]);
  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_notes`, JSON.stringify(notes));
  }, [notes]);
  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_settings`, JSON.stringify(settings));
  }, [settings]);

  // Handle Dark / Light Theme class on root html
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Actions
  const addTask = (taskData: Omit<Task, 'id' | 'createdAt'>): Task => {
    const newTask: Task = {
      ...taskData,
      id: `t_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setTasks((prev) => [newTask, ...prev]);
    return newTask;
  };

  const updateTask = (id: string, updates: Partial<Task>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...updates } : t)));
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const toggleTaskDone = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          const nextStatus = t.status === 'done' ? 'todo' : 'done';
          return { ...t, status: nextStatus };
        }
        return t;
      })
    );
  };

  const rescheduleTaskTomorrow = (id: string) => {
    const tomorrowStr = format(addDays(new Date(), 1), 'yyyy-MM-dd');
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          return {
            ...t,
            date: tomorrowStr,
            status: 'rescheduled',
            reminderAt: t.reminderAt ? `${tomorrowStr} ${t.reminderAt.split(' ')[1] || '12:00'}` : null,
          };
        }
        return t;
      })
    );
  };

  const convertQuickToCalendar = (
    id: string,
    date: string,
    startTime: string,
    endTime: string
  ) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          return {
            ...t,
            type: 'calendar',
            date,
            startTime,
            endTime,
            reminderAt: null,
          };
        }
        return t;
      })
    );
  };

  const addGoal = (goalData: Omit<Goal, 'id'>) => {
    const newGoal: Goal = {
      ...goalData,
      id: `g_${Date.now()}`,
    };
    setGoals((prev) => [...prev, newGoal]);
  };

  const updateGoal = (id: string, updates: Partial<Goal>) => {
    setGoals((prev) => prev.map((g) => (g.id === id ? { ...g, ...updates } : g)));
  };

  const deleteGoal = (id: string) => {
    setGoals((prev) => prev.filter((g) => g.id !== id));
  };

  const addHabit = (habitData: Omit<Habit, 'id'>) => {
    const newHabit: Habit = {
      ...habitData,
      id: `h_${Date.now()}`,
    };
    setHabits((prev) => [...prev, newHabit]);
  };

  const updateHabit = (id: string, updates: Partial<Habit>) => {
    setHabits((prev) => prev.map((h) => (h.id === id ? { ...h, ...updates } : h)));
  };

  const deleteHabit = (id: string) => {
    setHabits((prev) => prev.filter((h) => h.id !== id));
    setHabitLogs((prev) => prev.filter((hl) => hl.habitId !== id));
  };

  const toggleHabitLog = (habitId: string, date: string) => {
    setHabitLogs((prev) => {
      const existing = prev.find((hl) => hl.habitId === habitId && hl.date === date);
      if (existing) {
        return prev.map((hl) => (hl.id === existing.id ? { ...hl, done: !hl.done } : hl));
      } else {
        return [
          ...prev,
          {
            id: `hl_${habitId}_${date}`,
            habitId,
            date,
            done: true,
          },
        ];
      }
    });
  };

  const saveDiaryEntry = (entry: Omit<DiaryEntry, 'id'>) => {
    setDiaryEntries((prev) => {
      const existingIndex = prev.findIndex((e) => e.date === entry.date);
      if (existingIndex >= 0) {
        const copy = [...prev];
        copy[existingIndex] = { ...copy[existingIndex], ...entry };
        return copy;
      } else {
        return [{ ...entry, id: `de_${Date.now()}` }, ...prev];
      }
    });
  };

  const deleteDiaryEntry = (id: string) => {
    setDiaryEntries((prev) => prev.filter((e) => e.id !== id));
  };

  const addDiaryQuestion = (q: Omit<DiaryQuestion, 'id'>) => {
    const newQ: DiaryQuestion = {
      ...q,
      id: `dq_${Date.now()}`,
    };
    setDiaryQuestions((prev) => [...prev, newQ]);
  };

  const updateDiaryQuestionOrder = (questions: DiaryQuestion[]) => {
    setDiaryQuestions(questions);
  };

  const deleteDiaryQuestion = (id: string) => {
    setDiaryQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const addContact = (contactData: Omit<Contact, 'id'>) => {
    const newContact: Contact = {
      ...contactData,
      id: `c_${Date.now()}`,
    };
    setContacts((prev) => [...prev, newContact]);
  };

  const deleteContact = (id: string) => {
    setContacts((prev) => prev.filter((c) => c.id !== id));
  };

  const addNote = (noteData: Omit<NoteItem, 'id' | 'updatedAt'>) => {
    const newNote: NoteItem = {
      ...noteData,
      id: `n_${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    setNotes((prev) => [newNote, ...prev]);
  };

  const updateNote = (id: string, content: string, title?: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id
          ? {
              ...n,
              content,
              title: title !== undefined ? title : n.title,
              updatedAt: new Date().toISOString(),
            }
          : n
      )
    );
  };

  const deleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const updateSettings = (newSettings: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...newSettings }));
  };

  const toggleTheme = () => {
    updateSettings({ theme: settings.theme === 'light' ? 'dark' : 'light' });
  };

  const dismissTelegramToast = (id: string) => {
    setActiveTelegramToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const triggerSimulatedTelegramNotification = (
    title: string,
    message: string,
    taskId?: string
  ) => {
    const newToast: TelegramToastNotification = {
      id: `tg_${Date.now()}`,
      title,
      message,
      taskId,
      timestamp: format(new Date(), 'HH:mm'),
    };
    setActiveTelegramToasts((prev) => [newToast, ...prev]);
  };

  // Parser helper
  const parseQuickInput = (text: string) => {
    const lower = text.toLowerCase().trim();
    let type: TaskType = 'quick';
    let date: string | null = null;
    let startTime: string | null = null;
    let reminderAt: string | null = null;

    // Check time pattern (e.g. "в 15:00" or "в 9:30")
    const timeMatch = lower.match(/в\s+(\d{1,2})[:.-](\d{2})/);
    const hourOnlyMatch = lower.match(/в\s+(\d{1,2})\s*(ч|часов)?$/);

    if (timeMatch) {
      const h = timeMatch[1].padStart(2, '0');
      const m = timeMatch[2];
      startTime = `${h}:${m}`;
    } else if (hourOnlyMatch) {
      const h = hourOnlyMatch[1].padStart(2, '0');
      startTime = `${h}:00`;
    }

    if (lower.includes('завтра')) {
      date = format(addDays(new Date(), 1), 'yyyy-MM-dd');
    } else if (lower.includes('сегодня') || startTime) {
      date = todayStr;
    }

    // Clean title from common trigger words
    let cleanTitle = text
      .replace(/созвон|встреча|напомнить|сегодня|завтра|в\s+\d{1,2}[:.-]\d{2}/gi, '')
      .trim();
    if (!cleanTitle) cleanTitle = text;

    if (startTime && date) {
      reminderAt = `${date} ${startTime}`;
    }

    return {
      title: cleanTitle,
      type,
      date,
      startTime,
      reminderAt,
    };
  };

  return (
    <PlannerContext.Provider
      value={{
        activeScreen,
        setActiveScreen,
        calendarView,
        setCalendarView,
        currentDate,
        setCurrentDate,

        tasks,
        goals,
        habits,
        habitLogs,
        diaryQuestions,
        diaryEntries,
        contacts,
        holidays,
        notes,
        settings,

        addTask,
        updateTask,
        deleteTask,
        toggleTaskDone,
        rescheduleTaskTomorrow,
        convertQuickToCalendar,

        addGoal,
        updateGoal,
        deleteGoal,

        addHabit,
        updateHabit,
        deleteHabit,
        toggleHabitLog,

        saveDiaryEntry,
        deleteDiaryEntry,
        addDiaryQuestion,
        updateDiaryQuestionOrder,
        deleteDiaryQuestion,

        addContact,
        deleteContact,

        addNote,
        updateNote,
        deleteNote,

        updateSettings,
        toggleTheme,

        activeTelegramToasts,
        dismissTelegramToast,
        triggerSimulatedTelegramNotification,

        parseQuickInput,
      }}
    >
      {children}
    </PlannerContext.Provider>
  );
};

export const usePlanner = () => {
  const context = useContext(PlannerContext);
  if (!context) {
    throw new Error('usePlanner must be used within a PlannerProvider');
  }
  return context;
};

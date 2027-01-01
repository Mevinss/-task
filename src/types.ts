import type { Mood } from './day/moods';
import type { Place } from './day/weather';

export type TaskType = 'calendar' | 'quick' | 'unassigned';
export type TaskStatus = 'todo' | 'done' | 'rescheduled';
export type TaskSource = 'native' | 'google' | 'apple';
export type RepeatRule = 'none' | 'daily' | 'weekly' | 'monthly';

export interface Task {
  id: string;
  title: string;
  type: TaskType;
  date: string | null; // YYYY-MM-DD
  startTime: string | null; // HH:mm
  endTime: string | null; // HH:mm
  reminderAt: string | null; // YYYY-MM-DD HH:mm
  repeatRule: RepeatRule;
  /** Дни недели для weekly: 1 – понедельник, 7 – воскресенье. Нет списка – день недели первой даты. */
  repeatDays?: number[];
  /** Последний день повторения и пропущенные дни. Есть только у правила, см. day/repeat.ts. */
  repeatUntil?: string;
  skip?: string[];
  goalId: string | null;
  note: string;
  status: TaskStatus;
  source: TaskSource;
  externalEventId?: string;
  createdAt: string;
}

export interface Goal {
  id: string;
  title: string;
  deadline?: string;
  color: string;
  /** Ориентир словами: по чему видно, что цель достигнута. */
  note?: string;
  linkedDiaryQuestion?: boolean;
}

export interface Habit {
  id: string;
  title: string;
  frequency: 'daily' | '3x_week' | 'weekly' | '5x_week';
  color: string;
  goalId?: string;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  done: boolean;
}

export type QuestionType = 'scale' | 'smileys' | 'text';

export interface DiaryQuestion {
  id: string;
  text: string;
  type: QuestionType;
  order: number;
  active: boolean;
  goalId?: string;
}

export interface DiaryEntry {
  id: string;
  date: string; // YYYY-MM-DD
  answers: Record<string, { rating?: number; text?: string }>;
  overallMood?: number;
  goalReflection?: string;
  mood?: Mood;
  causes?: string[];
  moodNote?: string;
  /** Симптомы аллергии, 0–3. */
  symptoms?: number;
  /** Индекс воздуха US AQI в момент отметки. */
  aqi?: number;
}

export interface Contact {
  id: string;
  name: string;
  birthday: string; // YYYY-MM-DD or MM-DD
  phone?: string;
  note?: string;
  avatar?: string;
}

export interface Holiday {
  id: string;
  countryCode: string;
  date: string; // YYYY-MM-DD or MM-DD
  title: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
  pinned?: boolean;
}

export interface UserSettings {
  /** Закрытые адреса iCal Google Календаря. Дают доступ на чтение, никому их не показываем. */
  calendars?: string[];
  theme: 'light' | 'dark';
  quickNote: string;
  userCountry: string;
  place?: Place | null;
  metrics?: string[];
  allergens?: string[];
}

export type ActiveScreen =
  | 'today'
  | 'calendar'
  | 'finance'
  | 'mood'
  | 'diary'
  | 'goals'
  | 'stats'
  | 'notes'
  | 'contacts'
  | 'settings';

export type CalendarViewMode = 'day' | 'week' | 'month';

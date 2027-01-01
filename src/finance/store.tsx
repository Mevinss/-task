import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { rejoin } from '../sync/base';
import { patchFinance, type Change } from '../sync/records';
import { dayKey, monthOf, type OperationFilter } from './calc';
import { emptyState } from './defaults';
import type { FinanceState, Operation } from './types';

const KEY = 'zenith_planner_app_state_v1_finance';

export type Page =
  | { name: 'overview' | 'categories' | 'insights' | 'savings' | 'subscriptions' | 'statement' | 'applePay' | 'chat' }
  | { name: 'operations'; filter: OperationFilter };

export type OperationDraft = Partial<Operation>;

function read(raw: string | null): FinanceState | null {
  if (!raw) return emptyState();
  try {
    const s = JSON.parse(raw);
    const ok = s?.version === 1 && [s.categories, s.accounts, s.operations, s.subscriptions].every(Array.isArray);
    return ok ? { ...emptyState(), ...s } : null;
  } catch {
    return null;
  }
}

function load(): { state: FinanceState; problem: string | null } {
  const raw = localStorage.getItem(KEY);
  const state = read(raw);
  if (state) return { state, problem: null };
  // Повреждённые данные не затираем: сохраняем копию рядом.
  try { localStorage.setItem(`${KEY}_broken_${Date.now()}`, raw!); } catch { /* места нет, копия останется только в основном ключе */ }
  // Иначе пустой учёт выглядел бы как удаление всех записей на всех устройствах.
  rejoin();
  return { state: emptyState(), problem: 'Не удалось прочитать сохранённые финансы. Их копия осталась в браузере, начат пустой учёт.' };
}

interface FinanceContextType {
  state: FinanceState;
  /** С undoLabel внизу появится «Вернуть». */
  apply: (change: (s: FinanceState) => FinanceState, undoLabel?: string) => void;
  applyRemote: (changes: Change[]) => void;
  undo: { label: string; run: () => void; close: () => void } | null;
  problem: string | null;
  today: string;
  month: string;
  setMonth: (m: string) => void;
  page: Page;
  go: (p: Page) => void;
  back: () => void;
  home: () => void;
  draft: OperationDraft | null;
  openOperation: (d?: OperationDraft) => void;
  closeOperation: () => void;
}

const FinanceContext = createContext<FinanceContextType | null>(null);

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [initial] = useState(load);
  const [state, setShown] = useState(initial.state);
  const latest = useRef(state);
  const setState = useCallback((s: FinanceState) => { latest.current = s; setShown(s); }, []);
  const [problem, setProblem] = useState(initial.problem);
  const [undoState, setUndoState] = useState<{ label: string; prev: FinanceState } | null>(null);
  const [today, setToday] = useState(() => dayKey(new Date()));
  const [month, setMonth] = useState(() => monthOf(today));
  const [pages, setPages] = useState<Page[]>([{ name: 'overview' }]);
  const [draft, setDraft] = useState<OperationDraft | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      setProblem('Браузер не дал сохранить изменения: закончилось место. После закрытия страницы они пропадут.');
    }
  }, [state]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY) return;
      const next = read(e.newValue);
      if (next) { setState(next); setUndoState(null); }
    };
    // Приложение на телефоне может быть открыто днями: дату обновляем при возвращении.
    const onVisible = () => { if (!document.hidden) setToday(dayKey(new Date())); };
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  useEffect(() => {
    if (!undoState) return;
    const t = setTimeout(() => setUndoState(null), 8000);
    return () => clearTimeout(t);
  }, [undoState]);

  const apply = useCallback((change: (s: FinanceState) => FinanceState, undoLabel?: string) => {
    const prev = latest.current;
    setState(change(prev));
    setUndoState(undoLabel ? { label: undoLabel, prev } : null);
  }, []);

  /** Изменения с другого устройства. «Вернуть» после них не должно их отменить. */
  const applyRemote = useCallback((changes: Change[]) => {
    setState(patchFinance(latest.current, changes));
    setUndoState((u) => u && { ...u, prev: patchFinance(u.prev, changes) });
  }, []);

  const value = useMemo<FinanceContextType>(() => ({
    state, apply, applyRemote, problem, today, month, setMonth,
    undo: undoState && { label: undoState.label, run: () => { setState(undoState.prev); setUndoState(null); }, close: () => setUndoState(null) },
    page: pages[pages.length - 1],
    go: (p) => setPages((x) => [...x, p]),
    back: () => setPages((x) => (x.length > 1 ? x.slice(0, -1) : x)),
    home: () => setPages([{ name: 'overview' }]),
    draft,
    openOperation: (d = {}) => setDraft(d),
    closeOperation: () => setDraft(null),
  }), [state, apply, problem, today, month, undoState, pages, draft]);

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
};

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance нужен внутри FinanceProvider');
  return ctx;
}

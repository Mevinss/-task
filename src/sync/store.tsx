import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePlanner } from '../context/PlannerContext';
import { useFinance } from '../finance/store';
import { explain, supabase, transport } from './client';
import { OtherAccount, syncOnce, type Joined } from './engine';
import { isFinance, type Change } from './records';

type Status =
  | { name: 'off' | 'signed-out' | 'syncing' | 'offline' }
  | { name: 'ok'; at: Date }
  | { name: 'error'; text: string }
  | { name: 'other-account'; email: string };

interface SyncContextType {
  status: Status;
  email: string | null;
  joined: Joined | null;
  /** Открыта ссылка из письма: нужно придумать новый пароль. */
  recovery: boolean;
  endRecovery: () => void;
  sync: () => void;
  signOut: () => Promise<void>;
}
const SyncContext = createContext<SyncContextType | null>(null);

const EVERY = 30_000;
const alone = <T,>(run: () => Promise<T>) => (navigator.locks ? navigator.locks.request('zenith-sync', run) : run());

export const SyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const planner = usePlanner();
  const finance = useFinance();
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [status, setStatus] = useState<Status>({ name: supabase ? 'signed-out' : 'off' });
  const [joined, setJoined] = useState<Joined | null>(null);
  const [recovery, setRecovery] = useState(false);
  const running = useRef(false);
  const again = useRef(false);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      const next = session?.user ? { id: session.user.id, email: session.user.email ?? '' } : null;
      setUser((old) => (old?.id === next?.id && old?.email === next?.email ? old : next));
      if (!next) { setStatus({ name: 'signed-out' }); setJoined(null); }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const show = useCallback((changes: Change[]) => {
    planner.applyRemote(changes.filter((c) => !isFinance(c)));
    finance.applyRemote(changes.filter(isFinance));
  }, [planner.applyRemote, finance.applyRemote]);

  const sync = useCallback(async () => {
    if (!supabase || !user) return;
    if (running.current) { again.current = true; return; }
    running.current = true;
    do {
      again.current = false;
      if (!navigator.onLine) { setStatus({ name: 'offline' }); break; }
      setStatus((s) => (s.name === 'ok' ? s : { name: 'syncing' }));
      try {
        const first = await alone(() => syncOnce(transport(supabase!, user.id), user, show));
        if (first) setJoined(first);
        setStatus({ name: 'ok', at: new Date() });
      } catch (e) {
        setStatus(e instanceof OtherAccount ? { name: 'other-account', email: e.email } : { name: 'error', text: explain(e) });
      }
    } while (again.current);
    running.current = false;
  }, [user, show]);

  // Своё изменение отправляем, когда человек сделал паузу.
  const { tasks, goals, habits, habitLogs, diaryQuestions, diaryEntries, contacts, holidays, notes, settings } = planner;
  useEffect(() => {
    if (!user) return;
    const t = setTimeout(sync, 1500);
    return () => clearTimeout(t);
  }, [sync, user, tasks, goals, habits, habitLogs, diaryQuestions, diaryEntries, contacts, holidays, notes, settings, finance.state]);

  useEffect(() => {
    if (!user) return;
    const wake = () => { if (!document.hidden) sync(); };
    const lost = () => setStatus({ name: 'offline' });
    const timer = setInterval(wake, EVERY);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    window.addEventListener('offline', lost);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      window.removeEventListener('offline', lost);
    };
  }, [sync, user]);

  const value = useMemo<SyncContextType>(() => ({
    status, email: user?.email ?? null, joined, recovery,
    endRecovery: () => setRecovery(false),
    sync,
    signOut: async () => { await supabase?.auth.signOut({ scope: 'local' }); },
  }), [status, user, joined, recovery, sync]);

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
};

export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync нужен внутри SyncProvider');
  return ctx;
}

export function statusText(s: Status): string {
  switch (s.name) {
    case 'off': return 'Не настроено: записи хранятся только в этом браузере';
    case 'signed-out': return 'Записи хранятся только в этом браузере';
    case 'syncing': return 'Синхронизирую…';
    case 'offline': return 'Нет сети. Изменения отправятся, когда она появится';
    case 'ok': return `Синхронизировано в ${s.at.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })}`;
    case 'error': return s.text;
    case 'other-account': return `На этом устройстве записи аккаунта ${s.email}`;
  }
}

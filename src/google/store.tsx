import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { addDays, format } from 'date-fns';
import { usePlanner } from '../context/PlannerContext';
import { byTime, type GoogleEvent } from './events';

const CACHE = 'zenith_planner_google_v1';
const FRESH = 15 * 60 * 1000;
const MAX_EVENTS = 4000;

export type LinkProblem = 'address' | 'closed' | 'google' | 'too-big' | 'offline' | 'broken';
export const PROBLEMS: Record<LinkProblem, string> = {
  address: 'Это не закрытый адрес iCal. Он начинается с https://calendar.google.com/calendar/ical/ и заканчивается на basic.ics.',
  closed: 'Google не открыл этот адрес. Возможно, скопирован общедоступный адрес, а нужен закрытый, или закрытый адрес сбросили.',
  google: 'Google Календарь не ответил. Попробуй ещё раз через минуту.',
  'too-big': 'Календарь слишком большой: файл больше 4 МБ.',
  offline: 'Нет связи. Проверь интернет.',
  broken: 'Файл календаря не прочитался.',
};
class LinkError extends Error { constructor(public problem: LinkProblem) { super(problem); } }
export const problemOf = (e: unknown): LinkProblem => (e instanceof LinkError ? e.problem : 'broken');

export interface Loaded { name: string; events: GoogleEvent[] }
interface Entry extends Loaded { at: number }
type Cache = Record<string, Entry>;

const range = (now: Date) => [format(addDays(now, -60), 'yyyy-MM-dd'), format(addDays(now, 365), 'yyyy-MM-dd')] as const;

export async function loadCalendar(address: string): Promise<Loaded> {
  let res: Response;
  try {
    res = await fetch('/api/google', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: address }), signal: AbortSignal.timeout(30000) });
  } catch { throw new LinkError(navigator.onLine ? 'google' : 'offline'); }
  if (!res.ok) {
    const { error } = await res.json().catch(() => ({ error: '' }));
    throw new LinkError(error in PROBLEMS ? error : 'google');
  }
  const text = await res.text();
  const { readCalendar } = await import('./ics');
  const [from, to] = range(new Date());
  const out = readCalendar(text, address, from, to);
  return { name: out.name, events: out.events.length > MAX_EVENTS ? [...out.events].sort((a, b) => a.date.localeCompare(b.date)).slice(0, MAX_EVENTS) : out.events };
}

const read = (): Cache => { try { return JSON.parse(localStorage.getItem(CACHE) ?? '{}') ?? {}; } catch { return {}; } };
const write = (c: Cache) => { try { localStorage.setItem(CACHE, JSON.stringify(c)); } catch { /* нет места: события просто загрузятся заново */ } };

interface Google {
  links: string[];
  calendars: Cache;
  problems: Record<string, LinkProblem>;
  loading: boolean;
  on: (date: string) => GoogleEvent[];
  refresh: (force?: boolean) => void;
  connect: (address: string, loaded: Loaded) => void;
  disconnect: (address: string) => void;
}
const Context = createContext<Google | null>(null);
const NONE: string[] = [];

export const GoogleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { settings, updateSettings } = usePlanner();
  const links = settings.calendars ?? NONE;
  const key = links.join('\n');
  const [cache, setCache] = useState<Cache>(read);
  const [problems, setProblems] = useState<Record<string, LinkProblem>>({});
  const [loading, setLoading] = useState(false);
  const latest = useRef(cache);
  const busy = useRef(false);
  const wanted = useRef(links);
  wanted.current = links;

  const keep = useCallback((next: Cache) => {
    // Отключённый календарь не должен оставаться на устройстве.
    latest.current = Object.fromEntries(Object.entries(next).filter(([a]) => wanted.current.includes(a)));
    write(latest.current);
    setCache(latest.current);
  }, []);

  const refresh = useCallback(async (force?: boolean) => {
    if (busy.current) return;
    const due = wanted.current.filter((a) => force || Date.now() - (latest.current[a]?.at ?? 0) > FRESH);
    if (!due.length) return;
    busy.current = true;
    setLoading(true);
    await Promise.all(due.map(async (a) => {
      try {
        const got = await loadCalendar(a);
        keep({ ...latest.current, [a]: { ...got, at: Date.now() } });
        setProblems(({ [a]: _, ...rest }) => rest);
      } catch (e) {
        setProblems((p) => ({ ...p, [a]: problemOf(e) }));
      }
    }));
    busy.current = false;
    setLoading(false);
  }, []);

  useEffect(() => {
    if (Object.keys(latest.current).some((a) => !links.includes(a))) keep(latest.current);
    refresh();
    const wake = () => { if (!document.hidden) refresh(); };
    const timer = setInterval(wake, FRESH);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); };
  }, [key]);

  const byDay = useMemo(() => {
    const out = new Map<string, GoogleEvent[]>();
    const seen = new Set<string>();
    for (const a of links) for (const e of cache[a]?.events ?? []) {
      // Одна встреча может быть сразу в двух подключённых календарях.
      if (seen.has(e.id)) continue;
      seen.add(e.id);
      out.set(e.date, [...(out.get(e.date) ?? []), e]);
    }
    out.forEach((l) => l.sort(byTime));
    return out;
  }, [cache, key]);

  const connect = (address: string, loaded: Loaded) => {
    const next = [...links.filter((a) => a !== address), address];
    wanted.current = next;
    keep({ ...latest.current, [address]: { ...loaded, at: Date.now() } });
    updateSettings({ calendars: next });
  };
  const disconnect = (address: string) => {
    const next = links.filter((a) => a !== address);
    wanted.current = next;
    keep(latest.current);
    updateSettings({ calendars: next });
  };

  return <Context.Provider value={{ links, calendars: cache, problems, loading, on: (d) => byDay.get(d) ?? [], refresh, connect, disconnect }}>{children}</Context.Provider>;
};

export const useGoogle = () => {
  const c = useContext(Context);
  if (!c) throw new Error('useGoogle must be used within GoogleProvider');
  return c;
};

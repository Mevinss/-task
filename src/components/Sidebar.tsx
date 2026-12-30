import React, { useState } from 'react';
import {
  BarChart3, BookOpen, Calendar as CalendarIcon, ChevronRight, CircleEllipsis, CloudSun, FileText, House, Moon, Plus, Settings as SettingsIcon, Sun, Target, Users, Wallet, type LucideIcon,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useFinance } from '../finance/store';
import { Button, Sheet } from '../finance/ui';
import { ActiveScreen } from '../types';

const ITEMS: { id: ActiveScreen; label: string; icon: LucideIcon }[] = [
  { id: 'today', label: 'Сегодня', icon: House },
  { id: 'calendar', label: 'Календарь', icon: CalendarIcon },
  { id: 'finance', label: 'Финансы', icon: Wallet },
  { id: 'mood', label: 'Эмоции', icon: CloudSun },
  { id: 'diary', label: 'Дневник', icon: BookOpen },
  { id: 'goals', label: 'Цели и привычки', icon: Target },
  { id: 'stats', label: 'Статистика', icon: BarChart3 },
  { id: 'notes', label: 'Заметки', icon: FileText },
  { id: 'contacts', label: 'Контакты', icon: Users },
  { id: 'settings', label: 'Настройки', icon: SettingsIcon },
];
const TABS: ActiveScreen[] = ['today', 'calendar', 'finance'];

function useNavigate() {
  const { setActiveScreen } = usePlanner();
  const { home } = useFinance();
  return (id: ActiveScreen) => { if (id === 'finance') home(); setActiveScreen(id); };
}

export const Sidebar: React.FC = () => {
  const { activeScreen, settings, toggleTheme } = usePlanner();
  const { openOperation } = useFinance();
  const navigate = useNavigate();
  const dark = settings.theme === 'dark';
  return (
    <aside className="hidden md:flex fixed left-0 top-0 h-full w-[228px] flex-col px-3.5 py-6 bg-page border-r border-line z-40 select-none overflow-y-auto">
      <p className="px-3 pb-5 text-xl font-semibold tracking-tight">Планер</p>
      <nav aria-label="Разделы" className="flex flex-col gap-1">
        {ITEMS.map(({ id, label, icon: I }) => {
          const on = activeScreen === id;
          return (
            <button key={id} type="button" aria-current={on ? 'page' : undefined} onClick={() => navigate(id)} className={`min-h-11 px-3 rounded-xl flex items-center gap-3 text-left ${on ? 'bg-mist font-semibold' : 'text-mut hover:text-ink'}`}>
              <I className="size-5 shrink-0" strokeWidth={1.8} aria-hidden />{label}
            </button>
          );
        })}
      </nav>
      <Button tone="accent" className="mt-5 px-3 shrink-0" onClick={() => openOperation()}><Plus className="size-5" strokeWidth={2.2} aria-hidden />Добавить трату</Button>
      <button type="button" onClick={toggleTheme} className="mt-auto min-h-11 px-3 flex items-center gap-3 text-mut hover:text-ink">
        {dark ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}{dark ? 'Светлая тема' : 'Тёмная тема'}
      </button>
    </aside>
  );
};

export const BottomNav: React.FC = () => {
  const { activeScreen, settings, toggleTheme } = usePlanner();
  const { openOperation } = useFinance();
  const navigate = useNavigate();
  const [more, setMore] = useState(false);
  const dark = settings.theme === 'dark';
  const tab = (label: string, I: LucideIcon, on: boolean, run: () => void, current?: boolean) => (
    <button type="button" aria-current={current ? 'page' : undefined} onClick={run} className={`min-h-14 min-w-0 flex flex-col items-center justify-center gap-1 text-[13px] ${on ? 'text-brand font-semibold' : 'text-mut'}`}><I className="size-6" strokeWidth={1.7} aria-hidden />{label}</button>
  );
  const go = (id: ActiveScreen) => { setMore(false); navigate(id); };
  return (
    <>
      <nav aria-label="Разделы" className="md:hidden shrink-0 grid grid-cols-5 items-center px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] bg-page border-t border-line select-none">
        {tab('Сегодня', House, activeScreen === 'today', () => go('today'), activeScreen === 'today')}
        {tab('Календарь', CalendarIcon, activeScreen === 'calendar', () => go('calendar'), activeScreen === 'calendar')}
        <button type="button" aria-label="Добавить трату" onClick={() => openOperation()} className="justify-self-center size-14 rounded-[18px] bg-accent text-on-accent grid place-items-center"><Plus className="size-6" strokeWidth={2.4} /></button>
        {tab('Финансы', Wallet, activeScreen === 'finance', () => go('finance'), activeScreen === 'finance')}
        {tab('Ещё', CircleEllipsis, !TABS.includes(activeScreen), () => setMore(true))}
      </nav>
      {more && (
        <Sheet title="Ещё" onClose={() => setMore(false)}>
          <div>
            {ITEMS.filter((i) => !TABS.includes(i.id)).map(({ id, label, icon: I }) => (
              <button key={id} type="button" onClick={() => go(id)} className="w-full min-h-15 flex items-center gap-3.5 border-t border-line text-left"><I className="size-6" strokeWidth={1.7} aria-hidden /><span className="flex-1">{label}</span><ChevronRight className="size-5 text-mut" aria-hidden /></button>
            ))}
            <button type="button" onClick={toggleTheme} className="w-full min-h-15 flex items-center gap-3.5 border-t border-line text-left">{dark ? <Sun className="size-6" strokeWidth={1.7} aria-hidden /> : <Moon className="size-6" strokeWidth={1.7} aria-hidden />}{dark ? 'Светлая тема' : 'Тёмная тема'}</button>
          </div>
        </Sheet>
      )}
    </>
  );
};

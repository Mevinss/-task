import React, { useEffect, useId, useRef } from 'react';
import {
  Apple, ArrowLeftRight, Banknote, Book, Briefcase, Bus, CalendarDays, Car, ChevronLeft, CircleEllipsis, Coffee, CreditCard, Dog, Dumbbell,
  Gift, GraduationCap, HeartPulse, House, Lightbulb, MessageCircle, PiggyBank, Plane, Plus, RefreshCw, Scale, Shirt, Smartphone, Sparkles, Ticket, Vault, X, type LucideIcon,
} from 'lucide-react';
import { useFinance } from './store';

export const ICONS: Record<string, [LucideIcon, string]> = {
  food: [Apple, 'Яблоко'], cafe: [Coffee, 'Чашка'], home: [Lightbulb, 'Лампа'], house: [House, 'Дом'], subs: [RefreshCw, 'Повтор'], clothes: [Shirt, 'Футболка'],
  self: [Sparkles, 'Искры'], gift: [Gift, 'Подарок'], bus: [Bus, 'Автобус'], car: [Car, 'Машина'], health: [HeartPulse, 'Сердце'], study: [GraduationCap, 'Учёба'],
  fun: [Ticket, 'Билет'], sport: [Dumbbell, 'Спорт'], travel: [Plane, 'Самолёт'], pet: [Dog, 'Питомец'], phone: [Smartphone, 'Телефон'], book: [Book, 'Книга'],
  work: [Briefcase, 'Работа'], cash: [Banknote, 'Купюра'], card: [CreditCard, 'Карта'], safe: [Vault, 'Сейф'], piggy: [PiggyBank, 'Копилка'], other: [CircleEllipsis, 'Другое'],
};
const SERVICE: Record<string, LucideIcon> = { calendar: CalendarDays, transfer: ArrowLeftRight, adjust: Scale, chat: MessageCircle };

export const Icon: React.FC<{ name: string; className?: string }> = ({ name, className = 'size-6' }) => {
  const I = SERVICE[name] ?? (ICONS[name] ?? ICONS.other)[0];
  return <I className={`${className} shrink-0`} strokeWidth={1.7} aria-hidden />;
};

const tones = {
  accent: 'bg-accent text-on-accent',
  dark: 'bg-ink text-page',
  soft: 'bg-mist text-ink',
};
export const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof tones }> = ({ tone = 'dark', className = '', type = 'button', ...p }) => (
  <button type={type} {...p} className={`min-h-12 px-5 rounded-2xl font-semibold flex items-center justify-center gap-2 disabled:opacity-50 ${tones[tone]} ${className}`} />
);

export const LinkButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className = '', ...p }) => (
  <button type="button" {...p} className={`min-h-11 px-1 text-[15px] font-semibold text-brand ${className}`} />
);

export const Bar: React.FC<{ value: number; accent?: boolean }> = ({ value, accent }) => (
  <span className="block h-1.5 rounded-full bg-mist overflow-hidden" aria-hidden>
    <span className={`block h-full rounded-full ${accent ? 'bg-accent' : 'bg-brand'}`} style={{ width: `${Math.max(0, Math.min(100, value * 100))}%` }} />
  </span>
);

export const Screen: React.FC<{ title: string; action?: React.ReactNode; children: React.ReactNode }> = ({ title, action, children }) => {
  const { back } = useFinance();
  return (
    <div className="w-full max-w-3xl mx-auto px-5 md:px-10 pt-[max(1rem,env(safe-area-inset-top))] md:pt-8 pb-10">
      <header className="flex items-center gap-1 min-h-12 mb-4">
        <button type="button" onClick={back} aria-label="Назад" className="size-11 -ml-3 grid place-items-center rounded-xl"><ChevronLeft className="size-6" /></button>
        <h1 className="flex-1 min-w-0 text-2xl font-semibold tracking-tight">{title}</h1>
        {action}
      </header>
      {children}
    </div>
  );
};

/** Окно снизу на телефоне, по центру на ноутбуке. Фокус и Esc держит сам dialog. */
export const Sheet: React.FC<{ title: string; onClose: () => void; footer?: React.ReactNode; onSubmit?: () => void; children: React.ReactNode }> = ({ title, onClose, footer, onSubmit, children }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); e.stopPropagation(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="sheet m-0 mt-auto md:m-auto w-full max-w-none md:max-w-lg max-h-[96dvh] bg-page text-ink rounded-t-3xl md:rounded-3xl p-0 overflow-hidden"
    >
      <form className="flex flex-col max-h-[96dvh]" noValidate onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); onSubmit?.(); }}>
        <header className="flex items-center justify-between pl-5 pr-3 pt-4 pb-2">
          <h2 id={id} className="text-xl font-semibold tracking-tight">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Закрыть" className="size-11 grid place-items-center rounded-xl"><X className="size-6" /></button>
        </header>
        <div className="flex-1 min-h-0 overflow-y-auto px-5 pt-1 pb-4 flex flex-col gap-4">{children}</div>
        {footer && <footer className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col gap-3">{footer}</footer>}
      </form>
    </dialog>
  );
};

export const fieldClass = 'w-full h-12 px-3.5 rounded-xl border border-line bg-page text-ink text-base';
export const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({ label, hint, children }) => (
  <label className="flex flex-col gap-1.5 min-w-0">
    <span className="text-sm font-semibold">{label}</span>
    {children}
    {hint && <span className="text-[13px] text-mut">{hint}</span>}
  </label>
);

export const Problem: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p role="alert" className="text-[15px] font-semibold text-accent-text">{children}</p>
);

export const Chip: React.FC<{ on: boolean; onClick: () => void; children: React.ReactNode }> = ({ on, onClick, children }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={`min-h-11 px-4 rounded-full text-[15px] flex items-center gap-2 ${on ? 'bg-accent text-on-accent font-semibold' : 'bg-mist'}`}>{children}</button>
);

export const Tabs = <V extends string>({ value, options, onChange, label }: { value: V; options: [V, string][]; onChange: (v: V) => void; label: string }) => (
  <div role="group" aria-label={label} className="flex p-1 rounded-2xl bg-mist">
    {options.map(([v, l]) => (
      <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} className={`flex-1 min-h-11 rounded-xl text-[15px] ${v === value ? 'bg-page font-semibold' : 'text-mut'}`}>{l}</button>
    ))}
  </div>
);

export const AddIcon = () => <Plus className="size-5" strokeWidth={2.2} aria-hidden />;

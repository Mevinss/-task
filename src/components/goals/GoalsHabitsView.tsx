import { expand } from '../../day/repeat';
import React, { useMemo, useState } from 'react';
import { addDays, parseISO } from 'date-fns';
import { Check, ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import { daysText, plural } from '../../day/moods';
import { dateLabel, dayKey } from '../../finance/calc';
import { useFinance } from '../../finance/store';
import { Bar, Button, Field, LinkButton, Problem, Sheet, fieldClass } from '../../finance/ui';
import { samples } from '../../sync/records';
import type { Goal, Habit } from '../../types';
import { PER_WEEK, goalProgress, habitStreak, ownRecords, weekDays, weekOf } from '../stats/stats';

const COLORS: [string, string][] = [['#3E5CFF', 'Синий'], ['#047480', 'Бирюзовый'], ['#C14B00', 'Терракотовый'], ['#10B981', 'Зелёный'], ['#8B5CF6', 'Фиолетовый']];
const FREQUENCY: [Habit['frequency'], string][] = [['daily', 'Каждый день'], ['5x_week', '5 раз в неделю'], ['3x_week', '3 раза в неделю'], ['weekly', 'Раз в неделю']];
const WEEKDAYS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const h3 = 'text-lg font-semibold';

const Colors: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => {
  // Свой прежний цвет остаётся в списке, даже если его нет в наборе.
  const list = COLORS.some(([c]) => c === value) ? COLORS : [[value, 'Текущий'] as [string, string], ...COLORS];
  return (
    <div role="group" aria-label="Цвет" className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">Цвет</span>
      <div className="flex flex-wrap gap-1">
        {list.map(([c, name]) => (
          <button key={c} type="button" aria-label={name} aria-pressed={c === value} onClick={() => onChange(c)} className="size-11 grid place-items-center">
            <span className="size-8 rounded-full grid place-items-center text-white" style={{ backgroundColor: c }}>{c === value && <Check className="size-5" strokeWidth={3} aria-hidden />}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

/** Удаление в два нажатия: вернуть удалённое нельзя. */
const Remove: React.FC<{ label: string; warning: string; onRemove: () => void }> = ({ label, warning, onRemove }) => {
  const [asked, setAsked] = useState(false);
  if (!asked) return <LinkButton onClick={() => setAsked(true)}>{label}</LinkButton>;
  return <div className="flex flex-col gap-3"><Problem>{warning}</Problem><Button tone="soft" onClick={onRemove}>Да, удалить</Button></div>;
};

const GoalSheet: React.FC<{ goal?: Goal; onClose: () => void }> = ({ goal, onClose }) => {
  const { addGoal, updateGoal, deleteGoal } = usePlanner();
  const [title, setTitle] = useState(goal?.title ?? '');
  const [note, setNote] = useState(goal?.note ?? '');
  const [color, setColor] = useState(goal?.color ?? COLORS[0][0]);
  const [error, setError] = useState('');
  const save = () => {
    if (!title.trim()) return setError('Впиши название цели');
    const data = { title: title.trim(), note: note.trim() || undefined, color };
    if (goal) updateGoal(goal.id, data); else addGoal(data);
    onClose();
  };
  return (
    <Sheet title={goal ? 'Цель' : 'Новая цель'} onClose={onClose} onSubmit={save} footer={<>{error && <Problem>{error}</Problem>}<Button type="submit" tone="accent">Сохранить</Button></>}>
      <Field label="Название"><input autoFocus={!goal} value={title} onChange={(e) => { setTitle(e.target.value); setError(''); }} placeholder="Выучить испанский" className={fieldClass} /></Field>
      <Field label="Ориентир" hint="Необязательно: по чему будет видно, что цель достигнута"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Уровень B1" className={fieldClass} /></Field>
      <Colors value={color} onChange={setColor} />
      {goal && <Remove label="Удалить цель" warning="Цель удалится насовсем. Её дела и привычки останутся." onRemove={() => { deleteGoal(goal.id); onClose(); }} />}
    </Sheet>
  );
};

const HabitSheet: React.FC<{ habit?: Habit; onClose: () => void }> = ({ habit, onClose }) => {
  const { goals, addHabit, updateHabit, deleteHabit } = usePlanner();
  const [title, setTitle] = useState(habit?.title ?? '');
  const [frequency, setFrequency] = useState<Habit['frequency']>(habit?.frequency ?? 'daily');
  const [color, setColor] = useState(habit?.color ?? COLORS[0][0]);
  const [goalId, setGoalId] = useState(goals.some((g) => g.id === habit?.goalId) ? habit!.goalId! : '');
  const [error, setError] = useState('');
  const save = () => {
    if (!title.trim()) return setError('Впиши название привычки');
    const data = { title: title.trim(), frequency, color, goalId: goalId || undefined };
    if (habit) updateHabit(habit.id, data); else addHabit(data);
    onClose();
  };
  return (
    <Sheet title={habit ? 'Привычка' : 'Новая привычка'} onClose={onClose} onSubmit={save} footer={<>{error && <Problem>{error}</Problem>}<Button type="submit" tone="accent">Сохранить</Button></>}>
      <Field label="Название"><input autoFocus={!habit} value={title} onChange={(e) => { setTitle(e.target.value); setError(''); }} placeholder="Читать 20 минут" className={fieldClass} /></Field>
      <Field label="Как часто"><select value={frequency} onChange={(e) => setFrequency(e.target.value as Habit['frequency'])} className={fieldClass}>{FREQUENCY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      <Field label="К какой цели относится"><select value={goalId} onChange={(e) => setGoalId(e.target.value)} className={fieldClass}><option value="">Без цели</option>{goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}</select></Field>
      <Colors value={color} onChange={setColor} />
      {habit && <Remove label="Удалить привычку" warning="Привычка удалится насовсем вместе со всеми отметками." onRemove={() => { deleteHabit(habit.id); onClose(); }} />}
    </Sheet>
  );
};

type Open = { kind: 'goal'; id?: string } | { kind: 'habit'; id?: string } | null;

export const GoalsHabitsView: React.FC = () => {
  const { goals, habits, habitLogs, toggleHabitLog, tasks, diaryEntries, contacts, notes, holidays } = usePlanner();
  const { today } = useFinance();
  const [monday, setMonday] = useState(() => weekOf(today));
  const [open, setOpen] = useState<Open>(null);

  const own = useMemo(
    () => ownRecords({ tasks, habits, habitLogs, diaryEntries, operations: [] }, samples({ tasks, habitLogs, diaryEntries, contacts, notes, holidays }, new Date())).tasks,
    [tasks, habits, habitLogs, diaryEntries, contacts, notes, holidays],
  );
  const counted = useMemo(() => expand(own, today), [own, today]);
  const marked = useMemo(() => new Set(habitLogs.filter((l) => l.done).map((l) => `${l.habitId} ${l.date}`)), [habitLogs]);
  const days = weekDays(monday);
  const current = monday >= weekOf(today);
  const move = (by: number) => setMonday(dayKey(addDays(parseISO(monday), by)));
  const doneToday = habits.filter((h) => marked.has(`${h.id} ${today}`)).length;
  const cells = 'grid grid-cols-7 md:w-[22rem] md:shrink-0';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-6xl mx-auto px-5 md:px-10 pt-5 md:pt-7 pb-10 flex flex-col gap-10">
        <section>
          <div className="flex items-center justify-between min-h-11 pb-1"><h3 className={h3}>Цели</h3><LinkButton onClick={() => setOpen({ kind: 'goal' })}>Добавить цель</LinkButton></div>
          {!goals.length && <p className="border-t border-line py-4 text-mut">Целей пока нет.</p>}
          <ul className="grid md:grid-cols-2 md:gap-x-12">
            {goals.map((g) => {
              const p = goalProgress(g.id, counted);
              const linked = habits.filter((h) => h.goalId === g.id).length;
              return (
                <li key={g.id} className="border-t border-line">
                  <button type="button" onClick={() => setOpen({ kind: 'goal', id: g.id })} className="w-full h-full py-4 flex flex-col gap-1.5 text-left">
                    <span className="w-full flex items-baseline gap-2.5">
                      <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: g.color }} aria-hidden />
                      <span className="flex-1 min-w-0 break-words font-semibold">{g.title}</span>
                      {p && <strong className="font-semibold whitespace-nowrap">{Math.round((p.done / p.all) * 100)}%</strong>}
                    </span>
                    {g.note && <span className="text-[15px]">{g.note}</span>}
                    {p && <span className="w-full"><Bar value={p.done / p.all} /></span>}
                    <span className="text-sm text-mut">{p ? `сделано ${p.done} из ${plural(p.all, 'дела', 'дел', 'дел')}` : 'дел пока нет'}{linked > 0 && `, ${plural(linked, 'привычка', 'привычки', 'привычек')}`}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {goals.length > 0 && <p className="border-t border-line pt-3 text-sm text-mut">Прогресс считается по делам цели. Чтобы добавить к ней дело, открой его и выбери цель в поле «Привязка к цели».</p>}
        </section>

        <section>
          <div className="flex items-center justify-between min-h-11"><h3 className={h3}>Привычки</h3><LinkButton onClick={() => setOpen({ kind: 'habit' })}>Добавить привычку</LinkButton></div>
          {!habits.length ? (
            <p className="mt-1 border-t border-line py-4 text-mut">Привычек пока нет.</p>
          ) : (
            <>
              <p className="text-mut">Сегодня отмечено {doneToday} из {habits.length}</p>
              <div className="mt-3 flex flex-col md:flex-row md:items-end md:justify-between gap-2 pb-2">
                <div className="flex items-center -ml-3">
                  <button type="button" aria-label="Предыдущая неделя" onClick={() => move(-7)} className="size-11 grid place-items-center"><ChevronLeft className="size-6" /></button>
                  <span role="status" className="font-semibold">{dateLabel(days[0])} – {dateLabel(days[6])}</span>
                  <button type="button" aria-label="Следующая неделя" disabled={current} onClick={() => move(7)} className="size-11 grid place-items-center disabled:opacity-30"><ChevronRight className="size-6" /></button>
                  {!current && <LinkButton onClick={() => setMonday(weekOf(today))}>К этой неделе</LinkButton>}
                </div>
                <div className={`${cells} text-center text-sm`} aria-hidden>{days.map((d, i) => <span key={d} className={d === today ? 'font-semibold' : 'text-mut'}>{WEEKDAYS[i]}</span>)}</div>
              </div>
              <ul>
                {habits.map((h) => {
                  const norm = PER_WEEK[h.frequency] ?? 7;
                  const done = days.filter((d) => marked.has(`${h.id} ${d}`)).length;
                  const s = habitStreak(h, habitLogs, today);
                  const streak = s.count > 1 ? `, ${s.unit === 'day' ? daysText(s.count) : plural(s.count, 'неделя', 'недели', 'недель')} подряд` : '';
                  return (
                    <li key={h.id} className="border-t border-line py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                      <button type="button" onClick={() => setOpen({ kind: 'habit', id: h.id })} className="min-h-11 flex-1 min-w-0 flex items-center gap-2.5 text-left">
                        <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: h.color }} aria-hidden />
                        <span className="flex-1 min-w-0"><span className="block break-words">{h.title}</span><span className="block text-sm text-mut">{done} из {norm} за неделю{streak}</span></span>
                        <Pencil className="size-4 text-mut shrink-0 md:mr-6" aria-hidden />
                      </button>
                      <div className={cells}>
                        {days.map((d) => {
                          const on = marked.has(`${h.id} ${d}`);
                          return (
                            <button key={d} type="button" aria-pressed={on} disabled={d > today} aria-label={`${h.title}, ${dateLabel(d)}`} onClick={() => toggleHabitLog(h.id, d)} className="h-11 grid place-items-center disabled:opacity-40">
                              <span className={`size-9 rounded-full grid place-items-center text-sm ${on ? 'bg-brand text-page' : d === today ? 'bg-mist font-semibold ring-2 ring-accent' : 'bg-mist'}`}>{on ? <Check className="size-5" strokeWidth={2.6} aria-hidden /> : Number(d.slice(8))}</span>
                            </button>
                          );
                        })}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      </div>
      {open?.kind === 'goal' && <GoalSheet goal={goals.find((g) => g.id === open.id)} onClose={() => setOpen(null)} />}
      {open?.kind === 'habit' && <HabitSheet habit={habits.find((h) => h.id === open.id)} onClose={() => setOpen(null)} />}
    </div>
  );
};

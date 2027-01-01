import { balance, byCategory, comparison, daysLeft, inMonth, money, monthOf, perMonth, savingsHistory, savingsTotal, shiftMonth, spentBy, totalIncome, totalSpent, type OperationFilter } from '../finance/calc';
import { byNewest } from '../finance/calc';
import type { FinanceState, Operation } from '../finance/types';

/** Что планер отправил для ответа: подпись и, если есть, список этих операций на экране. */
export interface Source { label: string; page?: OperationFilter | 'savings' | 'subscriptions' }
type Args = Record<string, unknown>;
export interface Result { data: Record<string, unknown>; source?: Source }

const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const title = (m: string) => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
const isMonth = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const isDay = (v: unknown): v is string => typeof v === 'string' && isMonth(v.slice(0, 7)) && /^.{7}-(0[1-9]|[12]\d|3[01])$/.test(v);
const bad = (error: string): Result => ({ data: { error } });
const percent = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : undefined);

/**
 * Название, которое можно отправить: магазин из Apple Pay или выписки.
 * Собственные заметки, имена людей из переводов и длинные номера остаются в планере.
 */
export function shopName(op: Operation): string {
  if (((op.via === 'manual' || op.via === 'telegram') && !op.demo) || (op.kind !== 'expense' && op.kind !== 'refund')) return '';
  const person = /^\p{Lu}\p{Ll}+(\s\p{Lu}\p{Ll}+)?\s\p{Lu}\.?$/u.test(op.note.trim());
  return person || /перевод|transfer|\d{6,}|@|\*\d{3,}/iu.test(op.note) ? '' : op.note.trim().slice(0, 80);
}

export function runTool(name: string, args: Args, s: FinanceState, today: string): Result {
  const now = monthOf(today);
  const catName = (id?: string) => s.categories.find((c) => c.id === id)?.name ?? 'Без категории';
  const list = (ops: Operation[], limits: boolean) => {
    const total = totalSpent(ops);
    const known = [...byCategory(ops)].sort((a, b) => b[1] - a[1]);
    const rest = total - known.reduce((n, [, v]) => n + v, 0);
    return [...known.map(([id, v]) => {
      const limit = limits ? s.categories.find((c) => c.id === id)?.limit : undefined;
      return { category: catName(id), spent: money(v), share: percent(v, total), ...(limit ? { limit: money(limit), [v > limit ? 'over_limit' : 'left_of_limit']: money(Math.abs(limit - v)) } : {}) };
    }), ...(rest ? [{ category: 'Без категории', spent: money(rest) }] : [])];
  };

  if (name === 'totals') {
    if (!isMonth(args.from) || !isMonth(args.to) || args.from > args.to) return bad('Нужны месяцы from и to в виде ГГГГ-ММ');
    if (shiftMonth(args.from, 11) < args.to) return bad('Не больше 12 месяцев за раз');
    const months: string[] = [];
    for (let m = args.from; m <= args.to; m = shiftMonth(m, 1)) months.push(m);
    const all = s.operations.filter((o) => months.includes(monthOf(o.date)));
    return {
      data: {
        months: months.map((m) => {
          const ops = inMonth(s.operations, m), spent = totalSpent(ops), left = daysLeft(m, today), rest = (s.monthLimit ?? 0) - spent;
          if (!ops.length) return { month: title(m), note: 'операций нет' };
          return {
            month: title(m), finished: m < now, spent: money(spent), income: money(totalIncome(ops)), categories: list(ops, true),
            ...(s.monthLimit ? { month_limit: money(s.monthLimit), [rest < 0 ? 'over_limit' : 'left_of_limit']: money(Math.abs(rest)) } : {}),
            ...(left ? { days_left_with_today: left, average_spent_per_day: money(Math.round(spent / Number(today.slice(8)) / 100) * 100), ...(s.monthLimit && rest > 0 ? { can_spend_per_day: money(Math.floor(rest / left / 100) * 100) } : {}) } : {}),
          };
        }),
        ...(months.length > 1 ? { whole_period: { spent: money(totalSpent(all)), income: money(totalIncome(all)), categories: list(all, false) } } : {}),
      },
      source: { label: `итоги: ${title(args.from)}${args.from === args.to ? '' : ` – ${title(args.to)}`}`, page: args.from === args.to ? { month: args.from } : undefined },
    };
  }

  if (name === 'compare') {
    if (!isMonth(args.month)) return bad('Нужен month в виде ГГГГ-ММ');
    const c = comparison(s.operations, args.month, today);
    if (!c.hasPrev) return { data: { note: `За ${title(c.prevMonth)} трат нет, сравнить не с чем` } };
    const a = byCategory(c.now), b = byCategory(c.prev);
    const change = (v: number) => (v > 0 ? `больше на ${money(v)}` : v < 0 ? `меньше на ${money(-v)}` : 'столько же');
    return {
      data: {
        month: title(args.month), compared_with: title(c.prevMonth), days: c.partial ? `только первые ${c.upto} дней обоих месяцев` : 'месяцы целиком',
        spent: money(totalSpent(c.now)), spent_before: money(totalSpent(c.prev)), change: change(c.diff),
        categories: [...new Set([...a.keys(), ...b.keys()])].map((id) => ({ id, d: (a.get(id) ?? 0) - (b.get(id) ?? 0) })).sort((x, y) => y.d - x.d)
          .map(({ id, d }) => ({ category: catName(id), spent: money(a.get(id) ?? 0), before: money(b.get(id) ?? 0), change: change(d) })),
      },
      source: { label: `сравнение: ${title(args.month)} и ${title(c.prevMonth)}`, page: { month: args.month } },
    };
  }

  if (name === 'operations') {
    const { from, to, kind } = args;
    if (!isDay(from) || !isDay(to) || from > to) return bad('Нужны дни from и to в виде ГГГГ-ММ-ДД');
    if (kind !== 'expense' && kind !== 'income') return bad('kind: expense или income');
    const wanted = String(args.category ?? '').trim().toLowerCase();
    const ids = s.categories.filter((c) => c.name.trim().toLowerCase() === wanted).map((c) => c.id);
    if (wanted && !ids.length) return bad(`Такой категории нет. Есть: ${s.categories.map((c) => c.name).join(', ')}`);
    const shop = String(args.shop ?? '').trim().toLowerCase();
    const ops = s.operations.filter((o) => o.date >= from && o.date <= to && (kind === 'income' ? o.kind === 'income' : spentBy(o) !== 0) && (!wanted || ids.includes(o.categoryId ?? '')) && (!shop || shopName(o).toLowerCase().includes(shop)));
    ops.sort(args.sort === 'amount' ? (a, b) => b.amount - a.amount : byNewest);
    const count = Math.max(1, Math.min(30, Math.floor(Number(args.limit)) || 15));
    const whole = from.slice(0, 7) === to.slice(0, 7);
    return {
      data: {
        count: ops.length, total: money(kind === 'income' ? totalIncome(ops) : totalSpent(ops)), shown: Math.min(count, ops.length),
        operations: ops.slice(0, count).map((o) => ({ date: o.date, amount: money(o.amount), category: catName(o.categoryId), ...(o.kind === 'refund' ? { refund: true } : {}), ...(shopName(o) ? { shop: shopName(o) } : {}) })),
        note: 'Собственные заметки и имена людей планер не отправляет, поэтому название есть не у всех',
      },
      source: { label: `${kind === 'income' ? 'доходы' : 'траты'}: ${from === to ? day(from) : `${day(from)} – ${day(to)}`}${wanted ? `, ${catName(ids[0])}` : ''}, отправлено ${Math.min(count, ops.length)}`, page: whole ? { ...(from === to ? { day: from } : { month: from.slice(0, 7) }), ...(ids.length === 1 ? { categoryId: ids[0] } : {}) } : undefined },
    };
  }

  if (name === 'savings') {
    const own = s.accounts.filter((a) => a.savings);
    return {
      data: {
        total: money(savingsTotal(s.operations, s.accounts)),
        accounts: own.map((a) => { const b = balance(s.operations, a.id); return { name: a.name, balance: money(b), ...(a.goal ? { goal: a.goalName || 'цель', goal_amount: money(a.goal), done: percent(b, a.goal) ?? '0%', left: money(Math.max(0, a.goal - b)) } : {}) }; }),
        by_month_end: savingsHistory(s.operations, s.accounts, now).map((h) => ({ month: title(h.month), total: money(h.total) })),
      },
      source: { label: 'накопления и цели', page: 'savings' },
    };
  }

  if (name === 'subscriptions') {
    const m = s.subscriptions.reduce((n, x) => n + perMonth(x), 0);
    return {
      data: { per_month: money(m), per_year: money(m * 12), list: s.subscriptions.map((x) => ({ name: x.name, amount: money(x.amount), period: { week: 'неделя', month: 'месяц', year: 'год' }[x.period], next_payment: x.nextDate })) },
      source: { label: 'регулярные платежи', page: 'subscriptions' },
    };
  }
  return bad('Такой функции нет');
}
const day = (d: string) => `${d.slice(8)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;

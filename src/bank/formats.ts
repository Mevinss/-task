import type { Line } from './lines';
import { readRough } from './rough';

export interface Row {
  /** yyyy-MM-dd */
  date: string;
  /** В тиынах. Минус: деньги ушли со счёта. */
  amount: number;
  title: string;
  refund?: boolean;
  /** Перевод на свой счёт или с него: наличные через банкомат, депозит. */
  own?: 'cash' | 'deposit';
}
export interface Statement {
  bank: string;
  /** Банк незнаком, таблица прочитана по общим признакам. */
  rough?: boolean;
  from: string;
  to: string;
  rows: Row[];
  /** Строки таблицы, которые не удалось разобрать. Их показываем, а не пропускаем молча. */
  unread: string[];
  /** Итоги из самой выписки, в тиынах, без знака. */
  totals?: { in?: number; out?: number };
}
export interface Format { bank: string; fits: (lines: Line[]) => boolean; parse: (lines: Line[]) => Statement }

/**
 * Разбор для каждого банка пишется по настоящей выписке. Пока её нет, список пуст,
 * а незнакомые файлы читает rough.ts.
 */
export const FORMATS: Format[] = [];

export function recognise(lines: Line[]): Statement | null {
  const f = FORMATS.find((x) => x.fits(lines));
  return f ? f.parse(lines) : readRough(lines);
}

/** Сходятся ли операции с итогами банка. null: в выписке нет итогов. */
export function difference(s: Statement): { in: number; out: number } | null {
  if (!s.totals || (s.totals.in === undefined && s.totals.out === undefined)) return null;
  const sum = (sign: 1 | -1) => s.rows.reduce((n, r) => (Math.sign(r.amount) === sign ? n + Math.abs(r.amount) : n), 0);
  return { in: s.totals.in === undefined ? 0 : sum(1) - s.totals.in, out: s.totals.out === undefined ? 0 : sum(-1) - s.totals.out };
}

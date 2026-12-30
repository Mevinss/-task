import { format, isValid } from 'date-fns';
import type { Row, Statement } from './formats';
import type { Line } from './lines';

/**
 * Чтение таблицы незнакомого банка. Берём только однозначное: дата в начале строки
 * и одна сумма в тенге со знаком. Всё остальное попадает в «не удалось прочитать».
 */
const DATE = /^(?:(\d{2})[./](\d{2})[./](\d{4}|\d{2})|(\d{4})-(\d{2})-(\d{2}))(?!\d)/;
const AMOUNT = /(^|[\s(])([+\-−–])\s?(\d{1,3}(?:,\d{3})+(?=\.\d{2})|\d{1,3}(?: \d{3})+(?!\d)|\d+)(?:[.,](\d{2}))?(?!\d)(?: ?(₸|₽|\$|€|тг\.?|тенге|[A-Z]{3})(?![A-Za-zА-Яа-я]))?/g;
const TENGE = /^(₸|KZT|тг\.?|тенге)$/;

function dateOf(text: string): string | null {
  const m = DATE.exec(text);
  if (!m) return null;
  const [y, mo, d] = m[4] ? [+m[4], +m[5], +m[6]] : [m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]];
  const day = new Date(y, mo - 1, d);
  return isValid(day) && day.getMonth() === mo - 1 && day.getDate() === d ? format(day, 'yyyy-MM-dd') : null;
}

function amountsOf(text: string) {
  // Без копеек и валюты это может быть телефон или номер, а не сумма.
  return [...text.matchAll(AMOUNT)].filter((m) => m[4] || m[5]).map((m) => ({
    raw: m[0], currency: m[5],
    value: (m[2] === '+' ? 1 : -1) * (Number(m[3].replace(/[ ,]/g, '')) * 100 + Number(m[4] ?? 0)),
  }));
}

export function readRough(lines: Line[]): Statement | null {
  const rows: Row[] = [], unread: string[] = [];
  for (const line of lines) {
    // Табуляция между ячейками не даёт числам из соседних колонок склеиться.
    const text = line.cells.map((c) => c.text).join('\t');
    const date = dateOf(text);
    const found = amountsOf(text);
    if (!date) {
      if (rows.length && found.some((a) => !a.currency || TENGE.test(a.currency))) unread.push(line.text);
      continue;
    }
    const [sum] = found;
    if (found.length !== 1 || !sum.value || (sum.currency && !TENGE.test(sum.currency))) {
      if (/\d/.test(text.replace(DATE, ''))) unread.push(line.text);
      continue;
    }
    const title = text.replace(DATE, '').replace(sum.raw, ' ').replace(/^\s*\d{2}:\d{2}(:\d{2})?/, '').replace(/\s+/g, ' ').trim();
    const row: Row = { date, amount: sum.value, title };
    if (row.amount > 0 && /возврат|refund/i.test(title)) row.refund = true;
    else if (/банкомат|снятие|\batm\b/i.test(title)) row.own = 'cash';
    else if (/депозит/i.test(title)) row.own = 'deposit';
    rows.push(row);
  }
  if (!rows.length) return null;
  const days = rows.map((r) => r.date).sort();
  return { bank: '', rough: true, from: days[0], to: days[days.length - 1], rows, unread };
}

/** Разбор сообщений боту: «кофе 1200» это трата, «завтра в 15:00 стоматолог» это дело. Только правила, без ИИ. */
const L = '(?<![\\p{L}\\d])', R = '(?![\\p{L}\\d])';
const re = (s) => new RegExp(s, 'iu');
const pad = (n) => String(n).padStart(2, '0');

export const addDays = (day, n) => { const d = new Date(`${day}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const real = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null; };

const DAYS = ['воскресенье', 'понедельник', 'вторник', 'сред[уа]', 'четверг', 'пятниц[уа]', 'суббот[уа]'];
const MONTHS = ['янв', 'фев', 'мар', 'апр', 'ма[йя]', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const NUM = '(\\d{1,3}(?:[ \\u00a0]\\d{3})+(?!\\d)|\\d+)(?:[.,](\\d{1,2}))?(?!\\d)\\s*(к|k|тыс\\.?|тысяч[аи]?)?(?!\\p{L})\\s*(₸|тг\\.?|тнг|тенге|kzt)?';

/** Находит дату и время и возвращает текст без них. */
export function when(text, today, now, early = 7) {
  let rest = text, date = null, time = null;
  const take = (source) => {
    const m = rest.match(re(source));
    if (m) rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`;
    return m;
  };
  // Следующий год, если такой день в этом году уже прошёл.
  const near = (m, d) => { const y = +today.slice(0, 4), a = real(y, m, d); return a && a >= today ? a : real(y + 1, m, d); };
  let m;
  if ((m = take(`${L}через\\s+(?:(\\d{1,3})\\s*)?(мин(?:ут[уы]?)?|час(?:а|ов)?|полчаса)${R}`))) {
    const n = m[2] === 'полчаса' ? 30 : (+(m[1] ?? 1)) * (/^час/i.test(m[2]) ? 60 : 1);
    const at = +now.slice(0, 2) * 60 + +now.slice(3) + n;
    return { date: addDays(today, Math.floor(at / 1440)), time: `${pad(Math.floor(at / 60) % 24)}:${pad(at % 60)}`, rest };
  }
  if ((m = take(`${L}через\\s+(?:(\\d{1,3})\\s*)?(д(?:ень|ня|ней)|недел[юиь])${R}`))) date = addDays(today, +(m[1] ?? 1) * (/^нед/i.test(m[2]) ? 7 : 1));
  else if ((m = take(`${L}(?:на\\s+)?(послезавтра|завтра|сегодня|вчера)${R}`))) date = addDays(today, { послезавтра: 2, завтра: 1, сегодня: 0, вчера: -1 }[m[1].toLowerCase()]);
  else {
    const month = rest.match(re(`${L}(\\d{1,2})\\s+(${MONTHS.join('|')})\\p{L}*${R}`));
    const day = month && near(MONTHS.findIndex((x) => re(`^${x}`).test(month[2])) + 1, +month[1]);
    if (day) { date = day; rest = rest.replace(month[0], ' '); }
    // «в 9.30» это время, а «15.01» без «в» это дата.
    const dots = !date && rest.match(re(`(?<!${L}в\\s+)${L}(\\d{1,2})\\.(\\d{2})(?:\\.(\\d{4}))?${R}(?!\\s*(?:₸|тг|тенге|к${R}))`));
    const dotted = dots && (dots[3] ? real(+dots[3], +dots[2], +dots[1]) : +dots[2] <= 12 && near(+dots[2], +dots[1]));
    if (dotted) { date = dotted; rest = rest.replace(dots[0], ' '); }
    if (!date) for (const [i, name] of DAYS.entries()) {
      if (!take(`${L}(?:(?:в|во|к|на)\\s+)?${name}${R}`)) continue;
      const gap = (i - new Date(`${today}T00:00:00Z`).getUTCDay() + 7) % 7;
      date = addDays(today, gap || 7);
      break;
    }
  }
  const good = (h, min) => h < 24 && min < 60;
  const part = '(?:\\s+(утра|дня|вечера|ночи))?';
  const clock = (h, min, p) => {
    h = +h; min = +(min ?? 0);
    if (/дня|вечера/i.test(p ?? '') && h < 12) h += 12;
    if (/ночи/i.test(p ?? '') && h === 12) h = 0;
    return good(h, min) ? `${pad(h)}:${pad(min)}` : null;
  };
  if ((m = rest.match(re(`${L}(?:(?:в|к|на)\\s+)?(\\d{1,2}):(\\d{2})${part}${R}`)))) time = clock(m[1], m[2], m[3]);
  else if ((m = rest.match(re(`${L}в\\s+(\\d{1,2})\\.(\\d{2})${part}${R}`)))) time = clock(m[1], m[2], m[3]);
  else if ((m = rest.match(re(`${L}в\\s+(\\d{1,2})(?:\\s*(ч|час|часа|часов))?${part}${R}(?!\\s*(?:₸|тг|тенге))`)))) {
    // «в 2 магазина» не время: ранний час понимаем только с уточнением.
    time = +m[1] >= early || m[2] || m[3] ? clock(m[1], 0, m[3]) : null;
  }
  if (time) rest = rest.replace(m[0], ' ');
  if (time && !date) date = time > now ? today : addDays(today, 1);
  return { date, time, rest };
}

const WEEK = ['понедельник\\p{L}{0,2}|пн', 'вторник\\p{L}{0,2}|вт', 'сред(?:а|у|ы|ам)|ср', 'четверг\\p{L}{0,2}|чт', 'пятниц(?:а|у|ы|ам)|пт', 'суббот(?:а|у|ы|ам)|сб', 'воскресень(?:е|я|ям)|вс'];
const WD = `(?:${WEEK.join('|')})(?!\\p{L})`;
const LIST = `${WD}(?:(?:\\s*,\\s*(?:и\\s+)?|\\s+и\\s+|\\s*[-–—/]\\s*|\\s+)(?:(?:по|в|во|кажд\\p{L}+)\\s+)?${WD})*`;
const DATE = `\\d{1,2}\\s+(?:${MONTHS.join('|')})\\p{L}*|\\d{1,2}\\.\\d{2}(?:\\.\\d{4})?`;
const weekday = (s) => WEEK.findIndex((x) => re(`^(?:${x})$`).test(s)) + 1;
const isoDay = (date) => new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
/** «пн, ср» и «пн-пт» в номера дней, 1 – понедельник. */
function weekdays(list) {
  const out = new Set();
  let last = 0, range = false;
  for (const [s] of list.matchAll(new RegExp(`${WD}|[-–—]`, 'giu'))) {
    const n = weekday(s);
    if (!n) { range = true; continue; }
    for (let d = range && last ? last : n; ; d = (d % 7) + 1) { out.add(d); if (d === n) break; }
    last = n; range = false;
  }
  return [...out].sort();
}
/** Повторения, которых в приложении нет: «каждые 2 дня», «каждый второй вторник», «каждый год». */
const OTHER = re(`${L}(?:кажд(?:ые|ый|ую|ое|ого)\\s+(?:\\d|(?:два|две|три|четыре|пять|шесть|полчаса|полгода|час|год|квартал|минуту)${R}|втор(?:ой|ую|ое)|трет|четв[её]рт|друг|перв|последн|нечетн|нечётн|четн|чётн)|раз\\s+в\\s+(?:\\d|(?:два|две|три|четыре|полгода|год|квартал)${R})|ежегодно|ежечасно|ежеквартально)`);

/** Находит повторение: «каждый пн и ср», «по будням», «каждый месяц 5 числа». null: повторения в тексте нет. */
export function repeat(text, today, now) {
  let rest = text, days = null, rule = null, num = null, start = null, until = null, part = '';
  const take = (source) => {
    const m = rest.match(re(source));
    if (m) rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`;
    return m;
  };
  let m;
  if ((m = take(`${L}кажд(?:ое|ого)\\s+(\\d{1,2})(?:-?\\p{L}{1,2})?\\s+числ[оа](?:\\s+(?:кажд\\p{L}+\\s+)?месяца)?${R}`))) { rule = 'monthly'; num = +m[1]; }
  else if (OTHER.test(rest)) return { bad: true };
  else if (take(`${L}(?:кажд(?:ый|ого)\\s+месяца?|ежемесячно)${R}`)) {
    rule = 'monthly';
    if ((m = take(`${L}(\\d{1,2})(?:(?:-?(?:го|е|ого))?\\s+числ[оа]|-?(?:го|е|ого))${R}`))) num = +m[1];
    else if (take(`${L}(?:в\\s+)?последн(?:ий|ее|его)\\s+(?:день|число|числа)${R}`)) num = 31;
  } else if (take(`${L}(?:по\\s+(?:будням|будним\\s+дням|рабочим\\s+дням)|кажд(?:ый|ые)\\s+(?:будн(?:ий|ие)|рабоч(?:ий|ие))(?:\\s+(?:день|дни))?)${R}`)) { rule = 'weekly'; days = [1, 2, 3, 4, 5]; }
  else if (take(`${L}(?:по\\s+выходным(?:\\s+дням)?|кажд(?:ый|ые)\\s+выходн(?:ой|ые))${R}`)) { rule = 'weekly'; days = [6, 7]; }
  else if ((m = take(`${L}(?:кажд(?:ый|ую|ое|ые)\\s+(${LIST})|по\\s+((?:\\p{L}+[ая]м|пн|вт|ср|чт|пт|сб|вс)(?<=${WD})(?:(?:\\s*,\\s*(?:и\\s+)?|\\s+и\\s+|\\s*[-–—/]\\s*|\\s+)(?:по\\s+)?${WD})*))${R}`))) { rule = 'weekly'; days = weekdays(m[1] ?? m[2]); }
  else if (take(`${L}(?:каждую\\s+неделю|еженедельно)${R}`)) {
    rule = 'weekly';
    if ((m = take(`${L}с(?:о)?\\s+(${WD})\\s+по\\s+(${WD})`))) days = weekdays(`${m[1]}-${m[2]}`);
    else if ((m = take(`${L}(?:(?:в|во|по)\\s+)?(${LIST})${R}`))) days = weekdays(m[1]);
  } else if ((m = take(`${L}(?:каждый\\s+(?:день(?!\\s+рожд)|(вечер))|каждое\\s+(утро)|ежедневно)${R}`))) {
    rule = 'daily'; part = m[1] ? 'вечером' : m[2] ? 'утром' : '';
    if ((m = take(`${L}с(?:о)?\\s+(${WD})\\s+по\\s+(${WD})`))) { rule = 'weekly'; days = weekdays(`${m[1]}-${m[2]}`); }
    else if ((m = take(`\\s*,?\\s*${L}кроме\\s+(?:(выходных)|(${LIST}))${R}`))) {
      const off = m[1] ? [6, 7] : weekdays(m[2]);
      rule = 'weekly'; days = [1, 2, 3, 4, 5, 6, 7].filter((d) => !off.includes(d));
    }
  }
  if (!rule) return null;
  if ((num !== null && (num < 1 || num > 31)) || days?.length === 0) return { bad: true };
  const edge = rest.match(re(`${L}(?:до|по)\\s+(${DATE})${R}`));
  if (edge && (until = when(edge[1], today, now).date)) rest = rest.replace(edge[0], ' ');
  if ((m = take(`${L}(?:начиная\\s+)?со?\\s+(${WD})`))) start = addDays(today, (weekday(m[1]) - isoDay(today) + 7) % 7 || 7);
  rest = rest.replace(re(`${L}(?:начиная\\s+)?со?\\s+(?=(?:завтра|сегодня|${DATE})${R})`), ' ');
  const w = when(rest, today, now, 5);
  let time = w.time;
  if (time && part === 'вечером' && time < '12') time = `${+time.slice(0, 2) + 12}${time.slice(2)}`;
  // Время сегодня ещё не прошло: начинаем сегодня, иначе с завтрашнего дня. Названная дата важнее: она не зависит от часа.
  const [a, b] = ['00:00', '23:59'].map((x) => when(rest, today, x, 5).date);
  const named = start ?? (a && a === b ? (a < today ? today : a) : null);
  let date = named ?? (time && time <= now ? addDays(today, 1) : today);
  const fit = (d) => (num ? +d.slice(8) === num : !days || days.includes(isoDay(d)));
  while (!fit(date)) date = addDays(date, 1);
  if (until && date > until) return { bad: true };
  return { rule, ...(days ? { days } : {}), ...(until ? { until } : {}), date, time, rest: part && !time ? `${part} ${w.rest}` : w.rest };
}

const tidy = (s) => {
  const t = s.replace(/\s+/g, ' ').replace(/^[\s,.;:–—-]+|[\s,;:–—-]+$/g, '').slice(0, 200);
  return t && t[0].toUpperCase() + t.slice(1);
};
const REMIND = re(`${L}(?:пожалуйста\\s+)?(?:напомни(?:ть|те)?|напоминай(?:те)?)(?:\\s+мне)?(?:\\s+(?:о|об|про|что))?${R}`);
/** «купить хлеб 500» это план, а не трата. */
const isPlan = (s) => REMIND.test(s) || (/^\p{L}+(?:ть|ться|ти|чь)(?!\p{L})/iu.test(s) && !/^(кровать|печать|скатерть|запчасть|мать|дочь|ночь|сеть|честь|часть|нефть)(?!\p{L})/iu.test(s));

/** @returns {{ kind: 'expense' | 'income', amount: number, note: string, date: string } | { kind: 'task', title: string, date: string | null, time: string | null, remind: boolean, repeat?: { rule: string, days?: number[], until?: string } } | { kind: 'other' } | null} */
export function understand(message, today, now) {
  const text = String(message ?? '').replace(/\s+/g, ' ').trim().slice(0, 500);
  if (!text) return null;
  const r = repeat(text, today, now);
  if (r?.rule) {
    const { rule, days, until, date, time } = r;
    return { kind: 'task', title: tidy(r.rest.replace(REMIND, ' ')) || tidy(text), date, time, remind: REMIND.test(r.rest), repeat: { rule, ...(days ? { days } : {}), ...(until ? { until } : {}) } };
  }
  const w = when(text, today, now);
  const body = w.rest.replace(/\s+/g, ' ').trim();
  const planned = w.time || (w.date && w.date > today);
  const m = body.match(re(`^(\\+?)\\s*${NUM}(?:\\s+(.+))?$`)) ?? null;
  const e = m ? null : body.match(re(`^(.+?)\\s*(?<![\\d.,:№#-])(\\+?)\\s*${L}${NUM}$`));
  const [plus, whole, cents, kilo, sign, note] = m ? [m[1], m[2], m[3], m[4], m[5], m[6] ?? ''] : e ? [e[2], e[3], e[4], e[5], e[6], e[1]] : [];
  if (whole && (sign || !(planned || isPlan(body)))) {
    const amount = Math.round(Number(`${whole.replace(/\D/g, '')}.${cents ?? 0}`) * (kilo ? 1000 : 1) * 100);
    if ((amount >= 5000 || sign) && amount > 0 && amount <= 1e11) return { kind: plus ? 'income' : 'expense', amount, note: tidy(note).slice(0, 120), date: w.date && w.date <= today ? w.date : today };
  }
  if (r) return { kind: 'other' };
  const remind = REMIND.test(body);
  return { kind: 'task', title: tidy(body.replace(REMIND, ' ')) || tidy(text), date: w.date && w.date < today ? null : w.date, time: w.time, remind };
}

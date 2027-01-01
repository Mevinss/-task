/**
 * Telegram-бот планера. Сюда приходят: сообщения из Telegram, просьба базы разослать напоминания
 * и включение бота из настроек. Все секреты выводятся из TELEGRAM_BOT_TOKEN, сам токен есть только здесь.
 * Функция ничего не хранит и не пишет переписку в журнал.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { shopCategory } from './_shops.mjs';
import { addDays, understand } from './_words.mjs';

const MOODS = [
  ['joy', '😄', 'Радость'], ['calm', '😌', 'Спокойствие'], ['love', '🥰', 'Любовь'], ['inspired', '🤩', 'Вдохновение'], ['proud', '😎', 'Гордость'],
  ['tired', '😴', 'Усталость'], ['sad', '😢', 'Грусть'], ['anxious', '😰', 'Тревога'], ['angry', '😠', 'Злость'], ['bored', '😐', 'Скука'],
];
const HELP = `Пиши обычными словами:

<b>кофе 1200</b> запишу трату
<b>+280000 зарплата</b> запишу доход
<b>завтра в 15:00 стоматолог</b> добавлю дело и напомню за 15 минут
<b>каждый пн и ср в 9 зарядка</b> буду напоминать в эти дни
<b>напомни через 2 часа позвонить маме</b> напомню ровно в срок
<b>купить лампочку</b> положу в дела без даты

/today план на сегодня
/week итоги недели, сам пришлю их в воскресенье
/money траты за месяц
/mood отметить настроение
/stop отключить бота`;
const COMMANDS = [['today', 'План на сегодня'], ['week', 'Итоги недели'], ['money', 'Траты за месяц'], ['mood', 'Отметить настроение'], ['help', 'Что я умею']];

const secret = (name) => createHmac('sha256', process.env.TELEGRAM_BOT_TOKEN ?? '').update(`planner:${name}`).digest('hex');
const same = (a, b) => { const [x, y] = [a, b].map((v) => createHash('sha256').update(String(v)).digest()); return timingSafeEqual(x, y); };
const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const money = (tiyn) => `${(tiyn / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 }).replace(/\s/g, '\u00a0')}\u00a0₸`;
const plural = (n, one, few, many) => { const d = n % 10, h = n % 100; return `${n} ${d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many}`; };
const dateText = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const day = (date, today) => (date === today ? 'сегодня' : date === addDays(today, 1) ? 'завтра' : date === addDays(today, -1) ? 'вчера' : dateText(date));

class TelegramError extends Error { constructor(code) { super('Telegram'); this.code = code; } }
async function tg(method, body = {}) {
  const base = process.env.TELEGRAM_API ?? 'https://api.telegram.org';
  const res = await fetch(`${base}/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) });
  const out = await res.json().catch(() => null);
  if (!out?.ok) throw new TelegramError(out?.error_code ?? res.status);
  return out.result;
}
async function db(name, args, token) {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: apikey } = process.env;
  const res = await fetch(`${url}/rest/v1/rpc/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey, ...(token ? { Authorization: token } : {}) }, body: JSON.stringify(args), signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw Object.assign(new Error('База'), { status: res.status });
  return res.status === 204 ? null : res.json();
}
const mine = (name, chat, args = {}) => db(name, { p_bot: secret('db'), p_chat: chat, ...args });

const button = (text, data) => ({ text: String(text).slice(0, 60), callback_data: data });
const fits = (b) => Buffer.byteLength(b.callback_data) <= 64;
const rows = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
const view = (text, keyboard = []) => ({ text: text.slice(0, 4000), parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: keyboard.filter((r) => r.length) } });
const send = (chat, v) => tg('sendMessage', { chat_id: chat, ...v });

const moodRows = (date) => rows(MOODS.map(([id, face, name]) => button(`${face} ${name}`, `m:${date}:${id}`)), 2);
const faceOf = (id) => { const m = MOODS.find(([x]) => x === id); return m ? `${m[1]} ${m[2]}` : ''; };

function spending(d) {
  const spent = (ops) => ops.reduce((n, o) => n + (o.kind === 'expense' ? o.amount : o.kind === 'refund' ? -o.amount : 0), 0);
  const by = new Map();
  d.operations.forEach((o) => { if (o.kind !== 'income') by.set(o.categoryId ?? '', (by.get(o.categoryId ?? '') ?? 0) + spent([o])); });
  return {
    month: spent(d.operations), today: spent(d.operations.filter((o) => o.date === d.today)),
    income: d.operations.reduce((n, o) => n + (o.kind === 'income' ? o.amount : 0), 0),
    top: [...by].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]),
  };
}
const nameOf = (list, id, none) => list.find((x) => x.id === id)?.name ?? none;

export function dayView(d, greeting) {
  const open = d.tasks.filter((t) => t.status !== 'done');
  const lines = d.tasks.map((t) => `${t.status === 'done' ? '✅' : '▫️'} ${t.startTime ? `${esc(t.startTime)} ` : ''}${esc(t.title)}`);
  const text = [
    greeting ?? '<b>План на сегодня</b>',
    lines.length ? lines.slice(0, 30).join('\n') : 'Дел на сегодня нет.',
    d.late ? `Не сделано раньше: ${plural(d.late, 'дело', 'дела', 'дел')}` : '',
    d.habits.length ? `<b>Привычки</b>\n${d.habits.slice(0, 15).map((h) => `${h.done ? '✅' : '▫️'} ${esc(h.title)}`).join('\n')}` : '',
    d.payments.length ? `<b>Сегодня оплата</b>\n${d.payments.map((p) => `${esc(p.name)}, ${money(p.amount)}`).join('\n')}` : '',
    d.birthdays.length ? `🎂 День рождения: ${d.birthdays.map(esc).join(', ')}` : '',
  ].filter(Boolean).join('\n\n');
  return view(text, [
    ...open.map((t) => [button(`✓ ${t.title}`, `d:${t.id}`)]).slice(0, 10),
    ...rows(d.habits.filter((h) => !h.done).slice(0, 8).map((h) => button(`✓ ${h.title}`, `h:${h.id}`)), 2),
  ].map((r) => r.filter(fits)));
}
export function moneyView(d) {
  const s = spending(d);
  if (!d.operations.length) return view('В этом месяце операций ещё нет. Напиши, например: <b>кофе 1200</b>');
  const left = d.limit ? d.limit - s.month : null;
  return view([
    `<b>С начала месяца: ${money(s.month)}</b>\nСегодня: ${money(s.today)}${s.income ? `\nДоходы: ${money(s.income)}` : ''}`,
    left === null ? '' : left >= 0 ? `До лимита осталось ${money(left)}` : `Лимит превышен на ${money(-left)}`,
    s.top.slice(0, 8).map(([id, n]) => `${esc(nameOf(d.categories, id, 'Без категории'))}: ${money(n)}`).join('\n'),
  ].filter(Boolean).join('\n\n'));
}
export function eveningView(d) {
  const done = d.tasks.filter((t) => t.status === 'done').length, s = spending(d);
  const text = [
    '<b>Как прошёл день?</b>',
    [d.tasks.length ? `Сделано ${done} из ${d.tasks.length} дел` : '', `Потрачено сегодня: ${money(s.today)}`, d.mood ? `Настроение: ${faceOf(d.mood)}` : ''].filter(Boolean).join('\n'),
    d.mood ? '' : 'Отметь, какая погода внутри:',
  ].filter(Boolean).join('\n\n');
  return view(text, d.mood ? [] : moodRows(d.today));
}

const PER_WEEK = { daily: 7, '5x_week': 5, '3x_week': 3, weekly: 1 };
const between = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;
/** Числа недели. Правила те же, что на экране «Статистика» (src/components/stats/stats.ts): сегодняшнее несделанное ещё не пропущено. */
export function weekSums(w) {
  const sunday = addDays(w.monday, 6), end = w.today < sunday ? w.today : sunday;
  const due = w.tasks.filter((t) => t.date <= end && (t.status === 'done' || t.date < w.today));
  const spent = (from, to) => w.operations.filter((o) => o.date >= from && o.date <= to).reduce((n, o) => n + (o.kind === 'refund' ? -o.amount : o.amount), 0);
  const by = new Map();
  for (const o of w.operations) if (o.date >= w.monday && o.date <= end) by.set(o.categoryId ?? '', (by.get(o.categoryId ?? '') ?? 0) + (o.kind === 'refund' ? -o.amount : o.amount));
  const count = new Map();
  w.moods.forEach((m) => count.set(m, (count.get(m) ?? 0) + 1));
  return {
    end, done: due.filter((t) => t.status === 'done').length, all: due.length, missed: due.filter((t) => t.status !== 'done'),
    left: w.tasks.filter((t) => t.date === w.today && t.status !== 'done').length,
    habits: w.habits.flatMap((h) => {
      const from = h.first > w.monday ? h.first : w.monday, last = end === w.today && !h.days.includes(w.today) ? addDays(end, -1) : end;
      if (from > last) return [];
      const planned = Math.max(1, Math.round((between(from, last) * (PER_WEEK[h.frequency] ?? 7)) / 7));
      return [{ title: h.title, planned, done: Math.min(planned, h.days.filter((d) => d <= end).length) }];
    }),
    moods: [...count].sort((a, b) => b[1] - a[1]),
    spent: spent(w.monday, end), before: w.covered ? spent(addDays(w.monday, -7), addDays(end, -7)) : null,
    top: [...by].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]),
  };
}
const plainDate = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
export function weekView(w) {
  const s = weekSums(w), sunday = addDays(w.monday, 6), over = w.today >= sunday;
  const range = w.monday.slice(0, 7) === sunday.slice(0, 7) ? `${+w.monday.slice(8)}–${plainDate(sunday)}` : `${plainDate(w.monday)} – ${plainDate(sunday)}`;
  const diff = s.before === null ? null : s.spent - s.before;
  const than = over ? 'чем неделей раньше' : 'чем за те же дни прошлой недели';
  // Повтор, пропущенный несколько раз, занимает одну строку.
  const missed = new Map();
  s.missed.forEach((t) => missed.set(t.title, (missed.get(t.title) ?? 0) + 1));
  const lost = [...missed];
  const blocks = [
    s.all || s.left ? [
      '<b>Дела</b>', s.all ? `Сделано ${s.done} из ${s.all}` : '', s.left ? `На сегодня ещё ${plural(s.left, 'дело', 'дела', 'дел')}` : '',
      lost.length ? `Не сделано:\n${lost.slice(0, 5).map(([title, n]) => `▫️ ${esc(title)}${n > 1 ? `, ${plural(n, 'раз', 'раза', 'раз')}` : ''}`).join('\n')}${lost.length > 5 ? `\nи ещё ${lost.length - 5}` : ''}` : '',
    ] : [],
    s.habits.length ? ['<b>Привычки</b>', ...s.habits.slice(0, 10).map((h) => `${h.done >= h.planned ? '✅' : '▫️'} ${esc(h.title)}: ${h.done} из ${h.planned}`)] : [],
    s.moods.length ? ['<b>Настроение</b>', ...s.moods.slice(0, 3).map(([m, n]) => `${faceOf(m) || 'Другое'}: ${plural(n, 'день', 'дня', 'дней')}`)] : [],
    w.operations.some((o) => o.date >= w.monday && o.date <= s.end) ? [
      '<b>Траты</b>', `Всего ${money(s.spent)}`, diff === null ? '' : diff ? `На ${money(Math.abs(diff))} ${diff > 0 ? 'больше' : 'меньше'}, ${than}` : 'Столько же, сколько неделей раньше',
      ...s.top.slice(0, 3).map(([id, n]) => `${esc(nameOf(w.categories, id, 'Без категории'))}: ${money(n)}`),
    ] : [],
  ].map((b) => b.filter(Boolean).join('\n')).filter(Boolean);
  const next = addDays(w.monday, 7);
  return view([`<b>${over ? 'Итоги недели' : 'Неделя пока идёт'}, ${range}</b>`, ...(blocks.length ? blocks : ['За эту неделю записей нет.'])].join('\n\n'),
    [[button('← Неделя раньше', `w:${addDays(w.monday, -7)}`), ...(next <= w.today ? [button('Неделя позже →', `w:${next}`)] : [])]]);
}

const categories = (d, kind) => d.categories.filter((c) => c.kind === kind);
export function operationView(op, d, pick = false) {
  const known = d.categories.some((c) => c.id === op.categoryId);
  const text = `${op.kind === 'income' ? 'Доход' : 'Трата'} <b>${money(op.amount)}</b>${op.note ? `, ${esc(op.note)}` : ''}\n${known ? esc(nameOf(d.categories, op.categoryId)) : 'Без категории'}, ${esc(nameOf(d.accounts, op.accountId, 'счёт'))}, ${day(op.date, d.today)}`;
  const grid = pick || !known ? rows(categories(d, op.kind).map((c) => button(c.name, `c:${op.id}:${c.id}`)).filter(fits), 3) : [];
  return view(grid.length && !known ? `${text}\n\nВыбери категорию:` : text, [...grid, [
    ...(known && !pick ? [button('Категория', `g:${op.id}`)] : []), button('Отменить', `x:${op.id}`), ...(op.kind === 'expense' ? [button('Это дело', `t:${op.id}`)] : []),
  ]]);
}
const BY_DAY = ['понедельникам', 'вторникам', 'средам', 'четвергам', 'пятницам', 'субботам', 'воскресеньям'];
export function repeatText(t) {
  if (t.repeatRule === 'daily') return 'каждый день';
  if (t.repeatRule === 'monthly') return `каждый месяц ${+t.date.slice(8)}-го числа`;
  const days = t.repeatDays ?? [], names = days.map((d) => BY_DAY[d - 1]);
  if (!days.length) return 'каждую неделю';
  if (days.length === 7) return 'каждый день';
  return `по ${days.join('') === '12345' ? 'будням' : days.join('') === '67' ? 'выходным' : names.length > 1 ? `${names.slice(0, -1).join(', ')} и ${names.at(-1)}` : names[0]}`;
}
const OTHER = `Так повторять пока не умею, поэтому дело не записал. Могу так:

<b>каждый день в 9 зарядка</b>
<b>по будням в 8:30 автобус</b>
<b>каждый пн и ср в 19 спорт</b>
<b>каждый месяц 5 числа оплатить интернет</b>`;
const taskText = (t, today) => {
  const at = t.reminderAt?.slice(11) ?? t.startTime;
  if (t.repeatRule !== 'none') return [
    `Дело: <b>${esc(t.title)}</b>`, `${repeatText(t)}${at ? ` в ${at}` : ''}${t.reminderAt ? ', напомню в это время' : t.startTime ? ', напомню за 15 минут' : ''}`,
    t.repeatRule === 'monthly' && t.date.slice(8) > '28' ? 'Если месяц короче, дело будет в последний день.' : '',
    `Первый раз: ${day(t.date, today)}`, t.repeatUntil ? `Последний день: ${dateText(t.repeatUntil)}` : '',
  ].filter(Boolean).join('\n');
  return `Дело: <b>${esc(t.title)}</b>\n${t.date ? `${day(t.date, today)}${at ? ` в ${at}` : ''}` : 'без даты'}${t.reminderAt ? ', напомню в это время' : t.startTime ? ', напомню за 15 минут' : ''}`;
};

export const makeTask = (x, id) => {
  const exact = x.remind && x.time;
  const end = x.time && (x.time < '23' ? `${String(+x.time.slice(0, 2) + 1).padStart(2, '0')}${x.time.slice(2)}` : '23:59');
  return {
    id, title: x.title, type: !x.date ? 'unassigned' : x.time && !exact ? 'calendar' : 'quick', date: x.date,
    startTime: x.time && !exact ? x.time : null, endTime: x.time && !exact ? end : null, reminderAt: exact ? `${x.date} ${x.time}` : null,
    repeatRule: x.repeat?.rule ?? 'none', ...(x.repeat?.days ? { repeatDays: x.repeat.days } : {}), ...(x.repeat?.until ? { repeatUntil: x.repeat.until } : {}), goalId: null, note: '', status: 'todo', source: 'native', createdAt: new Date().toISOString(),
  };
};
export function makeOperation(x, id, d) {
  const list = categories(d, x.kind);
  const guess = [d.noteCategory, x.kind === 'expense' ? shopCategory(x.note) : undefined, list.find((c) => x.note && x.note.toLowerCase().includes(c.name.toLowerCase()))?.id].find((c) => list.some((k) => k.id === c));
  const account = d.accounts.find((a) => a.id === d.lastAccount) ?? d.accounts[0];
  return account && { id, kind: x.kind, amount: x.amount, date: x.date, accountId: account.id, ...(guess ? { categoryId: guess } : {}), note: x.note, via: 'telegram', createdAt: new Date().toISOString() };
}

const STRANGER = 'Я бот приложения Noema. Чтобы я узнал тебя, открой Noema: «Настройки» → «Telegram» → «Привязать».';

async function onMessage(message, update) {
  const chat = message.chat.id, text = (message.text ?? '').trim();
  const [command, arg] = text.startsWith('/') ? text.slice(1).split(/\s+/) : [];
  const word = command?.split('@')[0].toLowerCase();
  if (word === 'start' && arg) {
    const linked = /^[0-9a-f]{32}$/.test(arg) && (await mine('tg_link', chat, { p_code: arg }));
    return send(chat, view(linked ? `Готово, чат привязан к Noema.\n\n${HELP}` : 'Ссылка устарела или уже использована. Создай новую в планере: «Настройки» → «Telegram».'));
  }
  const d = await mine('tg_read', chat);
  if (!d) return send(chat, view(STRANGER));
  if (word === 'stop') { await mine('tg_unlink', chat); return send(chat, view('Бот отключён, напоминаний больше не будет. Записи в планере остались.')); }
  if (word === 'today') return send(chat, dayView(d));
  if (word === 'week') return send(chat, weekView(await mine('tg_week', chat)));
  if (word === 'money') return send(chat, moneyView(d));
  if (word === 'mood') return send(chat, view(d.mood ? `Сейчас отмечено: ${faceOf(d.mood)}. Можно изменить:` : 'Какая погода внутри?', moodRows(d.today)));
  if (word) return send(chat, view(HELP));
  if (!text) return send(chat, view('Пока понимаю только текст. Напиши, например: <b>кофе 1200</b>'));

  const x = understand(text, d.today, d.now), id = `tg-${update}`;
  if (x.kind === 'other') return send(chat, view(OTHER));
  if (x.kind === 'task') {
    const task = makeTask(x, id);
    // Повтор того же сообщения от Telegram второй раз не записываем.
    if (!(await mine('tg_put', chat, { p_collection: 'tasks', p_id: id, p_data: task, p_rev: 0 }))) return;
    return send(chat, view(taskText(task, d.today), [[button('Отменить', `y:${id}`)]]));
  }
  const known = x.note ? await mine('tg_read', chat, { p_note: x.note }) : d;
  const op = makeOperation(x, id, known);
  if (!op) return send(chat, view('Не записал: в планере ещё нет счетов. Открой в нём «Финансы», войди в аккаунт и попробуй снова.'));
  if (!(await mine('tg_put', chat, { p_collection: 'fOperations', p_id: id, p_data: op, p_rev: 0 }))) return;
  return send(chat, operationView(op, d));
}

/** Возвращает короткий ответ на нажатие. */
async function onButton(q) {
  const chat = q.message.chat.id, [act, id, value] = (q.data ?? '').split(':');
  const edit = (v) => tg('editMessageText', { chat_id: chat, message_id: q.message.message_id, ...v }).catch((e) => { if (e.code !== 400) throw e; });
  const read = () => mine('tg_read', chat);
  const change = async (collection, make) => {
    const old = await mine('tg_one', chat, { p_collection: collection, p_id: id });
    if (!old) return null;
    const data = make(old.data);
    return (await mine('tg_put', chat, { p_collection: collection, p_id: id, p_data: data, p_rev: old.rev })) ? { data, old: old.data } : null;
  };
  const GONE = 'Этой записи уже нет или она только что изменилась';
  if (act === 'm') {
    if (!MOODS.some(([m]) => m === value) || !(await mine('tg_mood', chat, { p_date: id, p_mood: value }))) return GONE;
    await edit(view(`Настроение отмечено: ${faceOf(value)}`));
    return 'Записано';
  }
  if (act === 'w') {
    const w = /^\d{4}-\d{2}-\d{2}$/.test(id) && (await mine('tg_week', chat, { p_monday: id }));
    if (!w) return GONE;
    await edit(weekView(w));
    return;
  }
  if (act === 'h' || act === 'd') {
    const before = await read();
    if (!before) return STRANGER.slice(0, 190);
    const ok = act === 'h' ? await mine('tg_habit', chat, { p_habit: id, p_date: before.today }) : await change('tasks', (t) => ({ ...t, status: 'done' }));
    if (!ok) return GONE;
    const now = await read();
    // Под напоминанием одно дело, под планом весь список.
    await edit(value ? view(`✅ ${esc(ok.data?.title)}`) : dayView(now));
    return 'Сделано';
  }
  if (act === 'z') {
    const today = (await read())?.today;
    if (!today) return GONE;
    const next = addDays(today, 1);
    const ok = await change('tasks', (t) => ({ ...t, date: next, status: 'rescheduled', reminderAt: t.reminderAt ? `${next} ${t.reminderAt.split(' ')[1] ?? '12:00'}` : null }));
    if (!ok) return GONE;
    await edit(view(`Перенесено на завтра: ${esc(ok.data.title)}`));
    return 'Перенесено';
  }
  if (act === 'x' || act === 'y') {
    if (!id?.startsWith('tg-') || !(await change(act === 'x' ? 'fOperations' : 'tasks', () => null))) return GONE;
    await edit(view(act === 'x' ? 'Запись отменена, в планере её нет.' : 'Дело отменено, в планере его нет.'));
    return 'Отменено';
  }
  if (act === 'g' || act === 'c') {
    const d = await read();
    const ok = act === 'g' ? { data: (await mine('tg_one', chat, { p_collection: 'fOperations', p_id: id }))?.data }
      : d?.categories.some((c) => c.id === value) && (await change('fOperations', (o) => ({ ...o, categoryId: value })));
    if (!d || !ok?.data) return GONE;
    await edit(operationView(ok.data, d, act === 'g'));
    return act === 'c' ? 'Категория записана' : undefined;
  }
  if (act === 't') {
    const d = await read(), gone = d && id?.startsWith('tg-') && (await change('fOperations', () => null));
    if (!gone) return GONE;
    const task = makeTask({ title: `${gone.old.note} ${gone.old.amount / 100}`.trim(), date: null, time: null }, id);
    await mine('tg_put', chat, { p_collection: 'tasks', p_id: id, p_data: task, p_rev: 0 });
    await edit(view(taskText(task, d.today), [[button('Отменить', `y:${id}`)]]));
    return 'Перенесено в дела';
  }
}

async function onUpdate(u) {
  const chat = u.message?.chat ?? u.callback_query?.message?.chat;
  if (chat?.type !== 'private') return;
  try {
    if (u.message) return await onMessage(u.message, u.update_id);
    const note = await onButton(u.callback_query).catch(() => 'Не получилось. Попробуй ещё раз');
    await tg('answerCallbackQuery', { callback_query_id: u.callback_query.id, ...(note ? { text: note.slice(0, 190) } : {}) }).catch(() => {});
  } catch (e) {
    if (e instanceof TelegramError) { if (e.code === 403) await mine('tg_unlink', chat.id); return; }
    await send(chat.id, view('Noema не отвечает, поэтому запись могла не сохраниться. Проверь и попробуй ещё раз.')).catch(() => {});
  }
}

async function remind() {
  const jobs = (await db('tg_due', { p_bot: secret('db') })) ?? [];
  let sent = 0;
  for (const part of rows(jobs, 10)) await Promise.all(part.map(async ({ chat, kind, data }) => {
    try {
      const d = await mine('tg_read', chat);
      if (!d) return;
      const v = kind === 'morning' ? dayView(d, `<b>Доброе утро! Сегодня ${dateText(d.today)}</b>`) : kind === 'evening' ? eveningView(d)
        : kind === 'week' ? weekView(await mine('tg_week', chat))
        : view(`⏰ <b>${esc(data.title)}</b>${data.startTime && !data.reminderAt ? `\nв ${esc(data.startTime)}` : ''}`, [[button('✓ Сделано', `d:${data.id}:1`), button('На завтра', `z:${data.id}`)].filter(fits)]);
      await send(chat, v).catch((e) => { if (e.code === 403 || e.code === 400) throw e; return send(chat, v); });
      sent++;
    } catch (e) { if (e.code === 403) await mine('tg_unlink', chat).catch(() => {}); }
  }));
  return sent;
}

async function setup(request, token) {
  if (!process.env.TELEGRAM_BOT_TOKEN) return reply(503, { error: 'token' });
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const url = `${host ? `https://${host}` : new URL(request.url).origin}/api/telegram`;
  let bot;
  try { bot = await tg('getMe'); } catch (e) { return reply(502, { error: e.code === 401 || e.code === 404 ? 'token' : 'telegram' }); }
  try {
    const hash = createHash('sha256').update(secret('db')).digest('hex');
    if (!(await db('tg_setup', { p_hash: hash, p_tick: secret('tick'), p_url: url, p_username: bot.username }, token))) return reply(403, { error: 'owner' });
  } catch (e) { return reply(e.status === 401 ? 401 : 502, { error: e.status === 401 ? 'login' : e.status === 404 ? 'base' : 'again' }); }
  try {
    await tg('setWebhook', { url, secret_token: secret('hook'), allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
    await tg('setMyCommands', { commands: COMMANDS.map(([command, description]) => ({ command, description })) });
  } catch { return reply(502, { error: 'telegram' }); }
  return reply(200, { bot: bot.username });
}

export async function POST(request) {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: apikey, TELEGRAM_BOT_TOKEN } = process.env;
  if (!url || !apikey) return reply(503, { error: 'base' });
  const token = request.headers.get('authorization') ?? '';
  if (/^Bearer \S+\.\S+\.\S+$/.test(token)) return setup(request, token);
  if (!TELEGRAM_BOT_TOKEN) return reply(503, { error: 'token' });

  const tick = request.headers.get('x-planner-tick');
  if (tick) {
    if (!same(tick, secret('tick'))) return reply(401, {});
    try { return reply(200, { sent: await remind() }); } catch { return reply(502, {}); }
  }
  if (!same(request.headers.get('x-telegram-bot-api-secret-token') ?? '', secret('hook'))) return reply(401, {});
  const text = await request.text();
  if (text.length > 200_000) return reply(200, {});
  let update;
  try { update = JSON.parse(text); } catch { return reply(200, {}); }
  await onUpdate(update);
  return reply(200, {});
}

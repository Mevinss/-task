import assert from 'node:assert/strict';
import { test } from 'node:test';
import { understand } from '../../api/_words.mjs';
import { makeTask, repeatText, weekView } from '../../api/telegram.mjs';
import { align, repeatsOn } from '../day/repeat';
import type { Task } from '../types';

const T = '2027-01-01', NOW = '12:00'; // пятница
const u = (s: string): any => understand(s, T, NOW);
const spent = (s: string) => { const x = u(s); return [x.kind, x.amount / 100, x.note, x.date]; };
const plan = (s: string) => { const x = u(s); return [x.kind, x.title, x.date, x.time, x.remind]; };

test('бот понимает траты и доходы', () => {
  assert.deepEqual(spent('кофе 1200'), ['expense', 1200, 'Кофе', T]);
  assert.deepEqual(spent('1 250,50 ₸ обед'), ['expense', 1250.5, 'Обед', T]);
  assert.deepEqual(spent('такси 2,5к'), ['expense', 2500, 'Такси', T]);
  assert.deepEqual(spent('кофе 2 500'), ['expense', 2500, 'Кофе', T]);
  assert.deepEqual(spent('вчера продукты 8300 тг'), ['expense', 8300, 'Продукты', '2026-12-31']);
  assert.deepEqual(spent('1200'), ['expense', 1200, '', T]);
  assert.deepEqual(spent('+280000 зарплата'), ['income', 280000, 'Зарплата', T]);
  assert.deepEqual(spent('стипендия +52 372'), ['income', 52372, 'Стипендия', T]);
  assert.deepEqual(spent('кровать 50 тысяч'), ['expense', 50000, 'Кровать', T]);
  assert.deepEqual(spent('такси 1500 сегодня'), ['expense', 1500, 'Такси', T]);
});

test('бот понимает дела и время', () => {
  assert.deepEqual(plan('завтра в 15:00 стоматолог'), ['task', 'Стоматолог', '2027-01-02', '15:00', false]);
  assert.deepEqual(plan('напомни через 2 часа позвонить маме'), ['task', 'Позвонить маме', T, '14:00', true]);
  assert.deepEqual(plan('напомни мне через полчаса выключить духовку'), ['task', 'Выключить духовку', T, '12:30', true]);
  assert.deepEqual(plan('через 13 часов встать'), ['task', 'Встать', '2027-01-02', '01:00', false]);
  assert.deepEqual(plan('купить хлеб 500'), ['task', 'Купить хлеб 500', null, null, false]);
  assert.deepEqual(plan('купить 2 лампочки'), ['task', 'Купить 2 лампочки', null, null, false]);
  assert.deepEqual(plan('в понедельник созвон в 9.30'), ['task', 'Созвон', '2027-01-04', '09:30', false]);
  assert.deepEqual(plan('в пятницу экзамен'), ['task', 'Экзамен', '2027-01-08', null, false]);
  assert.deepEqual(plan('15 января сдать отчёт'), ['task', 'Сдать отчёт', '2027-01-15', null, false]);
  assert.deepEqual(plan('29.12 ёлка'), ['task', 'Ёлка', '2027-12-29', null, false]);
  assert.deepEqual(plan('ужин в 7 вечера'), ['task', 'Ужин', T, '19:00', false]);
  assert.deepEqual(plan('пробежка в 8'), ['task', 'Пробежка', '2027-01-02', '08:00', false]);
  assert.deepEqual(plan('зайти в 2 магазина'), ['task', 'Зайти в 2 магазина', null, null, false]);
  assert.deepEqual(plan('позвонить 87011234567'), ['task', 'Позвонить 87011234567', null, null, false]);
  assert.deepEqual(plan('встреча 31.02'), ['task', 'Встреча 31.02', null, null, false]);
  assert.equal(u('в 25:70 нигде').time, null);
  assert.equal(u('   '), null);
});

const rep = (s: string, now = NOW) => { const x: any = understand(s, T, now); return [x.title, x.repeat?.rule, x.repeat?.days?.join('') ?? '', x.date, x.time]; };
test('бот понимает повторы', () => {
  const same: [string, unknown[]][] = [
    ['каждый пн и ср в 9 зарядка', ['Зарядка', 'weekly', '13', '2027-01-04', '09:00']],
    ['зарядка каждый понедельник, среду и пятницу в 18:30', ['Зарядка', 'weekly', '135', '2027-01-01', '18:30']],
    ['по вторникам и четвергам в 19 йога', ['Йога', 'weekly', '24', '2027-01-05', '19:00']],
    ['по пн, ср, пт бассейн', ['Бассейн', 'weekly', '135', '2027-01-01', null]],
    ['каждый пн-пт в 8.30 автобус', ['Автобус', 'weekly', '12345', '2027-01-04', '08:30']],
    ['по будням в 8:30 автобус', ['Автобус', 'weekly', '12345', '2027-01-04', '08:30']],
    ['уборка по выходным', ['Уборка', 'weekly', '67', '2027-01-02', null]],
    ['каждую субботу в 11 рынок', ['Рынок', 'weekly', '6', '2027-01-02', '11:00']],
    ['каждое воскресенье позвонить бабушке', ['Позвонить бабушке', 'weekly', '7', '2027-01-03', null]],
    ['каждую неделю в пятницу в 10 созвон', ['Созвон', 'weekly', '5', '2027-01-08', '10:00']],
    ['каждую неделю полить цветы', ['Полить цветы', 'weekly', '', T, null]],
    ['каждый день в 9 зарядка', ['Зарядка', 'daily', '', '2027-01-02', '09:00']],
    ['каждый день в 21:00 витамины', ['Витамины', 'daily', '', T, '21:00']],
    ['ежедневно в 6 подъём', ['Подъём', 'daily', '', '2027-01-02', '06:00']],
    ['каждый вечер в 9 читать', ['Читать', 'daily', '', T, '21:00']],
    ['каждый вечер читать', ['Вечером читать', 'daily', '', T, null]],
    ['каждый день с понедельника по пятницу в 10 созвон', ['Созвон', 'weekly', '12345', '2027-01-04', '10:00']],
    ['каждый день, кроме воскресенья, в 10 бег', ['Бег', 'weekly', '123456', '2027-01-02', '10:00']],
    ['каждый день с завтра в 15 прогулка', ['Прогулка', 'daily', '', '2027-01-02', '15:00']],
    ['каждый день с 10 января таблетка', ['Таблетка', 'daily', '', '2027-01-10', null]],
    ['каждый день со 2 января в 15 прогулка', ['Прогулка', 'daily', '', '2027-01-02', '15:00']],
    ['каждый день со вторника гимнастика', ['Гимнастика', 'daily', '', '2027-01-05', null]],
    ['каждый месяц 5 числа оплатить интернет', ['Оплатить интернет', 'monthly', '', '2027-01-05', null]],
    ['каждое 31 число отчёт', ['Отчёт', 'monthly', '', '2027-01-31', null]],
    ['5 числа каждого месяца аренда', ['Аренда', 'monthly', '', '2027-01-05', null]],
    ['каждый месяц аренда 150000 тг', ['Аренда 150000 тг', 'monthly', '', T, null]],
  ];
  for (const [s, want] of same) assert.deepEqual(rep(s), want, s);
  assert.deepEqual(rep('каждую пятницу в 10 созвон', '09:00')[3], T);
  assert.ok(['каждый ' + 'пн, '.repeat(120) + 'ъ', 'по ' + 'пн '.repeat(160), 'каждый день '.repeat(40), 'кроме пн и '.repeat(45)].every((x) => { const t0 = Date.now(); u(x); return Date.now() - t0 < 300; }), 'разбор не зависает');
  const until = u('каждый день до 5 января в 20 антибиотик');
  assert.deepEqual([until.title, until.date, until.repeat.until], ['Антибиотик', T, '2027-01-05']);
  const ping = u('напоминай каждый день в 20 пить воду');
  assert.deepEqual([ping.title, ping.remind, ping.time], ['Пить воду', true, '20:00']);
});
test('чего бот не умеет повторять, он не записывает', () => {
  for (const s of ['каждые 2 дня поливать цветы', 'каждый второй вторник созвон', 'раз в две недели уборка', 'каждый год поздравить маму', 'каждые 3 часа пить воду', 'каждый месяц 45 числа отчёт', 'каждый понедельник до 3 января бег']) assert.equal(u(s).kind, 'other', s);
  for (const s of ['каждый день рождения дарить цветы', 'купить каждому подарок', 'каждый раз гладить рубашку', 'идти по средней улице', 'взять по всем билеты', 'отчёт по среде обитания']) assert.deepEqual([u(s).kind, u(s).repeat], ['task', undefined], s);
});
test('повтор записывается так же, как в приложении', () => {
  const t = makeTask(u('напоминай каждый пн и ср в 9 зарядка'), 'tg-1') as unknown as Task;
  assert.deepEqual([t.type, t.repeatRule, t.repeatDays, t.reminderAt], ['quick', 'weekly', [1, 3], '2027-01-04 09:00']);
  assert.equal(align(t), t);
  assert.deepEqual(['2027-01-04', '2027-01-05', '2027-01-06'].map((d) => repeatsOn(t, d)), [true, false, true]);
  assert.deepEqual([t, makeTask(u('по будням в 9 работа'), 'x'), makeTask(u('каждый месяц 31 числа отчёт'), 'x')].map(repeatText), ['по понедельникам и средам', 'по будням', 'каждый месяц 31-го числа']);
});

test('итоги недели: что видно в сообщении', () => {
  const w = { today: '2027-01-10', monday: '2027-01-04', covered: true, moods: ['joy', 'tired', 'joy'],
    tasks: [{ title: 'Бег', date: '2027-01-04', status: 'done' }, { title: 'Отчёт <1>', date: '2027-01-05', status: 'todo' }, { title: 'Душ', date: '2027-01-05', status: 'todo' }, { title: 'Душ', date: '2027-01-06', status: 'todo' }, { title: 'Ужин', date: '2027-01-10', status: 'todo' }],
    habits: [{ title: 'Вода', frequency: 'daily', first: '2026-12-01', days: ['2027-01-04', '2027-01-05'] }, { title: 'Зал', frequency: '3x_week', first: '2026-12-01', days: ['2027-01-04', '2027-01-06', '2027-01-08', '2027-01-10'] }],
    categories: [{ id: 'food', name: 'Еда' }],
    operations: [{ kind: 'expense', amount: 500000, date: '2027-01-04', categoryId: 'food' }, { kind: 'refund', amount: 100000, date: '2027-01-05', categoryId: 'food' }, { kind: 'expense', amount: 900000, date: '2026-12-30', categoryId: 'food' }] };
  const v: any = weekView(w), text = v.text.replace(/\u00a0/g, ' ');
  assert.equal(text, '<b>Итоги недели, 4–10 января</b>\n\n<b>Дела</b>\nСделано 1 из 4\nНа сегодня ещё 1 дело\nНе сделано:\n▫️ Отчёт &lt;1&gt;\n▫️ Душ, 2 раза\n\n<b>Привычки</b>\n▫️ Вода: 2 из 6\n✅ Зал: 3 из 3\n\n<b>Настроение</b>\n😄 Радость: 2 дня\n😴 Усталость: 1 день\n\n<b>Траты</b>\nВсего 4 000 ₸\nНа 5 000 ₸ меньше, чем неделей раньше\nЕда: 4 000 ₸');
  assert.deepEqual(v.reply_markup.inline_keyboard[0].map((b: any) => b.callback_data), ['w:2026-12-28']);
  const empty: any = weekView({ ...w, today: '2027-01-06', monday: '2026-12-28', tasks: [], habits: [], moods: [], operations: [] });
  assert.match(empty.text, /28 декабря – 3 января<\/b>\n\nЗа эту неделю записей нет/);
  assert.equal(empty.reply_markup.inline_keyboard[0].length, 2);
});

process.env.TZ = 'Asia/Almaty';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byTime, cleanAddress, lanes } from './events';
import { readCalendar } from './ics';

const LINK = 'https://calendar.google.com/calendar/ical/me%40gmail.com/private-0a1b2c/basic.ics';
const ics = (...events: string[]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'X-WR-CALNAME:Учёба',
  'BEGIN:VTIMEZONE', 'TZID:Europe/Berlin', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE',
  ...events.flatMap((e) => ['BEGIN:VEVENT', ...e.split('|'), 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
const read = (from: string, to: string, ...events: string[]) => readCalendar(ics(...events), LINK, from, to).events.sort((a, b) => a.date.localeCompare(b.date) || byTime(a, b)).map((e) => [e.date, e.start, e.end, e.title]);

test('время переводится в пояс устройства', () => {
  assert.deepEqual(read('2026-12-01', '2026-12-31', 'UID:1|DTSTART:20261230T200000Z|DTEND:20261230T210000Z|SUMMARY:Созвон', 'UID:2|DTSTART;TZID=Europe/Berlin:20261215T100000|DTEND;TZID=Europe/Berlin:20261215T113000|SUMMARY:Берлин'),
    [['2026-12-15', '14:00', '15:30', 'Берлин'], ['2026-12-31', '01:00', '02:00', 'Созвон']]);
});
test('весь день, несколько дней и ночь через полночь', () => {
  assert.deepEqual(read('2026-12-30', '2027-01-02', 'UID:1|DTSTART;VALUE=DATE:20261229|DTEND;VALUE=DATE:20270101|SUMMARY:Поездка', 'UID:2|DTSTART:20270101T170000Z|DTEND:20270101T210000Z|SUMMARY:Праздник', 'UID:3|DTSTART;VALUE=DATE:20270102|SUMMARY:Без конца'),
    [['2026-12-30', null, null, 'Поездка'], ['2026-12-31', null, null, 'Поездка'], ['2027-01-01', '22:00', '24:00', 'Праздник'], ['2027-01-02', null, null, 'Без конца'], ['2027-01-02', '00:00', '02:00', 'Праздник']]);
});
test('повторы: перенос, отмена, исключение и старая бесконечная серия', () => {
  const weekly = 'UID:w|DTSTART:20200106T040000Z|DTEND:20200106T050000Z|RRULE:FREQ=WEEKLY;BYDAY=MO|EXDATE:20261214T040000Z|SUMMARY:Пара';
  assert.deepEqual(read('2026-12-07', '2026-12-31', weekly, 'UID:w|RECURRENCE-ID:20261221T040000Z|DTSTART:20261222T060000Z|DTEND:20261222T070000Z|SUMMARY:Пара (перенос)', 'UID:w|RECURRENCE-ID:20261228T040000Z|DTSTART:20261228T040000Z|DTEND:20261228T050000Z|STATUS:CANCELLED|SUMMARY:Пара'),
    [['2026-12-07', '09:00', '10:00', 'Пара'], ['2026-12-22', '11:00', '12:00', 'Пара (перенос)']]);
  assert.deepEqual(read('2026-12-01', '2026-12-31', 'UID:x|RECURRENCE-ID:20261210T040000Z|DTSTART:20261210T040000Z|DTEND:20261210T050000Z|SUMMARY:Одна встреча серии'), [['2026-12-10', '09:00', '10:00', 'Одна встреча серии']]);
});
test('отклонённое приглашение не показываем, пустое название подписываем', () => {
  assert.deepEqual(read('2026-12-01', '2026-12-31', 'UID:1|DTSTART:20261210T040000Z|ATTENDEE;PARTSTAT=DECLINED:mailto:me@gmail.com|SUMMARY:Нет', 'UID:2|DTSTART:20261210T050000Z|DTEND:20261210T050000Z|ATTENDEE;PARTSTAT=DECLINED:mailto:you@gmail.com'), [['2026-12-10', '10:00', '10:00', 'Без названия']]);
  assert.equal(readCalendar(ics(), LINK, '2026-12-01', '2026-12-02').name, 'Учёба');
});
test('адрес', () => {
  assert.equal(cleanAddress(` ${LINK}\n`), LINK);
  assert.equal(cleanAddress(LINK.replace('https', 'webcal')), LINK);
  for (const bad of ['https://calendar.google.com/calendar/embed?src=me', `${LINK}?x=1`, LINK.replace('calendar.google.com', 'evil.com'), LINK.replace('https://', 'https://x@'), '']) assert.equal(cleanAddress(bad), null);
});
test('функция сайта ходит только в Google Календарь', async () => {
  const { POST } = await import('../../api/google.mjs' as string);
  const ask = (body: string) => POST(new Request('http://x/api/google', { method: 'POST', body })).then((r: Response) => r.status);
  const real = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => { calls++; return new Response(null, { status: 404 }); }) as typeof fetch;
  try {
    for (const url of ['http://localhost/', 'https://calendar.google.com.evil.com/calendar/ical/a/public/basic.ics', 'https://calendar.google.com/calendar/ical/../../x/public/basic.ics', 5]) assert.equal(await ask(JSON.stringify({ url })), 400);
    assert.equal(await ask('нет'), 400);
    assert.equal(calls, 0);
    assert.equal(await ask(JSON.stringify({ url: LINK })), 404);
  } finally { globalThis.fetch = real; }
});
test('пересекающиеся события стоят рядом', () => {
  const l = lanes([{ id: 'a', start: '09:00', end: '11:00' }, { id: 'b', start: '10:00', end: '11:00' }, { id: 'c', start: '11:00', end: null }]);
  assert.deepEqual([l.get('a'), l.get('b'), l.get('c')], [{ left: 0, width: 0.5 }, { left: 0.5, width: 0.5 }, { left: 0, width: 1 }]);
});

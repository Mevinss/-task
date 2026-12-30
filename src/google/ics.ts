import { addDays, format, parseISO } from 'date-fns';
import ICAL from 'ical.js';
import { ADDRESS, byTime, type GoogleEvent } from './events';

const day = (d: Date) => format(d, 'yyyy-MM-dd');
const MAX_STEPS = 20000;

/** Разворачивает файл календаря в события с from по to включительно, по времени этого устройства. */
export function readCalendar(text: string, address: string, from: string, to: string): { name: string; events: GoogleEvent[] } {
  const root = new ICAL.Component(ICAL.parse(text));
  const name = String(root.getFirstPropertyValue('x-wr-calname') ?? '') || 'Google Календарь';
  let owner = '';
  try { owner = decodeURIComponent(ADDRESS.exec(address)?.[1] ?? '').toLowerCase(); } catch { /* без почты просто не узнаем отклонённые */ }

  const zones = new Map<string, any>();
  root.getAllSubcomponents('vtimezone').forEach((c) => { const z = new ICAL.Timezone(c); zones.set(z.tzid, z); });
  const toDate = (t: any): Date => {
    if (t.isDate) return new Date(t.year, t.month - 1, t.day);
    const zone = t.zone?.tzid === 'floating' ? zones.get(t.timezone) : null;
    if (zone) { const c = t.clone(); c.zone = zone; return c.toJSDate(); }
    return t.toJSDate();
  };
  const hidden = (c: any) =>
    String(c.getFirstPropertyValue('status') ?? '').toUpperCase() === 'CANCELLED' ||
    c.getAllProperties('attendee').some((a: any) => String(a.getFirstValue()).toLowerCase() === `mailto:${owner}` && a.getParameter('partstat') === 'DECLINED');

  const [first, last] = [parseISO(from), addDays(parseISO(to), 1)];
  const events: GoogleEvent[] = [];
  const add = (item: any, startTime: any, endTime: any) => {
    if (hidden(item.component)) return;
    const allDay = startTime.isDate;
    const start = toDate(startTime);
    let end = endTime ? toDate(endTime) : start;
    if (allDay && end <= start) end = addDays(start, 1);
    if (start >= last || (end <= first && !(+start === +end && start >= first))) return;
    const base = { title: item.summary || 'Без названия', calendar: name, ...(item.location ? { place: String(item.location) } : {}) };
    for (let d = parseISO(day(start)); d < end || +d <= +start; d = addDays(d, 1)) {
      if (d < first) continue;
      if (d >= last) break;
      const next = addDays(d, 1);
      const whole = allDay || (start < d && end >= next);
      events.push({
        ...base, id: `${item.uid}|${+start}|${day(d)}`, date: day(d),
        start: whole ? null : start >= d ? format(start, 'HH:mm') : '00:00',
        end: whole ? null : end >= next ? '24:00' : format(end, 'HH:mm'),
      });
    }
  };

  const groups = new Map<string, { main: any[]; changed: any[] }>();
  for (const c of root.getAllSubcomponents('vevent')) {
    if (!c.getFirstPropertyValue('dtstart')) continue;
    const uid = String(c.getFirstPropertyValue('uid') ?? groups.size);
    const g = groups.get(uid) ?? { main: [], changed: [] };
    (c.hasProperty('recurrence-id') ? g.changed : g.main).push(c);
    groups.set(uid, g);
  }
  for (const { main, changed } of groups.values()) {
    // Одно событие серии могут прислать без самой серии: например, приглашение на одну встречу.
    if (!main.length) changed.forEach((c) => { const e = new ICAL.Event(c, { exceptions: [], strictExceptions: true }); add(e, e.startDate, e.endDate); });
    for (const c of main) {
      const e = new ICAL.Event(c, { exceptions: changed, strictExceptions: true });
      if (!e.isRecurring()) { add(e, e.startDate, e.endDate); continue; }
      const it = e.iterator();
      for (let n = 0, t = it.next(); t && n < MAX_STEPS; n++, t = it.next()) {
        if (toDate(t) >= last) break;
        const o = e.getOccurrenceDetails(t);
        add(o.item, o.startDate, o.endDate);
      }
    }
  }
  return { name, events: events.sort(byTime) };
}

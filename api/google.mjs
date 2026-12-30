/**
 * Google не отдаёт календарь чужому сайту напрямую, поэтому файл забирает эта функция на Vercel.
 * Она ходит только на адреса iCal Google Календаря, ничего не хранит и не пишет адрес в журнал.
 */
const ADDRESS = /^https:\/\/calendar\.google\.com\/calendar\/ical\/[^/?#\s]+\/(?:private-[0-9a-z]+|public)\/basic\.ics$/i;
const LIMIT = 4 * 1024 * 1024;

const fail = (status, error) => Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request) {
  let url;
  try { ({ url } = await request.json()); } catch { return fail(400, 'address'); }
  if (typeof url !== 'string' || url.length > 1000 || !ADDRESS.test(url)) return fail(400, 'address');
  try {
    const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20000) });
    if (res.status === 404 || res.status === 403) return fail(404, 'closed');
    if (!res.ok || !res.body) return fail(502, 'google');
    const parts = [];
    let size = 0;
    for await (const part of res.body) {
      size += part.length;
      if (size > LIMIT) return fail(413, 'too-big');
      parts.push(part);
    }
    return new Response(Buffer.concat(parts), { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store' } });
  } catch {
    return fail(502, 'google');
  }
}

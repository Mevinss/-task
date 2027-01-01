/**
 * Сюда «Команды» на iPhone присылают оплату: { key, amount, merchant, card }.
 * Функция читает сумму и передаёт оплату в Supabase. Сама ничего не хранит и не пишет ключ в журнал.
 */
import { shopCategory } from './_shops.mjs';

const say = (status, text) => new Response(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
const SPACE = /[\s\u00a0\u2007\u2009\u202f]/g;
const TENGE = /^(₸|kzt|тг|тнг|тенге)?\.?$/i;

/** «1 250,50 ₸», «KZT 1,250.50» → тиыны. 0: суммы нет, она не в тенге или с минусом. */
export function readAmount(value) {
  const text = String(value ?? '').replace(SPACE, '');
  const digits = text.match(/\d[\d.,'’]*\d|\d/)?.[0] ?? '';
  if (!digits || digits.length > 20) return 0;
  const [before, after] = [text.slice(0, text.indexOf(digits)), text.slice(text.indexOf(digits) + digits.length)];
  if (/\d/.test(after) || (before && after) || !TENGE.test(before + after)) return 0;
  const clean = digits.replace(/['’]/g, '');
  const last = Math.max(clean.lastIndexOf('.'), clean.lastIndexOf(','));
  const mark = clean[last];
  const tail = clean.length - last - 1;
  // Один знак и три цифры после него («1,250») отделяют тысячи, а не тиыны.
  const cents = last >= 0 && tail <= 2 && clean.indexOf(mark) === last;
  if (last >= 0 && !cents && tail !== 3) return 0;
  const whole = (cents ? clean.slice(0, last) : clean).replace(/[.,]/g, '');
  const sum = Number(whole) * 100 + (cents ? Number(clean.slice(last + 1).padEnd(2, '0')) : 0);
  return sum <= 1e12 ? sum : 0;
}

const field = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim().slice(0, 200) : '');
const ANSWERS = {
  saved: 'Записано в планер',
  check: 'Записано в планер, но нужно уточнить',
  repeat: 'Эта оплата уже записана',
  test: 'Связь с планером есть',
  limit: 'Не записано: слишком много оплат за час',
};

export async function POST(request) {
  let body;
  try {
    const text = await request.text();
    if (text.length > 4000) return say(413, 'Не записано: слишком большой запрос');
    body = JSON.parse(text);
  } catch { return say(400, 'Не записано: проверь поля в команде'); }
  const key = field(body?.key);
  if (!/^[0-9a-f]{64}$/.test(key)) return say(401, 'Не записано: проверь поле key в команде');

  const raw = field(body.amount), merchant = field(body.merchant), amount = readAmount(raw);
  // Непонятную сумму показываем в названии, чтобы её было с чем сверить.
  const lost = !amount && /[1-9]/.test(raw);
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: apikey } = process.env;
  if (!url || !apikey) return say(500, 'Не записано: сайт ещё не настроен');
  try {
    const res = await fetch(`${url}/rest/v1/rpc/wallet_add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey },
      body: JSON.stringify({ p_key: key, p_amount: amount, p_merchant: lost ? `${merchant.slice(0, 80)} (${raw.slice(0, 30)})`.trim() : merchant, p_card: field(body.card), p_category: shopCategory(merchant) ?? null }),
      signal: AbortSignal.timeout(15000),
    });
    const result = res.ok ? await res.json() : null;
    if (result === 'key') return say(401, 'Не записано: ключ не подходит, создай новый в планере');
    if (!ANSWERS[result]) return say(502, 'Не записано: планер не ответил');
    return say(result === 'limit' ? 429 : 200, ANSWERS[result]);
  } catch {
    return say(502, 'Не записано: планер не ответил');
  }
}

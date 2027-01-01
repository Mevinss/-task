import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Transport } from './engine';
import type { Remote } from './merge';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/** null, пока не заданы адрес и ключ проекта. */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

const PAGE = 500;

export const transport = (db: SupabaseClient, userId: string): Transport => ({
  async pull(after) {
    const out: Remote[] = [];
    for (;;) {
      const { data, error } = await db.from('records').select('collection,id,data,rev').eq('user_id', userId).gt('rev', after).order('rev').limit(PAGE);
      if (error) throw error;
      data.forEach((r) => out.push({ key: `${r.collection}/${r.id}`, data: r.data, rev: Number(r.rev) }));
      if (data.length < PAGE) return latest(out);
      after = Number(data[data.length - 1].rev);
    }
  },
  async push(items) {
    const { data, error } = await db.rpc('push_records', { changes: items.map(({ collection, id, data, rev }) => ({ collection, id, data, rev })) });
    if (error) throw error;
    return (data as { collection: string; id: string; rev: number | null }[]).map((r) => ({ key: `${r.collection}/${r.id}`, rev: r.rev === null ? null : Number(r.rev) }));
  },
  async count() {
    const { count, error } = await db.from('records').select('id', { count: 'exact', head: true }).eq('user_id', userId).not('data', 'is', null);
    if (error) throw error;
    return count ?? 0;
  },
});

/** Пока читали страницы, запись могла измениться и прийти дважды. Берём последнюю. */
const latest = (rows: Remote[]) => [...new Map(rows.map((r) => [r.key, r])).values()];

export function explain(e: unknown): string {
  const { code = '', message = '', status } = (e ?? {}) as { code?: string; message?: string; status?: number };
  if (!navigator.onLine || /fetch|network|load failed/i.test(message)) return 'Нет связи с сервером. Проверь интернет и попробуй ещё раз.';
  if (code === 'invalid_credentials' || /invalid login/i.test(message)) return 'Почта или пароль не подходят.';
  if (code === 'email_not_confirmed') return 'Почта ещё не подтверждена. Открой ссылку из письма.';
  if (code === 'user_already_exists' || code === 'email_exists') return 'Аккаунт с такой почтой уже есть. Войди в него.';
  if (code === 'weak_password') return 'Пароль слишком простой. Возьми длиннее, с буквами и цифрами.';
  if (code === 'same_password') return 'Это прежний пароль. Придумай другой.';
  if (code === 'signup_disabled') return 'Создание аккаунтов выключено в настройках Supabase.';
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'Проверь адрес почты.';
  if (code === 'email_address_not_authorized') return 'Supabase отправляет письма только на почту владельца проекта. Укажи её.';
  if (code === 'over_email_send_rate_limit') return 'Писем отправлено слишком много. Попробуй через час.';
  if (status === 429) return 'Слишком много попыток. Подожди несколько минут.';
  if (code === 'PGRST205' || code === 'PGRST202' || code === '42P01') return 'В проекте Supabase не хватает таблиц или функций планера.';
  if ((e as Error)?.name === 'QuotaExceededError') return 'В браузере закончилось место, поэтому записи не синхронизированы.';
  return /[а-яё]/i.test(message) ? message : 'Не получилось. Попробуй ещё раз.';
}

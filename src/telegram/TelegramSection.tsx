import React, { useCallback, useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { Button, LinkButton, Problem, Sheet } from '../finance/ui';
import { explain, supabase } from '../sync/client';
import { useSync } from '../sync/store';

interface Status { owner: boolean; bot: string | null; linked: boolean; tasks: boolean; morning: boolean; evening: boolean; morning_at: string; evening_at: string; weekly: boolean; weekly_at: string }

const SETUP: Record<string, string> = {
  token: 'Токена бота нет в настройках сайта, или Telegram его не принял. Проверь переменную TELEGRAM_BOT_TOKEN в Vercel и обнови сайт.',
  telegram: 'Telegram не ответил. Попробуй ещё раз через минуту.',
  owner: 'Включить бота может только владелец планера.',
  login: 'Вход устарел. Выйди из аккаунта и войди снова.',
  base: 'В базе планера ещё нет таблиц для бота.',
};

export const TelegramSection: React.FC = () => {
  const { email } = useSync();
  const [status, setStatus] = useState<Status | null>(null);
  const [link, setLink] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase!.rpc('tg_status');
    if (error) return setProblem(explain(error));
    setStatus(data as Status);
    if ((data as Status).linked) setLink('');
  }, []);
  useEffect(() => {
    if (!supabase || !email) return setStatus(null);
    load();
    const wake = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', wake);
    return () => document.removeEventListener('visibilitychange', wake);
  }, [email, load]);
  // Пока ссылка открыта, ждём, когда человек нажмёт «Запустить» в Telegram.
  useEffect(() => {
    if (!link) return;
    const timer = setInterval(() => { if (!document.hidden) load(); }, 4000);
    const end = setTimeout(() => setLink(''), 14 * 60_000);
    return () => { clearInterval(timer); clearTimeout(end); };
  }, [link, load]);

  const run = async (work: () => Promise<void>) => {
    setBusy(true); setProblem('');
    try { await work(); } catch (e) { setProblem(explain(e)); }
    setBusy(false);
  };
  const call = async (name: string, args = {}) => {
    const { data, error } = await supabase!.rpc(name, args);
    if (error) throw error;
    return data;
  };
  const enable = () => run(async () => {
    const { data } = await supabase!.auth.getSession();
    const res = await fetch('/api/telegram', { method: 'POST', headers: { Authorization: `Bearer ${data.session?.access_token}` } });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) return setProblem(SETUP[out.error] ?? 'Не получилось включить бота. Попробуй ещё раз.');
    await load();
  });
  const connect = () => run(async () => {
    const code = await call('tg_connect', { p_zone: Intl.DateTimeFormat().resolvedOptions().timeZone });
    setLink(`https://t.me/${status!.bot}?start=${code}`);
  });
  const save = (patch: Partial<Status>) => {
    const old = status!, s = { ...old, ...patch };
    if (!s.morning_at || !s.evening_at || !s.weekly_at) return;
    setStatus(s);
    run(async () => {
      try {
        if ('weekly' in patch || 'weekly_at' in patch) await call('tg_weekly', { p_on: s.weekly, p_at: s.weekly_at });
        else await call('tg_settings', { p_tasks: s.tasks, p_morning: s.morning, p_evening: s.evening, p_morning_at: s.morning_at, p_evening_at: s.evening_at });
      } catch (e) { setStatus(old); throw e; }
    });
  };

  const time = (key: 'morning_at' | 'evening_at' | 'weekly_at', label: string) => (
    <input type="time" required aria-label={label} value={status![key]} onChange={(e) => save({ [key]: e.target.value })} className="h-11 px-3 rounded-xl border border-line bg-page text-ink text-base" />
  );
  const row = (key: 'tasks' | 'morning' | 'evening' | 'weekly', label: string, extra?: React.ReactNode) => (
    <li className="border-t border-line min-h-14 py-1.5 flex items-center gap-3">
      <label className="flex-1 min-h-11 flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={status![key]} onChange={(e) => save({ [key]: e.target.checked })} className="size-5 accent-brand shrink-0" />{label}</label>
      {status![key] && extra}
    </li>
  );

  return (
    <section aria-labelledby="telegram-title" className="bg-page dark:bg-mist p-5 md:p-6 rounded-2xl border border-line flex flex-col gap-4 text-[15px]">
      <div className="flex items-start gap-3">
        <Send className="size-6 shrink-0 mt-0.5 text-brand" strokeWidth={1.7} aria-hidden />
        <div className="min-w-0">
          <h3 id="telegram-title" className="text-lg font-semibold">Telegram</h3>
          <p role="status" className="text-mut">{status?.linked ? `Подключён к @${status.bot}` : 'Не подключён'}</p>
        </div>
      </div>
      {!status?.linked && <p>Бот напомнит о делах и запишет в планер всё, что ты ему напишешь: «кофе 1200», «завтра в 15:00 стоматолог».</p>}
      {!email && <p className="text-mut">Сначала войди в аккаунт планера.</p>}
      {status && !status.bot && (status.owner
        ? <Button tone="accent" className="self-start" disabled={busy} onClick={enable}>{busy ? 'Включаю…' : 'Включить бота'}</Button>
        : <p className="text-mut">Владелец планера ещё не включил бота.</p>)}
      {status?.bot && !status.linked && (link
        ? (
          <div className="flex flex-col items-start gap-2">
            <a href={link} target="_blank" rel="noreferrer" className="min-h-12 px-5 rounded-2xl font-semibold flex items-center gap-2 bg-accent text-on-accent"><Send className="size-5" aria-hidden />Открыть @{status.bot}</a>
            <p className="text-mut">Нажми в Telegram «Запустить». Ссылка личная, работает один раз и 15 минут, никому её не отправляй.</p>
          </div>
        )
        : <Button tone="accent" className="self-start" disabled={busy} onClick={connect}>Привязать</Button>)}
      {status?.linked && (
        <>
          <ul className="border-b border-line">
            {row('tasks', 'Напоминать о делах')}
            {row('morning', 'План на день утром', time('morning_at', 'Время утреннего плана'))}
            {row('evening', 'Итог дня и настроение вечером', time('evening_at', 'Время вечернего итога'))}
            {row('weekly', 'Итоги недели по воскресеньям', time('weekly_at', 'Время итогов недели'))}
          </ul>
          <div className="flex flex-wrap gap-x-5">
            <a href={`https://t.me/${status.bot}`} target="_blank" rel="noreferrer" className="min-h-11 px-1 font-semibold text-brand flex items-center">Открыть бота</a>
            <LinkButton onClick={() => setAsk(true)}>Отключить</LinkButton>
          </div>
        </>
      )}
      {problem && <Problem>{problem}</Problem>}
      {status?.bot && status.owner && <LinkButton className="self-start text-left" disabled={busy} onClick={enable}>Настроить бота заново</LinkButton>}
      {email && <p className="text-[13px] text-mut">Напоминания и ответы бота проходят через серверы Telegram: там будут видны дела, суммы и настроение. Бот видит записи, которые уже синхронизированы.</p>}
      {ask && (
        <Sheet title="Отключить Telegram?" onClose={() => setAsk(false)} footer={<><Button tone="accent" disabled={busy} onClick={() => run(async () => { await call('tg_disconnect'); setAsk(false); await load(); })}>Отключить</Button><Button tone="soft" onClick={() => setAsk(false)}>Оставить</Button></>}>
          <p>Бот перестанет напоминать и принимать записи. Всё, что уже записано, останется в планере, а переписка останется в Telegram.</p>
        </Sheet>
      )}
    </section>
  );
};

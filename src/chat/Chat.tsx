import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { useFinance } from '../finance/store';
import { Button, LinkButton, Problem, Screen } from '../finance/ui';
import { explain, supabase } from '../sync/client';
import { useSync } from '../sync/store';
import { ask, ChatError, type Content, type Send } from './ask';
import type { Source } from './tools';

const ERRORS: Record<string, string> = {
  setup: 'Чат ещё не настроен: на сайте нет ключа Gemini или таблицы лимитов.',
  key: 'Google не принял ключ Gemini. Проверь его в настройках Vercel.',
  model: 'Эта модель Gemini недоступна. Проверь GEMINI_MODEL в настройках Vercel.',
  login: 'Вход устарел. Выйди из аккаунта планера и войди снова.',
  closed: 'Этому аккаунту чат не открыт: вопросы платные, их оплачивает владелец планера.',
  limit: 'Запросы на этот месяц закончились. Счётчик обнулится первого числа.',
  busy: 'У Gemini закончилась квота или слишком много запросов. Попробуй позже.',
  refused: 'Gemini не стал отвечать на этот вопрос. Попробуй спросить иначе.',
  long: 'Переписка стала слишком длинной. Начни новую.',
  again: 'Не получилось получить ответ. Попробуй ещё раз.',
};
const EXAMPLES = ['На что ушло больше всего в этом месяце?', 'Где можно сократить траты?', 'Хватит ли лимита до конца месяца?', 'Сколько уходит на подписки за год?'];
const CONSENT = 'zenith_planner_chat_consent';

interface Turn { question: string; answer?: string; sources?: Source[] }
/** Переписка живёт, пока открыта страница: можно уйти к операциям и вернуться. Нигде не сохраняется. */
let kept: { email: string; turns: Turn[]; history: Content[] } = { email: '', turns: [], history: [] };

const send: Send = async (contents, today) => {
  const { data } = await supabase!.auth.getSession();
  if (!data.session) throw new ChatError('login');
  const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session.access_token}` }, body: JSON.stringify({ contents, today }) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.content) throw new ChatError(body.error ?? 'again');
  return body.content;
};

export const Chat: React.FC = () => {
  const { email } = useSync();
  const [agreed, setAgreed] = useState(() => localStorage.getItem(CONSENT) === email);
  const agree = () => { localStorage.setItem(CONSENT, email!); setAgreed(true); };
  return (
    <Screen title="Спросить о финансах">
      {!supabase || !email ? <p className="p-4 rounded-2xl bg-mist">Сначала войди в аккаунт планера: «Настройки», «Аккаунт».</p>
        : agreed ? <Talk key={email} email={email} />
        : <Consent onAgree={agree} />}
    </Screen>
  );
};

const Consent: React.FC<{ onAgree: () => void }> = ({ onAgree }) => {
  const { back } = useFinance();
  const h2 = 'text-lg font-semibold';
  return (
    <div className="max-w-xl flex flex-col gap-5">
      <p>На вопросы отвечает Gemini, ИИ от Google. Суммы считает сам планер, а в Google отправляет только то, что нужно для ответа.</p>
      <section><h2 className={h2}>Что может уйти в Google</h2><p className="mt-1">Твой вопрос и эта переписка. Суммы по месяцам и категориям, лимиты, накопления, цели, регулярные платежи. Отдельные покупки: дата, сумма, категория и магазин из Apple Pay или выписки.</p></section>
      <section><h2 className={h2}>Что планер не отправляет</h2><p className="mt-1">Имя, почту, карты и счета для оплаты, файл выписки, твои заметки к покупкам, дневник, настроение, задачи и календарь. Имена людей из переводов планер старается узнать и скрыть, но может ошибиться.</p></section>
      <section className="p-4 rounded-2xl bg-mist"><h2 className="font-semibold">Важно про ключ</h2><p className="mt-1">Если у ключа Gemini не включена оплата, Google может использовать переписку для обучения, и её могут читать сотрудники. При включённой оплате Google обещает этого не делать.</p></section>
      <div className="flex flex-col gap-3"><Button tone="accent" onClick={onAgree}>Согласиться и открыть чат</Button><Button tone="soft" onClick={back}>Не сейчас</Button></div>
    </div>
  );
};

const Talk: React.FC<{ email: string }> = ({ email }) => {
  const { state, today, go } = useFinance();
  const [talk, setTalk] = useState(() => (kept.email === email ? kept : { email, turns: [], history: [] }));
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [left, setLeft] = useState<number | null>();
  const end = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const save = (t: typeof kept) => { kept = t; if (alive.current) setTalk(t); };
  const count = useCallback(async () => {
    const { data, error } = await supabase!.rpc('chat_left');
    if (!alive.current) return;
    if (error) setProblem(error.code === 'PGRST202' ? ERRORS.setup : explain(error)); else setLeft(data as number | null);
  }, []);
  useEffect(() => { count(); }, [count]);
  useEffect(() => { if (talk.turns.length) end.current?.scrollIntoView({ block: 'end' }); }, [talk, busy, problem]);

  const put = async (question: string) => {
    const q = question.trim();
    if (!q || busy) return;
    const before = talk;
    setBusy(true); setProblem(''); setText('');
    setTalk({ ...before, turns: [...before.turns, { question: q }] });
    try {
      const r = await ask(q, before.history, state, today, send);
      save({ email, turns: [...before.turns, { question: q, answer: r.text, sources: r.sources }], history: r.history });
    } catch (e) {
      // Вопрос возвращается в поле, чтобы не набирать его снова.
      if (alive.current) { setTalk(before); setText(q); setProblem(e instanceof ChatError ? ERRORS[e.code] ?? ERRORS.again : explain(e)); }
    }
    if (alive.current) { setBusy(false); count(); }
  };
  const open = (p: Source['page']) => { if (p) go(typeof p === 'string' ? { name: p } : { name: 'operations', filter: p }); };

  if (left === null) return <p className="p-4 rounded-2xl bg-mist">{ERRORS.closed}</p>;
  return (
    <div className="flex flex-col gap-6">
      {state.demo && <p className="p-4 rounded-2xl bg-mist">В планере включён пример. Ответы будут и про придуманные суммы.</p>}
      {!talk.turns.length && (
        <section>
          <p className="text-mut">Спроси своими словами или начни с примера:</p>
          <ul className="mt-3 border-b border-line">{EXAMPLES.map((x) => <li key={x} className="border-t border-line"><button type="button" disabled={busy} onClick={() => put(x)} className="w-full min-h-13 py-3 text-left font-medium">{x}</button></li>)}</ul>
        </section>
      )}
      <ol className="flex flex-col gap-7" aria-live="polite">
        {talk.turns.map((t, i) => (
          <li key={i} className="flex flex-col gap-3">
            <p className="self-end max-w-[85%] px-4 py-2.5 rounded-2xl bg-mist whitespace-pre-line break-words">{t.question}</p>
            {t.answer === undefined ? <p role="status" className="text-mut">Считаю и спрашиваю Gemini…</p> : (
              <div>
                <p className="whitespace-pre-line break-words leading-relaxed">{t.answer}</p>
                {t.sources!.length > 0 && (
                  <div className="mt-2 text-[13px] text-mut flex flex-col items-start"><span>Для ответа отправлено:</span>
                    {t.sources!.map((s) => (s.page ? <button key={s.label} type="button" onClick={() => open(s.page)} className="min-h-11 text-left underline underline-offset-4">{s.label}</button> : <span key={s.label} className="min-h-8 flex items-center">{s.label}</span>))}
                  </div>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
      {problem && <Problem>{problem}</Problem>}
      <div ref={end} className="sticky bottom-0 -mx-5 px-5 md:mx-0 md:px-0 pt-3 pb-3 bg-page">
        <form onSubmit={(e) => { e.preventDefault(); put(text); }} className="flex items-end gap-2">
          <textarea aria-label="Вопрос о финансах" placeholder="Вопрос о финансах" rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); put(text); } }}
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-line bg-page text-ink text-base resize-none" />
          <button type="submit" disabled={busy || !text.trim()} aria-label="Отправить" className="size-12 shrink-0 grid place-items-center rounded-2xl bg-accent text-on-accent disabled:opacity-50"><ArrowUp className="size-6" /></button>
        </form>
        <div className="mt-1 min-h-11 flex items-center justify-between gap-3 text-[13px] text-mut">
          <span>ИИ может ошибаться.{left !== undefined && ` Запросов в этом месяце осталось: ${left}, на вопрос уходит 2–5.`}</span>
          {talk.turns.length > 0 && <LinkButton disabled={busy} className="shrink-0" onClick={() => { save({ email, turns: [], history: [] }); setProblem(''); }}>Новая</LinkButton>}
        </div>
      </div>
    </div>
  );
};

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { format, isToday, parseISO } from 'date-fns';
import { ru } from 'date-fns/locale';
import { useFinance } from '../finance/store';
import { Button, Field, LinkButton, Problem, Screen, Sheet, fieldClass } from '../finance/ui';
import { explain, supabase } from '../sync/client';
import { useSync } from '../sync/store';

interface Status { account_id: string; created_at: string; last_at: string | null; last_result: string | null }

const RESULTS: Record<string, string> = {
  saved: 'оплата записана',
  check: 'оплата записана, её нужно уточнить',
  repeat: 'повтор той же оплаты, второй раз не записан',
  test: 'пришёл пустой сигнал. Так бывает при проверке, а изредка и при настоящей оплате: тогда впиши её вручную',
  limit: 'не записано: больше 30 оплат за час',
};
/** Ключ виден один раз. Пока идёт настройка, Safari может перезагрузить вкладку, поэтому он ждёт в ней. */
const PENDING = 'zenith_planner_wallet_key';
const when = (iso: string) => { const d = parseISO(iso); return format(d, isToday(d) ? "'сегодня в' HH:mm" : "d MMMM 'в' HH:mm", { locale: ru }); };

export const ApplePay: React.FC = () => {
  const { email, sync } = useSync();
  return (
    <Screen title="Оплаты с iPhone">
      <div className="max-w-xl flex flex-col gap-5">
        <p>Платишь iPhone или Apple Watch на кассе, а планер сам записывает сумму и магазин.</p>
        {!supabase || !email
          ? <p className="p-4 rounded-2xl bg-mist">Сначала войди в аккаунт планера: «Настройки», «Аккаунт». Без него оплатам некуда приходить.</p>
          : <Connection key={email} email={email} sync={sync} />}
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Что сюда не попадёт</h2>
          <p>Kaspi QR, переводы, оплата пластиковой картой и, скорее всего, покупки в интернете. iPhone о них не сообщает, их добавит выписка из банка.</p>
          <p className="text-mut">Если касса отклонила карту, iPhone всё равно может прислать оплату. Такую запись удали.</p>
        </section>
      </div>
    </Screen>
  );
};

const Connection: React.FC<{ email: string; sync: () => void }> = ({ email, sync }) => {
  const { state } = useFinance();
  const [status, setStatus] = useState<Status | null>();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<'off' | 'renew' | null>(null);
  const [account, setAccount] = useState(() => (state.accounts.find((a) => !a.savings && a.icon === 'card') ?? state.accounts.find((a) => !a.savings) ?? state.accounts[0]).id);
  const [key, setKey] = useState(() => {
    const [owner, k] = (sessionStorage.getItem(PENDING) ?? '').split('|');
    return owner === email ? k : '';
  });

  const load = useCallback(async () => {
    const { data, error } = await supabase!.rpc('wallet_status');
    if (error) return setProblem(explain(error));
    setProblem('');
    setStatus((data as Status[])[0] ?? null);
  }, []);
  useEffect(() => {
    load();
    const wake = () => { if (!document.hidden) { load(); sync(); } };
    document.addEventListener('visibilitychange', wake);
    const timer = setInterval(() => { if (!document.hidden) load(); }, 15_000);
    return () => { document.removeEventListener('visibilitychange', wake); clearInterval(timer); };
  }, [load, sync]);

  const keep = (k: string) => {
    setKey(k);
    if (k) sessionStorage.setItem(PENDING, `${email}|${k}`); else sessionStorage.removeItem(PENDING);
  };
  const connect = async () => {
    setBusy(true); setProblem('');
    const { data, error } = await supabase!.rpc('wallet_connect', { p_account: account, p_zone: Intl.DateTimeFormat().resolvedOptions().timeZone });
    if (error) setProblem(explain(error)); else { keep(data as string); await load(); }
    setBusy(false); setAsk(null);
  };
  const disconnect = async () => {
    setBusy(true); setProblem('');
    const { error } = await supabase!.rpc('wallet_disconnect');
    if (error) setProblem(explain(error)); else { keep(''); setStatus(null); }
    setBusy(false); setAsk(null);
  };

  const accountName = state.accounts.find((a) => a.id === status?.account_id)?.name;
  return (
    <>
      {problem && <div className="flex flex-col items-start"><Problem>{problem}</Problem><LinkButton onClick={load}>Проверить ещё раз</LinkButton></div>}
      {status === undefined && !problem && <p role="status" className="text-mut">Проверяю подключение…</p>}
      {status === null && (
        <>
          <Field label="С какого счёта списывать" hint="Если платишь несколькими картами, исправь счёт у одной оплаты: следующие с этой карты пойдут туда же.">
            <select value={account} onChange={(e) => setAccount(e.target.value)} className={fieldClass}>{state.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          </Field>
          <Button tone="accent" disabled={busy} onClick={connect}>{busy ? 'Создаю ключ…' : 'Подключить'}</Button>
        </>
      )}
      {status && (
        <section role="status" className="p-4 rounded-2xl bg-mist flex flex-col gap-1">
          <strong className="font-semibold">{status.last_at ? 'iPhone на связи' : 'Жду первый сигнал с iPhone'}</strong>
          {status.last_at && <span>Последний сигнал {when(status.last_at)}: {RESULTS[status.last_result ?? ''] ?? 'получен'}.</span>}
          <span className="text-sm text-mut">{accountName ? `Счёт по умолчанию: ${accountName}. ` : ''}Ключ создан {when(status.created_at)}.</span>
        </section>
      )}
      {status && key && <Steps secret={key} onDone={() => keep('')} />}
      {status && !key && (
        <div className="flex flex-wrap gap-x-5">
          <LinkButton onClick={() => setAsk('renew')}>Настроить заново</LinkButton>
          <LinkButton onClick={() => setAsk('off')}>Отключить</LinkButton>
        </div>
      )}
      {ask && (
        <Sheet title={ask === 'off' ? 'Отключить оплаты с iPhone?' : 'Создать новый ключ?'} onClose={() => setAsk(null)}
          footer={<><Button tone="accent" disabled={busy} onClick={ask === 'off' ? disconnect : connect}>{ask === 'off' ? 'Отключить' : 'Создать ключ'}</Button><Button tone="soft" onClick={() => setAsk(null)}>Оставить как есть</Button></>}>
          <p>{ask === 'off' ? 'Новые оплаты перестанут записываться. Уже записанные останутся. Автоматизацию в «Командах» удали на iPhone.' : 'Прежний ключ сразу перестанет работать. В «Командах» нужно будет вставить новый.'}</p>
        </Sheet>
      )}
    </>
  );
};

const CopyRow: React.FC<{ label: string; text: string; secret?: boolean }> = ({ label, text, secret }) => {
  const [state, setState] = useState<'' | 'done' | 'failed'>('');
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setState('done'); setTimeout(() => setState(''), 2500); } catch { setState('failed'); }
  };
  return (
    <span className="mt-2 flex flex-col gap-1">
      <span className="flex items-center gap-2 pl-3.5 rounded-xl border border-line">
        <span className={`flex-1 min-w-0 py-2 text-[15px] ${state === 'failed' ? 'break-all select-all' : 'truncate'}`}>{secret && state !== 'failed' ? `${text.slice(0, 6)}…${text.slice(-4)}` : text}</span>
        <button type="button" onClick={copy} aria-label={`Скопировать ${label}`} className="min-h-11 px-3.5 flex items-center gap-2 font-semibold text-brand">{state === 'done' ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}{state === 'done' ? 'Скопировано' : 'Копировать'}</button>
      </span>
      {state === 'failed' && <span className="text-[13px] text-mut">Браузер не дал скопировать. Выдели текст и скопируй сам.</span>}
    </span>
  );
};

const Steps: React.FC<{ secret: string; onDone: () => void }> = ({ secret, onDone }) => (
  <section className="flex flex-col gap-4">
    <div>
      <h2 className="text-lg font-semibold">Настрой на iPhone</h2>
      <p className="text-mut">Один раз, около пяти минут. Открой этот экран на самом iPhone, чтобы копировать оттуда. В разных версиях iOS названия немного отличаются.</p>
    </div>
    <ol className="list-decimal pl-5 flex flex-col gap-4 marker:font-semibold">
      <li>Открой приложение «Команды» (или «Быстрые команды»), внизу «Автоматизация», затем «+».</li>
      <li>Найди «Транзакция». В новых iOS этот пункт может называться «Wallet».</li>
      <li>Отметь свои карты, выбери «Запускать немедленно» и нажми «Далее».</li>
      <li>Выбери «Новая пустая автоматизация», добавь действие «Получить содержимое URL» и вставь адрес:<CopyRow label="адрес" text={`${location.origin}/api/pay`} /></li>
      <li>Раскрой действие стрелкой. «Метод»: POST. «Тело запроса»: JSON.</li>
      <li>
        Четыре раза нажми «Добавить новое поле», тип «Текст». Названия пиши маленькими английскими буквами:
        <ul className="mt-2 border-b border-line">
          <li className="border-t border-line py-2"><strong className="font-semibold">key</strong>, значение: твой ключ<CopyRow label="ключ" text={secret} secret /></li>
          {[['amount', 'Сумма'], ['merchant', 'Продавец'], ['card', 'Карта или билет']].map(([k, v]) => <li key={k} className="border-t border-line py-2.5"><strong className="font-semibold">{k}</strong>, значение: «Ввод команды», нажми на него и выбери «{v}»</li>)}
        </ul>
      </li>
      <li>По желанию добавь действие «Показать уведомление» с результатом запроса: после оплаты увидишь, что она записана.</li>
      <li>Нажми «Готово». Для проверки открой автоматизацию и запусти её кнопкой ▶. Если iPhone спросит, разреши отправку на сайт планера. Здесь появится «iPhone на связи».</li>
    </ol>
    <p className="text-[15px] text-mut">Ключ умеет только добавлять оплаты, прочитать записи им нельзя. Он показан один раз: когда скроешь, его не посмотреть, можно только создать новый.</p>
    <Button onClick={onDone}>Готово, скрыть ключ</Button>
  </section>
);

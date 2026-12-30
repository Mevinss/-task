import React, { useState } from 'react';
import { Cloud, CloudOff } from 'lucide-react';
import { Button, Field, fieldClass, Problem, Sheet, Tabs } from '../finance/ui';
import { explain, supabase } from './client';
import { replaceDevice } from './records';
import { statusText, useSync } from './store';

const here = () => location.origin + location.pathname;

export const AccountSection: React.FC = () => {
  const { status, email, joined, sync, signOut } = useSync();
  const [form, setForm] = useState<'in' | 'up' | null>(null);
  const [replacing, setReplacing] = useState(false);
  const bad = status.name === 'offline' || status.name === 'error' || status.name === 'other-account';
  const I = email && !bad ? Cloud : CloudOff;
  return (
    <section aria-labelledby="account-title" className="bg-page dark:bg-mist p-5 md:p-6 rounded-2xl border border-line flex flex-col gap-4 text-[15px]">
      <div className="flex items-start gap-3">
        <I className="size-6 shrink-0 mt-0.5 text-brand" strokeWidth={1.7} aria-hidden />
        <div className="min-w-0">
          <h3 id="account-title" className="text-lg font-semibold">Аккаунт и синхронизация</h3>
          {email && <p className="break-words">{email}</p>}
          <p role="status" className="text-mut">{statusText(status)}</p>
        </div>
      </div>
      {status.name === 'signed-out' && (
        <>
          <p>Войди с одной почтой на iPhone и ноутбуке, и на них будут одни и те же записи.</p>
          <div className="flex flex-wrap gap-3">
            <Button tone="accent" onClick={() => setForm('in')}>Войти</Button>
            <Button tone="soft" className="dark:bg-page" onClick={() => setForm('up')}>Создать аккаунт</Button>
          </div>
        </>
      )}
      {joined && (
        <p>
          Записей и настроек отправлено в облако: {joined.uploaded}, получено: {joined.received}.{' '}
          {joined.cloud === joined.device ? `Проверено: на устройстве и в облаке поровну, по ${joined.cloud}.` : `В облаке ${joined.cloud}, на устройстве ${joined.device}. Нажми «Синхронизировать», чтобы сверить ещё раз.`}
          {joined.skipped > 0 && ` Примеры из приложения не перенесены: ${joined.skipped}. Копия прежних записей осталась в этом браузере.`}
        </p>
      )}
      {email && (
        <div className="flex flex-wrap gap-3">
          {status.name === 'other-account'
            ? <Button tone="accent" onClick={() => setReplacing(true)}>Показать записи этого аккаунта</Button>
            : <Button tone="accent" onClick={sync} disabled={status.name === 'syncing'}>Синхронизировать</Button>}
          <Button tone="soft" className="dark:bg-page" onClick={signOut}>Выйти</Button>
        </div>
      )}
      {/* Вход мог пройти в соседней вкладке, по ссылке из письма. */}
      {form && !email && <AuthSheet start={form} onClose={() => setForm(null)} />}
      {replacing && (
        <Sheet title="Заменить записи на устройстве?" onClose={() => setReplacing(false)} onSubmit={() => { replaceDevice(); location.reload(); }}
          footer={<><Button type="submit" tone="accent">Заменить</Button><Button tone="soft" onClick={() => setReplacing(false)}>Оставить</Button></>}>
          <p>Записи прежнего аккаунта исчезнут с этого экрана. В облаке они останутся, а неотправленные изменения сохранятся только в копии в этом браузере.</p>
        </Sheet>
      )}
    </section>
  );
};

const AuthSheet: React.FC<{ start: 'in' | 'up'; onClose: () => void }> = ({ start, onClose }) => {
  const [mode, setMode] = useState(start);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setBusy(true); setProblem('');
    try { await work(); } catch (e) { setProblem(explain(e)); }
    setBusy(false);
  };
  const address = email.trim();
  const badAddress = () => { if (/^\S+@\S+\.\S+$/.test(address)) return false; setProblem('Впиши почту целиком, например name@mail.com.'); return true; };
  const submit = () => {
    if (busy || badAddress()) return;
    if (mode === 'up' && password.length < 8) return setProblem('В пароле нужно хотя бы 8 символов.');
    if (!password) return setProblem('Впиши пароль.');
    run(async () => {
      if (mode === 'in') {
        const { error } = await supabase!.auth.signInWithPassword({ email: address, password });
        if (error) throw error;
        return onClose();
      }
      const { data, error } = await supabase!.auth.signUp({ email: address, password, options: { emailRedirectTo: here() } });
      if (error) throw error;
      if (data.session) return onClose();
      setSent(`Письмо отправлено на ${address}. Открой ссылку из него, потом войди здесь. Если письма нет, проверь спам: возможно, аккаунт с этой почтой уже есть.`);
    });
  };
  const forgot = () => {
    if (busy || badAddress()) return;
    run(async () => {
      const { error } = await supabase!.auth.resetPasswordForEmail(address, { redirectTo: here() });
      if (error) throw error;
      setSent(`Если аккаунт есть, на ${address} придёт ссылка для нового пароля.`);
    });
  };

  if (sent) return <Sheet title="Проверь почту" onClose={onClose} footer={<Button tone="accent" onClick={() => { setSent(''); setMode('in'); }}>Перейти ко входу</Button>}><p>{sent}</p></Sheet>;
  return (
    <Sheet title={mode === 'in' ? 'Вход' : 'Новый аккаунт'} onClose={onClose} onSubmit={submit}
      footer={<>{problem && <Problem>{problem}</Problem>}<Button type="submit" tone="accent" disabled={busy}>{busy ? 'Подожди…' : mode === 'in' ? 'Войти' : 'Создать аккаунт'}</Button></>}>
      <Tabs label="Вход или новый аккаунт" value={mode} options={[['in', 'Войти'], ['up', 'Создать']]} onChange={(m) => { setMode(m); setProblem(''); }} />
      <Field label="Почта"><input className={fieldClass} type="email" name="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label="Пароль" hint={mode === 'up' ? 'Хотя бы 8 символов. Не бери пароль от почты или банка.' : undefined}>
        <input className={fieldClass} type="password" name="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      {mode === 'in' && <button type="button" onClick={forgot} className="self-start min-h-11 text-brand font-semibold">Не помню пароль</button>}
    </Sheet>
  );
};

/** Открывается по ссылке из письма о сбросе пароля. */
export const NewPasswordSheet: React.FC = () => {
  const { recovery, endRecovery } = useSync();
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState('');
  if (!recovery) return null;
  const submit = async () => {
    if (password.length < 8) return setProblem('В пароле нужно хотя бы 8 символов.');
    const { error } = await supabase!.auth.updateUser({ password });
    if (error) setProblem(explain(error)); else endRecovery();
  };
  return (
    <Sheet title="Новый пароль" onClose={endRecovery} onSubmit={submit} footer={<>{problem && <Problem>{problem}</Problem>}<Button type="submit" tone="accent">Сохранить пароль</Button></>}>
      <Field label="Пароль" hint="Хотя бы 8 символов"><input className={fieldClass} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
    </Sheet>
  );
};

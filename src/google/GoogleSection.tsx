import React, { useState } from 'react';
import { CalendarCheck, CalendarX } from 'lucide-react';
import { format, isToday } from 'date-fns';
import { ru } from 'date-fns/locale';
import { plural } from '../day/moods';
import { Button, Field, LinkButton, Problem, Sheet, fieldClass } from '../finance/ui';
import { cleanAddress } from './events';
import { PROBLEMS, loadCalendar, problemOf, useGoogle } from './store';

const when = (at: number) => format(at, isToday(at) ? 'HH:mm' : 'd MMMM, HH:mm', { locale: ru });

export const GoogleSection: React.FC = () => {
  const { links, calendars, problems, loading, refresh, disconnect } = useGoogle();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const I = links.length ? CalendarCheck : CalendarX;
  return (
    <section aria-labelledby="google-title" className="bg-page dark:bg-mist p-5 md:p-6 rounded-2xl border border-line flex flex-col gap-4 text-[15px]">
      <div className="flex items-start gap-3">
        <I className="size-6 shrink-0 mt-0.5 text-brand" strokeWidth={1.7} aria-hidden />
        <div className="min-w-0">
          <h3 id="google-title" className="text-lg font-semibold">Google Календарь</h3>
          <p role="status" className="text-mut">{!links.length ? 'Не подключён' : loading ? 'Загружаю события…' : 'События видны в календаре и на экране «Сегодня»'}</p>
        </div>
      </div>
      {!links.length && <p>Планер покажет твои события рядом с делами. Менять их он не сможет: доступ только на чтение.</p>}
      {links.length > 0 && (
        <ul className="border-b border-line">
          {links.map((a) => (
            <li key={a} className="border-t border-line py-2 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-semibold break-words">{calendars[a]?.name ?? 'Календарь'}</p>
                {calendars[a] && <p className="text-mut">{plural(calendars[a].events.length, 'событие', 'события', 'событий')}, обновлено {when(calendars[a].at)}</p>}
                {problems[a] && <Problem>{PROBLEMS[problems[a]]}</Problem>}
              </div>
              <LinkButton onClick={() => setRemoving(a)}>Отключить</LinkButton>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-3">
        <Button tone={links.length ? 'soft' : 'accent'} className={links.length ? 'dark:bg-page' : ''} onClick={() => setAdding(true)}>{links.length ? 'Добавить ещё календарь' : 'Подключить'}</Button>
        {links.length > 0 && <Button tone="soft" className="dark:bg-page" disabled={loading} onClick={() => refresh(true)}>Обновить</Button>}
      </div>
      {links.length > 0 && <p className="text-[13px] text-mut">Видны события за прошлые 60 дней и на год вперёд. Планер проверяет их каждые 15 минут, пока открыт.</p>}
      {adding && <ConnectSheet onClose={() => setAdding(false)} />}
      {removing && (
        <Sheet title="Отключить календарь?" onClose={() => setRemoving(null)} footer={<><Button tone="accent" onClick={() => { disconnect(removing); setRemoving(null); }}>Отключить</Button><Button tone="soft" onClick={() => setRemoving(null)}>Оставить</Button></>}>
          <p>События исчезнут из планера на всех твоих устройствах. В Google Календаре ничего не изменится.</p>
        </Sheet>
      )}
    </section>
  );
};

const ConnectSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { connect } = useGoogle();
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    const address = cleanAddress(text);
    if (!address) return setProblem(PROBLEMS.address);
    setBusy(true); setProblem('');
    try {
      connect(address, await loadCalendar(address));
      onClose();
    } catch (e) {
      setProblem(PROBLEMS[problemOf(e)]);
      setBusy(false);
    }
  };
  return (
    <Sheet title="Подключить Google Календарь" onClose={onClose} onSubmit={submit}
      footer={<>{problem && <Problem>{problem}</Problem>}<Button type="submit" tone="accent" disabled={busy || !text.trim()}>{busy ? 'Проверяю…' : 'Подключить'}</Button></>}>
      <p>Это делается один раз и с компьютера.</p>
      <ol className="list-decimal pl-5 flex flex-col gap-2">
        <li>Открой <a href="https://calendar.google.com/calendar/r/settings" target="_blank" rel="noreferrer" className="text-brand font-semibold underline">настройки Google Календаря</a>.</li>
        <li>Слева, под «Настройки моих календарей», нажми на свой календарь.</li>
        <li>Найди «Интеграция календаря» и скопируй «Закрытый адрес в формате iCal».</li>
        <li>Вставь его сюда.</li>
      </ol>
      <Field label="Закрытый адрес в формате iCal"><input className={fieldClass} type="url" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="https://calendar.google.com/calendar/ical/…" value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <p className="text-[13px] text-mut">Не показывай этот адрес никому: по нему видны все события. Он сохранится в твоём аккаунте планера. Если адрес попал к чужим, нажми «Сбросить» там же, в настройках Google.</p>
    </Sheet>
  );
};

import React, { useState } from 'react';
import { ChevronRight, LocateFixed, Search } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { Button, LinkButton, Problem, Sheet, fieldClass } from '../finance/ui';
import { findCity, round1, type Place } from './weather';

const DENIED = 'Доступ к месту закрыт. Разреши его в настройках браузера или найди город по названию.';

export const PlaceSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { settings, updateSettings } = usePlanner();
  const [text, setText] = useState('');
  const [found, setFound] = useState<{ place: Place; where: string }[] | null>(null);
  const [busy, setBusy] = useState<'gps' | 'search' | null>(null);
  const [error, setError] = useState('');

  const choose = (place: Place) => { updateSettings({ place }); onClose(); };
  const locate = () => {
    setError('');
    if (!navigator.geolocation) return setError('Браузер не умеет определять место. Найди город по названию.');
    setBusy('gps');
    navigator.geolocation.getCurrentPosition(
      (p) => choose(['Моё место', round1(p.coords.latitude), round1(p.coords.longitude)]),
      (e) => { setBusy(null); setError(e.code === e.PERMISSION_DENIED ? DENIED : 'Не получилось определить место. Попробуй ещё раз или найди город по названию.'); },
      { timeout: 15_000, maximumAge: 600_000 },
    );
  };
  const search = async () => {
    if (text.trim().length < 2) return setError('Впиши хотя бы две буквы');
    setError(''); setBusy('search');
    try { setFound(await findCity(text.trim())); } catch { setError('Поиск не ответил. Проверь интернет и попробуй ещё раз.'); }
    setBusy(null);
  };

  return (
    <Sheet title="Где ты?" onClose={onClose} onSubmit={search}>
      <Button tone="accent" onClick={locate} disabled={busy !== null}><LocateFixed className="size-5" aria-hidden />{busy === 'gps' ? 'Определяю…' : 'Определить моё место'}</Button>
      <div className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Или впиши город" aria-label="Город" enterKeyHint="search" className={fieldClass} />
        <Button type="submit" tone="soft" className="shrink-0" aria-label="Найти город" disabled={busy !== null}><Search className="size-5" aria-hidden /></Button>
      </div>
      {error && <Problem>{error}</Problem>}
      <div role="status">
        {busy === 'search' && <p className="text-mut">Ищу город…</p>}
        {found && !found.length && <p className="text-mut">Такого города нет. Проверь название.</p>}
        {!!found?.length && (
          <ul className="border-b border-line">
            {found.map(({ place, where }, i) => (
              <li key={i} className="border-t border-line"><button type="button" onClick={() => choose(place)} className="w-full min-h-14 py-2 flex items-center gap-3 text-left"><span className="flex-1 min-w-0"><strong className="block font-semibold">{place[0]}</strong><span className="block text-sm text-mut">{where}</span></span><ChevronRight className="size-5 text-mut" aria-hidden /></button></li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-[13px] text-mut">Твои координаты округляются примерно до 10 км. Их получает сервис погоды Open-Meteo, а в твоём аккаунте хранится только последнее выбранное место.</p>
      {settings.place && <LinkButton className="self-start" onClick={() => { updateSettings({ place: null }); onClose(); }}>Убрать место и погоду</LinkButton>}
    </Sheet>
  );
};

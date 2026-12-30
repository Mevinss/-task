import { useCallback, useEffect, useRef, useState } from 'react';
import { usePlanner } from '../context/PlannerContext';
import { FRESH, load, placeKey, saved, type Weather } from './weather';

export function useWeather() {
  const { settings } = usePlanner();
  const place = settings.place;
  const key = place ? placeKey(place) : '';
  const [weather, setWeather] = useState<Weather | null>(() => saved(place));
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const asked = useRef('');

  const refresh = useCallback(async (force?: boolean) => {
    if (!place) return;
    const old = saved(place);
    if (!force && old && Date.now() - old.at < FRESH) { setWeather(old); return; }
    asked.current = key;
    setState('loading');
    try {
      const w = await load(place);
      if (asked.current !== key) return; // пока грузилось, выбрали другой город
      setWeather(w);
      setState('idle');
    } catch {
      if (asked.current === key) setState('error');
    }
  }, [key]);

  useEffect(() => {
    setWeather(saved(place));
    setState('idle');
    refresh();
    const wake = () => { if (!document.hidden) refresh(); };
    const timer = setInterval(wake, FRESH);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); };
  }, [refresh]);

  return { place, weather, state, refresh };
}

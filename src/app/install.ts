import { useSyncExternalStore } from 'react';

/** Chrome на Android присылает это событие, когда планер можно установить одной кнопкой. */
interface InstallPrompt extends Event { prompt: () => Promise<unknown> }
let prompt: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const set = (p: InstallPrompt | null) => { prompt = p; listeners.forEach((f) => f()); };

export const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
/** iPad представляется компьютером Mac, но у Mac нет касаний. */
export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export function useInstall() {
  const ready = useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => prompt);
  // Одно событие можно показать только один раз.
  return ready && (async () => { set(null); await ready.prompt(); });
}

export function startApp() {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); set(e as InstallPrompt); });
  addEventListener('appinstalled', () => set(null));

  // Полоса с часами на Android того же цвета, что и планер.
  const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const paint = () => { if (bar) bar.content = document.documentElement.classList.contains('dark') ? '#101c28' : '#ffffff'; };
  new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['class'] });
  paint();

  // Просим браузер не удалять записи, когда на устройстве мало места.
  if (installed()) navigator.storage?.persist?.().catch(() => {});
  if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}

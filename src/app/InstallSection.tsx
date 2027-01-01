import React from 'react';
import { Smartphone } from 'lucide-react';
import { Button } from '../finance/ui';
import { useSync } from '../sync/store';
import { installed, isApple, useInstall } from './install';

export const InstallSection: React.FC = () => {
  const install = useInstall();
  const { email } = useSync();
  if (installed()) return null;
  const apple = isApple();
  return (
    <section aria-labelledby="install-title" className="bg-page dark:bg-mist p-5 md:p-6 rounded-2xl border border-line flex flex-col gap-4 text-[15px]">
      <div className="flex items-start gap-3">
        <Smartphone className="size-6 shrink-0 mt-0.5 text-brand" strokeWidth={1.7} aria-hidden />
        <div><h3 id="install-title" className="text-lg font-semibold">Noema как приложение</h3><p className="text-mut">Своя иконка, без строки браузера, открывается без интернета</p></div>
      </div>
      {!email && <p className="p-4 rounded-2xl bg-mist dark:bg-page"><strong className="font-semibold">Сначала войди в аккаунт.</strong> {apple ? 'На iPhone и iPad у приложения своё хранилище. Записи из браузера попадут туда только через аккаунт.' : 'Тогда записи сохранятся в облаке и будут на всех устройствах.'}</p>}
      {install ? <div><Button tone="accent" onClick={install}>Установить</Button></div> : apple ? (
        <ol className="list-decimal pl-5 flex flex-col gap-1.5">
          <li>Открой Noema в Safari и нажми «Поделиться». Если кнопки не видно, она в меню «…».</li>
          <li>Выбери «На экран „Домой“», потом «Добавить».</li>
          <li>Открой Noema с новой иконки и войди с той же почтой.</li>
        </ol>
      ) : <p>На Android открой Noema в Chrome, нажми «⋮» и выбери «Установить приложение» или «Добавить на главный экран». На iPhone это делается в Safari через «Поделиться».</p>}
    </section>
  );
};

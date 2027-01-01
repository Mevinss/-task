import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { StatementImport } from '../bank/StatementImport';
import { ApplePay } from '../wallet/ApplePay';
import { Chat } from '../chat/Chat';
import { Categories } from './Categories';
import { Operations } from './Operations';
import { Insights, Overview } from './Overview';
import { Savings } from './Savings';
import { Subscriptions } from './Subscriptions';
import { useFinance } from './store';

export const FinanceView: React.FC = () => {
  const { page } = useFinance();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo(0, 0); }, [page]);
  return (
    <div ref={box} className="flex-1 min-h-0 overflow-y-auto">
      {page.name === 'overview' && <Overview />}
      {page.name === 'categories' && <Categories />}
      {page.name === 'insights' && <Insights />}
      {page.name === 'savings' && <Savings />}
      {page.name === 'subscriptions' && <Subscriptions />}
      {page.name === 'statement' && <StatementImport />}
      {page.name === 'applePay' && <ApplePay />}
      {page.name === 'chat' && <Chat />}
      {page.name === 'operations' && <Operations key={JSON.stringify(page.filter)} filter={page.filter} />}
    </div>
  );
};

export const UndoToast: React.FC = () => {
  const { undo } = useFinance();
  return (
    <div role="status" className="fixed z-50 inset-x-4 md:left-auto md:right-6 md:w-96 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] md:bottom-6 pointer-events-none">
      {undo && (
        <div className="pointer-events-auto flex items-center gap-2 pl-4 pr-1 py-1 rounded-2xl bg-ink text-page">
          <span className="flex-1 min-w-0 truncate">{undo.label}</span>
          <button type="button" onClick={undo.run} className="min-h-11 px-3 font-semibold underline underline-offset-4">Вернуть</button>
          <button type="button" onClick={undo.close} aria-label="Закрыть" className="size-11 grid place-items-center"><X className="size-5" /></button>
        </div>
      )}
    </div>
  );
};

import React, { useEffect } from 'react';
import { Check, X } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';

/** Короткое подтверждение внутри планера. Исчезает само. */
export const Notice: React.FC = () => {
  const { notice, notify } = usePlanner();
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => notify(null), 4000);
    return () => clearTimeout(t);
  }, [notice, notify]);
  return (
    <div role="status" className="fixed inset-x-4 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] md:left-auto md:right-6 md:bottom-6 md:w-96 z-50 pointer-events-none">
      {notice && (
        <div className="pointer-events-auto pl-4 pr-1 py-1 min-h-13 rounded-2xl bg-ink text-page shadow-lg flex items-center gap-3 text-[15px]">
          <Check className="size-5 shrink-0" aria-hidden />
          <span className="flex-1 min-w-0 break-words line-clamp-2">{notice.text}</span>
          <button type="button" onClick={() => notify(null)} aria-label="Закрыть" className="size-11 grid place-items-center"><X className="size-5" /></button>
        </div>
      )}
    </div>
  );
};

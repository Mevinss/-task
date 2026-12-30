import React from 'react';
import { usePlanner } from '../../context/PlannerContext';
import { Send, X, CheckCircle2, ArrowRight } from 'lucide-react';

export const TelegramNotificationToast: React.FC = () => {
  const { activeTelegramToasts, dismissTelegramToast, toggleTaskDone, rescheduleTaskTomorrow } = usePlanner();

  if (activeTelegramToasts.length === 0) return null;

  return (
    <div className="fixed inset-x-4 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] md:left-auto md:right-6 md:bottom-6 md:w-96 z-50 space-y-3 select-none">
      {activeTelegramToasts.map((toast) => (
        <div
          key={toast.id}
          className="bg-blue-600 text-white p-4 rounded-2xl shadow-2xl border border-sky-400/30 space-y-2.5 animate-in slide-in-from-bottom duration-200"
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-sky-500 flex items-center justify-center text-white">
                <Send className="w-3.5 h-3.5" />
              </div>
              <div>
                <p className="font-semibold text-xs leading-tight">PlannerHubBot</p>
                <p className="text-[10px] opacity-75">{toast.timestamp}</p>
              </div>
            </div>

            <button
              onClick={() => dismissTelegramToast(toast.id)}
              className="text-white/70 hover:text-white p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="text-xs space-y-1">
            <p className="font-bold text-sky-100">{toast.title}</p>
            <p className="text-white/90 leading-snug">{toast.message}</p>
          </div>

          {/* Interactive Telegram Inline Buttons */}
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => {
                if (toast.taskId) toggleTaskDone(toast.taskId);
                dismissTelegramToast(toast.id);
              }}
              className="flex-1 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
            >
              <CheckCircle2 className="w-3 h-3 text-emerald-300" />
              <span>Сделано</span>
            </button>
            <button
              onClick={() => {
                if (toast.taskId) rescheduleTaskTomorrow(toast.taskId);
                dismissTelegramToast(toast.id);
              }}
              className="flex-1 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
            >
              <ArrowRight className="w-3 h-3 text-amber-300" />
              <span>На завтра</span>
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

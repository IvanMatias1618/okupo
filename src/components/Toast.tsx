import React, { useEffect } from 'react';

export interface ToastMessage {
  id: number;
  kind: 'success' | 'error' | 'info';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
  durationMs?: number;
}

export const Toast: React.FC<ToastProps> = ({ toast, onDismiss, durationMs = 4200 }) => {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss, durationMs]);

  if (!toast) return null;

  const styles =
    toast.kind === 'error'
      ? 'bg-rose-900 text-white border-rose-700'
      : toast.kind === 'info'
      ? 'bg-[#2a1b12] text-[#fdfaf5] border-[#e8b760]'
      : 'bg-emerald-900 text-white border-emerald-700';

  const icon = toast.kind === 'error' ? '✕' : toast.kind === 'info' ? 'ℹ' : '✓';

  return (
    <div
      role={toast.kind === 'error' ? 'alert' : 'status'}
      aria-live={toast.kind === 'error' ? 'assertive' : 'polite'}
      className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md px-4 py-3 rounded-2xl border shadow-2xl flex items-center justify-between gap-3 text-xs font-semibold animate-fade-in ${styles}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="font-black shrink-0">{icon}</span>
        <span className="leading-snug">{toast.text}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Cerrar notificación"
        className="text-white/80 hover:text-white font-bold px-1 cursor-pointer shrink-0"
      >
        ×
      </button>
    </div>
  );
};

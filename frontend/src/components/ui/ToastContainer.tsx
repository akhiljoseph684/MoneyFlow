import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { dismissToast, ToastMessage } from '../../store/uiSlice';

const ToastItem: React.FC<{ toast: ToastMessage }> = ({ toast }) => {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      dispatch(dismissToast(toast.id));
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [dispatch, toast.id]);

  const styles = {
    success: {
      wrapper: 'bg-navy-800 text-white border-navy-700',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />,
    },
    error: {
      wrapper: 'bg-red-600 text-white border-red-700',
      icon: <AlertCircle className="w-5 h-5 text-white shrink-0" />,
    },
    info: {
      wrapper: 'bg-slate-800 text-white border-slate-700',
      icon: <Info className="w-5 h-5 text-sky-400 shrink-0" />,
    },
  }[toast.variant];

  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        'flex items-center gap-3 px-4 py-3 rounded-xl border shadow-lg',
        'pointer-events-auto animate-scale-in max-w-sm w-full',
        styles.wrapper,
      ].join(' ')}
    >
      {styles.icon}
      <p className="text-sm font-medium flex-1 leading-snug">{toast.message}</p>
      <button
        type="button"
        onClick={() => dispatch(dismissToast(toast.id))}
        className="p-1 -mr-1 rounded-lg opacity-75 hover:opacity-100 transition-opacity"
        aria-label="Dismiss notification"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const toasts = useAppSelector((state) => state.ui.toasts);
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 left-4 sm:left-auto z-[60] flex flex-col items-center sm:items-end gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
};

import React from 'react';
import { Info, CheckCircle2, AlertCircle, AlertTriangle, X } from 'lucide-react';
import { useToast } from '../context/ToastContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  return (
    <div id="toastContainer">
      {toasts.map((toast) => {
        let Icon = Info;
        let iconColor = 'text-blue-500';
        if (toast.type === 'success') {
          Icon = CheckCircle2;
          iconColor = 'text-emerald-500';
        } else if (toast.type === 'error') {
          Icon = AlertCircle;
          iconColor = 'text-red-500';
        } else if (toast.type === 'warning') {
          Icon = AlertTriangle;
          iconColor = 'text-amber-500';
        }

        return (
          <div key={toast.id} className="toast animate-fade-in">
            <div className={`${iconColor} shrink-0 mt-0.5`}>
              <Icon className="w-5 h-5" />
            </div>
            <div className="flex-1 text-xs sm:text-sm font-medium text-slate-800">
              {toast.message}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-slate-400 hover:text-slate-600 transition"
              aria-label="Đóng thông báo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

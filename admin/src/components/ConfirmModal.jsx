import React, { useEffect } from 'react';
import { AlertCircle } from 'lucide-react';
import { useToast } from '../context/ToastContext';

export function ConfirmModal() {
  const { confirmState, closeConfirm, executeConfirm } = useToast();

  useEffect(() => {
    if (!confirmState.open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeConfirm();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmState.open, closeConfirm]);

  if (!confirmState.open) return null;

  return (
    <div id="confirmModal" className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="modal-overlay absolute inset-0" onClick={closeConfirm} />
      <div className="modal-content relative bg-white w-full max-w-sm rounded-2xl shadow-2xl border border-slate-100 p-6 z-10 animate-fade-in text-center space-y-4">
        <div className="w-12 h-12 bg-red-50 text-red-600 rounded-2xl mx-auto flex items-center justify-center">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div>
          <h4 id="confirmModalTitle" className="font-bold text-sm text-slate-900">
            {confirmState.title}
          </h4>
          <p id="confirmModalMessage" className="text-xs text-slate-500 mt-1 leading-relaxed">
            {confirmState.message}
          </p>
        </div>
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={closeConfirm}
            className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            onClick={executeConfirm}
            className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
          >
            Đồng ý
          </button>
        </div>
      </div>
    </div>
  );
}

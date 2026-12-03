import React, { createContext, useContext, useState, useCallback, useRef } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState({
    open: false,
    title: 'Xác nhận thao tác',
    message: 'Bạn có chắc chắn muốn thực hiện hành động này?',
  });
  const confirmCallbackRef = useRef(null);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const showConfirm = useCallback((title, message, onConfirm) => {
    confirmCallbackRef.current = onConfirm;
    setConfirmState({
      open: true,
      title: title || 'Xác nhận thao tác',
      message: message || 'Bạn có chắc chắn muốn thực hiện hành động này?',
    });
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmState((prev) => ({ ...prev, open: false }));
    confirmCallbackRef.current = null;
  }, []);

  const executeConfirm = useCallback(async () => {
    const cb = confirmCallbackRef.current;
    setConfirmState((prev) => ({ ...prev, open: false }));
    confirmCallbackRef.current = null;
    if (typeof cb === 'function') {
      await cb();
    }
  }, []);

  return (
    <ToastContext.Provider
      value={{
        toasts,
        showToast,
        dismissToast,
        confirmState,
        showConfirm,
        closeConfirm,
        executeConfirm,
      }}
    >
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AdminAPI, { setUnauthorizedHandler } from '../services/api';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { showToast } = useToast();
  const [user, setUser] = useState(() => {
    const token = AdminAPI.getToken();
    const savedUser = AdminAPI.getUser();
    return token && savedUser ? savedUser : null;
  });

  const logout = useCallback(() => {
    AdminAPI.clearAuth();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      showToast('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', 'error');
    });
    return () => setUnauthorizedHandler(null);
  }, [showToast]);

  const fetchAdminProfile = useCallback(async (currentUser) => {
    try {
      const targetUser = currentUser || AdminAPI.getUser();
      const mssv = targetUser?.mssv || 'admin';
      const res = await AdminAPI.getProfile(mssv);
      if (res && res.success && res.profile) {
        const updatedUser = { ...(targetUser || {}), ...res.profile };
        AdminAPI.setUser(updatedUser);
        setUser(updatedUser);
      }
    } catch {
      // Bỏ qua lỗi mạng nền khi đồng bộ profile
    }
  }, []);

  useEffect(() => {
    if (user) {
      fetchAdminProfile(user);
    }
    // Chỉ chạy 1 lần khi mount nếu đã có user lưu phiên
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loginSuccess = useCallback(
    (token, loggedInUser) => {
      AdminAPI.setToken(token);
      AdminAPI.setUser(loggedInUser);
      setUser(loggedInUser);
      fetchAdminProfile(loggedInUser);
    },
    [fetchAdminProfile]
  );

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: Boolean(user), loginSuccess, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

import React, { useState } from 'react';
import {
  Shield,
  Zap,
  AlertTriangle,
  MapPin,
  Lock,
  User,
  KeyRound,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import AdminAPI, { API_BASE } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export function LoginView() {
  const { loginSuccess } = useAuth();
  const { showToast } = useToast();

  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const uInput = username.trim();
    if (!uInput || !password) return;

    setLoading(true);
    setErrorMsg('');

    try {
      const res = await AdminAPI.login(uInput, password);
      if (res && res.success && res.token && res.user) {
        if (res.user.role !== 'admin') {
          throw new Error('Tài khoản này không có quyền Quản trị viên (Admin).');
        }
        loginSuccess(res.token, res.user);
        showToast('Đăng nhập thành công!', 'success');
      } else {
        throw new Error(res?.message || 'Đăng nhập thất bại.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Không thể kết nối đến máy chủ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      id="loginView"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 lg:p-8 overflow-hidden"
    >
      {/* Hiệu ứng ánh sáng nền đa tầng */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="login-hero-glow w-[500px] h-[500px] bg-blue-600/20 rounded-full -top-24 -left-24" />
        <div className="login-hero-glow w-[450px] h-[450px] bg-indigo-600/15 rounded-full -bottom-20 -right-20" />
      </div>

      {/* Khung chính Split Layout */}
      <div className="w-full max-w-4xl max-h-[94vh] rounded-3xl overflow-hidden shadow-2xl border border-slate-700/60 grid grid-cols-1 lg:grid-cols-12 bg-slate-900/90 backdrop-blur-2xl relative z-10 animate-fade-in my-auto">
        {/* CỘT TRÁI: SHOWCASE THƯƠNG HIỆU & HỆ THỐNG SMART CAMPUS */}
        <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800/80 bg-gradient-to-br from-slate-900/95 via-brand-950/40 to-slate-900/95 relative overflow-hidden">
          <div>
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 bg-gradient-to-tr from-brand-600 to-blue-500 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-500/25 border border-white/20">
                  <Shield className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-xs font-black tracking-widest text-blue-400 uppercase">
                    TRƯỜNG ĐẠI HỌC TÂY NGUYÊN
                  </h3>
                  <p className="text-sm font-bold text-white tracking-wide">Trung Tâm Điều Hành Số</p>
                </div>
              </div>

              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                <span>Trực tuyến 24/7</span>
              </div>
            </div>

            <div className="space-y-3 mb-8">
              <span className="px-3 py-1.5 rounded-full text-[11px] font-mono font-extrabold tracking-wider uppercase bg-blue-500/20 text-sky-300 border border-sky-400/40 inline-flex items-center gap-2 shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
                SmartCampus Control Center v2.5
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight">
                Quản Trị Khuôn Viên Số <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-sky-300 to-teal-300">
                  Thời Gian Thực &amp; Thông Minh
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-lg">
                Hệ thống giám sát toàn diện dữ liệu sinh viên, bản đồ số định vị khuôn viên GPS, tiếp
                nhận xử lý phản ánh và kích hoạt cứu trợ khẩn cấp SOS tức thì.
              </p>
            </div>

            {/* 3 Thẻ Micro-Widget tính năng nổi bật */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
              <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700/80 backdrop-blur-sm">
                <div className="w-8 h-8 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center mb-2">
                  <Zap className="w-4 h-4" />
                </div>
                <p className="text-xs font-bold text-white">Socket.IO Realtime</p>
                <p className="text-[10px] text-slate-300 mt-0.5">Push sự kiện tức thì 0 polling</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700/80 backdrop-blur-sm">
                <div className="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center mb-2">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <p className="text-xs font-bold text-white">Giám Sát SOS</p>
                <p className="text-[10px] text-slate-300 mt-0.5">Phản ứng nhanh với âm thanh</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700/80 backdrop-blur-sm">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-2">
                  <MapPin className="w-4 h-4" />
                </div>
                <p className="text-xs font-bold text-white">Bản Đồ 40+ Điểm</p>
                <p className="text-[10px] text-slate-300 mt-0.5">Định vị GPS khuôn viên trường</p>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-300">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>API Server: {API_BASE}</span>
            </div>
            <span className="font-mono text-slate-400 font-medium">MySQL: smartcampus</span>
          </div>
        </div>

        {/* CỘT PHẢI: FORM ĐĂNG NHẬP */}
        <div className="lg:col-span-5 bg-white p-8 sm:p-10 flex flex-col justify-between relative">
          <div>
            <div className="mb-6 text-center sm:text-left">
              <div className="w-11 h-11 bg-brand-50 border border-brand-100 rounded-2xl flex items-center justify-center text-brand-600 mb-4 shadow-sm mx-auto sm:mx-0">
                <Lock className="w-5 h-5" />
              </div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight">Đăng Nhập Quản Trị</h2>
              <p className="text-xs text-slate-500 mt-1">
                Xác thực quyền quản trị để vào Bảng Điều Khiển Hệ Thống
              </p>
            </div>

            {errorMsg && (
              <div
                id="loginAlert"
                className="mb-5 p-3.5 rounded-xl text-sm font-medium bg-red-50 text-red-700 border border-red-200"
              >
                {errorMsg}
              </div>
            )}

            <form id="loginForm" onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span>Tài khoản / Email</span>
                  <span className="text-[10px] text-slate-400 font-normal">Quyền: Admin</span>
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    id="loginUsername"
                    required
                    placeholder="admin"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 hover:bg-slate-100/70 focus:bg-white rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500 transition"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Mật khẩu
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-[11px] font-bold text-brand-600 hover:text-brand-700 cursor-pointer"
                  >
                    Hiện/Ẩn
                  </button>
                </div>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <KeyRound className="w-4 h-4" />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="loginPassword"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-10 py-3 bg-slate-50 hover:bg-slate-100/70 focus:bg-white rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label="Hiện/ẩn mật khẩu"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberSession}
                    onChange={(e) => setRememberSession(e.target.checked)}
                    className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500 border-slate-300"
                  />
                  <span className="text-xs text-slate-600 font-medium">Ghi nhớ phiên</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setUsername('admin');
                    setPassword('admin123');
                  }}
                  className="px-2 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold border border-blue-200 transition cursor-pointer"
                >
                  Tài khoản mẫu: admin
                </button>
              </div>

              <button
                type="submit"
                id="loginSubmitBtn"
                disabled={loading}
                className="w-full py-3.5 bg-gradient-to-r from-brand-700 via-blue-600 to-indigo-700 hover:from-brand-800 hover:to-indigo-800 disabled:opacity-70 text-white rounded-xl font-bold text-sm transition shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 mt-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <span className="inline-block animate-spin">⟳</span>
                    <span>Đang xác thực...</span>
                  </>
                ) : (
                  <>
                    <span>Đăng nhập Quản Trị</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="mt-8 pt-5 border-t border-slate-100 flex items-center justify-center gap-2 text-[11px] text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Bảo mật 256-bit SSL • Đại Học Tây Nguyên © 2026</span>
          </div>
        </div>
      </div>
    </div>
  );
}

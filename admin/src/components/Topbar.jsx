import React, { useState, useEffect, useRef } from 'react';
import {
  Menu,
  Search,
  Clock,
  RotateCw,
  FileCode2,
  Columns2,
  ZoomIn,
  LogOut,
} from 'lucide-react';
import { API_BASE } from '../services/api';
import { DEFAULT_ADMIN_AVATAR, DEFAULT_USER_AVATAR } from '../utils/formatters';

export function Topbar({
  user,
  zoom,
  onCycleZoom,
  onToggleSidebarMode,
  onToggleMobileSidebar,
  onRefreshTab,
  onGlobalSearch,
  onLogout,
}) {
  const [clockText, setClockText] = useState('--:--:--');
  const [searchText, setSearchText] = useState('');
  const searchInputRef = useRef(null);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClockText(
        `${now.toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })} - ${now.toLocaleDateString('vi-VN')}`
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (searchInputRef.current) {
          searchInputRef.current.focus();
          searchInputRef.current.select();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleKeyUp = (e) => {
    if (e.key === 'Enter' && searchText.trim()) {
      onGlobalSearch(searchText.trim());
    }
  };

  const displayName = user?.ho_ten || user?.fullName || user?.email || 'Quản trị viên';
  const displayEmail = user?.email || 'admin@ttn.edu.vn';
  const avatarUrl = user?.avatar || DEFAULT_ADMIN_AVATAR;

  return (
    <header className="app-topbar">
      {/* Left: Mobile Burger & Global Search Bar */}
      <div className="flex items-center gap-3 flex-1 max-w-xl">
        <button
          type="button"
          onClick={onToggleMobileSidebar}
          className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
          aria-label="Mở menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="relative flex-1">
          <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </span>
          <input
            ref={searchInputRef}
            type="text"
            id="globalSearchInput"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onKeyUp={handleKeyUp}
            placeholder="Tìm kiếm nhanh sinh viên, địa điểm, phản ánh... (Nhấn Enter)"
            className="w-full pl-10 pr-10 py-2 bg-slate-50 hover:bg-slate-100/70 focus:bg-white rounded-xl border border-slate-200 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500 transition"
          />
          <span className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-[10px] text-slate-400 font-mono font-bold">
            ⌘K
          </span>
        </div>
      </div>

      {/* Right: Clock, Quick Refresh, Swagger, Layout Switch, Zoom, Profile, Logout */}
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 rounded-xl text-xs font-mono font-semibold text-slate-600 border border-slate-200/80">
          <Clock className="w-3.5 h-3.5 text-brand-600" />
          <span id="liveClock">{clockText}</span>
        </div>

        <button
          type="button"
          onClick={onRefreshTab}
          title="Làm mới dữ liệu"
          className="p-2.5 text-slate-600 hover:text-brand-600 hover:bg-slate-100 rounded-xl border border-slate-200/60 transition shadow-sm cursor-pointer"
        >
          <RotateCw className="w-4 h-4" />
        </button>

        <a
          href={`${API_BASE}/api-docs`}
          target="_blank"
          rel="noreferrer"
          title="Mở tài liệu API Swagger"
          className="hidden sm:flex p-2.5 text-slate-600 hover:text-brand-600 hover:bg-slate-100 rounded-xl border border-slate-200/60 transition shadow-sm"
        >
          <FileCode2 className="w-4 h-4 text-blue-600" />
        </a>

        <button
          type="button"
          onClick={onToggleSidebarMode}
          title="Chuyển đổi kiểu Sidebar Nổi / Dọc"
          className="hidden sm:flex p-2.5 text-slate-600 hover:text-brand-600 hover:bg-slate-100 rounded-xl border border-slate-200/60 transition shadow-sm cursor-pointer"
        >
          <Columns2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          id="btnZoomToggle"
          onClick={onCycleZoom}
          title="Tỷ lệ thu phóng"
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200/80 transition shadow-sm cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5 text-brand-600" />
          <span id="zoomLabel" className="font-mono">
            {zoom}
          </span>
        </button>

        <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
          <img
            id="headerAdminAvatar"
            src={avatarUrl}
            alt="Avatar Admin"
            className="w-9 h-9 rounded-xl object-cover border border-slate-200 shadow-sm"
            onError={(e) => {
              e.currentTarget.src = DEFAULT_USER_AVATAR;
            }}
          />
          <div className="hidden sm:block text-left">
            <p id="headerAdminName" className="text-xs font-bold text-slate-800 leading-none">
              {displayName}
            </p>
            <p id="headerAdminEmail" className="text-[10px] text-slate-400 font-medium leading-none mt-1">
              {displayEmail}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          title="Đăng xuất"
          className="p-2.5 text-rose-500 hover:bg-rose-50 rounded-xl border border-rose-200/60 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}

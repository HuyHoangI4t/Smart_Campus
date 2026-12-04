import React from 'react';
import {
  Shield,
  X,
  LayoutDashboard,
  Users,
  Map as MapIcon,
  Bell,
  MessageSquare,
  FileCode2,
  Layout,
  LogOut,
} from 'lucide-react';
import { API_BASE } from '../services/api';
import { DEFAULT_ADMIN_AVATAR, DEFAULT_USER_AVATAR } from '../utils/formatters';

export function Sidebar({
  user,
  currentTab,
  onSwitchTab,
  sidebarMode,
  onToggleSidebarMode,
  mobileOpen,
  onCloseMobileSidebar,
  onLogout,
  totalLocationsCount,
  unresolvedSosCount,
}) {
  // Đồng bộ active cho tab gộp khi tabId là locations hoặc sos
  const activeNavKey = currentTab === 'sos' ? 'locations' : currentTab;
  const displayName = user?.ho_ten || user?.fullName || user?.email || 'Quản trị viên';
  const avatarUrl = user?.avatar || DEFAULT_ADMIN_AVATAR;
  const roleLabel = user?.role === 'admin' ? 'Quản Trị Viên Cấp Cao' : 'Cán Bộ Phụ Trách';

  return (
    <>
      {mobileOpen && (
        <div
          id="mobileSidebarOverlay"
          onClick={onCloseMobileSidebar}
          aria-hidden="true"
        />
      )}

      <aside
        id="appSidebar"
        className={`app-sidebar custom-scroll ${mobileOpen ? 'mobile-open' : ''}`}
      >
        {/* Brand Logo Header */}
        <div className="sidebar-brand p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-linear-to-tr from-brand-700 to-blue-500 rounded-2xl flex items-center justify-center text-white shadow-md shadow-blue-500/20 shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-black text-slate-900 tracking-wide leading-tight truncate">
                ĐH TÂY NGUYÊN
              </h2>
              <p className="text-[11px] font-semibold text-brand-600 truncate">
                Smart Campus Admin
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobileSidebar}
            className="lg:hidden p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
            aria-label="Đóng menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Admin Profile Mini-Badge */}
        <div className="sidebar-profile p-4 mx-3 my-3 bg-slate-50 hover:bg-slate-100/80 rounded-2xl border border-slate-200/60 transition flex items-center gap-3">
          <div className="relative shrink-0">
            <img
              id="sidebarAdminAvatar"
              src={avatarUrl}
              alt="Avatar Admin"
              className="w-10 h-10 rounded-full object-cover border border-slate-200 shadow-sm"
              onError={(e) => {
                e.currentTarget.src = DEFAULT_USER_AVATAR;
              }}
            />
            <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white ring-1 ring-slate-100" />
          </div>
          <div className="min-w-0 flex-1">
            <h4 id="sidebarAdminName" className="text-xs font-bold text-slate-900 truncate">
              {displayName}
            </h4>
            <p id="sidebarAdminRole" className="text-[11px] text-slate-500 font-medium truncate">
              {roleLabel}
            </p>
          </div>
        </div>

        {/* Navigation Links Menu */}
        <div className="flex-1 px-3 py-2 space-y-6 overflow-y-auto custom-scroll">
          {/* Category 1: DASHBOARD */}
          <div>
            <div className="nav-section-title">CHÍNH / DASHBOARD</div>
            <div className="space-y-1">
              <button
                type="button"
                id="navbtn-dashboard"
                onClick={() => onSwitchTab('dashboard')}
                aria-current={activeNavKey === 'dashboard' ? 'page' : undefined}
                className={`nav-link-btn cursor-pointer ${activeNavKey === 'dashboard' ? 'active' : ''}`}
              >
                <LayoutDashboard className="w-4 h-4 shrink-0" />
                <span className="flex-1">Tổng Quan</span>
                <span className="nav-badge-count px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700">
                  Live
                </span>
              </button>
            </div>
          </div>

          {/* Category 2: DỮ LIỆU & QUẢN LÝ */}
          <div>
            <div className="nav-section-title">QUẢN LÝ DỮ LIỆU</div>
            <div className="space-y-1">
              <button
                type="button"
                id="navbtn-users"
                onClick={() => onSwitchTab('users')}
                aria-current={activeNavKey === 'users' ? 'page' : undefined}
                className={`nav-link-btn cursor-pointer ${activeNavKey === 'users' ? 'active' : ''}`}
              >
                <Users className="w-4 h-4 shrink-0 text-indigo-500" />
                <span className="flex-1">Tài Khoản &amp; Sinh Viên</span>
              </button>

              <button
                type="button"
                id="navbtn-locations"
                onClick={() => onSwitchTab('locations')}
                aria-current={activeNavKey === 'locations' ? 'page' : undefined}
                className={`nav-link-btn cursor-pointer ${activeNavKey === 'locations' ? 'active' : ''}`}
              >
                <MapIcon className="w-4 h-4 shrink-0 text-emerald-500" />
                <span className="flex-1">Bản Đồ &amp; Trực Ban SOS</span>
                <span
                  id="totalLocationsCount"
                  className="nav-badge-count px-1.5 py-0.5 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-bold"
                >
                  {totalLocationsCount}
                </span>
                {unresolvedSosCount > 0 && (
                  <span
                    id="navBadgeSos"
                    className="inline-flex px-1.5 py-0.5 bg-red-600 text-white rounded-full text-[10px] font-bold animate-pulse"
                  >
                    {unresolvedSosCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                id="navbtn-notifications"
                onClick={() => onSwitchTab('notifications')}
                aria-current={activeNavKey === 'notifications' ? 'page' : undefined}
                className={`nav-link-btn cursor-pointer ${activeNavKey === 'notifications' ? 'active' : ''}`}
              >
                <Bell className="w-4 h-4 shrink-0 text-amber-500" />
                <span className="flex-1">Phát Thông Báo</span>
              </button>
            </div>
          </div>

          {/* Category 3: HỖ TRỢ & KHẨN CẤP */}
          <div>
            <div className="nav-section-title">HỖ TRỢ &amp; KHẨN CẤP</div>
            <div className="space-y-1">
              <button
                type="button"
                id="navbtn-feedback"
                onClick={() => onSwitchTab('feedback')}
                aria-current={activeNavKey === 'feedback' ? 'page' : undefined}
                className={`nav-link-btn cursor-pointer ${activeNavKey === 'feedback' ? 'active' : ''}`}
              >
                <MessageSquare className="w-4 h-4 shrink-0 text-cyan-500" />
                <span className="flex-1">Ý Kiến &amp; Phản Ánh</span>
              </button>
            </div>
          </div>

          {/* Category 4: HỆ THỐNG */}
          <div>
            <div className="nav-section-title">HỆ THỐNG</div>
            <div className="space-y-1">
              <a
                href={`${API_BASE}/api-docs`}
                target="_blank"
                rel="noreferrer"
                className="nav-link-btn text-slate-500 hover:text-slate-900"
              >
                <FileCode2 className="w-4 h-4 shrink-0 text-blue-500" />
                <span className="flex-1">Tài Liệu Swagger API</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-semibold">
                  Docs
                </span>
              </a>

              <button
                type="button"
                onClick={onToggleSidebarMode}
                className="nav-link-btn text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <Layout className="w-4 h-4 shrink-0 text-slate-400" />
                <span className="flex-1">Kiểu Sidebar (Nổi/Dọc)</span>
                <span
                  id="sidebarModeTag"
                  className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-semibold"
                >
                  {sidebarMode === 'detached' ? 'Nổi' : 'Dọc'}
                </span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="nav-link-btn text-rose-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0 text-rose-500" />
                <span className="flex-1">Đăng Xuất</span>
              </button>
            </div>
          </div>
        </div>

        {/* Sidebar Bottom System Status Card */}
        <div className="sidebar-status p-4 m-3 bg-linear-to-br from-blue-50 to-indigo-50 border border-blue-100 rounded-2xl">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <span className="text-[11px] font-bold text-slate-800">Máy Chủ Đang Trực Tuyến</span>
          </div>
          <p className="text-[11px] text-slate-500 leading-tight">
            API Backend v2.4.0 • MySQL Database kết nối ổn định
          </p>
        </div>
      </aside>
    </>
  );
}

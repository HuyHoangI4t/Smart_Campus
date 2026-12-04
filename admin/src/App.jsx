import React, { useState, useEffect, useCallback } from 'react';
import { ToastProvider, useToast } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import AdminAPI from './services/api';
import {
  initSocket,
  subscribeConnectionStatus,
  subscribeSocketEvent,
} from './services/socketService';
import { playAlertSound, isSosResolved } from './utils/formatters';
import { ToastContainer } from './components/ToastContainer';
import { ConfirmModal } from './components/ConfirmModal';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { LoginView } from './features/auth/LoginView';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { UsersPage } from './features/users/UsersPage';
import { LocationsAndSosPage } from './features/locations/LocationsAndSosPage';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { FeedbackPage } from './features/feedback/FeedbackPage';

function AdminShell() {
  const { user, isAuthenticated, logout } = useAuth();
  const { showToast, showConfirm } = useToast();

  const [currentTab, setCurrentTab] = useState('dashboard');
  const [sidebarMode, setSidebarMode] = useState(
    () => localStorage.getItem('admin_sidebar_mode') || 'vertical'
  );
  const [zoom, setZoom] = useState(() => localStorage.getItem('admin_ui_zoom') || '100%');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);

  // Badges toàn cục trên Sidebar
  const [totalLocationsCount, setTotalLocationsCount] = useState(40);
  const [unresolvedSosCount, setUnresolvedSosCount] = useState(0);

  // Tín hiệu đồng bộ / điều hướng cross-tab
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [userSearchPreset, setUserSearchPreset] = useState('');
  const [locationSearchPreset, setLocationSearchPreset] = useState('');
  const [focusAlertRequest, setFocusAlertRequest] = useState(null);
  const [selectedFeedbackRequest, setSelectedFeedbackRequest] = useState(null);

  // Áp dụng tỷ lệ thu phóng (zoom) lên root <html>
  useEffect(() => {
    document.documentElement.style.zoom = zoom;
    document.documentElement.className = document.documentElement.className
      .replace(/zoom-\d+/g, '')
      .trim();
    document.documentElement.classList.add(`zoom-${zoom.replace('%', '')}`);
    localStorage.setItem('admin_ui_zoom', zoom);
  }, [zoom]);

  const cycleZoom = () => {
    const levels = ['80%', '90%', '100%'];
    const idx = levels.indexOf(zoom);
    const next = levels[(idx + 1) % levels.length];
    setZoom(next);
    showToast(`Thu phóng giao diện: ${next}`, 'info');
  };

  const toggleSidebarMode = () => {
    const next = sidebarMode === 'vertical' ? 'detached' : 'vertical';
    setSidebarMode(next);
    localStorage.setItem('admin_sidebar_mode', next);
    showToast(
      `Đã chuyển sang kiểu Sidebar: ${next === 'detached' ? 'Nổi (Detached)' : 'Dọc (Vertical)'}`,
      'info'
    );
  };

  const refreshGlobalBadges = useCallback(async () => {
    if (!AdminAPI.getToken()) return;
    try {
      const [sosRes, locRes] = await Promise.all([
        AdminAPI.getSosAlerts().catch(() => null),
        AdminAPI.getLocations().catch(() => null),
      ]);
      if (sosRes?.success && Array.isArray(sosRes.alerts)) {
        setUnresolvedSosCount(sosRes.alerts.filter((a) => !isSosResolved(a)).length);
      }
      if (locRes?.success && Array.isArray(locRes.locations)) {
        setTotalLocationsCount(locRes.locations.length);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      refreshGlobalBadges();
    }
  }, [isAuthenticated, refreshGlobalBadges]);

  // Kết nối & lắng nghe sự kiện Socket.IO toàn cục
  useEffect(() => {
    initSocket();
    const unsubConn = subscribeConnectionStatus((connected) => {
      setSocketConnected(connected);
    });

    const unsubNewSos = subscribeSocketEvent('new_sos', (data) => {
      if (!AdminAPI.getToken()) return;
      playAlertSound();
      const locDisplay = data?.location || data?.location_name || 'Vị trí mới';
      showToast(`🚨 CẢNH BÁO SOS: Có yêu cầu cứu trợ khẩn cấp mới! (${locDisplay})`, 'error');
      refreshGlobalBadges();
    });

    const unsubSosChanged = subscribeSocketEvent('sos_status_changed', () => {
      if (!AdminAPI.getToken()) return;
      refreshGlobalBadges();
    });

    const unsubSosDeleted = subscribeSocketEvent('sos_deleted', () => {
      if (!AdminAPI.getToken()) return;
      refreshGlobalBadges();
    });

    const unsubNewFeedback = subscribeSocketEvent('new_feedback', (data) => {
      if (!AdminAPI.getToken()) return;
      showToast(
        `💬 Phản ánh mới: ${data?.title || 'Sinh viên vừa gửi phản ánh mới'}`,
        'info'
      );
    });

    return () => {
      unsubConn();
      unsubNewSos();
      unsubSosChanged();
      unsubSosDeleted();
      unsubNewFeedback();
    };
  }, [refreshGlobalBadges, showToast]);

  const handleSwitchTab = useCallback((tabId) => {
    setCurrentTab(tabId);
    setMobileSidebarOpen(false);
  }, []);

  const handleRefreshTab = () => {
    showToast('Đang làm mới dữ liệu...', 'info');
    setRefreshSignal((s) => s + 1);
    refreshGlobalBadges();
  };

  const handleGlobalSearch = (rawQuery) => {
    const query = rawQuery.trim().toLowerCase();
    if (!query) return;

    if (
      query.includes('dia diem') ||
      query.includes('dia') ||
      query.includes('phong') ||
      query.includes('nha') ||
      query.includes('ban do')
    ) {
      setLocationSearchPreset(query);
      handleSwitchTab('locations');
    } else if (query.includes('thong bao') || query.includes('tin')) {
      handleSwitchTab('notifications');
    } else if (query.includes('phan anh') || query.includes('y kien') || query.includes('gop y')) {
      handleSwitchTab('feedback');
    } else if (query.includes('sos') || query.includes('khan cap') || query.includes('cuu')) {
      handleSwitchTab('sos');
    } else {
      setUserSearchPreset(query);
      handleSwitchTab('users');
    }
  };

  const handleLogout = () => {
    showConfirm(
      'Đăng xuất hệ thống',
      'Bạn có chắc chắn muốn đăng xuất khỏi Trang Quản Trị Web?',
      () => {
        logout();
        setCurrentTab('dashboard');
        showToast('Đã đăng xuất', 'info');
      }
    );
  };

  const isMapTab = currentTab === 'locations' || currentTab === 'sos';
  const pageHeading = {
    users: {
      eyebrow: 'CỘNG ĐỒNG',
      title: 'Người dùng & sinh viên',
      description: 'Quản lý tài khoản, hồ sơ sinh viên và quyền truy cập hệ thống.',
    },
    locations: {
      eyebrow: 'KHÔNG GIAN SỐ',
      title: 'Bản đồ khuôn viên',
      description: 'Quản lý địa điểm, tuyến đường và dữ liệu định vị trong trường.',
    },
    sos: {
      eyebrow: 'AN TOÀN KHUÔN VIÊN',
      title: 'Trực ban SOS',
      description: 'Theo dõi cảnh báo và phối hợp hỗ trợ sinh viên theo thời gian thực.',
    },
    notifications: {
      eyebrow: 'TRUYỀN THÔNG',
      title: 'Trung tâm thông báo',
      description: 'Soạn, phát hành và quản lý thông tin gửi đến ứng dụng sinh viên.',
    },
    feedback: {
      eyebrow: 'CHĂM SÓC SINH VIÊN',
      title: 'Ý kiến & phản ánh',
      description: 'Tiếp nhận, theo dõi và xử lý phản hồi từ cộng đồng sinh viên.',
    },
  }[currentTab];

  return (
    <>
      <ToastContainer />
      <ConfirmModal />

      {!isAuthenticated ? (
        <LoginView />
      ) : (
        <div id="mainView">
          <div
            id="mainLayout"
            className={`app-layout campus-control-shell ${sidebarMode === 'detached' ? 'mode-detached' : ''}`}
          >
            <Sidebar
              user={user}
              currentTab={currentTab}
              onSwitchTab={handleSwitchTab}
              sidebarMode={sidebarMode}
              onToggleSidebarMode={toggleSidebarMode}
              mobileOpen={mobileSidebarOpen}
              onCloseMobileSidebar={() => setMobileSidebarOpen(false)}
              onLogout={handleLogout}
              totalLocationsCount={totalLocationsCount}
              unresolvedSosCount={unresolvedSosCount}
            />

            <div className="app-main-content">
              <Topbar
                user={user}
                zoom={zoom}
                onCycleZoom={cycleZoom}
                onToggleSidebarMode={toggleSidebarMode}
                onToggleMobileSidebar={() => setMobileSidebarOpen((prev) => !prev)}
                onRefreshTab={handleRefreshTab}
                onGlobalSearch={handleGlobalSearch}
                onLogout={handleLogout}
              />

              <main className="admin-content flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
                {pageHeading && (
                  <div className="admin-page-heading animate-fade-in">
                    <div>
                      <p className="admin-page-eyebrow">{pageHeading.eyebrow}</p>
                      <h1>{pageHeading.title}</h1>
                      <p className="admin-page-description">{pageHeading.description}</p>
                    </div>
                    <div className="admin-page-date">
                      <span className="admin-page-date-dot" />
                      <span>{new Date().toLocaleDateString('vi-VN', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}</span>
                    </div>
                  </div>
                )}
                <DashboardPage
                  isActive={currentTab === 'dashboard'}
                  socketConnected={socketConnected}
                  refreshSignal={refreshSignal}
                  onSwitchTab={handleSwitchTab}
                  onStatsLoaded={(stats) => {
                    if (stats.totalLocations !== undefined) {
                      setTotalLocationsCount(Number(stats.totalLocations));
                    }
                    if (stats.totalSosAlerts !== undefined && stats.resolvedSosAlerts !== undefined) {
                      const pending = Math.max(
                        0,
                        Number(stats.totalSosAlerts) - Number(stats.resolvedSosAlerts)
                      );
                      setUnresolvedSosCount(pending);
                    }
                  }}
                  onViewFeedbackItem={(item) => {
                    setSelectedFeedbackRequest({ item, nonce: Date.now() });
                    handleSwitchTab('feedback');
                  }}
                  onFocusSosAlert={(id) => {
                    setFocusAlertRequest({ id, nonce: Date.now() });
                    handleSwitchTab('sos');
                  }}
                />

                <UsersPage
                  isActive={currentTab === 'users'}
                  initialSearchQuery={userSearchPreset}
                  refreshSignal={refreshSignal}
                  onDataChanged={() => setRefreshSignal((s) => s + 1)}
                />

                <LocationsAndSosPage
                  isActive={isMapTab}
                  requestedViewMode={currentTab === 'sos' ? 'sos' : 'locations'}
                  focusAlertRequest={focusAlertRequest}
                  initialSearchQuery={locationSearchPreset}
                  refreshSignal={refreshSignal}
                  zoom={zoom}
                  onLocationsCountChange={setTotalLocationsCount}
                  onUnresolvedSosCountChange={setUnresolvedSosCount}
                  onDataChanged={() => {
                    refreshGlobalBadges();
                  }}
                />

                <NotificationsPage
                  isActive={currentTab === 'notifications'}
                  refreshSignal={refreshSignal}
                  onDataChanged={() => setRefreshSignal((s) => s + 1)}
                />

                <FeedbackPage
                  isActive={currentTab === 'feedback'}
                  refreshSignal={refreshSignal}
                  selectedFeedbackRequest={selectedFeedbackRequest}
                  onDataChanged={() => setRefreshSignal((s) => s + 1)}
                />
              </main>

              <footer className="bg-white border-t border-slate-200/80 py-4 px-6 text-center text-xs text-slate-400">
                <p>
                  Trang Quản Trị Hệ Thống - SmartCampus &copy; 2026. Tất cả các quyền được bảo lưu.
                </p>
              </footer>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AdminShell />
      </AuthProvider>
    </ToastProvider>
  );
}

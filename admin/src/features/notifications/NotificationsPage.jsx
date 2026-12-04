import React, { useState, useEffect, useCallback } from 'react';
import { Send, Check, Bell, Edit3, Trash2 } from 'lucide-react';
import AdminAPI from '../../services/api';
import { subscribeSocketEvent } from '../../services/socketService';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/formatters';
import { NotifEditModal } from './NotifEditModal';

const TYPE_STYLES = {
  academic: { badge: 'bg-indigo-100 text-indigo-700', label: 'Học vụ' },
  urgent: { badge: 'bg-red-100 text-red-700 font-bold', label: 'Khẩn cấp' },
  event: { badge: 'bg-emerald-100 text-emerald-700', label: 'Sự kiện' },
  success: { badge: 'bg-emerald-100 text-emerald-700', label: 'Hoàn tất' },
  general: { badge: 'bg-blue-100 text-blue-700', label: 'Thông báo chung' },
};

export function NotificationsPage({ isActive, refreshSignal, onDataChanged }) {
  const { showToast, showConfirm } = useToast();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [type, setType] = useState('general');
  const [sender, setSender] = useState('Phòng Đào Tạo');
  const [content, setContent] = useState('');
  const [creating, setCreating] = useState(false);

  // Edit Modal states
  const [editingNotif, setEditingNotif] = useState(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const data = await AdminAPI.getNotifications();
      setNotifications((data && (data.data || data.notifications)) || []);
    } catch (err) {
      console.warn('Lỗi tải danh sách thông báo:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isActive) {
      loadNotifications();
    }
  }, [isActive, refreshSignal, loadNotifications]);

  useEffect(() => {
    const events = [
      'notifications_changed',
      'notification_created',
      'notification_updated',
      'notification_deleted',
    ];
    const unsubs = events.map((ev) =>
      subscribeSocketEvent(ev, () => {
        if (AdminAPI.getToken() && isActive) {
          loadNotifications();
        }
      })
    );
    return () => unsubs.forEach((u) => u());
  }, [isActive, loadNotifications]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const payload = {
      title: title.trim(),
      content: content.trim(),
      type,
      sender: sender.trim() || 'Phòng Đào Tạo',
      date: new Date().toLocaleDateString('vi-VN'),
    };

    if (!payload.title || !payload.content) {
      showToast('Vui lòng điền đầy đủ tiêu đề và nội dung', 'error');
      return;
    }

    setCreating(true);
    try {
      await AdminAPI.createNotification(payload);
      showToast('Đăng thông báo mới thành công!', 'success');
      setTitle('');
      setContent('');
      setType('general');
      setSender('Phòng Đào Tạo');
      await loadNotifications();
      onDataChanged?.();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = (id) => {
    showConfirm(
      'Xóa thông báo',
      'Bạn có chắc chắn muốn xóa thông báo này? Sinh viên sẽ không còn nhìn thấy trên ứng dụng.',
      async () => {
        try {
          await AdminAPI.deleteNotification(id);
          showToast('Đã xóa thông báo thành công', 'success');
          await loadNotifications();
          onDataChanged?.();
        } catch (err) {
          showToast('Lỗi khi xóa: ' + err.message, 'error');
        }
      }
    );
  };

  if (!isActive) return null;

  return (
    <section id="tab-notifications" className="admin-feature-page notification-page notification-layout animate-fade-in">
      {/* Notification Creator Form */}
      <div className="notification-composer bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
        <div className="feature-panel-heading flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
            <Send className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-sm text-slate-800">Đăng Thông Báo Mới</h4>
            <p className="text-xs text-slate-400">
              Thông báo sẽ hiển thị trực tiếp trên trang chủ ứng dụng sinh viên
            </p>
          </div>
        </div>

        <form id="notifForm" onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Tiêu đề thông báo *
              </label>
              <input
                type="text"
                id="notifTitleInput"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Lịch thi học kỳ I năm học 2026 - 2027"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Loại thông báo
              </label>
              <select
                id="notifTypeSelect"
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium bg-white"
              >
                <option value="general">Thông báo chung / Bảo trì</option>
                <option value="urgent">Cảnh báo khẩn / Đổi phòng học</option>
                <option value="success">Phản hồi đã xử lý / Hoàn tất</option>
                <option value="academic">Học vụ &amp; Đào tạo</option>
                <option value="event">Sự kiện &amp; Hoạt động</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Đơn vị phát hành
            </label>
            <input
              type="text"
              id="notifSenderInput"
              value={sender}
              onChange={(e) => setSender(e.target.value)}
              placeholder="Phòng Đào Tạo"
              className="w-full md:w-1/3 px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Nội dung chi tiết *
            </label>
            <textarea
              id="notifContentInput"
              required
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Nhập đầy đủ thông tin chi tiết của thông báo..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              id="createNotifBtn"
              disabled={creating}
              className="px-5 py-2.5 bg-brand-800 hover:bg-brand-900 disabled:opacity-70 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition shadow-sm cursor-pointer"
            >
              {creating ? (
                <span>⟳ Đang đăng...</span>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Phát thông báo ngay</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* History Table */}
      <div className="notification-history data-panel bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="data-panel-heading">
          <div>
            <h2>Lịch sử thông báo</h2>
            <p>Các nội dung đã phát hành đến ứng dụng sinh viên</p>
          </div>
          <span id="notifCountLabel" className="text-xs text-slate-500 font-medium">
            {loading ? 'Đang tải...' : `Tổng cộng: ${notifications.length} thông báo`}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left admin-table">
            <thead>
              <tr>
                <th className="w-12 text-center">STT</th>
                <th>Tiêu Đề &amp; Nội Dung</th>
                <th>Phân Loại</th>
                <th>Người Đăng &amp; Ngày</th>
                <th className="text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody id="notificationsTableBody">
              {loading && notifications.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    Đang tải danh sách thông báo...
                  </td>
                </tr>
              ) : notifications.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <Bell className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    <p className="text-sm font-medium">Chưa có thông báo nào trong hệ thống</p>
                  </td>
                </tr>
              ) : (
                notifications.map((n, idx) => {
                  const typeStyle = TYPE_STYLES[n.type] || TYPE_STYLES.general;
                  return (
                    <tr
                      key={n.id}
                      className="hover:bg-slate-50 transition border-b border-slate-100"
                    >
                      <td className="text-center font-semibold text-slate-400 text-xs">
                        {idx + 1}
                      </td>
                      <td>
                        <div className="space-y-1 max-w-md">
                          <p className="font-bold text-xs sm:text-sm text-slate-900">
                            {n.title || 'Không có tiêu đề'}
                          </p>
                          <p className="text-xs text-slate-500 line-clamp-2">{n.content || ''}</p>
                        </div>
                      </td>
                      <td>
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold ${typeStyle.badge}`}
                        >
                          {typeStyle.label}
                        </span>
                      </td>
                      <td className="text-xs text-slate-500 whitespace-nowrap">
                        <p className="font-medium text-slate-700">
                          {n.sender || 'Phòng Đào Tạo'}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatDateTime(n.created_at || n.date)}
                        </p>
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1.5 ml-auto">
                          <button
                            type="button"
                            onClick={() => setEditingNotif(n)}
                            title="Chỉnh sửa thông báo"
                            className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(n.id)}
                            title="Xóa thông báo"
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <NotifEditModal
        open={Boolean(editingNotif)}
        notification={editingNotif}
        onClose={() => setEditingNotif(null)}
        onSaved={async () => {
          await loadNotifications();
          onDataChanged?.();
        }}
      />
    </section>
  );
}

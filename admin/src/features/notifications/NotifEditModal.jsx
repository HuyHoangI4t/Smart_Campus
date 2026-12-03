import React, { useState, useEffect } from 'react';
import { X, Check } from 'lucide-react';
import AdminAPI from '../../services/api';
import { useToast } from '../../context/ToastContext';

export function NotifEditModal({ open, notification, onClose, onSaved }) {
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [type, setType] = useState('general');
  const [sender, setSender] = useState('Phòng Đào Tạo');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !notification) return;
    setTitle(notification.title || '');
    setType(notification.type || 'general');
    setSender(notification.sender || 'Phòng Đào Tạo');
    setContent(notification.content || '');
  }, [open, notification]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !notification) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      title: title.trim(),
      type,
      sender: sender.trim() || 'Phòng Đào Tạo',
      content: content.trim(),
    };

    if (!payload.title || !payload.content) {
      showToast('Vui lòng điền đầy đủ tiêu đề và nội dung', 'error');
      return;
    }

    setSaving(true);
    try {
      await AdminAPI.updateNotification(notification.id, payload);
      showToast('Cập nhật thông báo thành công!', 'success');
      onClose();
      if (typeof onSaved === 'function') await onSaved();
    } catch (err) {
      showToast('Lỗi khi cập nhật: ' + err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div id="notifEditModal" className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="modal-overlay absolute inset-0" onClick={onClose} />
      <div className="modal-content relative bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-10 animate-fade-in">
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 id="notifEditModalTitle" className="font-bold text-sm text-slate-800">
            Chỉnh sửa thông báo #{notification.id}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form id="notifEditForm" onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Tiêu đề thông báo *
            </label>
            <input
              type="text"
              id="editNotifTitleInput"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nhập tiêu đề thông báo..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Loại thông báo
              </label>
              <select
                id="editNotifTypeSelect"
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium bg-white"
              >
                <option value="general">Thông báo chung</option>
                <option value="urgent">Cảnh báo khẩn / Đổi phòng</option>
                <option value="success">Đã giải quyết / Hoàn tất</option>
                <option value="academic">Học vụ &amp; Đào tạo</option>
                <option value="event">Sự kiện &amp; Hoạt động</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Đơn vị phát hành
              </label>
              <input
                type="text"
                id="editNotifSenderInput"
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                placeholder="Phòng Đào Tạo"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Nội dung chi tiết *
            </label>
            <textarea
              id="editNotifContentInput"
              required
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Nhập nội dung thông báo..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              id="saveNotifEditBtn"
              disabled={saving}
              className="px-5 py-2 bg-brand-800 hover:bg-brand-900 disabled:opacity-70 text-white rounded-xl text-xs font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              {saving ? (
                <span>⟳ Đang lưu...</span>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Lưu thay đổi</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

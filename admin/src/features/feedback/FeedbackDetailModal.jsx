import React, { useEffect, useState } from 'react';
import { X, Check, Clock } from 'lucide-react';
import AdminAPI from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatCategory, formatDateTime } from '../../utils/formatters';
import { StarRatingBadge } from '../../components/StarRatingBadge';

export function FeedbackDetailModal({ open, item, onClose, onStatusUpdated }) {
  const { showToast } = useToast();
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !item) return null;

  const statusColor =
    item.status === 'Đã giải quyết'
      ? 'text-emerald-600'
      : item.status === 'Đang xử lý'
      ? 'text-blue-600'
      : 'text-amber-600';

  const handleUpdateStatus = async (status) => {
    setUpdating(true);
    try {
      await AdminAPI.updateFeedbackStatus(item.id, status);
      showToast(`Đã cập nhật trạng thái: ${status}`, 'success');
      onClose();
      if (typeof onStatusUpdated === 'function') await onStatusUpdated();
    } catch (err) {
      showToast('Lỗi khi cập nhật: ' + err.message, 'error');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div id="feedbackDetailModal" className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="modal-overlay absolute inset-0" onClick={onClose} />
      <div className="modal-content relative bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-10 animate-fade-in">
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-800">Chi Tiết Ý Kiến Phản Ánh</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
              Người gửi
            </span>
            <p id="fbModalStudent" className="text-sm font-bold text-slate-800 mt-0.5">
              {item.ho_ten || 'Sinh viên'} ({item.mssv || 'N/A'}) - Lớp: {item.lop || '-'}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                Chuyên mục
              </span>
              <p id="fbModalCategory" className="text-xs font-semibold text-brand-800 mt-0.5">
                {formatCategory(item.category || item.chuyen_muc)}
              </p>
            </div>
            <div>
              <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                Mức hài lòng
              </span>
              <div id="fbModalRating" className="mt-1">
                <StarRatingBadge rating={item.rating} compact />
              </div>
            </div>
            <div>
              <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                Trạng thái
              </span>
              <p id="fbModalStatus" className={`text-xs font-bold mt-0.5 ${statusColor}`}>
                {item.status || 'Chờ tiếp nhận'}
              </p>
            </div>
            <div>
              <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                Thời gian
              </span>
              <p id="fbModalDate" className="text-xs text-slate-500 mt-0.5">
                {formatDateTime(item.created_at)}
              </p>
            </div>
          </div>

          <div>
            <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
              Tiêu đề
            </span>
            <p id="fbModalTitle" className="text-sm font-bold text-slate-900 mt-0.5">
              {item.title || item.tieu_de || 'Ý kiến phản ánh'}
            </p>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
              Nội dung phản ánh
            </span>
            <p
              id="fbModalContent"
              className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap"
            >
              {item.content || item.noi_dung || ''}
            </p>
          </div>

          <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={updating}
                onClick={() => handleUpdateStatus('Đã giải quyết')}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-70 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Đã giải quyết
              </button>
              <button
                type="button"
                disabled={updating}
                onClick={() => handleUpdateStatus('Đang xử lý')}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-70 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" />
                Đang xử lý
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

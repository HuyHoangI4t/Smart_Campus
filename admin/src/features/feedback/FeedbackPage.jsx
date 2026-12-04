import React, { useState, useEffect, useCallback } from 'react';
import {
  MessageSquare,
  CheckCircle2,
  Clock,
  AlertCircle,
  Check,
  CheckCheck,
  Eye,
  Trash2,
  Star,
} from 'lucide-react';
import AdminAPI from '../../services/api';
import { subscribeSocketEvent } from '../../services/socketService';
import { useToast } from '../../context/ToastContext';
import { formatCategory, formatDateTime } from '../../utils/formatters';
import { StarRatingBadge } from '../../components/StarRatingBadge';
import { FeedbackDetailModal } from './FeedbackDetailModal';

export function FeedbackPage({
  isActive,
  refreshSignal,
  selectedFeedbackRequest,
  onDataChanged,
}) {
  const { showToast, showConfirm } = useToast();

  const [feedbackList, setFeedbackList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [detailItem, setDetailItem] = useState(null);

  const loadFeedback = useCallback(async () => {
    setLoading(true);
    try {
      const res = await AdminAPI.getFeedback();
      if (!res.success) throw new Error(res.message);
      setFeedbackList(res.feedback || []);
    } catch (err) {
      showToast('Không thể tải danh sách phản hồi: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (isActive) {
      loadFeedback();
    }
  }, [isActive, refreshSignal, loadFeedback]);

  useEffect(() => {
    if (selectedFeedbackRequest?.item) {
      setDetailItem(selectedFeedbackRequest.item);
    }
  }, [selectedFeedbackRequest]);

  useEffect(() => {
    const events = ['new_feedback', 'feedback_status_changed', 'feedback_deleted'];
    const unsubs = events.map((ev) =>
      subscribeSocketEvent(ev, () => {
        if (AdminAPI.getToken() && isActive) {
          loadFeedback();
        }
      })
    );
    return () => unsubs.forEach((u) => u());
  }, [isActive, loadFeedback]);

  const handleResolve = (id) => {
    showConfirm(
      'Xử lý phản ánh',
      'Đánh dấu ý kiến phản ánh này là "Đã giải quyết"? Sinh viên sẽ nhận được thông báo trạng thái cập nhật trên ứng dụng.',
      async () => {
        try {
          await AdminAPI.updateFeedbackStatus(id, 'Đã giải quyết');
          showToast('Đã đánh dấu giải quyết phản ánh thành công', 'success');
          await loadFeedback();
          onDataChanged?.();
        } catch (err) {
          showToast('Lỗi khi cập nhật trạng thái: ' + err.message, 'error');
        }
      }
    );
  };

  const handleReopen = (id) => {
    showConfirm(
      'Mở lại phản ánh',
      'Chuyển trạng thái phản ánh này về "Đang xử lý"?',
      async () => {
        try {
          await AdminAPI.updateFeedbackStatus(id, 'Đang xử lý');
          showToast('Đã chuyển trạng thái sang Đang xử lý', 'success');
          await loadFeedback();
          onDataChanged?.();
        } catch (err) {
          showToast('Lỗi khi cập nhật: ' + err.message, 'error');
        }
      }
    );
  };

  const handleDelete = (id) => {
    showConfirm(
      'Xóa phản ánh',
      'Bạn có chắc chắn muốn xóa phản ánh này khỏi hệ thống quản lý?',
      async () => {
        try {
          await AdminAPI.deleteFeedback(id);
          showToast('Đã xóa ý kiến phản ánh', 'success');
          await loadFeedback();
          onDataChanged?.();
        } catch (err) {
          showToast('Lỗi khi xóa: ' + err.message, 'error');
        }
      }
    );
  };

  if (!isActive) return null;

  const ratedItems = feedbackList.filter((f) => Number(f.rating) >= 1);
  const avgRating =
    ratedItems.length > 0
      ? (
          ratedItems.reduce(
            (sum, f) => sum + Math.min(5, Math.max(1, Math.round(Number(f.rating)))),
            0
          ) / ratedItems.length
        ).toFixed(1)
      : null;
  const resolvedCount = feedbackList.filter((item) => item.status === 'Đã giải quyết').length;
  const inProgressCount = feedbackList.filter((item) => item.status === 'Đang xử lý').length;
  const waitingCount = Math.max(0, feedbackList.length - resolvedCount - inProgressCount);

  return (
    <section id="tab-feedback" className="admin-feature-page feedback-page space-y-4 animate-fade-in">
      <div className="page-metric-grid feedback-metric-grid">
        <div className="page-metric-card">
          <span className="page-metric-label">Tổng phản ánh</span>
          <strong>{feedbackList.length.toLocaleString()}</strong>
          <span className="page-metric-caption">Ý kiến đã gửi</span>
        </div>
        <div className="page-metric-card page-metric-waiting">
          <span className="page-metric-label">Chờ tiếp nhận</span>
          <strong>{waitingCount.toLocaleString()}</strong>
          <span className="page-metric-caption">Cần được xem xét</span>
        </div>
        <div className="page-metric-card page-metric-progress">
          <span className="page-metric-label">Đang xử lý</span>
          <strong>{inProgressCount.toLocaleString()}</strong>
          <span className="page-metric-caption">Đang được phụ trách</span>
        </div>
        <div className="page-metric-card page-metric-resolved">
          <span className="page-metric-label">Đã giải quyết</span>
          <strong>{resolvedCount.toLocaleString()}</strong>
          <span className="page-metric-caption">Đã phản hồi sinh viên</span>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="font-bold text-sm text-slate-800">Hộp thư phản ánh</h4>
          <p className="text-xs text-slate-400">
            Tiếp nhận khiếu nại, góp ý về cơ sở vật chất, giảng dạy và khuôn viên
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {avgRating && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-700">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              Trung bình: {avgRating}/5
            </span>
          )}
          <span id="feedbackCountLabel" className="text-xs text-slate-500 font-medium">
            {loading ? 'Đang tải...' : `Tổng cộng: ${feedbackList.length} phản ánh`}
          </span>
        </div>
      </div>

      <div className="data-panel bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="data-panel-heading">
          <div>
            <h2>Danh sách phản ánh</h2>
            <p>Theo dõi nội dung, mức độ hài lòng và tiến độ xử lý</p>
          </div>
          <span className="data-panel-count">{feedbackList.length} phản ánh</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left admin-table">
            <thead>
              <tr>
                <th className="w-12 text-center">STT</th>
                <th>Sinh Viên</th>
                <th>Chuyên Mục</th>
                <th>Đánh Giá</th>
                <th>Trạng Thái</th>
                <th>Nội Dung Phản Ánh</th>
                <th>Thời Gian</th>
                <th className="text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody id="feedbackTableBody">
              {loading && feedbackList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Đang tải danh sách phản ánh...
                  </td>
                </tr>
              ) : feedbackList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    <p className="text-sm font-medium">Chưa có ý kiến phản hồi nào từ sinh viên</p>
                  </td>
                </tr>
              ) : (
                feedbackList.map((f, idx) => (
                  <tr
                    key={f.id}
                    className="hover:bg-slate-50 transition border-b border-slate-100"
                  >
                    <td className="text-center font-semibold text-slate-400 text-xs">{idx + 1}</td>
                    <td>
                      <div className="space-y-0.5">
                        <p className="font-bold text-xs sm:text-sm text-slate-900">
                          {f.ho_ten || 'Sinh viên'}
                        </p>
                        <p className="font-mono text-xs text-brand-800 font-semibold">
                          {f.mssv || 'N/A'}
                        </p>
                        <p className="text-[11px] text-slate-400">{f.lop || ''}</p>
                      </div>
                    </td>
                    <td>
                      <span className="inline-block px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold">
                        {formatCategory(f.category || f.chuyen_muc)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap">
                      <StarRatingBadge rating={f.rating} compact />
                    </td>
                    <td>
                      {f.status === 'Đã giải quyết' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Đã giải quyết
                        </span>
                      ) : f.status === 'Đang xử lý' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold">
                          <Clock className="w-3.5 h-3.5" /> Đang xử lý
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg text-xs font-bold">
                          <AlertCircle className="w-3.5 h-3.5" /> Chờ tiếp nhận
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="max-w-md space-y-1">
                        <p className="font-bold text-xs text-slate-800 truncate">
                          {f.title || f.tieu_de || 'Ý kiến phản ánh'}
                        </p>
                        <p className="text-xs text-slate-500 line-clamp-2">
                          {f.content || f.noi_dung || ''}
                        </p>
                      </div>
                    </td>
                    <td className="text-xs text-slate-500 whitespace-nowrap font-medium">
                      {formatDateTime(f.created_at)}
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {f.status !== 'Đã giải quyết' ? (
                          <button
                            type="button"
                            onClick={() => handleResolve(f.id)}
                            title="Đánh dấu đã giải quyết"
                            className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow-sm flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Xử lý
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleReopen(f.id)}
                            title="Đã giải quyết (Nhấn để mở lại)"
                            className="px-2 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 rounded-lg text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            Xong
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDetailItem(f)}
                          title="Xem chi tiết"
                          className="p-1.5 text-slate-500 hover:text-brand-500 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(f.id)}
                          title="Xóa phản ánh"
                          className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <FeedbackDetailModal
        open={Boolean(detailItem)}
        item={detailItem}
        onClose={() => setDetailItem(null)}
        onStatusUpdated={async () => {
          await loadFeedback();
          onDataChanged?.();
        }}
      />
    </section>
  );
}
